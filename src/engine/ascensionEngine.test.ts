import { describe, expect, it } from 'vitest';
import { ASCENSION_CODEX_ID, ASCENSION_RITE, IMMORTAL_TALENTS } from '../data/ascension';
import { CLONE_JOBS, MAX_JOURNEY_NOTICES } from '../data/clones';
import { HERB_MAP, towerHerbs } from '../data/herbs';
import { IMMORTAL_REALM_INDEX, MAHAYANA_REALM_INDEX, REALMS } from '../data/realms';
import type { GameState } from '../types/game';
import { advanceAscension, buyImmortalTalent, completeAscension, guardAscension, abyssRewardBand, recordAbyssProgress,
  returnToMortalRealm, rollUpperRelic, startAscension } from './ascensionEngine';
import { advanceClones } from './cloneEngine';
import { restoreCaveBlueprint } from './caveBlueprint';
import { canPlantHerb, rollFarmMutations } from './farmEngine';
import { computeDerivedStats } from './modifierEngine';
import { calculateOfflineProgress } from './offlineEngine';
import { canReincarnate } from './prestigeEngine';
import { createInitialState, parseSave, SCHEMA_VERSION, serializeSave } from './saveEngine';

function prepared(): GameState {
  const base = createInitialState(1000);
  const realm = REALMS[MAHAYANA_REALM_INDEX];
  return {
    ...base, realmIndex: realm.index, realmSubStage: 2, ascensionMirrorCleared: true, unlockedSystems: realm.unlocksSystems, qi: realm.qiCap, spirit: 16_000,
    spiritStones: 310_000, bestTowerWave: 64, towerPeakWave: 67, towerRewardWave: 60, towerStartWave: 61,
    imprintedSweepWave: 60, daoFruits: 120, sceneIntrosSeen: ['meridian', 'laws', 'prestige'],
    mainQuest: { meditate: 'claimed', weave_law: 'claimed' },
    learnedLaws: ['inverted_elements', 'double_pupil'], equippedLaws: ['inverted_elements', 'double_pupil'],
    pocketCores: [{ id: 2, generation: 3, qiPerSec: 850, spiritPerSec: 44, relicExpPerSec: .6 }],
    epochInheritance: { kind: 'core', id: 2 },
    trials: { activeId: 'no_pills', completed: ['no_pills'] },
  };
}

function withstandNineStrikes(beginning: GameState, resumeFirstStrike = false) {
  let state = { ...beginning, ascensionTrial: startAscension(beginning) };
  expect(state.ascensionTrial).toBeTruthy();
  for (let strike = 0; strike < ASCENSION_RITE.lightning.length; strike++) {
    const current = state.ascensionTrial!;
    const wait = advanceAscension(current, current.strikeTimeLeft - .4);
    state = { ...state, ascensionTrial: wait.trial };
    const guard = guardAscension(state, strike === 0 ? 'law' : 'spirit');
    expect(guard).not.toBeNull();
    state = { ...state, ...guard };
    if (strike === 0 && resumeFirstStrike) {
      const restored = parseSave(serializeSave(state, 1000), 1000)!;
      expect(restored.ascensionTrial).toEqual(state.ascensionTrial);
      expect(restored.spirit).toBe(state.spirit);
      expect(guardAscension(restored, 'relic')).toBeNull();
      state = restored;
    }
    const hit = advanceAscension(state.ascensionTrial!, .4);
    if (hit.outcome === 'success') return completeAscension(state, hit.trial, createInitialState(1000))!;
    expect(hit.outcome).toBe('struck');
    state.ascensionTrial = hit.trial;
  }
  throw new Error('第九雷未能结算飞升');
}

describe('九霄飞升与纪元', () => {
  it('V9 在途九霄仙劫、已布护法、洞天及塔层无损升级', () => {
    const old = prepared();
    const ready = startAscension(old)!;
    const wait = advanceAscension(ready, ready.strikeTimeLeft - .35).trial;
    const guarded = guardAscension({ ...old, ascensionTrial: wait }, 'law')!;
    const raw = JSON.stringify({ ...old, ...guarded, schemaVersion: 9, towerStartWave: undefined,
      towerPeakWave: undefined, towerRewardWave: undefined, sceneIntrosSeen: undefined });
    const upgraded = parseSave(raw, 1000)!;
    expect(upgraded).toMatchObject({
      schemaVersion: SCHEMA_VERSION, bestTowerWave: old.bestTowerWave, imprintedSweepWave: old.imprintedSweepWave,
      towerPeakWave: old.bestTowerWave, towerRewardWave: 0,
      daoFruits: old.daoFruits, spiritStones: old.spiritStones, spirit: guarded.spirit,
      pocketCores: old.pocketCores, epochInheritance: old.epochInheritance,
      learnedLaws: old.learnedLaws, equippedLaws: old.equippedLaws, ascensionTrial: guarded.ascensionTrial,
    });
    expect(advanceAscension(upgraded.ascensionTrial!, wait.strikeTimeLeft).outcome).toBe('struck');
  });

  it('真实守过九雷可飞升，护法跨存档，重开当世并只带所选洞天雏形', () => {
    const state = withstandNineStrikes(prepared(), true);
    expect(state).toMatchObject({
      realmIndex: IMMORTAL_REALM_INDEX, ascensionCount: 1, daoFruits: 120,
      learnedLaws: ['inverted_elements', 'double_pupil'], trials: { activeId: null, completed: ['no_pills'] },
      bestTowerWave: 60, imprintedSweepWave: 60, ascensionTrial: null,
      towerPeakWave: 67, towerRewardWave: 60, towerStartWave: null, sceneIntrosSeen: ['meridian', 'laws', 'prestige'],
      mainQuest: { meditate: 'claimed', weave_law: 'claimed' },
    });
    expect(state.immortalSource).toBeGreaterThan(30);
    expect(state.pocketCores).toHaveLength(1);
    expect(state.pocketCores[0]).toMatchObject({ id: 2, generation: 1 });
    expect(state.pocketCores[0].qiPerSec).toBeLessThan(850);
    expect(state.caveGrid.flat().every((cell) => !cell.buildingId)).toBe(true);
    expect(state.discoveredCodex).toContain(ASCENSION_CODEX_ID);
  });

  it('门槛不足与在途仪式无法发起，空手承雷失败且不能提前领仙源', () => {
    const state = prepared();
    for (const missing of [
      { realmIndex: 9 }, { qi: 2_199_999_999 }, { spirit: 14_199 }, { bestTowerWave: 59 }, { pocketCores: [] },
      { equippedLaws: ['inverted_elements', 'inverted_elements'] }, { spiritStones: 149_999 },
      { pendingDestinyChoices: ['destiny_sword_fetus'] }, { ascensionMirrorCleared: false },
    ]) expect(startAscension({ ...state, ...missing })).toBeNull();
    let trial = startAscension(state)!;
    const battling = { ...state, ascensionTrial: trial };
    expect(startAscension(battling)).toBeNull();
    expect(guardAscension(battling, 'law')).toBeNull();
    expect(completeAscension(battling, trial, createInitialState())).toBeNull();
    for (let strike = 0; strike < 7; strike++) trial = advanceAscension(trial, trial.strikeTimeLeft).trial;
    expect(trial.hp).toBe(0);
    expect(completeAscension(battling, trial, createInitialState())).toBeNull();
  });

  it('淬铭仙宝排他传承，重入凡尘再飞升只增加一次新纪元', () => {
    const first = withstandNineStrikes({
      ...prepared(), epochInheritance: { kind: 'relic', id: 'relic_thunder_box' },
      ownedRelics: ['relic_wooden_sword', 'relic_thunder_box', 'relic_venom_gourd'],
      relicSpiritExp: { relic_thunder_box: 921 },
      relicInscriptions: { relic_thunder_box: { id: 'storm_etch', tierId: 'violet' } },
    });
    expect(first.ownedRelics).toEqual(['relic_wooden_sword', 'relic_thunder_box']);
    expect(first.relicSpiritExp.relic_thunder_box).toBe(921);
    expect(first.relicInscriptions).toEqual({ relic_thunder_box: { id: 'storm_etch', tierId: 'violet' } });
    expect(first.pocketCores).toEqual([]);
    const talent = buyImmortalTalent(first, 'mortal_tide')!;
    expect(returnToMortalRealm(first, createInitialState())).toBeNull();
    const mortal = returnToMortalRealm({ ...first, ...talent, ascensionResult: null }, createInitialState(1000))!;
    expect(mortal).toMatchObject({ realmIndex: 0, bestTowerWave: 0, towerPeakWave: 67, towerRewardWave: 60, ascensionCount: 1, ...talent });
    expect(mortal.equippedLaws).toEqual([]);
    const ready = prepared();
    const next = withstandNineStrikes({
      ...mortal, realmIndex: ready.realmIndex, realmSubStage: ready.realmSubStage, ascensionMirrorCleared: ready.ascensionMirrorCleared, unlockedSystems: ready.unlockedSystems, qi: ready.qi,
      spirit: ready.spirit, spiritStones: ready.spiritStones, bestTowerWave: ready.bestTowerWave,
      equippedLaws: ready.equippedLaws, pocketCores: ready.pocketCores,
    });
    expect(next.ascensionCount).toBe(2);
    expect(next.immortalSource).toBeGreaterThan(mortal.immortalSource);
    expect(next.immortalTalents).toEqual({ mortal_tide: 1 });
    expect(next.discoveredCodex.filter((id) => id === ASCENSION_CODEX_ID)).toHaveLength(1);
    expect(completeAscension(next, startAscension(ready)!, createInitialState())).toBeNull();
  });

  it('仙源天赋、深渊首破和长线仙阶各自从同一份单次记录结算', () => {
    const cleared = withstandNineStrikes(prepared());
    expect(IMMORTAL_TALENTS).toHaveLength(8);
    expect(buyImmortalTalent(prepared(), 'primordial_memory')).toBeNull();
    expect(buyImmortalTalent({ ...cleared, immortalSource: 13 }, 'primordial_memory')).toBeNull();
    const purchase = buyImmortalTalent(cleared, 'primordial_memory')!;
    expect(purchase.immortalSource).toBe(cleared.immortalSource - 14);
    expect(buyImmortalTalent({ ...cleared, ...purchase }, 'primordial_memory')).toBeNull();
    const first = recordAbyssProgress(cleared, 61);
    expect(first).toEqual({ abyssBestWave: 61, immortalSource: cleared.immortalSource + 3 });
    const next = { ...cleared, ...recordAbyssProgress({ ...cleared, ...first }, 75) };
    expect(abyssRewardBand(next)).toBe(2);
    expect(next.immortalSource - first.immortalSource).toBe(8);
    expect(recordAbyssProgress(next, 74)).toEqual({ abyssBestWave: 75, immortalSource: next.immortalSource });
    expect(abyssRewardBand(recordAbyssProgress(next, 10_500))).toBeGreaterThan(600);
  });

  it('重入下界后的常驻天赋实际加快吐纳、自动冲穴和复阵', () => {
    const first = withstandNineStrikes(prepared());
    expect(canReincarnate(first)).toBe(false);
    const origin = returnToMortalRealm({
      ...first, ascensionResult: null, immortalTalents: { primordial_memory: 1, everlasting_chart: 1, mortal_tide: 1 },
      caveBlueprint: [['spirit_spring', ...Array.from({ length: 4 }, () => null)], ...Array.from({ length: 4 }, () => Array(5).fill(null))],
    }, createInitialState(1000))!;
    const ordinary = { ...origin, immortalTalents: {} };
    const awakened = computeDerivedStats(origin);
    const plain = computeDerivedStats(ordinary);
    expect(awakened.qiPerSec / awakened.attributes.qiPower.effects.qiRateMultiplier)
      .toBeCloseTo(plain.qiPerSec / plain.attributes.qiPower.effects.qiRateMultiplier * 2.2);
    expect(calculateOfflineProgress(origin, 900).summary.openedMeridians.length).toBeGreaterThanOrEqual(1);
    expect(calculateOfflineProgress(ordinary, 900).summary.openedMeridians).toEqual([]);
    expect(restoreCaveBlueprint(origin, 1000)).toBeNull();
    const openedCave = { ...origin, realmIndex: 2, unlockedSystems: REALMS[2].unlocksSystems };
    expect(restoreCaveBlueprint(openedCave, 1000)).toMatchObject({ restored: 1, cost: 40, spiritStones: 35 });
  });

  it('上界种庭和仙藏实际改变异变、种子和宝物概率，分身包裹独立于信札', () => {
    const mortal = prepared();
    const upper = withstandNineStrikes(mortal);
    const garden = { ...upper, immortalTalents: { heavenly_garden: 1, treasure_luck: 1 } };
    const starter = HERB_MAP.green_spirit_grass;
    expect(towerHerbs(91, false)).not.toContain(HERB_MAP.heaven_reed);
    expect(towerHerbs(91, true)).toContain(HERB_MAP.heaven_reed);
    expect(canPlantHerb(HERB_MAP.heaven_reed, upper)).toBe(false);
    expect(canPlantHerb(HERB_MAP.heaven_reed, garden)).toBe(true);
    expect(rollFarmMutations(mortal, starter, 3, 0, 0, () => 0)).toEqual([{ id: 'jade_dew_orchid', count: 3 }]);
    expect(rollFarmMutations(upper, starter, 3, 0, 0, () => .13)).toEqual([]);
    expect(rollFarmMutations(garden, starter, 3, 0, 0, () => .13)).toEqual([{ id: 'pearl_fern', count: 3 }]);
    const owned = new Set<string>();
    expect(rollUpperRelic(upper, 65, owned, .15, () => .2)).toBeUndefined();
    expect(rollUpperRelic(garden, 65, owned, .15, () => .2)?.id).toBe('relic_lucent_vessel');
    expect(rollUpperRelic(garden, 64, owned, .15, () => 0)).toBeUndefined();
    upper.clones.slots[0].job = 'travel';
    upper.clones.notices = Array.from({ length: MAX_JOURNEY_NOTICES }, (_, i) => ({ serial: i + 1, eventId: 'lot_jade' }));
    const journey = advanceClones(upper, CLONE_JOBS.travel.seconds! * 8, 1);
    expect(journey.report.notices).toHaveLength(0);
    expect(journey.report.herbs).toMatchObject({ immortal_peach: 1, chaos_tea: 1 });
    expect(journey.nextState.discoveredCodex).toContain('codex_herb_immortal_peach');
  });
});
