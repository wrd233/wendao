import { unlockCarriedProof } from './daoInheritanceEngine';
import { duelPlayerStats } from './arenaEngine';
import { expect, it } from 'vitest';
import { CODEX_SYNERGIES } from '../data/codex';
import { GOLDEN_CORE_REALM_INDEX, IMMORTAL_REALM_INDEX, REALMS } from '../data/realms';
import { KARMA_REALM_MAP } from '../data/karmaRealms';
import { NO_MEDICINE } from '../data/alchemyDepth';
import { PILL_MAP } from '../data/pills';
import { RELICS, TECHNIQUES } from '../data/relicsAndTechniques';
import type { GameState } from '../types/game';
import { useGameStore } from '../store/useGameStore';
import { gauntletReward, pactRewardPreview, recordMasterVictory } from './arenaEngine';
import { alchemyPlan, alchemyPrivileges, resolveAlchemyBatch } from './alchemyEngine';
import { prepareBattleMedicine } from './battleMedicine';
import { evaluateGameCave } from './caveGrid';
import { DuelEngine } from './combat/DuelEngine';
import { constellationSlots, talentPointLimit } from './constellationEngine';
import { equipmentTraining } from './equipmentCollection';
import { equippedAffixes } from './gearDepthEngine';
import { activeGearSets } from './gearSetEngine';
import { drawTreasurePool, grantTreasure, setTreasureUp } from './gachaEngine';
import { karmaBattleProfile, karmaRealmStatus, maxSelectableCalamity, recordKarmaVictory } from './karmaEngine';
import { computeDerivedStats } from './modifierEngine';
import { activeRelicInscription, legacyUnsealScale, phantomStage } from './phantomEngine';
import { calculatePrestigeDaoFruits } from './prestigeEngine';
import { startRefining } from './refiningEngine';
import { createInitialState } from './saveEngine';

it.each([false, true])('兵解与重入凡尘共用行囊与择命流程（上界 %s）', (upperRealm) => {
  const base = createInitialState(1);
  const get = useGameStore.getState;
  useGameStore.setState({
    ...base, realmIndex: upperRealm ? IMMORTAL_REALM_INDEX : 5, ascensionCount: Number(upperRealm),
    ownedRelics: [...base.ownedRelics, 'relic_thunder_box', 'relic_venom_gourd'],
    unlockedTechniques: [...base.unlockedTechniques, 'tech_wind_edge'],
    techniqueStars: { tech_qingyun_sword: 5 }, techniqueRefineLevels: { tech_qingyun_sword: 8 },
    ownedStarCores: ['sword_core', 'cave_core'], ownedCurios: ['merchant_weights', 'jade_calculator'],
    spiritFires: ['moon', 'nether'], spiritFire: 'nether',
    daoTiers: { alchemy_sage: 2 }, everDaoTiers: { alchemy_sage: 2 },
    daoUpgrades: { dao_core_pouch: 1 }, daoFruits: 50,
  });
  get().toggleInheritedRelic('relic_thunder_box');
  get().toggleInheritedRelic('relic_venom_gourd');
  get().toggleInheritedStarCore('sword_core');
  get().toggleInheritedStarCore('cave_core');
  get().toggleInheritedCurio('merchant_weights');
  get().toggleInheritedCurio('jade_calculator');
  get().chooseInheritedSpiritFire('moon');
  if (upperRealm) expect(get().beginMortalEpoch('no_pills', 1)).toBe(true);
  else expect(get().performReincarnation('no_pills', 1)).toBe(true);
  expect(get()).toMatchObject({
    realmIndex: 0, reincarnationCount: 1, calamityLevel: 1, trials: { activeId: 'no_pills' },
    ownedRelics: [...base.ownedRelics, 'relic_thunder_box'], phantomRelicIds: ['relic_thunder_box'],
    unlockedTechniques: base.unlockedTechniques, ownedStarCores: ['sword_core', 'cave_core'],
    ownedCurios: ['merchant_weights'], spiritFires: ['moon'], spiritFire: null,
  });
  expect(get().setSpiritFire('moon')).toBe(false);
  expect(equipmentTraining(get(), 'technique', 'tech_qingyun_sword')).toEqual({ stars: 1, refinement: 0 });
  const recall = grantTreasure(get(), { kind: 'technique', itemId: 'tech_qingyun_sword', rarity: 'common' });
  expect(recall.result).toMatchObject({ recalled: true, toStar: 5, toRefine: 8 });
  const fruits = get().daoFruits;
  expect(get().rerollDestinyChoices()).toBe(true);
  expect(new Set(get().pendingDestinyChoices).size).toBe(3);
  expect(get().designateDestiny('destiny_thunder_body')).toBe(true);
  expect(get()).toMatchObject({ daoFruits: fruits - 20, activeDestinyId: 'destiny_thunder_body', pendingDestinyChoices: [] });
  useGameStore.setState({ realmIndex: GOLDEN_CORE_REALM_INDEX, unlockedSystems: ['alchemy'] });
  expect(get().advanceDaoTier('alchemy_sage') && get().advanceDaoTier('alchemy_sage') && get().setSpiritFire('moon')).toBe(true);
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
  expect(activeGearSets(state)).toEqual([]);
  expect(computeDerivedStats(state).gear?.execution).toBe(0);
  const awakened = { ...state, realmIndex: 4 };
  expect(activeGearSets(awakened)[0].two).toBe(true);
  expect(computeDerivedStats(awakened).gear?.execution).toBe(.1);
  expect(activeRelicInscription(awakened, id)).toBeUndefined();
  useGameStore.setState(awakened);
  useGameStore.getState().recordCombatProgress(60, { spiritStones: 0, herbs: {}, newCodexIds: [] });
  expect(useGameStore.getState().phantomRelicIds).not.toContain(id);
  expect(useGameStore.getState().relicStars[id]).toBe(5);
  expect(useGameStore.getState().historicalRelics).toContain(id);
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

it('因果严格校验，守关胜利只入账一次并扩大对应系统', () => {
  const base = createInitialState(1);
  const state = { ...base, realmIndex: IMMORTAL_REALM_INDEX, ascensionCount: 1, reincarnationCount: 2, daoTiers: { alchemy_sage: 2 },
    unlockedSystems: [...base.unlockedSystems, 'prestige' as const] };
  useGameStore.setState(state);
  const get = useGameStore.getState;
  expect(get().createKarmaDuel('sword_abyss')).toBeNull();
  useGameStore.setState({ activeDestinyId: 'destiny_sword_fetus', daoUpgrades: { dao_sword_mult: 10 } });
  const duel = get().createKarmaDuel('sword_abyss')!;
  duel.setAssist(true);
  for (let frame = 0; frame < 7200 && !duel.getHud().result; frame++) duel.step();
  expect(duel.getHud().result).toBe('victory');
  expect(get()).toMatchObject({ clearedKarmaRealms: ['sword_abyss'], ownedStarCores: ['sword_core'] });
  expect(recordKarmaVictory(get(), 'sword_abyss')).toBeNull();

  const cave = { ...state, trials: { activeId: null, completed: ['reversed_elements'] } };
  expect(recordKarmaVictory(cave, 'five_ruins', () => .5)?.caveLeylines).toHaveLength(base.caveLeylines.length + 1);
  const venom: GameState = { ...state, activeDestinyId: 'destiny_toxic_body', pills: { battle_fury: 1 }, battlePillSlots: ['battle_fury', null] };
  const venomClear = { ...venom, ...recordKarmaVictory(venom, 'venom_chasm') };
  const batch = alchemyPlan(PILL_MAP.qi_gathering_pill, 'gentle', 0, evaluateGameCave(venom), 1, 'chaos');
  const { firePower, celestialRate } = alchemyPrivileges(venomClear);
  expect(resolveAlchemyBatch(batch, () => .4, 0, {}, firePower, celestialRate).pillId).toBe('qi_gathering_pill_celestial');
  expect(prepareBattleMedicine(venomClear).effects.fury).toBeCloseTo(.65 * 1.35);
  const thunder = { ...state, activeDestinyId: 'destiny_thunder_body', spirit: 900, spiritStones: 10_000 };
  const thunderClear = { ...thunder, ...recordKarmaVictory(thunder, 'thunder_pool') };
  expect(startRefining(thunderClear, 'relic_wooden_sword', 'silver', 'stones', () => .45)?.refiningTrial.affixId).toBe('set_wildcard');
  const stars = { ...state, litConstellations: ['ziwei', 'pojun', 'qisha'] } satisfies typeof base;
  expect(karmaRealmStatus({ ...stars, reincarnationCount: 1 }, 'astral_palace').canEnter).toBe(false);
  const chart = { ...stars, ...recordKarmaVictory(stars, 'astral_palace') };
  expect(constellationSlots(chart)).toBe(5);
  expect(talentPointLimit(chart)).toBe(108);
});

it('太古道压改变实战命中与敌伤，元婴兵解的道果和下一世劫数随难度提升', () => {
  const base = { ...createInitialState(1), realmIndex: 5, calamityLevel: 2 };
  const opponent = KARMA_REALM_MAP.sword_abyss.opponent;
  const stats = { ...duelPlayerStats(base), primaryStyle: 'sword' as const, maxHp: 5000, swordDamage: 0, ultimateDamage: 100, swordInterval: 5, damageReduction: 0 };
  const duel = (reincarnationCount: number) => new DuelEngine(opponent, stats, {
    karma: karmaBattleProfile({ ...base, reincarnationCount }), onStart: () => ({ ...NO_MEDICINE, focus: true }),
  });
  const first = duel(0);
  const reborn = duel(1);
  expect(first.getHud().dialogue).toContain('初世凡胎');
  expect(first.getHud().opponentMaxHp).toBeCloseTo(opponent.maxHp * 1.70);
  expect(first.challenger.damage).toBeCloseTo(opponent.damage * 1.36 * 1.60);
  for (const fight of [first, reborn]) { fight.step(); expect(fight.castUltimate()).toBe(true); }
  expect(first.getHud().opponentMaxHp - first.getHud().opponentHp).toBeCloseTo(100 / 4.8);
  expect(reborn.getHud().opponentMaxHp - reborn.getHud().opponentHp).toBeCloseTo(100);
  expect(calculatePrestigeDaoFruits(base)).toBe(Math.floor(75 * 1.9));
  expect(maxSelectableCalamity(base)).toBe(3);
});

it('全器谱双席各保底，召回沿用星阶与淬锋，满星真身重复淬锋至 +10', () => {
  const base = createInitialState(1);
  const relic = 'relic_moon_bell';
  const tech = 'tech_moon_guard';
  let state: GameState = { ...base, unlockedSystems: ['market'], immortalSeekTokens: 10,
    historicalRelics: RELICS.map(({ id }) => id), historicalTechniques: TECHNIQUES.map(({ id }) => id),
    relicStars: { [relic]: 5 }, relicRefineLevels: { [relic]: 9 }, techniqueStars: { [tech]: 5 }, techniqueRefineLevels: { [tech]: 4 } };
  expect([RELICS.length, TECHNIQUES.length]).toEqual([49, 18]);
  for (const { id } of RELICS) expect(setTreasureUp(state, 'relic', id)?.gacha.upRelicId).toBe(id);
  for (const { id } of TECHNIQUES) expect(setTreasureUp(state, 'technique', id)?.gacha.upTechniqueId).toBe(id);
  state = { ...state, ...setTreasureUp(state, 'relic', relic) };
  state = { ...state, ...setTreasureUp(state, 'technique', tech) };
  const drawEpic = (...values: number[]) => {
    const sample = { ...state, gacha: { ...state.gacha, pityEpic: 9 } };
    const result = drawTreasurePool(sample, 1, 'token', () => values.shift() ?? .99)!;
    state = { ...state, ...result.nextState };
    return result.items[0];
  };
  expect(drawEpic(0, 0, .65).itemId).not.toBe(relic);
  expect(state.gacha.upMissRelic).toBe(1);
  expect(drawEpic(0, .999, .99)).toMatchObject({ itemId: relic, onTarget: true, recalled: true, toStar: 5, toRefine: 9 });
  expect(state.gacha.upMissTechnique).toBe(0);
  expect(drawEpic(0, .999, .64)).toMatchObject({ itemId: tech, onTarget: true, recalled: true, toStar: 5, toRefine: 4 });
  expect(state.gacha.upMissRelic).toBe(0);
  expect(drawEpic(0, 0, 0)).toMatchObject({ itemId: relic, shardsGained: 3, toRefine: 10 });
  expect(drawEpic(0, 0, 0).toRefine).toBe(10);
});

it('天骄和群英连斩每世重领奖励，历世异火、图纸与首胜只登记一次', () => {
  const base = { ...createInitialState(1), realmIndex: 10 };
  const thunder = recordMasterVictory(base, 'lei_zhaoheng', () => .5)!;
  const winner = { ...base, ...thunder };
  const practice = { ...winner, ...recordMasterVictory(winner, 'bai_wenshan', () => .5) };
  const elder = { ...practice, ...recordMasterVictory(practice, 'bai_wenshan', ['one_sword'], () => .5) };
  expect([practice.daoEvidence.crownedMasters, practice.bazaar.blueprints.celestial_observatory,
    elder.daoEvidence.crownedMasters, elder.bazaar.blueprints.celestial_observatory])
    .toEqual([undefined, undefined, ['bai_wenshan'], 1]);
  const champ = { ...elder, ...gauntletReward(elder, () => .5) };
  expect(champ).toMatchObject({ lifeGauntletWins: 1, spiritFires: ['thunder'], historicalTechniques: ['tech_qingyun_sword', 'tech_thunder_gate'] });
  useGameStore.setState(champ);
  const get = useGameStore.getState;
  expect(get().performReincarnation()).toBe(true);
  expect(get()).toMatchObject({ lifeGauntletWins: 0, lifeDefeatedMasters: [], defeatedMasters: ['lei_zhaoheng', 'bai_wenshan'] });
  get().chooseDestiny(get().pendingDestinyChoices[0]);
  useGameStore.setState({ realmIndex: 10 });
  const reborn = get();
  expect(get().recordMasterVictory('lei_zhaoheng')).toBe(true);
  expect(get().recordMasterVictory('bai_wenshan', ['one_sword'])).toBe(true);
  expect(get().recordMasterVictory('bai_wenshan')).toBe(false);
  expect(get()).toMatchObject({ spiritFires: [], discoveredSpiritFires: ['thunder'], immortalSeekTokens: reborn.immortalSeekTokens + 17 + pactRewardPreview('bai_wenshan', 1, 0, false).tokens,
    bazaar: { blueprints: {} } });
  const rematch = { ...get(), ...gauntletReward(get(), () => .5) };
  expect(rematch).toMatchObject({ lifeGauntletWins: 1, arenaGauntletWins: 2 });
  expect(rematch.spiritStones).toBeGreaterThan(get().spiritStones);
  expect(rematch.queuedCuratedPicks.length).toBe(get().queuedCuratedPicks.length + 1);
});


it('轮回可钦点本世三重真证，开藏剑时只兑现一次', () => {
  const current = { ...createInitialState(), realmIndex: 5, daoTiers: { gear_soul: 3 } };
  useGameStore.setState(current);
  useGameStore.getState().selectDaoProof('gear_soul');
  expect(useGameStore.getState().performReincarnation()).toBe(true);
  const heir = useGameStore.getState();
  const opened = { ...heir, realmIndex: 1, unlockedSystems: REALMS[1].unlocksSystems };
  const reward = unlockCarriedProof(opened);
  expect([heir.carriedProofId, heir.reincarnationChronicle.at(-1)?.carriedProofName,
    reward.relicEssence, reward.daoClues?.[0].dao, unlockCarriedProof({ ...opened, ...reward })])
    .toEqual(['gear_soul', '承雷合招', heir.relicEssence + 30, 'gear_soul', {}]);
});
