import { describe, expect, it } from 'vitest';
import { PILL_MAP } from '../data/pills';
import type { GameState } from '../types/game';
import { alchemyPlan } from './alchemyEngine';
import { evaluateCaveGrid } from './caveGrid';
import { createInitialState, decodeSave, encodeSave, parseSave, SAVE_KEY, SCHEMA_VERSION, serializeSave } from './saveEngine';

describe('V21 存档', () => {
  it('原键名往返保留设置、装备、后台镇妖、已投药炉与时间戳', () => {
    const base = createInitialState(1000);
    const state: GameState = { ...base, soundEnabled: false, screenShakeEnabled: false, realmIndex: 4,
      towerAuto: { ...base.towerAuto, mode: 'farm', currentWave: 9, blockedBossWave: 10, progressSec: 18 },
      inheritedRelicIds: ['relic_wooden_sword'], inheritedStarCores: ['sword_core'], inheritedSpiritFire: 'moon',
      inheritedCurios: ['merchant_weights'], phantomRelicIds: ['relic_wooden_sword'],
      starterReplicaIds: ['tech_qingyun_sword'], discoveredSpiritFires: ['moon', 'thunder'],
      historicalRelics: ['relic_wooden_sword', 'relic_star_sail'], historicalTechniques: ['tech_qingyun_sword', 'tech_moon_guard'],
      relicStars: { relic_star_sail: 5 }, relicRefineLevels: { relic_star_sail: 7 }, techniqueRefineLevels: { tech_moon_guard: 2 },
      gacha: { ...base.gacha, upRelicId: 'relic_star_sail', upTechniqueId: 'tech_moon_guard', upMissTechnique: 1 },
      calamityLevel: 3, maxCalamityCleared: 2, clearedKarmaRealms: ['sword_abyss'], defeatedMasters: ['lu_qingsong'],
      lifeDefeatedMasters: ['lu_qingsong'], lifeGauntletWins: 1,
      lifeDoctrine: 'polymath', awakenedSingularities: ['meridian_innate'], activeSingularities: ['meridian_innate'],
      everAwakenedSingularities: ['meridian_innate', 'cave_world'], alchemyBrewCount: 13, marketTurnover: 8200,
    };
    const plan = alchemyPlan(PILL_MAP.qi_gathering_pill, 'fierce', .03, evaluateCaveGrid(state.caveGrid));
    state.alchemy.batch = { ...plan, elapsedSec: 3.4 };
    const session = { ...state, saveStatus: 'ready', runtimeAction: () => 1 };
    expect(SAVE_KEY).toBe('wendao_changsheng_save_v1');
    expect(parseSave(serializeSave(session, 1000), 1000)).toEqual(state);
  });

  it('读取时清除临时结算并钳制未来时间戳', () => {
    const { towerAuto, ...oldSave } = createInitialState(5000);
    const saved = { ...oldSave, refiningResult: { success: true } };
    expect(parseSave(JSON.stringify(saved), 3000)).toMatchObject({ lastSavedAt: 3000, refiningResult: null, towerAuto });
  });

  it('备份码往返保留中文', () => {
    const state = createInitialState(1000);
    expect(decodeSave(encodeSave(serializeSave(state, 1000)))).toEqual(state);
    expect(decodeSave('无效存档')).toBeNull();
  });

  it('拒绝 V1 至 V19、未来版本及无法解析的 JSON', () => {
    expect(SCHEMA_VERSION).toBe(21);
    for (const schemaVersion of [...Array.from({ length: 19 }, (_, i) => i + 1), 22]) {
      expect(parseSave(JSON.stringify({ ...createInitialState(1000), schemaVersion }), 1000)).toBeNull();
    }
    expect(parseSave('{')).toBeNull();
  });
});

it('V20 玉印、参悟、保底和星辉均完整往返', () => {
  const state = { ...createInitialState(1000), retreatIntent: 'alchemy' as const, leylineLevel: 8, swordVaultLevel: 6,
    bossInsightLevels: { 'tower:25': 2 }, bossBreakStacks: 3, sweepRelicPity: 43.5, sweepSerial: 96,
    starDust: 24, starDustLevel: 5, towerManualFirstClears: [5, 10, 15, 20, 25] };
  expect(parseSave(serializeSave(state, 1000), 1000)).toEqual(state);
});

it('V20/V21 缺少 RTS V5 字段时保留旧灵脉、用时与胜场，继续使用原存档键', () => {
  const state = createInitialState(8123);
  const oldProgress = { firstClearedVeins: ['jade_spring', 'broken_tide'], everVictories: 17,
    everClearedRoots: ['wood', 'metal'], bestClearSec: { jade_spring: 41.28, broken_tide: 162 } };
  const sect = { ...state.sect, name: '旧山门', controlledVeins: ['jade_spring', 'broken_tide'], faith: 3201 };
  for (const schemaVersion of [20, 21]) {
    const upgraded = parseSave(JSON.stringify({ ...state, schemaVersion, sect, sectRts: oldProgress }), 8123)!;
    expect(upgraded.sect).toEqual(sect);
    expect(upgraded.sectRts).toEqual({ ...oldProgress, clearedRivalStages: [], clearedRivalSects: [], clearedDrills: [], maxUpsetGap: 0 });
    expect(parseSave(serializeSave(upgraded, 8123), 8123)).toEqual(upgraded);
  }
});

it('RTS V5 新战绩跨刷新完整往返并拒绝非法范围和悬空 ID', () => {
  const state = createInitialState(8123);
  state.sectRts = { ...state.sectRts, clearedRivalStages: ['chixiao_1', 'chixiao_2', 'chixiao_3'], clearedRivalSects: ['chixiao'],
    clearedDrills: ['drill_flank'], maxUpsetGap: 6, bestClearSec: { drill_flank: 4.7 } };
  expect(parseSave(serializeSave(state, 8123), 8123)?.sectRts).toEqual(state.sectRts);
  for (const invalid of [
    { clearedRivalStages: ['taixuan_4'] }, { clearedRivalSects: 'chixiao' }, { clearedDrills: ['drill_flank', 'drill_flank'] },
    { maxUpsetGap: -1 }, { maxUpsetGap: 8 }, { maxUpsetGap: 1.5 }, { maxUpsetGap: null },
  ]) expect(parseSave(JSON.stringify({ ...state, sectRts: { ...state.sectRts, ...invalid } }), 8123)).toBeNull();
});
