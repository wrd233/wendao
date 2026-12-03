import { afterEach, describe, expect, it, vi } from 'vitest';
import { REALMS } from '../data/realms';
import { FIRE_MODES } from '../data/pills';
import { useGameStore } from '../store/useGameStore';
import { createCombatTestEnvironment } from '../test/combatHarness';
import { inkSynth } from '../audio/inkSynth';
import { evaluateGameCave } from './caveGrid';
import { computeDerivedStats } from './modifierEngine';
import { calculateOfflineProgress, offlineEfficiencyCap } from './offlineEngine';
import { advanceTowerAuto } from './towerAutoEngine';
import { createInitialState, parseSave, serializeSave } from './saveEngine';
import { nextTowerMilestone, towerBenefits, towerChronicleCount, towerChronicleWave,
  towerMilestoneAt, towerPressure, towerTreasurePayout } from './towerProgress';

afterEach(() => {
  useGameStore.setState(useGameStore.getInitialState(), true);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  inkSynth.enabled = true;
});

describe('镇妖碑', () => {
  it('前百层每十层一座，深渊每十五层发放道韵与仙源并立图鉴', () => {
    for (const wave of [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 115, 130, 145]) {
      expect(towerMilestoneAt(wave)?.wave).toBe(wave);
    }
    for (const wave of [0, 4, 19, 65, 101, 116, 130.1]) expect(towerMilestoneAt(wave)).toBeUndefined();
    expect(nextTowerMilestone(100)?.wave).toBe(115);
    expect(towerChronicleCount(130)).toBe(8);
    expect(Array.from({ length: 8 }, (_, index) => towerChronicleWave(index))).toEqual([50, 60, 70, 80, 90, 100, 115, 130]);
    expect(towerTreasurePayout(100, 130, true)).toMatchObject({ through: 130, essence: 1800, source: 48, count: 2 });
    expect(towerTreasurePayout(100, 115, false)).toMatchObject({ essence: 900, source: 0 });
    expect(towerTreasurePayout(130, 130, true)).toBeNull();
    expect(towerTreasurePayout(60, 999_990, true)?.count).toBeGreaterThan(60_000);
  });

  it('妖王首杀、撤退重打和兵解只发一次，首杀未清场可恢复', () => {
    const { storage } = createCombatTestEnvironment();
    useGameStore.setState({ ...createInitialState(), bestTowerWave: 9, realmIndex: 5 });
    const get = useGameStore.getState;
    get().recordTowerBossDefeat(20);
    expect(get().towerRewardWave).toBe(0);
    get().recordTowerBossDefeat(10);
    expect(get()).toMatchObject({ bestTowerWave: 9, towerRewardWave: 10, spiritStones: 785, timeDew: 8 });
    expect(towerBenefits(get()).mutChance).toBe(.1);
    expect(parseSave([...storage.values()][0])?.towerRewardWave).toBe(10);
    get().recordTowerBossDefeat(10);
    expect(get().spiritStones).toBe(785);
    get().recordCombatProgress(10, { spiritStones: 0, herbs: {}, newCodexIds: [] });
    get().chooseTowerStart(11);
    expect(get().towerStartWave).toBe(11);
    get().performReincarnation();
    expect(get()).toMatchObject({ bestTowerWave: 0, towerPeakWave: 10, towerRewardWave: 10, towerStartWave: null });
    const before = get().spiritStones;
    get().claimLegacyTowerTreasures();
    expect(get().spiritStones).toBe(before);
  });

  it('秘宝补领跨存档只结算一次', () => {
    createCombatTestEnvironment();
    useGameStore.setState({ ...createInitialState(), bestTowerWave: 23, towerPeakWave: 23,
      imprintedSweepWave: 20, spiritStones: 901.5, timeDew: 22 });
    const get = useGameStore.getState;
    get().claimLegacyTowerTreasures();
    const payout = towerTreasurePayout(0, 23, false)!;
    expect(get()).toMatchObject({ towerRewardWave: 20, spiritStones: 901.5 + payout.stones, timeDew: 22 + payout.dew });
    useGameStore.setState(parseSave(serializeSave(get()))!);
    get().claimLegacyTowerTreasures();
    expect(get().spiritStones).toBe(901.5 + payout.stones);
  });
});

describe('镇妖威压与永久产出', () => {
  it('每层递增，高层斜率平滑衰减，超深塔层的离线乘数保持有界', () => {
    for (const metric of ['qi', 'spirit', 'farm', 'offline'] as const) {
      expect(towerPressure(0)[metric]).toBe(1);
      expect(towerPressure(24)[metric]).toBeGreaterThan(towerPressure(23)[metric]);
      expect(towerPressure(500)[metric]).toBeGreaterThan(towerPressure(499)[metric]);
      expect(towerPressure(500)[metric] - towerPressure(499)[metric])
        .toBeLessThan(towerPressure(24)[metric] - towerPressure(23)[metric]);
      const slope = towerPressure(50.01)[metric] - towerPressure(50)[metric];
      expect(slope).toBeCloseTo(towerPressure(50)[metric] - towerPressure(49.99)[metric], 7);
      expect(towerPressure(Number.MAX_SAFE_INTEGER)[metric]).toBeLessThan(1.5);
    }
  });

  it('提升真实吐纳、神识、种植、温养与离线扫荡，满效时长额外延长两小时', () => {
    const state = { ...createInitialState(), realmIndex: 4, qi: 0, spirit: 0, imprintedSweepWave: 4,
      unlockedSystems: REALMS[4].unlocksSystems };
    state.caveGrid[0][0].buildingId = 'sword_pool';
    state.caveGrid[1][1] = { row: 1, col: 1, buildingId: 'herb_plot',
      farm: { herbId: 'green_spirit_grass', plantedAt: 0, progressSec: 0 } };
    const base = { ...state, bestTowerWave: 4 };
    const veteran = { ...state, bestTowerWave: 4, towerPeakWave: 51, towerRewardWave: 50 };
    const stats = computeDerivedStats(veteran);
    const original = computeDerivedStats(base);
    expect(stats.qiPerSec).toBeGreaterThan(original.qiPerSec);
    expect(stats.spiritPerSec).toBeGreaterThan(original.spiritPerSec);
    expect(stats.herbGrowthSpeed).toBeGreaterThan(original.herbGrowthSpeed);
    expect(stats.furnaceSpeed).toBe(1.15);
    expect(offlineEfficiencyCap(veteran) - offlineEfficiencyCap(base)).toBe(7200);
    const before = calculateOfflineProgress(base, 960, () => .99).summary;
    const after = calculateOfflineProgress(veteran, 960, () => .99).summary;
    expect(after.sweepRuns).toBe(before.sweepRuns);
    expect(after.spiritStonesGained).toBeGreaterThan(before.spiritStonesGained);
    expect(after.qiGained).toBeGreaterThan(before.qiGained);
    expect(calculateOfflineProgress(veteran, 30, () => .99).summary.spiritGained)
      .toBeGreaterThan(calculateOfflineProgress(base, 30, () => .99).summary.spiritGained);
    expect(after.herbsHarvested.green_spirit_grass).toBeGreaterThanOrEqual(before.herbsHarvested.green_spirit_grass);
    expect(after.relicGrowth[0].exp).toBeGreaterThan(before.relicGrowth[0].exp * 1.15);

    createCombatTestEnvironment();
    useGameStore.setState(veteran);
    const get = useGameStore.getState;
    get().craftPillNow();
    expect(get().alchemy.batch?.durationSec).toBeCloseTo(FIRE_MODES.gentle.seconds / 1.15);
    const cave = evaluateGameCave(get());
    get().tick(1);
    expect(get().relicSpiritExp.relic_wooden_sword).toBeCloseTo(cave.relicExpPerSec * 1.15);
    expect(get().caveGrid[1][1].farm?.progressSec).toBeCloseTo(stats.herbGrowthSpeed * cave.cells[1][1].efficiencyMult);
  });
});

it('后台遇到妖王回退一层，三轮巡塔只结算普通素材', () => {
  const state = { ...createInitialState(), bestTowerWave: 4, unlockedSystems: REALMS[0].unlocksSystems };
  const weak = { ...computeDerivedStats(state), swordDamage: 1 };
  const result = advanceTowerAuto(state, 12 + 45, weak);
  expect(result).toMatchObject({
    towerAuto: { mode: 'farm', currentWave: 4, blockedBossWave: 5, progressSec: 0 },
    spiritStones: state.spiritStones + 54, relicEssence: state.relicEssence + 9,
    herbs: { green_spirit_grass: (state.herbs.green_spirit_grass ?? 0) + 1 },
  });
  expect(Object.keys(result).sort()).toEqual(['discoveredCodex', 'herbs', 'relicEssence', 'spiritStones', 'towerAuto']);
});
