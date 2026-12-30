import { expect, it, vi } from 'vitest';
import { DAO_IDS } from '../data/daoLadder';
import { REALMS } from '../data/realms';
import { GEAR_SETS, type EquippedBySlot } from '../data/gearSets';
import { SWORD_TOMB_STAGES } from '../data/swordDao';
import { TECHNIQUE_MASTERY_RANKS } from '../data/gearDepth';
import type { GameState } from '../types/game';
import { useGameStore } from '../store/useGameStore';
import { closedDaoTrial, settleClosedDaoTrial, swordTombBoonChoices } from './daoExamEngine';
import { advanceDaoTier, crossRealmDaoFruits, daoExamTerms, daoTierDetail, daoTierStatus, mainTechniqueCombos } from './daoLadderEngine';
import { DuelEngine, DUEL_STEP } from './combat/DuelEngine';
import { duelPlayerStats } from './arenaEngine';
import { activeGearSets, equipmentPatch, gearSlots } from './gearSetEngine';
import { effectiveNatalForgeTier } from './gearDepthEngine';
import { computeDerivedStats } from './modifierEngine';
import { calculatePrestigeDaoFruits, resetMortalLife } from './prestigeEngine';
import { advanceRefining, guardRefining, startRefining } from './refiningEngine';
import { createInitialState, decodeSave, encodeSave, parseSave, SAVE_KEY, serializeSave } from './saveEngine';
import { effectiveTierScale, singularityContributions, singularitySeats } from './singularityEngine';
import { advanceTowerAuto } from './towerAutoEngine';
import { grimoireSeats, swordBound, swordCombat, swordShare } from './swordDaoEngine';

function atRealm(realmIndex: number, patch: Partial<GameState> = {}): GameState {
  return { ...createInitialState(1000), realmIndex, unlockedSystems: REALMS[realmIndex].unlocksSystems, ...patch };
}

const main = 'tech_qingyun_sword';
const natal = 'relic_wooden_sword';
const equippedTechniques = [main, 'tech_sword_rain_intent'];
const build: Partial<GameState> = {
  equippedTechniques, mainTechniqueId: main,
  techniqueMasteryExp: { [main]: 1680 }, techniqueBranch: { [main]: 'a' },
  natalWeaponId: natal, weaponForgeTier: { [natal]: 2 }, relicStars: { [natal]: 5 },
};

it('冻结两档越境天压，专精减附加价但高于顺境原价', () => {
  const standard = atRealm(4);
  const dedicated = { ...standard, lifeDoctrine: 'sword' as const };
  expect([0, 1, 2].map((gap) => daoExamTerms(standard, 'gear_soul', gap as 0 | 1 | 2).release)).toEqual([1, .57, .35]);
  expect(daoExamTerms(standard, 'gear_soul', 2)).toMatchObject({ mReq: 1.96, examHp: 1.4, examAttack: 1.2, examCost: 1.3 });
  expect(daoExamTerms(dedicated, 'gear_soul', 1)).toMatchObject({ mReq: 1.3825, release: .65 });
  expect(daoExamTerms(dedicated, 'gear_soul', 2).mReq).toBeCloseTo(1.816);
  expect(daoExamTerms(dedicated, 'gear_soul', 2).release).toBe(.42);
  expect(daoExamTerms(standard, 'gear_soul', 2, .81).examWindow).toBe(.78);
});

it('熟路免考限顺境，封装与真法守真实境界门槛', () => {
  const early = atRealm(3, { ...build, daoTiers: { gear_soul: 1 }, everDaoTiers: { gear_soul: 3 },
    daoEvidence: { lockedMythic: true } });
  expect(daoTierStatus(early, 'gear_soul')).toMatchObject({ familiar: false, ready: false, canExam: true });
  expect(daoTierStatus({ ...early, realmIndex: 4 }, 'gear_soul')).toMatchObject({ familiar: true, ready: true, canExam: false });
  expect(daoTierDetail(atRealm(7), 'gear_soul', 7).terms).toBeNull();
  expect(daoTierDetail(atRealm(7), 'cave_world', 5).terms).toBeNull();
  expect(daoTierDetail(atRealm(7), 'talent_sovereign', 7).terms).toBeNull();
  expect(daoTierDetail(atRealm(4), 'meridian_innate', 3).terms).toBeNull();
  const alchemy = daoTierDetail(atRealm(5), 'alchemy_sage', 4);
  expect(alchemy.checklist.map(({ required }) => required)).toEqual([5, 1]);
});

it('升阶印池取历史下界，剑道累计份额按每阶各自释能', () => {
  const t4 = atRealm(6, { daoTiers: { gear_soul: 4 }, activeSingularities: ['gear_soul'], awakenedSingularities: ['gear_soul'] });
  const t5 = { ...t4, daoTiers: { gear_soul: 5 } };
  expect(effectiveTierScale(t4, 'gear_soul')).toBe(.72);
  expect(effectiveTierScale(t5, 'gear_soul')).toBe(.72);
  expect(swordShare(t5, 'combo')).toBeCloseTo(.35 + .20 * .35);
  expect(effectiveTierScale({ ...t5, realmIndex: 8 }, 'gear_soul')).toBe(.85);
});

it('越境嘉奖同道只补差额，封顶四枚并在结束本世时入账', () => {
  let state = atRealm(3, { ...build, daoTiers: { gear_soul: 1 }, daoEvidence: { lockedMythic: true },
    swordTrials: { ...createInitialState().swordTrials, exams: { gear_soul: { 2: 1, 3: 2 } } } });
  const combo = mainTechniqueCombos(state)[0];
  state.daoEvidence.combatCombos = [combo.id + ':' + main];
  state = { ...state, ...advanceDaoTier(state, 'gear_soul') };
  state = { ...state, ...advanceDaoTier(state, 'gear_soul') };
  expect(state.crossRealmRecords.map(({ gap, reward }) => [gap, reward])).toEqual([[1, 1], [2, 1]]);
  const crossRealmRecords = [...state.crossRealmRecords,
    { lifeNumber: 1, dao: 'cave_world', tier: 2, realmIndex: 2, gap: 2, reward: 2 },
    { lifeNumber: 1, dao: 'alchemy_sage', tier: 4, realmIndex: 5, gap: 1, reward: 1 },
  ] satisfies GameState['crossRealmRecords'];
  state = { ...state, crossRealmRecords, realmIndex: 5 };
  const base = createInitialState(1000);
  const ordinary = calculatePrestigeDaoFruits({ ...state, crossRealmRecords: [] });
  expect(calculatePrestigeDaoFruits(state)).toBe(ordinary + 4);
  const reborn = resetMortalLife(state, base, null, 0);
  expect(reborn.daoFruits).toBe(ordinary + 4);
  expect(crossRealmDaoFruits(reborn)).toBe(0);
  expect(reborn.crossRealmRecords).toEqual(crossRealmRecords);
});

it('剑道入门到通灵可用本阶前已有之物，金丹考雷只发凭证', () => {
  let state = atRealm(2, { ...build, weaponForgeTier: { [natal]: 1 }, daoEvidence: { weaponForms: ['flying_sword', 'heavy_melee'] } });
  state = { ...state, ...advanceDaoTier(state, 'gear_soul') };
  expect(state.daoTiers.gear_soul).toBe(1);
  state = atRealm(3, { ...state, realmIndex: 3, daoEvidence: { ...state.daoEvidence, combatMastery: { [main]: 900 } } });
  for (const tier of [2, 3]) {
    if (tier === 3) state.daoEvidence.combatCombos = [mainTechniqueCombos(state)[0].id + ':' + main];
    const request = { kind: 'exam', dao: 'gear_soul' } as const;
    const exam = closedDaoTrial(state, request)!;
    expect(exam.tier).toBe(tier);
    const receipt = settleClosedDaoTrial(state, request, exam, 'victory');
    state = { ...state, ...receipt, ...advanceDaoTier({ ...state, ...receipt }, 'gear_soul') };
    expect(state.daoTiers.gear_soul).toBe(tier);
  }
  state = atRealm(4, { ...state, realmIndex: 4, spirit: 8000, spiritStones: 200_000 });
  const patch = startRefining(state, natal, 'silver', 'stones', () => 0, true)!;
  state = { ...state, ...patch };
  for (let i = 0; i < 9; i++) {
    state = { ...state, refiningTrial: { ...state.refiningTrial!, strikeTimeLeft: .25 } };
    state = { ...state, ...guardRefining(state, 'spirit') };
    state = { ...state, ...advanceRefining(state, .25).nextState };
  }
  expect(state.swordTrials.thunderProof).toBe(true);
  expect(state.relicInscriptions).toEqual({});
  expect(effectiveNatalForgeTier(state, natal)).toBe(1);
  const request = { kind: 'exam', dao: 'gear_soul' } as const;
  state = { ...state, weaponForgeTier: { [natal]: 2 } };
  const exam = closedDaoTrial(state, request)!;
  state = { ...state, ...settleClosedDaoTrial(state, request, exam, 'victory') };
  state = { ...state, ...advanceDaoTier(state, 'gear_soul') };
  expect(state.daoTiers.gear_soul).toBe(4);
  expect(gearSlots(state)).toContain('natal');
});

it('六关古剑冢、九雷圆满和古剑尊能把宗师推进到尊者', () => {
  const tomb = { kind: 'tomb' } as const;
  const dao = { kind: 'exam', dao: 'gear_soul' } as const;
  let state = atRealm(6, { ...build, daoTiers: { gear_soul: 4 }, awakenedSingularities: ['gear_soul'],
    tamedSwordSpirits: ['lone'], boundSwordSpirits: { [natal]: 'lone' }, bestTowerWave: 25, towerPeakWave: 45,
    towerManualFirstClears: [5, 10, 15, 20, 25] });
  for (let i = 0; i < SWORD_TOMB_STAGES.length; i++) {
    const [choice] = swordTombBoonChoices(state);
    if (choice) state.swordTrials = { ...state.swordTrials, tombBoons: [...state.swordTrials.tombBoons, choice] };
    const exam = closedDaoTrial(state, tomb)!;
    const patch = settleClosedDaoTrial(state, tomb, exam, 'victory');
    state = { ...state, ...patch };
    expect(settleClosedDaoTrial(state, tomb, exam, 'victory')).toBeNull();
  }
  expect(state.swordGrimoire).toEqual(['lake', 'echo', 'heart']);
  expect(state).toMatchObject({ bestTowerWave: 25, towerPeakWave: 45, towerManualFirstClears: [5, 10, 15, 20, 25] });
  for (const [realm, tier] of [[6, 5], [7, 6], [8, 7]]) {
    state = { ...state, realmIndex: realm, unlockedSystems: REALMS[realm].unlocksSystems, weaponForgeTier: { [natal]: 3 },
      daoEvidence: { combatMastery: { [main]: TECHNIQUE_MASTERY_RANKS[4].exp } },
      swordTrials: { ...state.swordTrials, nineThunderRelics: [natal] } };
    const exam = closedDaoTrial(state, dao)!;
    expect(exam.tier).toBe(tier);
    expect(advanceDaoTier(state, 'gear_soul')).toBeNull();
    state = { ...state, ...settleClosedDaoTrial(state, dao, exam, 'victory') };
    state = { ...state, ...advanceDaoTier(state, 'gear_soul') };
    expect(state.daoTiers.gear_soul).toBe(tier);
    expect(grimoireSeats(state)).toBe(tier === 5 ? 2 : 3);
  }
});

it('手操考场两相需要主动命中，限时保护与天压未破无法交证', () => {
  const state = atRealm(3, { daoTiers: { cave_world: 1 }, daoEvidence: { placedWonder: true }, bestTowerWave: 15,
    towerPeakWave: 25, towerManualFirstClears: [5, 10, 15] });
  const trial = { kind: 'exam', dao: 'cave_world' } as const;
  const exam = closedDaoTrial(state, trial)!;
  const onEnd = vi.fn();
  const fight = new DuelEngine(exam.opponent, { ...duelPlayerStats(state), swordDamage: 0, ultimateDamage: exam.opponent.maxHp * 2 },
    { initialRage: 100, closedExam: { ...exam.terms, peer: false }, manualOnly: true, onEnd });
  expect(fight.castUltimate(false)).toBe(true);
  expect(fight.getHud().phase).toBe(1);
  fight['damageOpponent'](exam.opponent.maxHp, { manual: true });
  expect(fight.getHud().phase).toBe(2);
  fight['damageOpponent'](exam.opponent.maxHp, { manual: true });
  expect(fight.getHud().opponentHp).toBeCloseTo(exam.opponent.maxHp / 2);
  for (let step = 0; step < Math.ceil(1.76 / DUEL_STEP); step++) fight.step();
  fight['damageOpponent'](exam.opponent.maxHp, { manual: true, poise: 1 });
  expect(onEnd).not.toHaveBeenCalled();
  fight['damageOpponent'](exam.opponent.maxHp, { manual: true });
  expect(onEnd).toHaveBeenCalledWith('victory', expect.objectContaining({ manualCounters: 1 }));
  expect(settleClosedDaoTrial(state, trial, exam, 'victory')).toEqual({
    swordTrials: { ...state.swordTrials, exams: { cave_world: { 2: 1 } } },
  });
});

it('第四虚位只补共鸣，折锋只在显式开启时减伤，残卷和破定预算有界', () => {
  const pair = GEAR_SETS[0].pieces.map(([id]) => 'relic_' + id);
  const slots: EquippedBySlot = { weapon: pair[0], armor: pair[1], artifact: pair[2], ornament: null, natal: null };
  const early = atRealm(3, { daoTiers: { gear_soul: 2 }, ...equipmentPatch(slots),
    ownedRelics: pair, trials: { activeId: null, completed: ['lone_sword'] } });
  expect(activeGearSets(early)[0]).toMatchObject({ count: 3, four: true });
  expect(activeGearSets({ ...early, phantomRelicIds: [pair[2]],
    relicStars: { [pair[2]]: 5 }, relicRefineLevels: { [pair[2]]: 3 } })).toEqual([]);
  expect(activeGearSets({ ...early, trials: { activeId: null, completed: [] } })).toEqual([]);
  const state = atRealm(10, { ...early, realmIndex: 10, daoTiers: { gear_soul: 7 },
    awakenedSingularities: ['gear_soul'], activeSingularities: ['gear_soul'], tamedSwordSpirits: ['breaker', 'blood'],
    boundSwordSpirits: { [pair[0]]: 'breaker', [pair[2]]: 'blood' }, natalWeaponId: pair[2],
    swordGrimoire: ['lake', 'echo', 'heart'], equippedGrimoire: ['lake', 'echo', 'heart'],
    ...equipmentPatch({ ...slots, ornament: pair[3] }),
  });
  const baseline = computeDerivedStats(state).swordDamage;
  const unbound = computeDerivedStats({ ...state, boundSwordSpirits: { [pair[2]]: 'blood' } }).swordDamage;
  expect(baseline).toBe(unbound);
  expect(computeDerivedStats({ ...state, swordBreakerStance: true }).swordDamage).toBeCloseTo(baseline * .64);
  expect(swordCombat(state).layer).toBeLessThan(1.0338);
  expect(swordBound(1.15, .050, .55)).toBeCloseTo(.03382);
  expect(swordCombat(state).poiseRate).toBeLessThan(1.20);
});

it('极境求和先去重复与未觉醒项再按六权重截断，终局三池有界', () => {
  const ids = [...DAO_IDS].sort((a, b) => a === 'gear_soul' ? -1 : b === 'gear_soul' ? 1 : 0);
  const state = atRealm(10, {
    daoTiers: Object.fromEntries(ids.map((id) => [id, id === 'gear_soul' || id === 'sect_court' ? 7 : 4])),
    activeSingularities: [ids[0], ...ids], awakenedSingularities: ids,
    reincarnationCount: 5, leylineLevel: 1e12, swordVaultLevel: 1e12, starDustLevel: 1e12,
    lifeDoctrine: 'polymath', sectCauldronLife: 5, everDaoTiers: { sect_court: 7 },
  });
  expect(singularitySeats(state)).toBe(6);
  const entries = singularityContributions(state);
  expect(entries).toHaveLength(6);
  expect(new Set(entries.map(({ id }) => id)).size).toBe(6);
  const stats = computeDerivedStats(state);
  const { starMight, sinkMight } = stats.growthLayers;
  const sealMight = stats.singularities!.multiplier;
  expect(sealMight).toBeLessThanOrEqual(1.69);
  expect(1.55 * sealMight * sinkMight).toBeLessThanOrEqual(5.90);
  expect(starMight * sealMight * sinkMight).toBeLessThanOrEqual(5.90);
});

it('V20 旧键首载、导入码和 V21 回读保留已付本命、装备、极境、账本及仪轨', () => {
  const saveTime = Date.now();
  const state = atRealm(7, { ...build, daoTiers: { gear_soul: 3, sect_court: 3 },
    awakenedSingularities: ['sect_court', 'gear_soul'], activeSingularities: ['gear_soul', 'sect_court'],
    everAwakenedSingularities: ['market_tycoon'], weaponForgeTier: { [natal]: 3 },
    ...equipmentPatch({ weapon: null, armor: null, artifact: null, ornament: null, natal }),
    retreatBonusQi: 71.25, towerManualFirstClears: [5, 25, 80],
    sectRts: { ...createInitialState().sectRts, firstClearedVeins: ['jade_spring'] },
    spirit: 8000, spiritStones: 200_000, lastSavedAt: saveTime,
  });
  const raw = JSON.stringify({ ...state, ...startRefining(state, natal, 'silver', 'stones', () => 0), schemaVersion: 20 });
  const loaded = parseSave(raw, saveTime)!;
  const auto = advanceTowerAuto({ ...loaded, bestTowerWave: 29 }, 12, { ...computeDerivedStats(loaded), swordDamage: 1e9 });
  expect(parseSave(serializeSave({ ...loaded, ...auto }), saveTime)).toMatchObject({
    bestTowerWave: 30, towerPeakWave: 30, towerRewardWave: 30, towerManualFirstClears: [5, 25, 80],
  });
  expect(loaded).toMatchObject({ schemaVersion: 21, daoTiers: { gear_soul: 4, sect_court: 4 }, everDaoTiers: { market_tycoon: 4 },
    legacyV20Privileges: { natalSlot: true, sectInfusion: true, fullSeals: ['sect_court', 'gear_soul'] },
    equippedBySlot: state.equippedBySlot, activeSingularities: state.activeSingularities, retreatBonusQi: 71.25,
    towerManualFirstClears: state.towerManualFirstClears, sectRts: state.sectRts, swordGrimoire: [], tamedSwordSpirits: [], crossRealmRecords: [],
    refiningTrial: { relicId: natal, strike: 0 } });
  expect(SAVE_KEY).toBe('wendao_changsheng_save_v1');
  expect(effectiveNatalForgeTier(loaded, natal)).toBe(3);
  expect(effectiveTierScale(loaded, 'gear_soul')).toBe(1);
  const advanced = { ...loaded, daoTiers: { ...loaded.daoTiers, gear_soul: 5 } };
  expect(effectiveTierScale(advanced, 'gear_soul')).toBe(1);
  expect(swordShare(advanced, 'combo')).toBe(1);
  expect(decodeSave(encodeSave(raw))).toEqual(loaded);
  expect(parseSave(serializeSave(loaded, saveTime), saveTime)).toEqual(loaded);
  expect(resetMortalLife(loaded, createInitialState(), null, 0).legacyV20Privileges).toBeNull();

  const prior = useGameStore.getState();
  try {
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      setItem: (key: string, value: string) => storage.set(key, value),
      getItem: (key: string) => storage.get(key) ?? null,
    });
    expect(useGameStore.getState().importSaveBase64(encodeSave(raw))).toBe(true);
    expect(useGameStore.getState().daoTiers).toEqual(loaded.daoTiers);
    expect(useGameStore.getState().refiningTrial).toEqual(loaded.refiningTrial);
    expect(useGameStore.getState().importSaveBase64(raw)).toBe(true);
    expect(useGameStore.getState().legacyV20Privileges).toEqual(loaded.legacyV20Privileges);
  } finally {
    vi.unstubAllGlobals();
    useGameStore.setState(prior, true);
  }
});
