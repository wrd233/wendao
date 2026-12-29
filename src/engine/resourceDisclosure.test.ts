import { describe, expect, it } from 'vitest';
import { REALMS } from '../data/realms';
import { createGrandInitialState, createInitialState, parseSave, serializeSave } from './saveEngine';
import { advanceLivingTower, advanceTowerAuto, towerAutoRates } from './towerAutoEngine';
import { computeDerivedStats } from './modifierEngine';
import { dispatchSuppression, suppressionYield } from './towerSuppression';
import { calculateOfflineProgress, redeemLongevityChests } from './offlineEngine';
import { createStarterCaveGrid, evaluateGameCave } from './caveGrid';
import { caveEfficiencyProfile } from './farmEngine';
import { gateLoot, convertBlockedLootToStones, isResourceSinkUnlocked, readResourceEfficiency, towerEssenceDropUnlocked, towerHerbDropUnlocked } from './resourceDisclosure';

const at = (realmIndex = 0) => ({ ...createInitialState(123), realmIndex, unlockedSystems: REALMS[realmIndex].unlocksSystems });
describe('V8-40A 渐进经济', () => {
  it('实际层、境界和提前开放互相独立，既有库存不被没收', () => {
    const s = at();
    expect(s.herbs).toEqual({});
    expect(s.discoveredCodex).not.toContain('codex_herb_green');
    for (const id of ['qi', 'spirit', 'timeDew', 'spiritStones'] as const) expect(isResourceSinkUnlocked(s, id)).toBe(true);
    for (const [id, realm] of [['herb', 2], ['relicEssence', 2], ['immortalSeekTokens', 3],
      ['reforgeStones', 3], ['talentPoints', 5], ['daoEssence', 8]] as const) {
      expect(isResourceSinkUnlocked(at(realm - 1), id)).toBe(false);
      expect(isResourceSinkUnlocked({ ...s, realmIndex: realm }, id)).toBe(true);
    }
    expect(isResourceSinkUnlocked(at(10), 'immortalSource')).toBe(false);
    expect(isResourceSinkUnlocked({ ...s, ascensionCount: 1 }, 'immortalSource')).toBe(true);
    expect(towerHerbDropUnlocked(at(3), 24)).toBe(false);
    expect(towerHerbDropUnlocked(s, 25)).toBe(true);
    expect(towerHerbDropUnlocked({ ...s, unlockedSystems: ['alchemy'] }, 1)).toBe(true);
    expect(towerEssenceDropUnlocked(s, 9)).toBe(false);
    expect(towerEssenceDropUnlocked(s, 10)).toBe(true);
    expect(towerEssenceDropUnlocked({ ...s, relicEssence: 1 }, 1)).toBe(true);
  });
  it('巡守折价保留小数，分段、整段、定向镇守均无提前入库', () => {
    const s = { ...at(), bestTowerWave: 5 };
    s.towerAuto.currentWave = 5;
    const stats = computeDerivedStats(s);
    const rates = towerAutoRates(s);
    expect(rates).toMatchObject({ herbs: 0, essence: 0 });
    const run = (n: number, state = s) => ({ ...state, ...advanceTowerAuto(state, n, stats, 0, false, true) });
    const whole = run(3600);
    const split = run(3571, run(29));
    expect(whole.spiritStones).toBe(s.spiritStones + Math.floor(3600 * rates.stones));
    expect(split.spiritStones).toBe(whole.spiritStones);
    expect(whole.herbs).toEqual({});
    const patrol = advanceLivingTower({ ...s, towerInk: dispatchSuppression(s, 5)! }, 300, stats, 0, false, true);
    expect(patrol.herbs).toBeUndefined();
    expect(patrol.spiritStones).toBeGreaterThan(run(300).spiritStones);
    expect(patrol.discoveredCodex).toBeUndefined();
  });
  it.each([15, 25, 50])('镇守第 %i 层独立判断灵草和道韵，不重复折价', floor => {
    const s = { ...at(2), bestTowerWave: floor };
    s.towerAuto.enabled = false;
    s.towerInk = dispatchSuppression(s, floor)!;
    const route = suppressionYield(floor);
    const { nextState, summary } = calculateOfflineProgress(s, route.seconds);
    const herb = floor >= 25 ? { [route.material]: 1 } : {};
    expect(summary.herbsHarvested).toEqual(herb);
    expect({ ...s, ...nextState }.herbs).toEqual(herb);
    expect(summary.daoEssenceGained).toBe(floor >= 50 ? route.dao : 0);
    expect(summary.spiritStonesGained).toBe(route.stone +
      (floor < 25 ? convertBlockedLootToStones('herb', 1, floor) : 0) +
      (floor < 50 ? convertBlockedLootToStones('daoEssence', route.dao, floor) : 0));
  });
  it('旧档岁华匣按开箱时系统结算三次偏器魄，不能重领', () => {
    const s = parseSave(serializeSave({ ...at(), longevityChests: { 0: 3 } }))!;
    const opened = redeemLongevityChests(s, true, 'essence')!;
    expect(opened.rewards).toMatchObject({ count: 3, relicEssence: 0, reforgeStones: 0, immortalSeekTokens: 0, mutatedHerbs: {} });
    expect(opened.rewards.spiritStones).toBe(3 * (160 - 96 + 12 + 88 + 80) + 120);
    expect(opened.nextState.discoveredCodex).toEqual(s.discoveredCodex);
    expect(redeemLongevityChests({ ...s, ...opened.nextState })).toBeNull();
    const late = redeemLongevityChests({ ...at(3), longevityChests: s.longevityChests }, true, 'essence')!;
    expect(late.rewards).toMatchObject({ relicEssence: 3, reforgeStones: 1, immortalSeekTokens: 3, mutatedHerbs: { jade_dew_orchid: 3 } });
  });
  it('扫荡保底和定向采药折算计入同一份离线账', () => {
    const s = { ...at(), bestTowerWave: 1, imprintedSweepWave: 1, sweepSerial: 5, sweepRelicPity: 99.9 };
    s.towerAuto.enabled = false;
    const { summary, nextState } = calculateOfflineProgress(s, 240);
    expect(summary.herbsHarvested).toEqual({});
    expect(summary.spiritStonesBreakdown.sweep).toBeGreaterThanOrEqual(20 * 80 + 120 + convertBlockedLootToStones('herb', 1, 1));
    expect(summary.spiritStonesGained).toBe(summary.spiritStonesBreakdown.sweep);
    expect(nextState).toMatchObject({ reforgeStones: 0, relicEssence: 0, immortalSeekTokens: 0 });
  });
  it('速率复用真实聚灵和巡守，下一因子最多一条，留养不计入产速', () => {
    const s = at(2);
    s.caveGrid = createStarterCaveGrid(5, 123);
    const herb = readResourceEfficiency(s, 'herb');
    const farm = caveEfficiencyProfile(s, evaluateGameCave(s));
    expect(herb.ratePerSec).toBe(farm.herbsPerSec);
    expect(herb.ratePerSec).toBeGreaterThan(0);
    expect(farm.herbGrowthMultiplier).toBeGreaterThan(1);
    expect(herb.factors.find(f => !f.active)?.multiplier).toBe(3);
    for (const cell of s.caveGrid.flat()) if (cell.farm) cell.farm.keptSec = 0;
    expect(readResourceEfficiency(s, 'herb').ratePerSec).toBe(0);
    const qi = readResourceEfficiency(s, 'qi');
    expect(qi.ratePerSec).toBeCloseTo(computeDerivedStats(s).qiPerSec);
    expect(qi.factors.length).toBeLessThanOrEqual(4);
    expect(qi.factors.filter(f => !f.active)).toHaveLength(1);
    expect(qi.factors.map(f => f.multiplier)).toEqual(qi.factors.map(f => f.multiplier).sort((a,b) => b-a));
    const t = { ...at(), bestTowerWave: 4 };
    t.towerAuto.currentWave = 4;
    expect(readResourceEfficiency(t, 'spiritStones').ratePerSec).toBe(towerAutoRates(t).stones);
    expect(readResourceEfficiency(t, 'relicEssence').ratePerSec).toBe(0);
  });
});

it('仙坊前已领首礼的首破脉冲仅保留五分之一令，折价守恒且不折礼盒', () => {
  const s = { ...createGrandInitialState(7), realmIndex: 1, bestTowerWave: 15, starterGuardianPicked: true };
  expect(gateLoot(s, { token: 10 }, 15)).toMatchObject({ token: 2, stones: 8 * 88 });
  expect(gateLoot(s, { token: 5 }, 20)).toMatchObject({ token: 1, stones: 4 * 88 });
  expect(gateLoot(s, { token: 10 })).toMatchObject({ token: 10, stones: 0 });
  expect(gateLoot(s, { token: 5 }, 100)).toMatchObject({ token: 5, stones: 0 });
  expect(gateLoot({ ...s, starterGuardianPicked: false }, { token: 10 }, 15)).toMatchObject({ token: 0, stones: 880 });
  expect(gateLoot({ ...s, realmIndex: 3 }, { token: 5 }, 95)).toMatchObject({ token: 5, stones: 0 });
  expect(readResourceEfficiency(s, 'immortalSeekTokens').ratePerSec).toBeCloseTo(2 / 7200, 9);
  expect(readResourceEfficiency(s, 'immortalSeekTokens').primarySinkSystem).toBe('talents');
});
