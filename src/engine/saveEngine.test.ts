import { describe, expect, it } from 'vitest';
import v19 from '../../scripts/v8-01/fixtures/v19.json';
import { readGameBackup } from './historicalSave';
import { PILL_MAP } from '../data/pills';
import type { GameState } from '../types/game';
import { alchemyPlan } from './alchemyEngine';
import { evaluateCaveGrid } from './caveGrid';
import { IMMORTAL_REALM_INDEX } from '../data/realms';
import { returnToMortalRealm } from './ascensionEngine';
import { resetMortalLife } from './prestigeEngine';
import { swordDeckPermanentBonuses } from './swordDaoEngine';
import { createGrandInitialState, createInitialState, decodeSave, encodeSave, parseSave, SAVE_KEY, SCHEMA_VERSION, serializeSave } from './saveEngine';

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

it('旧主卷缺省剑意补空，往返去重并排除非法编号和关数', () => {
  const s = createInitialState(800);
  s.swordTrials = { exams:{}, tombCleared:0, tombBoons:[], thunderProof:false, nineThunderRelics:[] };
  expect(parseSave(serializeSave(s,800),800)?.swordTrials).toEqual(createInitialState(800).swordTrials);
  Object.assign(s.swordTrials,{ puzzlesCleared:[2,2,0,1.2,6,5], examinersCleared:[7,1,8,1], shallowBestStage:7, deepClearedCount:-1 });
  expect(parseSave(serializeSave(s,800),800)?.swordTrials).toMatchObject({
    puzzlesCleared:[2,5], examinersCleared:[7,1], shallowBestStage:0, deepClearedCount:0,
  });
});

it('以前世初始化的六百层新世继承永久剑意，不带走道证、借招或局号', () => {
  const s = createGrandInitialState(1000);
  Object.assign(s.swordTrials, {
    puzzlesCleared: [1, 3], examinersCleared: [1], shallowBestStage: 6, deepClearedCount: 2,
    tombCleared: 1, tombBoons: ['quick_skill'], exams: { gear_soul: { 1: 1 } }, lastDeepRun: 42,
  });
  const next = resetMortalLife(s, createGrandInitialState(2000, s), null, 0);
  expect(next.swordTrials).toEqual({
    ...createInitialState().swordTrials, puzzlesCleared: [1, 3], examinersCleared: [1],
    shallowBestStage: 6, deepClearedCount: 2,
  });
  expect(swordDeckPermanentBonuses(next)).toEqual(swordDeckPermanentBonuses(s));
  const base = createInitialState(2000, Math.random);
  const reborn = resetMortalLife(s, base, null, 0);
  const returned = returnToMortalRealm({ ...s, realmIndex: IMMORTAL_REALM_INDEX, ascensionCount: 1 }, base);
  expect(reborn.swordTrials).toEqual(next.swordTrials);
  expect(returned?.swordTrials).toEqual(next.swordTrials);
  expect(reborn.swordTrials.puzzlesCleared).not.toBe(s.swordTrials.puzzlesCleared);
  expect(parseSave(serializeSave(next, 2000), 2000)?.swordTrials).toEqual(next.swordTrials);
});

it('V19 冻结原文及备份码经实际导入路径补空剑意，首胜写回后再导入不丢失', () => {
  const raw = JSON.stringify(v19);
  for (const old of [raw, encodeSave(raw)]) {
    const imported = readGameBackup(old, v19.lastSavedAt)!;
    expect(imported.historical).toBe(true);
    expect(imported.state.swordTrials).toEqual(createInitialState().swordTrials);
    const progress = { puzzlesCleared: [1], shallowBestStage: 3, examinersCleared: [], deepClearedCount: 0 };
    Object.assign(imported.state.swordTrials, progress);
    const saved = serializeSave(imported.state, v19.lastSavedAt);
    expect(readGameBackup(encodeSave(saved), v19.lastSavedAt)?.state).toEqual(imported.state);
    expect(parseSave(saved, v19.lastSavedAt)?.swordTrials).toMatchObject(progress);
  }
});

describe('V21 五项玩家循环增量', () => {
  const state: GameState = { ...createGrandInitialState(100), starterGuardianPicked: true,
    worldBoss: { tickets: 2, crystals: 8, lastTicketAt: 100, lifeRebirthSeals: 1, shopPurchases: { rebirth_seal: 1 },
      records: { red_furnace_lord: { bestBarsBroken: 3, claimedBarMilestones: [1, 3], everSlain: true, lifeSlain: true, totalRaids: 2 } } },
    reincarnationArtifacts: { owned: { star_myriad_seal: 3 }, pendingChoices: ['spring_autumn_mirror'] },
    dailyRoutine: { dayKey: '2028-02-29', completedBeats: ['core_upgrade_push'], stagesPushedToday: 5, raidsDoneToday: 0 },
    daoMastery: { exp: { gear_soul: 120 }, naturalTier: { gear_soul: 1 } } };
  it('缺省不写入旧档，五项非空及显式 false 均能往返', () => {
    const old = JSON.parse(serializeSave(createInitialState(100)));
    expect(old.schemaVersion).toBe(21);
    const loaded = parseSave(serializeSave(state, 100), 100)!;
    for (const k of ['worldBoss', 'daoMastery', 'reincarnationArtifacts', 'dailyRoutine', 'starterGuardianPicked'] as const) {
      expect(old[k]).toBeUndefined();
      expect(loaded[k]).toEqual(state[k]);
    }
    expect(parseSave(serializeSave({ ...state, starterGuardianPicked: false }))?.starterGuardianPicked).toBe(false);
  });
  it.each([
    ['starterGuardianPicked', 1], ['worldBoss', null], ['worldBoss.tickets', 7], ['worldBoss.crystals', -1],
    ['worldBoss.lifeRebirthSeals', 4], ['worldBoss.lastTicketAt', 1.2], ['worldBoss.shopPurchases', { fake: 1 }],
    ['worldBoss.records', { fake: {} }], ['worldBoss.records.red_furnace_lord.bestBarsBroken', 31],
    ['worldBoss.records.red_furnace_lord.totalRaids', -1], ['worldBoss.records.red_furnace_lord.everSlain', false],
    ['worldBoss.records.red_furnace_lord.claimedBarMilestones', [1, 1]], ['worldBoss.records.red_furnace_lord.claimedBarMilestones', [2]],
    ['worldBoss.records.red_furnace_lord.claimedBarMilestones', [5]],
    ['worldBoss.records.red_furnace_lord.claimedBarMilestones', [1]], ['worldBoss.records.red_furnace_lord.totalRaids', 0],
    ['daoMastery.exp.gear_soul', 119], ['daoMastery.exp.gear_soul', -1], ['daoMastery.naturalTier', { gear_soul: 8 }],
    ['daoMastery.exp', { fake: 100 }], ['daoMastery.naturalTier', []], ['reincarnationArtifacts.owned', { fake: 5 }],
    ['reincarnationArtifacts.owned.star_myriad_seal', 6], ['reincarnationArtifacts.owned.star_myriad_seal', 0],
    ['reincarnationArtifacts.pendingChoices', ['world_bell', 'world_bell']], ['reincarnationArtifacts.pendingChoices', ['fake']],
    ['dailyRoutine.dayKey', '2026-02-29'], ['dailyRoutine.completedBeats', ['unknown']],
    ['dailyRoutine.completedBeats', ['star_dao_craft', 'star_dao_craft']], ['dailyRoutine.raidsDoneToday', 1.1],
    ['dailyRoutine.stagesPushedToday', -1], ['dailyRoutine', []],
  ] as const)('非法字段 %s 安全拒绝', (path, value) => {
    const data = JSON.parse(serializeSave(state, 100));
    const keys = path.split('.');
    const key = keys.pop()!;
    keys.reduce((obj, k) => obj[k], data)[key] = value;
    expect(parseSave(JSON.stringify(data))).toBeNull();
  });
});
