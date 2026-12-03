import { describe, expect, it } from 'vitest';
import { PILL_MAP } from '../data/pills';
import type { GameState } from '../types/game';
import { alchemyPlan } from './alchemyEngine';
import { evaluateCaveGrid } from './caveGrid';
import { createInitialState, decodeSave, encodeSave, parseSave, SAVE_KEY, SCHEMA_VERSION, serializeSave } from './saveEngine';

describe('V19 存档', () => {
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

  it('拒绝 V1 至 V18、未来版本及无法解析的 JSON', () => {
    expect(SCHEMA_VERSION).toBe(19);
    for (const schemaVersion of [...Array.from({ length: 18 }, (_, i) => i + 1), 20]) {
      expect(parseSave(JSON.stringify({ ...createInitialState(1000), schemaVersion }), 1000)).toBeNull();
    }
    expect(parseSave('{')).toBeNull();
  });
});
