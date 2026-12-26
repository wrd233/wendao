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
  const state = { ...createInitialState(10_000_000), realmIndex: 4, bestTowerWave: 10, towerPeakWave: 10, imprintedSweepWave: 10 };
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
    expect(summary.sweepBasisWave).toBe(10);
    expect(summary.relicGrowth[0].exp).toBeCloseTo(Math.min(2500, seconds * .045 * towerPressure(10).offline));
    expect(summary.spiritStonesGained).toBeGreaterThan(0);
    expect(nextState.qi).toBeCloseTo(state.qi + summary.qiGained);
    expect(nextState).not.toHaveProperty('realmIndex');
    expect(nextState).not.toHaveProperty('bestTowerWave');
    expect(summary.relicDrops.length).toBeLessThanOrEqual(Math.max(1, Math.floor(seconds / 28_800)));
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
    expect(calculateOfflineProgress({ ...state, qi: REALMS[4].qiCap, timeDew: 119.75 }, 1e8).nextState.timeDew).toBe(TIME_DEW_CAP);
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

describe('V20 闭关经济', () => {
  it.each([
    { realm: 0, best: 0, imprint: 0 },
    { realm: 0, best: 1, imprint: 0 },
    { realm: 2, best: 14, imprint: 14 },
    { realm: 4, best: 39, imprint: 39 },
    { realm: 5, best: 54, imprint: 54 },
  ])('塔 $best · 四种离线时长按实际入账分路，定论有有效入口', ({ realm, best, imprint }) => {
    const state = { ...createInitialState(1000), realmIndex: realm, unlockedSystems: REALMS[realm].unlocksSystems,
      bestTowerWave: best, towerPeakWave: best, imprintedSweepWave: imprint };
    if (realm >= 2) state.caveGrid[0][0].buildingId = 'treasure_basin';
    if (realm >= 5) state.clones.slots[0].job = 'travel';
    for (const hours of [2, 8, 24, 72]) {
      const { nextState, summary } = calculateOfflineProgress(state, hours * 3600);
      const after = { ...state, ...nextState };
      expect(Object.values(summary.spiritStonesBreakdown).reduce((a, b) => a + b, 0))
        .toBe(after.spiritStones - state.spiritStones);
      expect(summary.diagnosis.secondaryActions.length).toBeLessThanOrEqual(2);
      expect(summary.diagnosis.highlights.length).toBeLessThanOrEqual(4);
      if (!imprint) expect(summary.spiritStonesBreakdown.sweep).toBe(0);
      if (best === 0) expect(summary.diagnosis.primaryAction.kind).toBe('missing_setup');
      if (best >= 14) {
        expect(after.bestTowerWave).toBeGreaterThanOrEqual(best);
        expect(after.towerAuto).toMatchObject({ mode: 'farm', currentWave: after.bestTowerWave,
          blockedBossWave: after.bestTowerWave + 1 });
        expect(after.towerAuto.blockedPowerRatio).toBeLessThan(1);
      }
    }
  });

  it('战力不足停层时满印扫荡占约七成，寻宝只倾斜自己的现金与器魄', () => {
    const state = { ...sleepingState(), bestTowerWave: 49, towerPeakWave: 49, imprintedSweepWave: 49 };
    state.towerAuto.enabled = true;
    state.caveGrid[4][4].buildingId = 'treasure_basin';
    const steady = calculateOfflineProgress(state, 28_800).summary;
    const treasure = calculateOfflineProgress({ ...state, retreatIntent: 'treasure' }, 28_800).summary;
    expect(steady.towerAutoToWave).toBe(state.bestTowerWave);
    expect(steady.spiritStonesBreakdown.sweep / steady.spiritStonesGained).toBeGreaterThan(.70);
    expect(steady.spiritStonesBreakdown.sweep / steady.spiritStonesGained).toBeLessThan(.75);
    expect(treasure.spiritStonesBreakdown.towerAuto).toBe(steady.spiritStonesBreakdown.towerAuto);
    expect(treasure.spiritStonesBreakdown.sweep / steady.spiritStonesBreakdown.sweep).toBeCloseTo(1.35, 2);
    expect(treasure.relicEssenceGained / steady.relicEssenceGained).toBeCloseTo(1.25, 1);
    expect(treasure.bossBreakStacksGained).toBe(4);
  });

  it('战斗页切后台与冷启八小时对账一致', () => {
    const state = { ...sleepingState(), bestTowerWave: 54, imprintedSweepWave: 54, towerPeakWave: 54 };
    state.towerAuto.enabled = true;
    const now = state.lastSavedAt + 28_800_000;
    const hot = resumeCultivation(state, now, null, true);
    const cold = resumeCultivation(state, now);
    expect(hot.pendingOfflineSummary?.spiritStonesBreakdown).toEqual(cold.pendingOfflineSummary?.spiritStonesBreakdown);
    expect(hot.spiritStones - cold.spiritStones).toBe(0);
    expect(hot.relicEssence - cold.relicEssence).toBe(0);
    expect(hot.bestTowerWave).toBe(cold.bestTowerWave);
  });

  it('两次四小时累计完整保底槽，没有掉落池时按槽折残魂', () => {
    const state = { ...createInitialState(1000), realmIndex: 3, bestTowerWave: 1, imprintedSweepWave: 1 };
    // Keep both intervals in the empty pool. A new push record now updates the next sweep.
    state.towerAuto.enabled = false;
    const first = calculateOfflineProgress(state, 14_400);
    expect(first.nextState.sweepRelicPity).toBeCloseTo(50);
    const second = calculateOfflineProgress({ ...state, ...first.nextState }, 14_400);
    expect(second.summary.sweepRelicRemnants).toBe(1);
    expect(second.nextState.reforgeStones).toBe(1);
    expect(second.nextState.sweepRelicPity).toBeCloseTo(0);
  });

  it('元婴一周长停转化余悟、见闻和单封急报，溢时只加岁华匣', () => {
    const state = { ...sleepingState(), realmIndex: 5, unlockedSystems: REALMS[5].unlocksSystems, starIdlePointsEarned: 10,
      bestTowerWave: 54, imprintedSweepWave: 54, towerPeakWave: 54 };
    state.clones.slots[0].job = 'travel';
    const long = calculateOfflineProgress(state, 168 * 3600);
    const short = calculateOfflineProgress(state, 72 * 3600);
    expect(long.summary.starDustGained).toBeGreaterThanOrEqual(12);
    expect(long.summary.travelMemoirsGained).toBeGreaterThan(30);
    expect(long.summary.urgentDispatchSpawned).toBe(true);
    expect(long.nextState.clones?.notices).toHaveLength(8);
    expect(long.nextState.clones?.urgentNotice).toBeTruthy();
    expect(long.summary.spiritStonesGained).toBe(short.summary.spiritStonesGained);
    expect(long.summary.longevityChestsGained).toBeGreaterThan(short.summary.longevityChestsGained);
  });

  it('可破境时选定破境，后台战力足够时推过初见妖王，撞上界域时引导飞升', () => {
    const state = createInitialState(1000);
    const ready = calculateOfflineProgress({ ...state, qi: 150, bestTowerWave: 1 }, 600).summary;
    expect(ready.diagnosis.primaryAction.kind).toBe('breakthrough_ready');
    const strong = { ...sleepingState(), qi: 0, bestTowerWave: 4, imprintedSweepWave: 4, towerPeakWave: 4 };
    strong.towerAuto.enabled = true;
    const boss = calculateOfflineProgress(strong, 600).summary;
    expect(boss.towerAutoToWave).toBeGreaterThanOrEqual(5);

    const capped = calculateOfflineProgress({ ...strong, bestTowerWave: 100 }, 600).summary;
    expect(capped.towerAutoToWave).toBe(100);
    expect(capped.towerAutoBlockedWave).toBeNull();
    expect(capped.diagnosis.primaryAction).toMatchObject({ kind: 'tower_world_limit', targetSystem: 'prestige' });
    expect(capped.diagnosis.subline).toContain('凡间锁妖塔已登顶第 100 层');
    expect(capped.diagnosis.primaryAction.towerWave).toBeUndefined();
  });
});
