import { describe, expect, it } from 'vitest';
import { PILL_MAP } from '../data/pills';
import { IMMORTAL_REALM_INDEX, REALMS } from '../data/realms';
import { CAVE_LOOP } from '../test/lifeSimulation';
import { alchemyPlan, furnaceDanger } from './alchemyEngine';
import { buildCaveCell } from './caveBlueprint';
import { evaluateCaveGrid } from './caveGrid';
import { calculateOfflineProgress } from './offlineEngine';
import { placePocketCore, sealPocketCosmos } from './pocketCosmosEngine';
import { claimQuestReward, mainQuestView, rememberQuest } from './questEngine';
import { createInitialState, decodeSave, encodeSave, parseSave, resumeCultivation, SAVE_KEY, SCHEMA_VERSION, serializeSave } from './saveEngine';

describe('本地存档和迁移', () => {
  it('旧格式 Base64 兼容中文，未扣料的丹炉可按原进度续炼一次', () => {
    const initial = createInitialState();
    const legacy = {
      ...initial, schemaVersion: 1, screenShakeEnabled: undefined, lifeStartCodexCount: undefined, caveBlueprint: undefined,
      realmIndex: 4, herbs: { green_spirit_grass: 40 },
      alchemy: { ...initial.alchemy, batch: undefined, craftProgress: 95, furnaceInstability: 100, autoCraft: true },
    };
    const bytes = new TextEncoder().encode(JSON.stringify(legacy));
    const restored = decodeSave(btoa(String.fromCharCode(...bytes)));
    expect(restored).toMatchObject({
      schemaVersion: SCHEMA_VERSION, realmIndex: 4, screenShakeEnabled: true, caveBlueprint: null,
      herbs: { green_spirit_grass: 40 }, lifeStartCodexCount: 3,
      alchemy: { batch: null, autoCraft: true,
        legacyWarmup: { recipeId: 'qi_gathering_pill', progress: 95, instability: 100 } },
    });
    expect(restored?.logs[0].text).toContain('初入仙途');
    expect(restored?.herbs.green_spirit_grass).toBe(40);
    const planned = calculateOfflineProgress(restored!, 1, () => .99);
    expect(planned.summary.pillsCrafted.qi_gathering_pill).toBe(1);
    expect(planned.nextState.herbs?.green_spirit_grass).toBe(36);
    expect(planned.nextState.alchemy?.legacyWarmup).toBeUndefined();
    const laterBatch = planned.nextState.alchemy?.batch;
    expect(laterBatch?.elapsedSec).toBeLessThan(1);
    expect(laterBatch?.heatFloor).toBeUndefined();

    const paused = { ...restored!, alchemy: { ...restored!.alchemy, autoCraft: false } };
    const roundTrip = parseSave(serializeSave(paused, 5000), 5000)!;
    expect(roundTrip.alchemy).toEqual(paused.alchemy);
    expect(calculateOfflineProgress(roundTrip, 1).nextState.herbs?.green_spirit_grass).toBe(40);
  });

  it('旧档超额凝露、加速、临时超额神识与多轮待收灵田按原量恢复', () => {
    const initial = createInitialState(5000);
    initial.caveGrid[0][0] = { row: 0, col: 0, buildingId: 'herb_plot',
      farm: { herbId: 'green_spirit_grass', plantedAt: 3000, progressSec: 227 } };
    const data = { ...initial, schemaVersion: 1, realmIndex: 6, spirit: 3170, timeDew: 2392, timeWarpRemainingSec: 540 };
    const migrated = parseSave(JSON.stringify(data), 5000)!;
    expect(migrated).toMatchObject({ spirit: 3170, timeDew: 2392, timeWarpRemainingSec: 540, caveGrid: initial.caveGrid });
    expect(parseSave(serializeSave(migrated, 5000), 5000)).toEqual(migrated);
    const resumed = resumeCultivation(migrated, 6000);
    expect(resumed).toMatchObject({ timeDew: 2392, timeWarpRemainingSec: 539 });
    expect(resumed.spirit).toBeGreaterThan(3170);
    expect(resumed.herbs.green_spirit_grass).toBeGreaterThanOrEqual(initial.herbs.green_spirit_grass + 3);
  });

  it('读取旧版丹火并写回格式九时，药材、火候与在炉时间只结算一次', () => {
    const initial = createInitialState(5000);
    const migrated = parseSave(JSON.stringify({
      ...initial, schemaVersion: 1, realmIndex: 4, herbs: { green_spirit_grass: 2 },
      alchemy: { ...initial.alchemy, autoCraft: true, craftProgress: 55, furnaceInstability: 88 },
    }), 5000)!;
    const advancing = { ...migrated, ...calculateOfflineProgress(migrated, 1, () => .99).nextState };
    const roundTrip = parseSave(serializeSave(advancing, 6000), 6000)!;
    expect(roundTrip.herbs.green_spirit_grass).toBe(0);
    expect(roundTrip.alchemy.batch).toEqual(advancing.alchemy.batch);
    expect(roundTrip.alchemy.batch?.elapsedSec).toBeCloseTo(7.2 * .55 + 1);
    expect(furnaceDanger(roundTrip.alchemy.batch!)).toBeGreaterThanOrEqual(88);
    expect(calculateOfflineProgress(roundTrip, 4, () => .99).summary.pillsCrafted.qi_gathering_pill).toBe(1);
  });

  it('V1.5 传承单槽升级为列表，保留装备灵性、经脉、货币和种植进度', () => {
    const original = createInitialState(4000);
    original.ownedRelics.push('relic_cloud_sword');
    original.equippedRelics.push('relic_cloud_sword');
    original.relicSpiritExp.relic_cloud_sword = 123.45;
    original.unlockedMeridians.push('qi_1');
    original.caveGrid[1][2] = { row: 1, col: 2, buildingId: 'herb_plot',
      farm: { herbId: 'green_spirit_grass', plantedAt: 1000, progressSec: 19.4 } };
    const legacy = { ...original, realmIndex: 2, qi: 6400, spirit: 100, spiritStones: 333.2,
      schemaVersion: 2, inheritedRelicId: 'relic_cloud_sword', inheritedRelicIds: undefined,
      caveBlueprint: undefined, clones: undefined, sect: undefined, trials: undefined,
      relicInscriptions: undefined, refiningTrial: undefined, learnedRecipes: undefined };
    const restored = parseSave(JSON.stringify(legacy), 4000);
    expect(restored).toMatchObject({
      schemaVersion: SCHEMA_VERSION, inheritedRelicIds: ['relic_cloud_sword'], caveBlueprint: null,
      qi: legacy.qi, spirit: legacy.spirit, spiritStones: legacy.spiritStones, caveGrid: original.caveGrid,
      unlockedMeridians: original.unlockedMeridians, relicSpiritExp: original.relicSpiritExp,
      ownedRelics: original.ownedRelics, equippedRelics: ['relic_wooden_sword'], discoveredCodex: original.discoveredCodex,
    });
  });

  it('V2 格式 6 的化神备份原样保留所有既有字段，新增阵图默认留空', () => {
    const v2 = createInitialState(5000);
    Object.assign(v2, {
      realmIndex: 6, qi: 23_900_000, spirit: 2180, spiritStones: 4921.5, pillToxicity: 900, heartDemon: 240,
      activeTab: 'sect', unlockedSystems: REALMS[6].unlocksSystems, goldenCoreGrade: 3, bestTowerWave: 39,
      imprintedSweepWave: 36, daoFruits: 253, daoUpgrades: { dao_sword_mult: 3, dao_clone_slot: 1 },
      activeDestinyId: 'destiny_five_elements', soundEnabled: false, screenShakeEnabled: false,
    });
    v2.clones = { ...v2.clones, trips: 3, notices: [{ serial: 3, eventId: 'lot_jade' }], fragments: 7 };
    v2.clones.slots[0] = { job: 'travel', progressSec: 55.123, cycles: 3 };
    v2.sect = { ...v2.sect, name: '问鼎宗', faith: 990.42, serial: 1, controlledVeins: ['jade_spring'],
      disciples: [{ id: 1, job: 'guard', name: '陆承松', rank: 4, progressSec: 2.5, root: 'metal', trait: 'blade_bone' }],
      expedition: { veinId: 'ember_valley', discipleId: 1, remainingSec: 0, contested: true } };
    v2.relicInscriptions = { relic_wooden_sword: { id: 'piercing_etch', tierId: 'violet' } };
    v2.trials = { activeId: 'no_pills', completed: ['no_pills'] };
    v2.learnedRecipes = ['hidden_venom_pill'];
    v2.alchemy.selectedRecipeId = 'hidden_venom_pill';
    v2.alchemy.batch = { ...alchemyPlan(PILL_MAP.hidden_venom_pill, 'fierce', .03, evaluateCaveGrid(v2.caveGrid)), elapsedSec: 3.4 };
    const { caveBlueprint, ...fields } = v2;
    expect(caveBlueprint).toBeNull();
    const restored = parseSave(JSON.stringify({ ...fields, schemaVersion: 6 }), 5000);
    expect({ ...restored, mainQuest: {} }).toEqual({ ...v2, schemaVersion: SCHEMA_VERSION, towerPeakWave: v2.bestTowerWave, towerTokenWave: 35, spiritFires: ['lotus'],
      talentPoints: 12, talentPointsEarned: 12,
      sceneIntrosSeen: ['sect', 'meridian', 'combat', 'alchemy', 'clones', 'refining'] });
    expect(mainQuestView(restored!)).toMatchObject({ step: { id: 'void_refiner' } });
  });

  it('旧筑基档衔接到未做的本卷步骤，不补发已有实绩的奖励', () => {
    const initial = createInitialState(5000);
    const old = { ...initial, schemaVersion: 7, realmIndex: 2, spiritStones: 407, mainQuest: undefined, bestTowerWave: 12, imprintedSweepWave: 12 };
    old.caveGrid[0][0].buildingId = 'spirit_spring';
    old.caveGrid[0][1] = { row: 0, col: 1, buildingId: 'herb_plot',
      farm: { herbId: 'green_spirit_grass', progressSec: 42, plantedAt: 4000 } };
    const restored = parseSave(JSON.stringify(old), 5000)!;
    expect(restored.spiritStones).toBe(407);
    expect(restored.mainQuest).toMatchObject({
      meditate: 'archived', foundation: 'archived', first_generation: 'archived', plant_herb: 'archived',
      tower_ten: 'archived', imprint_ten: 'archived',
    });
    expect(claimQuestReward(restored, 'imprint_ten')).toBeNull();
    expect(mainQuestView(restored)).toMatchObject({ step: { id: 'inspect_sword' }, route: { system: 'gear' } });
    const inspected = { ...restored, mainQuest: rememberQuest(restored.mainQuest, 'inspect_sword') };
    const saved = { ...inspected, ...claimQuestReward(inspected, 'inspect_sword') };
    const reloaded = parseSave(serializeSave(saved, 5000), 5000)!;
    expect(reloaded.spiritStones).toBe(437);
    expect(reloaded.mainQuest.inspect_sword).toBe('claimed');
    expect(mainQuestView(reloaded)?.step.id).toBe('golden_core');
    expect(claimQuestReward(reloaded, 'inspect_sword')).toBeNull();
  });

  it('炼虚旧档直接收卷，当前格式仅接受已知的主线状态', () => {
    const initial = createInitialState(5000);
    const veteran = parseSave(JSON.stringify({ ...initial, realmIndex: 8, schemaVersion: 7 }), 5000)!;
    expect(mainQuestView(veteran)).toMatchObject({ step: { id: 'seal_pocket' } });
    expect(veteran.spiritStones).toBe(initial.spiritStones);
    const raw = JSON.stringify({ ...initial, mainQuest: { meditate: 'complete', tower_two: true, unknown: 'claimed' } });
    expect(parseSave(raw, 5000)?.mainQuest).toEqual({ meditate: 'complete' });
  });

  it('V8 炼虚旧档保留当世数值、灵田与在炉进度，前五卷一次接续', () => {
    const old = createInitialState(5000);
    Object.assign(old, { schemaVersion: 8, realmIndex: 8, unlockedSystems: REALMS[8].unlocksSystems,
      activeTab: 'cave', qi: 92_000_000, spirit: 5100, spiritStones: 50_500, bestTowerWave: 53, imprintedSweepWave: 50,
      mainQuest: { meditate: 'claimed', plant_herb: 'complete' }, activeDestinyId: 'destiny_pill_master' });
    old.caveGrid[1][1] = { row: 1, col: 1, buildingId: 'herb_plot',
      farm: { herbId: 'green_spirit_grass', plantedAt: 3000, progressSec: 42 } };
    old.alchemy.batch = { ...alchemyPlan(PILL_MAP.qi_gathering_pill, 'fierce', .03, evaluateCaveGrid(old.caveGrid), 1.5), elapsedSec: 2.75 };
    const upgraded = parseSave(JSON.stringify(old), 5000)!;
    expect(upgraded).toMatchObject({
      schemaVersion: SCHEMA_VERSION, realmIndex: 8, activeTab: 'cave', qi: old.qi, spirit: old.spirit, spiritStones: old.spiritStones,
      bestTowerWave: old.bestTowerWave, imprintedSweepWave: old.imprintedSweepWave, activeDestinyId: old.activeDestinyId,
      alchemy: old.alchemy, caveGrid: old.caveGrid,
      pocketCores: [], mainQuest: { meditate: 'claimed', plant_herb: 'claimed', void_refiner: 'archived' },
    });
    expect(upgraded.herbs.green_spirit_grass).toBe(old.herbs.green_spirit_grass + 3);
    expect(mainQuestView(upgraded)).toMatchObject({ step: { id: 'seal_pocket' } });
    expect(parseSave(serializeSave(upgraded, 5000), 5000)).toEqual(upgraded);
  });

  it('V8 炼虚在原洞府完成卷六首步，刷新后的洞天核与主线衔接一致', () => {
    const old = { ...createInitialState(5000), schemaVersion: 8, realmIndex: 8, bestTowerWave: 52 };
    for (const [row, col, id] of CAVE_LOOP) old.caveGrid[row][col] = buildCaveCell(row, col, id, 5000);
    const legacy = parseSave(JSON.stringify(old), 5000)!;
    const sealed = { ...legacy, ...sealPocketCosmos(legacy)! };
    const claimed = { ...sealed, ...claimQuestReward(sealed, 'seal_pocket')! };
    const stored = parseSave(serializeSave(claimed, 5000), 5000)!;
    expect(stored).toMatchObject({ realmIndex: 8, bestTowerWave: 52, mainQuest: { seal_pocket: 'claimed' }, pocketCores: sealed.pocketCores });
    expect(mainQuestView(stored)).toMatchObject({ step: { id: 'place_pocket' }, route: { anchor: 'pocket-place-1' } });
    const positioned = { ...stored, caveGrid: placePocketCore(stored, 1, 2, 2)! };
    expect(parseSave(serializeSave(positioned, 5000), 5000)?.caveGrid[2][2].pocketCoreId).toBe(1);
  });

  it('上界长期战绩、仙源、天赋和有效法则跨档恢复', () => {
    const immortal = { ...createInitialState(5000), realmIndex: IMMORTAL_REALM_INDEX, bestTowerWave: 12_051,
      imprintedSweepWave: 12_041, ascensionCount: 4, immortalSource: 222, abyssBestWave: 12_051,
      immortalTalents: { fourth_heaven: 1, immortal_vigor: 3 },
      learnedLaws: ['wall_word', 'double_pupil', 'mirror_imprint', 'sumeru_wheel'],
      equippedLaws: ['wall_word', 'double_pupil', 'mirror_imprint', 'sumeru_wheel'] };
    const stored = parseSave(serializeSave(immortal, 5000), 5000)!;
    expect(stored).toMatchObject({
      bestTowerWave: 12_051, imprintedSweepWave: 12_041, ascensionCount: 4, immortalSource: 222, abyssBestWave: 12_051,
      immortalTalents: immortal.immortalTalents, equippedLaws: immortal.equippedLaws, learnedLaws: immortal.learnedLaws,
    });
    expect(stored.discoveredCodex).toContain('codex_law_sumeru_wheel');
    expect(parseSave(serializeSave(stored, 5000), 5000)).toEqual(stored);
  });

  it.each(Array.from({ length: 15 }, (_, index) => index + 1))('版本 %i 使用原键名，并原样保留已有的当世进度', (schemaVersion) => {
    const initial = createInitialState(5000);
    const legacy = { ...initial, schemaVersion, realmIndex: 2, activeTab: 'cave', qi: 3128, spirit: 112.25, spiritStones: 553.2,
      bestTowerWave: 8, imprintedSweepWave: 6, caveGrid: initial.caveGrid, mainQuest: undefined, pocketCores: undefined };
    legacy.caveGrid[2][2] = {
      row: 2, col: 2, buildingId: 'herb_plot', farm: { herbId: 'corrosive_vine', plantedAt: 4500, progressSec: 41 },
    };
    const actual = parseSave(JSON.stringify(legacy), 5000);
    expect(SAVE_KEY).toBe('wendao_changsheng_save_v1');
    expect(actual).toMatchObject({
      schemaVersion: SCHEMA_VERSION, realmIndex: legacy.realmIndex, qi: legacy.qi, spirit: legacy.spirit, spiritStones: legacy.spiritStones,
      activeTab: legacy.activeTab, caveGrid: legacy.caveGrid, bestTowerWave: 8, imprintedSweepWave: 6, pocketCores: [],
    });
  });

  it('入塔偏好兼容没有该字段的 V9 档，V10 只恢复已解锁段首', () => {
    const state = { ...createInitialState(5000), bestTowerWave: 23, imprintedSweepWave: 20 };
    const v9 = { ...state, schemaVersion: 9, towerStartWave: undefined };
    expect(parseSave(JSON.stringify(v9), 5000)).toMatchObject({ towerStartWave: null, bestTowerWave: 23, imprintedSweepWave: 20 });
    for (const entry of [1, 6, 21]) {
      expect(parseSave(serializeSave({ ...state, towerStartWave: entry }, 5000), 5000)?.towerStartWave).toBe(entry);
    }
    for (const entry of [0, 3, 26, 6.5]) {
      expect(parseSave(serializeSave({ ...state, towerStartWave: entry }, 5000), 5000)?.towerStartWave).toBeNull();
    }
  });

  it('往返保留设置、装备、已投药炉与时间戳，剥离运行时动作', () => {
    const state = { ...createInitialState(), soundEnabled: false, screenShakeEnabled: false, realmIndex: 4 };
    const plan = alchemyPlan(PILL_MAP.qi_gathering_pill, 'fierce', .03, evaluateCaveGrid(state.caveGrid));
    state.alchemy.batch = { ...plan, elapsedSec: 3.4 };
    const raw = serializeSave({ ...state, runtimeAction: () => 1 } as typeof state & { runtimeAction: () => number }, state.lastSavedAt);
    expect(raw).not.toContain('runtimeAction');
    expect(decodeSave(encodeSave(raw))).toMatchObject({
      soundEnabled: false, screenShakeEnabled: false, alchemy: state.alchemy,
      equippedRelics: state.equippedRelics, lastSavedAt: state.lastSavedAt,
    });
  });

  it('坏结构、未来版本、非法资源值和畸形 Base64 拒绝加载', () => {
    const state = createInitialState();
    for (const data of [
      null, { realmIndex: 5 }, { ...state, schemaVersion: SCHEMA_VERSION + 1 }, { ...state, qi: -1 },
      { ...state, caveGrid: [[], [], [], [], []] }, { ...state, equippedRelics: 'relic_wooden_sword' },
    ]) expect(parseSave(JSON.stringify(data))).toBeNull();
    expect(decodeSave('无效存档')).toBeNull();
  });
});

describe('V17 存档兼容', () => {
  it.each(Array.from({ length: 16 }, (_, i) => i + 1))('读取格式 %i 并稳定转存', (schemaVersion) => {
    const old = {
      ...createInitialState(1000), schemaVersion, realmIndex: 6, qi: 15000, spirit: 390, spiritStones: 1800,
      ownedRelics: ['relic_wooden_sword', 'relic_cloud_sword'], equippedRelics: ['relic_wooden_sword', 'relic_cloud_sword'],
      relicStars: { relic_wooden_sword: 1, relic_cloud_sword: 3 },
      equippedBySlot: undefined, talentRanks: undefined, talentPointsEarned: 4, talentPoints: 2,
      unlockedTalents: ['path_breath', 'sword_pair'], mainQuest: { meditate: 'claimed' },
    };
    const result = parseSave(JSON.stringify(old), 1000)!;
    expect(result).toMatchObject({
      schemaVersion: 17, qi: 15000, spirit: 390, spiritStones: 1800,
      equippedBySlot: { weapon: 'relic_wooden_sword', natal: 'relic_cloud_sword' },
      ownedRelics: old.ownedRelics,
    });
    if (schemaVersion >= 8) expect(result.mainQuest.meditate).toBe('claimed');
    if (schemaVersion >= 14) expect(result.talentRanks).toEqual({ path_breath: 1, sword_pair: 1 });
    expect(parseSave(serializeSave(result, 1000), 1000)).toEqual(result);
  });
});
