import { describe, expect, it } from 'vitest';
import { PILL_MAP } from '../data/pills';
import { REALMS } from '../data/realms';
import { alchemyPlan } from './alchemyEngine';
import { evaluateCaveGrid } from './caveGrid';
import { calculateOfflineProgress } from './offlineEngine';
import { towerPressure } from './towerProgress';
import { TIME_DEW_CAP } from './progressionEngine';
import { createInitialState, resumeCultivation } from './saveEngine';

function sleepingState() {
  const state = { ...createInitialState(10_000_000), realmIndex: 4, bestTowerWave: 10, imprintedSweepWave: 10 };
  state.towerAuto.enabled = false;
  state.unlockedSystems = [...REALMS[4].unlocksSystems];
  state.caveGrid[1][0].buildingId = 'sword_pool';
  state.caveGrid[0][0].buildingId = 'spirit_spring';
  state.caveGrid[0][1].buildingId = 'herb_plot';
  state.caveGrid[0][1].farm = { herbId: 'ancient_star_lotus', plantedAt: state.lastSavedAt, progressSec: 600 };
  return state;
}

describe('昨夜闭关', () => {
  it('负时间、零、非有限时长无收益，十分钟前静默补算', () => {
    const state = sleepingState();
    for (const seconds of [-60, 0, Infinity, NaN]) {
      const { nextState, summary } = calculateOfflineProgress(state, seconds);
      expect(nextState).toEqual({});
      expect(summary.elapsedSec).toBe(0);
    }
    const short = resumeCultivation(state, state.lastSavedAt + 599_000);
    expect(short.qi).toBeGreaterThan(state.qi);
    expect(short.pendingOfflineSummary).toBeNull();
    expect(resumeCultivation(state, state.lastSavedAt + 600_000).pendingOfflineSummary?.elapsedSec).toBe(600);
  });

  it.each([[600, 2], [7200, 30], [28800, 120], [86400, 360]])('%s 秒按满效时长结算 %s 次拓印', (seconds, runs) => {
    const state = sleepingState();
    const { summary, nextState } = calculateOfflineProgress(state, seconds, () => .07);
    expect(summary.sweepRuns).toBe(runs);
    expect(summary.relicGrowth[0].exp).toBeCloseTo(Math.min(2500, seconds * .045 * towerPressure(10).offline));
    expect(summary.spiritStonesGained).toBeGreaterThan(0);
    expect(nextState.qi).toBeCloseTo(state.qi + summary.qiGained);
    expect(nextState).not.toHaveProperty('realmIndex');
    expect(nextState).not.toHaveProperty('bestTowerWave');
    expect(summary.relicDrops).toEqual(seconds >= 7200 ? ['relic_moon_bell'] : []);
  });

  it('种植、变异、器灵和扫荡古宝确定性结算，满效后余时凝结岁华匣', () => {
    const state = sleepingState();
    const night = calculateOfflineProgress(state, 28800, () => .03);
    expect(night.summary.herbsHarvested.ancient_star_lotus).toBeGreaterThanOrEqual(1);
    expect(night.summary.mutatedHerbs.star_purple_lingzhi).toBeGreaterThanOrEqual(1);
    expect(night.summary.relicGrowth[0].toLevel).toBe(7);
    expect(night.summary.newCodexUnlocked).toContain('codex_relic_moon_bell');
    expect(calculateOfflineProgress(state, 28800)).toEqual(calculateOfflineProgress(state, 28800));

    const half = calculateOfflineProgress(state, 86400, () => .03);
    const full = calculateOfflineProgress(state, 86400 + 5 * 3600, () => .03);
    expect(full.summary).toMatchObject({ overflowSec: 5 * 3600, longevityChestsGained: 1, longevityChestProgressSec: 3600 });
    expect(full.nextState.longevityChests).toEqual({ 4: 1 });
    expect(full.summary.herbsHarvested).toEqual(half.summary.herbsHarvested);
    expect(full.summary.relicGrowth).toEqual(half.summary.relicGrowth);
    expect(full.summary.relicDrops).toEqual(half.summary.relicDrops);
    expect(full.summary.timeDewGained).toBe(half.summary.timeDewGained);
    expect(calculateOfflineProgress({ ...state, timeDew: 119.75 }, 1e8).nextState.timeDew).toBe(TIME_DEW_CAP);
  });

  it('闭关完成已投料的一炉，流水线按库存扣料', () => {
    const state = sleepingState();
    state.imprintedSweepWave = 0;
    state.herbs = { green_spirit_grass: 6 };
    const recipe = PILL_MAP.qi_gathering_pill;
    const batch = alchemyPlan(recipe, 'gentle', 0, evaluateCaveGrid(state.caveGrid));
    state.alchemy = { ...state.alchemy, selectedRecipeId: recipe.id, batch, autoCraft: true };
    const { nextState, summary } = calculateOfflineProgress(state, 600, () => 0);
    expect(summary.pillsCrafted).toEqual({ waste_pill: 1, [recipe.id]: 6 });
    expect(nextState.herbs?.green_spirit_grass).toBe(0);
    expect(nextState.alchemy?.batch).toBeNull();

    const stars = { ...state, realmIndex: 5, unlockedSystems: REALMS[5].unlocksSystems, starIdleProgressSec: 1700 };
    expect(calculateOfflineProgress(stars, 150).nextState).toMatchObject({
      talentPoints: 1, starIdlePointsEarned: 1, starIdleProgressSec: 50,
    });
  });
});
