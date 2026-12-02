import { expect, it } from 'vitest';
import { CODEX_SYNERGIES } from '../data/codex';
import { GOLDEN_CORE_REALM_INDEX, IMMORTAL_REALM_INDEX } from '../data/realms';
import { useGameStore } from '../store/useGameStore';
import { equippedAffixes } from './gearDepthEngine';
import { activeGearSets } from './gearSetEngine';
import { computeDerivedStats } from './modifierEngine';
import { activeRelicInscription, legacyUnsealScale, phantomStage } from './phantomEngine';
import { createInitialState } from './saveEngine';

it.each([false, true])('兵解与重入凡尘共用行囊与择命流程（上界 %s）', (upperRealm) => {
  const base = createInitialState(1);
  const get = useGameStore.getState;
  useGameStore.setState({
    ...base, realmIndex: upperRealm ? IMMORTAL_REALM_INDEX : 5, ascensionCount: Number(upperRealm),
    ownedRelics: [...base.ownedRelics, 'relic_thunder_box', 'relic_venom_gourd'],
    unlockedTechniques: [...base.unlockedTechniques, 'tech_wind_edge'],
    ownedStarCores: ['sword_core', 'cave_core'], ownedCurios: ['merchant_weights', 'jade_calculator'],
    spiritFires: ['moon', 'nether'], spiritFire: 'nether',
    daoUpgrades: { dao_core_pouch: 1 }, daoFruits: 50,
  });
  get().toggleInheritedRelic('relic_thunder_box');
  get().toggleInheritedRelic('relic_venom_gourd');
  get().toggleInheritedStarCore('sword_core');
  get().toggleInheritedStarCore('cave_core');
  get().toggleInheritedCurio('merchant_weights');
  get().toggleInheritedCurio('jade_calculator');
  get().chooseInheritedSpiritFire('moon');
  if (upperRealm) get().beginMortalEpoch('no_pills');
  else get().performReincarnation('no_pills');
  expect(get()).toMatchObject({
    realmIndex: 0, reincarnationCount: 1, trials: { activeId: 'no_pills' },
    ownedRelics: [...base.ownedRelics, 'relic_thunder_box'], phantomRelicIds: ['relic_thunder_box'],
    unlockedTechniques: base.unlockedTechniques, ownedStarCores: ['sword_core', 'cave_core'],
    ownedCurios: ['merchant_weights'], spiritFires: ['moon'], spiritFire: null,
  });
  expect(get().setSpiritFire('moon')).toBe(false);
  const fruits = get().daoFruits;
  expect(get().rerollDestinyChoices()).toBe(true);
  expect(new Set(get().pendingDestinyChoices).size).toBe(3);
  expect(get().designateDestiny('destiny_thunder_body')).toBe(true);
  expect(get()).toMatchObject({ daoFruits: fruits - 20, activeDestinyId: 'destiny_thunder_body', pendingDestinyChoices: [] });
  useGameStore.setState({ realmIndex: GOLDEN_CORE_REALM_INDEX, unlockedSystems: ['alchemy'] });
  expect(get().setSpiritFire('moon')).toBe(true);
});

it('神器随境解封副词条、套装与淬铭，战利品破影并保留星阶', () => {
  const id = 'relic_qingming_case';
  const base = createInitialState(1);
  const state = { ...base, equippedRelics: [id, 'relic_cloud_sword'], ownedRelics: [...base.ownedRelics, id],
    phantomRelicIds: [id], relicStars: { [id]: 5 }, relicInscriptions: { [id]: { id: 'storm_etch', tierId: 'silver' } },
    relicAffixes: { [id]: [{ id: 'keen', grade: 2 }, { id: 'fury', grade: 2 }] } } satisfies typeof base;
  expect([0, 2, 4, 5].map((realmIndex) => phantomStage({ ...state, realmIndex }, id))).toEqual([1, 2, 3, 4]);
  expect([3, 6, 10].map((level) => phantomStage({ ...state, relicRefineLevels: { [id]: level } }, id))).toEqual([2, 3, 4]);
  expect([0, 2, 4, 5].map((realmIndex) => equippedAffixes({ ...state, realmIndex }).length)).toEqual([0, 1, 2, 2]);
  expect(activeGearSets(state)[0].two).toBe(false);
  expect(computeDerivedStats(state).gear?.execution).toBe(0);
  const awakened = { ...state, realmIndex: 4 };
  expect(activeGearSets(awakened)[0].two).toBe(true);
  expect(computeDerivedStats(awakened).gear?.execution).toBe(.1);
  expect(activeRelicInscription(awakened, id)).toBeUndefined();
  useGameStore.setState(awakened);
  useGameStore.getState().recordCombatProgress(60, { spiritStones: 0, herbs: {}, newCodexIds: [] });
  expect(useGameStore.getState().phantomRelicIds).not.toContain(id);
  expect(useGameStore.getState().relicStars[id]).toBe(5);
});

it('历世底蕴逐境恢复，开天一剑到元婴方能触发', () => {
  const swordBond = CODEX_SYNERGIES.find(({ id }) => id === 'syn_primordial_sword')!;
  const state = { ...createInitialState(1), discoveredCodex: swordBond.requiredCodexIds, daoUpgrades: { dao_sword_mult: 1 } };
  expect([0, 2, 4, 5, 6].map(legacyUnsealScale)).toEqual([.15, .35, .65, .9, 1]);
  const early = computeDerivedStats(state);
  expect(early.bridges.codexCritBonus).toBeCloseTo(.04 * 3 * .15);
  expect(early.activeTriggers.some(({ effectKey }) => effectKey === 'crit_void_sword')).toBe(false);
  expect(computeDerivedStats({ ...state, realmIndex: 5 }).activeTriggers).toContainEqual(swordBond.triggers![0]);
});
