import { activeSealRelease, daoTier } from './daoLadderEngine';
import { carriesUnusedProof } from './daoInheritanceEngine';
import { sectExpeditionUnlocked, sectFoundingUnlocked, sectInfusionUnlocked } from './progressionUnlocks';
import { doctrineCost } from '../data/singularities';
import { grantCurio } from './curioEngine';
import { talentPointGrant } from './talentEngine';
import { hasConstellation } from './constellationEngine';
import { hasTalent, spiritResonance } from './talentEngine';
import { HERB_MAP } from '../data/herbs';
import { SOFT_CAPS } from '../data/balance';
import { destinyBonuses } from '../data/destinies';
import {
  BASE_OUTER_DISCIPLES, DISCIPLE_JOBS, DISCIPLE_NAMES, DISCIPLE_TRAITS, FAITH_CAP, MAX_DISCIPLE_RANK,
  MAX_FREE_RECRUIT_REFRESHES, MAX_TOTAL_DISCIPLES, RECRUIT_POOL_SIZE, RECRUIT_REFRESH_SECONDS,
  SECT_CYCLE_SECONDS, SPIRIT_ROOTS, VEIN_MAP, rtsVeinIncome, SECT_LEGACY_VEIN_COUNT,
} from '../data/sect';
import { getRealmByIndex, realmStonePrice } from '../data/realms';
import type { GameState } from '../types/game';
import type { Disciple, DiscipleJob, DiscipleTier, SectRecruitCandidate, SectReport, SectRoot, SectState } from '../types/longLife';
import type { DerivedStats } from '../types/modifiers';
import { hyperbolic, softcap } from './mathCurves';
import { creditDaoEssence, highFaithEssence } from './lawEngine';
import { hereditaryVeinRates } from './sectLegacyEngine';
import { advanceSectDrills } from './sectTeachingEngine';
import { sectSealProduction } from './singularityEngine';

export function createSectState(): SectState {
  return { name: null, disciples: [], serial: 0, faith: 0, controlledVeins: [], expedition: null };
}

export function emptySectReport(): SectReport {
  return { stones: 0, faith: 0, veinFaith: 0, herbs: {}, fragments: 0, securedVeinId: null, contestedVeinId: null };
}

export function sectFoundingCost(state: GameState) {
  return carriesUnusedProof(state, 'sect_court') ? 0 : Math.round(.12 * realmStonePrice(state.realmIndex));
}

export function foundSect(state: GameState, proposed: string) {
  const name = proposed.trim();
  const cost = sectFoundingCost(state);
  if (!sectFoundingUnlocked(state) || state.sect.name || !name || [...name].length > 16 || state.spiritStones < cost) return null;
  return { sect: { ...state.sect, name }, spiritStones: state.spiritStones - cost,
    ...(cost === 0 ? { daoEvidence: { ...state.daoEvidence, carriedProofSpent: true } } : {}) };
}

export function isInnerDisciple(disciple: Pick<Disciple, 'tier'>): boolean {
  return (disciple.tier ?? 'inner') === 'inner';
}

export function innerDiscipleLimit(state: GameState): number {
  const tier = daoTier(state, 'sect_court');
  if (tier >= 6) return 10;
  if (tier >= 5) return 9;
  if (tier >= 4) return 8;
  if (tier >= 3) return 7;
  return 6;
}

export function totalDiscipleLimit(state: GameState): number {
  return Math.min(MAX_TOTAL_DISCIPLES, BASE_OUTER_DISCIPLES + state.sect.controlledVeins.length);
}

export function innerDisciples(state: GameState): Disciple[] {
  return state.sect.disciples.filter(isInnerDisciple);
}

export function outerDisciples(state: GameState): Disciple[] {
  return state.sect.disciples.filter((d) => !isInnerDisciple(d));
}

export function bestJobForDisciple(disciple: Pick<Disciple, 'root' | 'trait'>): DiscipleJob {
  const jobs: DiscipleJob[] = ['mine', 'garden', 'expedition', 'guard'];
  const rootJob = SPIRIT_ROOTS[disciple.root as SectRoot]?.job;
  const traitOut = DISCIPLE_TRAITS[disciple.trait]?.output ?? {};
  let best: DiscipleJob = 'mine';
  let bestScore = -1;
  for (const job of jobs) {
    const score = (rootJob === job ? 1.17 : 1) * (traitOut[job] ?? 1);
    if (score > bestScore) {
      bestScore = score;
      best = job;
    }
  }
  return best;
}

export function recruitmentCost(state: GameState) {
  const count = state.sect.disciples.length;
  const base = Math.round(.04 * realmStonePrice(state.realmIndex));
  if (count < 6) return base + count * 950;
  return base + 5 * 950 + Math.min(12, count - 5) * 450;
}

function makeCandidate(serialHint: number, usedNames: Set<string>, random = Math.random, forcedRoot?: SectRoot): SectRecruitCandidate {
  const roots = Object.keys(SPIRIT_ROOTS) as SectRoot[];
  const traits = Object.keys(DISCIPLE_TRAITS);
  const root = forcedRoot ?? roots[Math.floor(random() * roots.length)];
  const trait = traits[Math.floor(random() * traits.length)];
  let name: string = DISCIPLE_NAMES[Math.floor(random() * DISCIPLE_NAMES.length)];
  for (let i = 0; i < DISCIPLE_NAMES.length && usedNames.has(name); i++) {
    name = DISCIPLE_NAMES[(serialHint + i) % DISCIPLE_NAMES.length];
  }
  usedNames.add(name);
  const uid = `${serialHint}_${Math.floor(random() * 1e6)}`;
  return { uid, name, root, trait };
}

export function generateRecruitPool(state: GameState, random = Math.random, biasRoot?: SectRoot | null): SectRecruitCandidate[] {
  const used = new Set(state.sect.disciples.map((d) => d.name));
  const activeBias = daoTier(state, 'sect_court') >= 3 ? (biasRoot ?? state.sect.recruitBiasRoot ?? null) : null;
  return Array.from({ length: RECRUIT_POOL_SIZE }, (_, index) =>
    makeCandidate(state.sect.serial + index + 1, used, random, index === 0 && activeBias ? activeBias : undefined),
  );
}

export function recruitRefreshCost(state: GameState) {
  const free = state.sect.freeRecruitRefreshes ?? 1;
  return {
    free: free > 0,
    freeCount: free,
    faith: 45,
    stones: Math.round(.012 * realmStonePrice(state.realmIndex)),
  };
}

export function refreshRecruitPool(
  state: GameState,
  payment: 'free' | 'faith' | 'stones',
  biasRoot?: SectRoot | null,
  random = Math.random,
): Partial<GameState> | null {
  if (state.realmIndex < 6 || !state.sect.name) return null;
  const cost = recruitRefreshCost(state);
  const nextBias = biasRoot !== undefined ? (daoTier(state, 'sect_court') >= 3 ? biasRoot : null) : (state.sect.recruitBiasRoot ?? null);
  let nextFaith = state.sect.faith;
  let nextStones = state.spiritStones;
  let nextFree = cost.freeCount;
  if (payment === 'free') {
    if (nextFree <= 0) return null;
    nextFree -= 1;
  } else if (payment === 'faith') {
    if (nextFaith < cost.faith) return null;
    nextFaith -= cost.faith;
  } else {
    if (nextStones < cost.stones) return null;
    nextStones -= cost.stones;
  }
  const pool = generateRecruitPool(state, random, nextBias);
  return {
    spiritStones: nextStones,
    sect: {
      ...state.sect,
      faith: nextFaith,
      recruitPool: pool,
      freeRecruitRefreshes: nextFree,
      recruitBiasRoot: nextBias,
    },
  };
}

export function recruitFromPool(state: GameState, uid: string, random = Math.random) {
  const cost = recruitmentCost(state);
  const pool = state.sect.recruitPool ?? [];
  const candidate = pool.find((c) => c.uid === uid);
  if (state.realmIndex < 6 || !state.sect.name || !candidate ||
    state.sect.disciples.length >= totalDiscipleLimit(state) || state.spiritStones < cost) return null;
  const id = state.sect.serial + 1;
  const tier: DiscipleTier = innerDisciples(state).length < innerDiscipleLimit(state) ? 'inner' : 'outer';
  const disciple: Disciple = {
    id,
    name: candidate.name,
    root: candidate.root,
    trait: candidate.trait,
    rank: 1,
    job: tier === 'outer' ? bestJobForDisciple(candidate) : 'mine',
    progressSec: 0,
    tier,
  };
  const used = new Set([...state.sect.disciples.map((d) => d.name), disciple.name, ...pool.map((c) => c.name)]);
  const replacement = makeCandidate(id + 1, used, random);
  const nextPool = pool.map((c) => c.uid === uid ? replacement : c);
  return {
    disciple,
    nextState: {
      sect: { ...state.sect, serial: id, disciples: [...state.sect.disciples, disciple], recruitPool: nextPool },
      spiritStones: state.spiritStones - cost,
    },
  };
}

export function recruitDisciple(state: GameState, random = Math.random) {
  const cost = recruitmentCost(state);
  if (state.realmIndex < 6 || !state.sect.name || state.sect.disciples.length >= totalDiscipleLimit(state) || state.spiritStones < cost) return null;
  const roots = Object.keys(SPIRIT_ROOTS);
  const traits = Object.keys(DISCIPLE_TRAITS);
  const id = state.sect.serial + 1;
  const tier: DiscipleTier = innerDisciples(state).length < innerDiscipleLimit(state) ? 'inner' : 'outer';
  const root = roots[Math.floor(random() * roots.length)];
  const trait = traits[Math.floor(random() * traits.length)];
  const disciple: Disciple = {
    id,
    name: DISCIPLE_NAMES[(id - 1) % DISCIPLE_NAMES.length],
    root,
    trait,
    rank: 1,
    job: tier === 'outer' ? bestJobForDisciple({ root, trait }) : 'mine',
    progressSec: 0,
    tier,
  };
  return { disciple, nextState: { sect: { ...state.sect, serial: id, disciples: [...state.sect.disciples, disciple] }, spiritStones: state.spiritStones - cost } };
}

export function setDiscipleTier(state: GameState, id: number, targetTier: DiscipleTier): Partial<GameState> | null {
  const disciple = state.sect.disciples.find((d) => d.id === id);
  if (!disciple || !state.sect.name || state.realmIndex < 6 || state.sectTournament?.status === 'active') return null;
  if (state.sect.expedition?.discipleId === id) return null;
  const currentTier: DiscipleTier = isInnerDisciple(disciple) ? 'inner' : 'outer';
  if (currentTier === targetTier) return null;
  if (targetTier === 'inner' && innerDisciples(state).length >= innerDiscipleLimit(state)) return null;

  const disciples = state.sect.disciples.map((d) => d.id === id
    ? { ...d, tier: targetTier, job: targetTier === 'outer' ? bestJobForDisciple(d) : d.job }
    : d);
  const patch: Partial<GameState> = { sect: { ...state.sect, disciples } };
  if (targetTier === 'outer') {
    if (state.chiefDiscipleId === id) patch.chiefDiscipleId = null;
    const lesson = state.sectTeaching[id];
    if (lesson && (lesson.relicId || lesson.supply)) {
      const nextLesson = { ...lesson };
      delete nextLesson.relicId;
      delete nextLesson.supply;
      const nextTeaching = { ...state.sectTeaching };
      if (Object.keys(nextLesson).length) nextTeaching[id] = nextLesson;
      else delete nextTeaching[id];
      patch.sectTeaching = nextTeaching;
    }
  }
  return patch;
}

export function dismissDisciple(state: GameState, id: number): {
  disciple: Disciple;
  refundStones: number;
  refundFaith: number;
  nextState: Partial<GameState>;
} | null {
  const disciple = state.sect.disciples.find((d) => d.id === id);
  if (!disciple || !state.sect.name || state.realmIndex < 6) return null;
  if (state.sect.expedition?.discipleId === id || state.sectTournament?.status === 'active') return null;
  const training = state.discipleTraining[id] ?? 0;
  const refundStones = disciple.rank > 1 ? Math.round((disciple.rank - 1) * 0.015 * realmStonePrice(state.realmIndex)) : 0;
  const rawFaith = (disciple.rank - 1) * 40 + Math.floor(training * 0.15);
  const refundFaith = Math.min(Math.max(0, FAITH_CAP - state.sect.faith), rawFaith);

  const nextTeaching = { ...state.sectTeaching };
  delete nextTeaching[id];
  const nextTraining = { ...state.discipleTraining };
  delete nextTraining[id];
  const nextDisciples = state.sect.disciples.filter((d) => d.id !== id);
  return {
    disciple,
    refundStones,
    refundFaith,
    nextState: {
      spiritStones: state.spiritStones + refundStones,
      chiefDiscipleId: state.chiefDiscipleId === id ? null : state.chiefDiscipleId,
      sectTeaching: nextTeaching,
      discipleTraining: nextTraining,
      sect: {
        ...state.sect,
        faith: state.sect.faith + refundFaith,
        disciples: nextDisciples,
      },
    },
  };
}

export function autoAssignOuterDisciples(state: GameState): SectState | null {
  if (!state.sect.name || state.realmIndex < 6) return null;
  let changed = false;
  const disciples = state.sect.disciples.map((d) => {
    if (isInnerDisciple(d) || state.sect.expedition?.discipleId === d.id) return d;
    const ideal = bestJobForDisciple(d);
    if (d.job === ideal) return d;
    changed = true;
    return { ...d, job: ideal, progressSec: 0 };
  });
  return changed ? { ...state.sect, disciples } : null;
}

export function traitRerollCost(disciple: Pick<Disciple, 'traitRerolls'>): number {
  return Math.min(900, 300 + (disciple.traitRerolls ?? 0) * 150);
}

export function rollTraitChoices(disciple: Pick<Disciple, 'trait'>, random = Math.random): string[] {
  const pool = Object.keys(DISCIPLE_TRAITS).filter((key) => key !== disciple.trait);
  const picked: string[] = [];
  while (picked.length < 3 && pool.length > 0) {
    const idx = Math.floor(random() * pool.length);
    picked.push(pool.splice(idx, 1)[0]);
  }
  return picked;
}

export function applyDiscipleTraitReroll(state: GameState, id: number, newTrait: string | null): Partial<GameState> | null {
  const disciple = state.sect.disciples.find((d) => d.id === id);
  if (!disciple || !state.sect.name || state.realmIndex < 6 || daoTier(state, 'sect_court') < 2) return null;
  if (state.sect.expedition?.discipleId === id || state.sectTournament?.status === 'active') return null;
  if (newTrait !== null && (!Object.hasOwn(DISCIPLE_TRAITS, newTrait) || newTrait === disciple.trait)) return null;
  const cost = traitRerollCost(disciple);
  if (state.sect.faith < cost) return null;
  const disciples = state.sect.disciples.map((d) => d.id === id
    ? { ...d, trait: newTrait ?? d.trait, traitRerolls: (d.traitRerolls ?? 0) + 1 }
    : d);
  return {
    sect: { ...state.sect, faith: state.sect.faith - cost, disciples },
  };
}

export function assignDisciple(state: GameState, id: number, job: DiscipleJob): SectState | null {
  const disciple = state.sect.disciples.find((item) => item.id === id);
  if (state.realmIndex < 6 || !state.sect.name || !disciple || disciple.job === job || !Object.hasOwn(DISCIPLE_JOBS, job) || state.sect.expedition?.discipleId === id) return null;
  return { ...state.sect, disciples: state.sect.disciples.map((item) => item.id === id ? { ...item, job, progressSec: 0 } : item) };
}

export function infusionCost(state: GameState, disciple: Disciple) {
  return Math.floor(getRealmByIndex(state.realmIndex).qiCap * (.055 + .032 * (disciple.rank - 1)) * (hasTalent(state, 'spirit_infusion') ? .60 : 1) *
    (disciple.rank >= 3 ? doctrineCost(state, 'sect_court') * (1 + .14 * (disciple.rank - 2)) : 1));
}

export function infusionStoneCost(state: GameState, disciple: Disciple) {
  return disciple.rank <= 2 ? Math.round(.035 * realmStonePrice(state.realmIndex)) : 0;
}

export const discipleRankLimit = (state: GameState) => sectInfusionUnlocked(state) ? MAX_DISCIPLE_RANK : 4;

export function infuseDisciple(state: GameState, id: number) {
  const disciple = state.sect.disciples.find((item) => item.id === id);
  if (state.realmIndex < 6 || !state.sect.name || !disciple || disciple.rank >= discipleRankLimit(state)) return null;
  const cost = infusionCost(state, disciple);
  const stones = infusionStoneCost(state, disciple);
  if (state.qi < cost || state.spiritStones < stones) return null;
  return {
    qi: state.qi - cost, spiritStones: state.spiritStones - stones,
    sect: { ...state.sect, disciples: state.sect.disciples.map((item) => item.id === id ? { ...item, rank: item.rank + 1 } : item) },
  };
}

export function disciplePower(disciple: Disciple, training = 0): number {
  const root = SPIRIT_ROOTS[disciple.root as keyof typeof SPIRIT_ROOTS];
  return Math.round((150 * disciple.rank ** 1.46 + training * .1) * root.power * DISCIPLE_TRAITS[disciple.trait].power);
}

export function availableVein(state: GameState, id: string): boolean {
  const vein = VEIN_MAP[id];
  return !!vein && (vein.tier === 1 || sectExpeditionUnlocked(state)) &&
    !state.sect.controlledVeins.includes(id) && vein.prerequisite.every((required) => state.sect.controlledVeins.includes(required));
}

export function startExpedition(state: GameState, id: string, discipleId: number): SectState | null {
  const disciple = state.sect.disciples.find((item) => item.id === discipleId);
  if (state.realmIndex < 6 || !state.sect.name || state.sect.expedition || disciple?.job !== 'guard' || !availableVein(state, id)) return null;
  return { ...state.sect, expedition: { veinId: id, discipleId, remainingSec: VEIN_MAP[id].seconds, contested: false } };
}

export function manifestationPower(state: GameState, stats: DerivedStats) {
  const base = Math.sqrt(stats.swordDamage * stats.swordCount * stats.swordAttackSpeed * 15 + stats.caveLaserDps * 13) * 5;
  return Math.floor(base * (destinyBonuses(state)?.manifestationPower ?? 1));
}

export function manifestationCost(state: GameState) {
  return Math.floor(getRealmByIndex(state.realmIndex).qiCap * .028);
}

export function canManifestAtVein(state: GameState, stats: DerivedStats): boolean {
  const expedition = state.sect.expedition;
  if (state.rescueEvent?.source === 'sect') return false;
  if (state.realmIndex < 6 || !state.sect.name || !expedition?.contested || !availableVein(state, expedition.veinId)) return false;
  const vein = VEIN_MAP[expedition.veinId];
  return manifestationPower(state, stats) >= vein.defense && state.spirit >= vein.spiritMin && state.qi >= manifestationCost(state);
}

export function manifestAtVein(state: GameState, stats: DerivedStats) {
  if (!state.sect.expedition || !canManifestAtVein(state, stats)) return null;
  const vein = VEIN_MAP[state.sect.expedition.veinId];
  return { qi: state.qi - manifestationCost(state), spirit: state.spirit - Math.ceil(vein.spiritMin * .18),
    sect: { ...state.sect, controlledVeins: [...state.sect.controlledVeins, vein.id], expedition: null } };
}

export function sectFormationBasis(state: GameState, more: number) {
  if (state.realmIndex < 6 || !state.sect.name) return { flat: 0, bridge: 0, compression: 1, damage: 0 };
  const guardPower = state.sect.disciples.reduce((sum, disciple) => isInnerDisciple(disciple) && disciple.job === 'guard' ? sum + disciplePower(disciple) : sum, 0);
  const outerCount = outerDisciples(state).length;
  const outerMult = 1 + Math.min(0.16, Math.floor(outerCount / 6) * 0.04);
  const flat = (180 + guardPower * .42) * outerMult;
  const faithFactor = state.sect.faith / (state.sect.faith + 3200);
  const bridge = faithFactor * (1 + .12 * Math.min(SECT_LEGACY_VEIN_COUNT, state.sect.controlledVeins.length));
  const raw = flat * more * bridge;
  const damage = softcap(raw, SOFT_CAPS.sectFormation.threshold, SOFT_CAPS.sectFormation.exponent);
  return { flat, bridge, compression: raw > 0 ? damage / raw : 1, damage };
}

function sectProductionFactors(state: GameState) {
  const resonance = spiritResonance(state) * (hasTalent(state, 'spirit_clones') ? 2 : 1) * (hasConstellation(state, 'gouchen') ? 1.65 : 1);
  const { court, faith } = sectSealProduction(state);
  const guardBonus = hasTalent(state, 'spirit_faith') ? 1.65 : 1;
  return { resonance, court, guardBonus, faithMultiplier: resonance * faith * guardBonus };
}

function discipleOutput(disciple: GameState['sect']['disciples'][number]) {
  const root = SPIRIT_ROOTS[disciple.root as keyof typeof SPIRIT_ROOTS];
  return 1.38 ** (disciple.rank - 1) * (root.job === disciple.job ? 1.17 : 1) *
    (DISCIPLE_TRAITS[disciple.trait].output[disciple.job] ?? 1);
}

function guardFaithPerCycle(disciple: Disciple, index: number) {
  return (index === 0 ? 130 : 52) / (3600 / SECT_CYCLE_SECONDS) * 2 * hyperbolic(discipleOutput(disciple), 1);
}

export function sectFaithRate(state: GameState) {
  if (!state.sect.name || state.sect.faith >= FAITH_CAP) return 0;
  const { resonance, faithMultiplier, guardBonus } = sectProductionFactors(state);
  const veins = rtsVeinIncome(state.sect.controlledVeins).faith;
  const guards = state.sect.disciples.filter((d) => isInnerDisciple(d) && d.job === 'guard')
    .reduce((total, disciple, index) => total + guardFaithPerCycle(disciple, index), 0);
  const outerGuardWeight = state.sect.disciples.filter((d) => !isInnerDisciple(d) && d.job === 'guard')
    .reduce((sum, d) => sum + discipleOutput(d), 0);
  const outerGuardFaith = outerGuardWeight > 0
    ? (52 / (3600 / SECT_CYCLE_SECONDS)) * 2 * hyperbolic(outerGuardWeight, 2.2) * 1.4
    : 0;
  return veins * faithMultiplier + (guards + outerGuardFaith) * guardBonus * resonance / SECT_CYCLE_SECONDS + hereditaryVeinRates(state).faith;
}

export function advanceSect(state: GameState, elapsedSec: number, random = Math.random) {
  const report = emptySectReport();
  if (state.realmIndex < 6 || !state.sect.name || !(elapsedSec > 0) || !Number.isFinite(elapsedSec)) return { report, nextState: {} };
  const nextState = advanceSectDrills(state, elapsedSec);

  let expedition = state.sect.expedition;
  let controlledVeins = state.sect.controlledVeins;
  const { resonance, court, faithMultiplier, guardBonus } = sectProductionFactors(state);
  let captureSec = elapsedSec;
  const produceVeins = (ids: string[], seconds: number) => {
    const income = rtsVeinIncome(ids);
    report.stones += seconds * income.stones * resonance * court;
    report.veinFaith += seconds * income.faith * faithMultiplier;
  };

  if (expedition && !expedition.contested) {
    const remaining = expedition.remainingSec - elapsedSec;
    if (remaining > 1e-7) {
      expedition = { ...expedition, remainingSec: remaining };
    } else {
      const disciple = state.sect.disciples.find((item) => item.id === expedition?.discipleId);
      const vein = VEIN_MAP[expedition.veinId];
      if (disciple && state.sectRts.firstClearedVeins.includes(vein.id) && disciplePower(disciple, state.discipleTraining[disciple.id]) >= vein.defense) {
        captureSec = expedition.remainingSec;
        controlledVeins = [...controlledVeins, vein.id];
        expedition = null;
        report.securedVeinId = vein.id;
      } else {
        expedition = { ...expedition, remainingSec: 0, contested: true };
        report.contestedVeinId = vein.id;
        if (!state.rescueEvent && disciple && vein.defense >= 870 && random() < .42) {
          nextState.rescueEvent = { source: 'sect', veinId: vein.id, discipleId: disciple.id };
        }
      }
    }
  }

  produceVeins(state.sect.controlledVeins, captureSec);
  if (captureSec < elapsedSec) produceVeins(controlledVeins, elapsedSec - captureSec);

  const ancestralFront = (state.daoTiers.sect_court ?? 0) >= 5 && !state.daoEvidence.sectHighDefenseWon
    ? controlledVeins.find((id) => VEIN_MAP[id].tier >= 3) : undefined;
  const contestedFront = ancestralFront ?? controlledVeins[state.sectDefenseWins];
  if (sectExpeditionUnlocked(state) && !state.sectInvasion && contestedFront) {
    nextState.sectInvasion = { veinId: contestedFront, serial: state.sectDefenseWins + 1 };
  }

  const addHerbs = (id: string, count: number) => { report.herbs[id] = (report.herbs[id] ?? 0) + count; };
  let guardFaith = 0;
  let guardIndex = 0;
  const outerWeights: Record<DiscipleJob, number> = { mine: 0, garden: 0, expedition: 0, guard: 0 };
  const disciples = state.sect.disciples.map((disciple) => {
    if (!isInnerDisciple(disciple)) {
      outerWeights[disciple.job] += discipleOutput(disciple);
      return disciple;
    }
    const elapsed = disciple.progressSec + elapsedSec * resonance;
    const currentGuard = disciple.job === 'guard' ? guardIndex++ : 0;
    const cycles = Math.floor((elapsed + 1e-7) / SECT_CYCLE_SECONDS);
    if (cycles > 0) {
      const rate = discipleOutput(disciple);
      switch (disciple.job) {
        case 'mine': {
          const before = Math.min(cycles, Math.floor((disciple.progressSec + captureSec * resonance + 1e-7) / SECT_CYCLE_SECONDS));
          report.stones += before * Math.round(rate * (190 + Math.min(SECT_LEGACY_VEIN_COUNT, state.sect.controlledVeins.length) * 32));
          report.stones += (cycles - before) * Math.round(rate * (190 + Math.min(SECT_LEGACY_VEIN_COUNT, controlledVeins.length) * 32));
          break;
        }
        case 'garden': addHerbs(disciple.rank >= 4 ? 'thunder_fungus' : 'crimson_ginseng', cycles * Math.max(1, Math.floor(rate * 2))); break;
        case 'expedition':
          report.stones += cycles * Math.round(rate * 95);
          addHerbs('scorpion_grass', cycles * Math.max(1, Math.floor(rate)));
          if (disciple.rank >= 3 && state.imprintedSweepWave >= 12) report.fragments += cycles;
          break;
        case 'guard': guardFaith += cycles * guardFaithPerCycle(disciple, currentGuard) * guardBonus; break;
      }
    }
    return { ...disciple, progressSec: Math.max(0, elapsed - cycles * SECT_CYCLE_SECONDS) };
  });

  // Outer disciples pool: gentle hyperbolic scaling by hall so large sects feel rewarding without breaking economy
  const outerCycles = (elapsedSec * resonance) / SECT_CYCLE_SECONDS;
  // Keep raw stones continuous through the shared cap. Herbs have independent,
  // already-weighted fractional inventories even while their hall is empty.
  const outerCarry = { crimson_ginseng: 0, scorpion_grass: 0, ...state.sect.outerCarry };
  const harvest = (id: keyof typeof outerCarry, amount: number) => {
    const total = outerCarry[id] + amount;
    const whole = Math.floor(total + 1e-9);
    outerCarry[id] = Math.max(0, total - whole);
    if (whole) addHerbs(id, whole);
  };
  if (outerWeights.mine > 0) {
    const eff = hyperbolic(outerWeights.mine, 2.2) * 1.4;
    const rate = (n: number) => 190 + Math.min(SECT_LEGACY_VEIN_COUNT, n) * 32;
    report.stones += resonance * eff / SECT_CYCLE_SECONDS *
      (captureSec * rate(state.sect.controlledVeins.length) + (elapsedSec - captureSec) * rate(controlledVeins.length));
  }
  if (outerWeights.garden > 0) {
    const eff = hyperbolic(outerWeights.garden, 2.2) * 1.4;
    harvest('crimson_ginseng', outerCycles * eff * 2);
  }
  if (outerWeights.expedition > 0) {
    const eff = hyperbolic(outerWeights.expedition, 2.2) * 1.4;
    report.stones += outerCycles * eff * 95;
    harvest('scorpion_grass', outerCycles * eff);
  }
  if (outerWeights.guard > 0) {
    const eff = hyperbolic(outerWeights.guard, 2.2) * 1.4;
    guardFaith += outerCycles * (52 / (3600 / SECT_CYCLE_SECONDS)) * 2 * eff * guardBonus;
  }

  // Recharge free recruit board refreshes passively
  let freeRecruitRefreshes = state.sect.freeRecruitRefreshes;
  let recruitRefreshProgressSec = state.sect.recruitRefreshProgressSec;
  if (freeRecruitRefreshes !== undefined && freeRecruitRefreshes < MAX_FREE_RECRUIT_REFRESHES) {
    const nextProg = (recruitRefreshProgressSec ?? 0) + elapsedSec;
    const gained = Math.floor(nextProg / RECRUIT_REFRESH_SECONDS);
    if (gained > 0) {
      freeRecruitRefreshes = Math.min(MAX_FREE_RECRUIT_REFRESHES, freeRecruitRefreshes + gained);
      recruitRefreshProgressSec = freeRecruitRefreshes >= MAX_FREE_RECRUIT_REFRESHES ? 0 : nextProg % RECRUIT_REFRESH_SECONDS;
    } else {
      recruitRefreshProgressSec = nextProg;
    }
  }

  const capacity = Math.max(0, FAITH_CAP - state.sect.faith);
  const faith = report.veinFaith + guardFaith;
  const essence = highFaithEssence(state, faith) * court + (court > 1 ? Math.max(0, faith - capacity) * .001 : 0);
  const ancestral = hereditaryVeinRates(state);
  const inheritedSeconds = state.hereditaryVeinId === report.securedVeinId ? captureSec : elapsedSec;
  report.stones += inheritedSeconds * ancestral.stones;
  report.veinFaith += inheritedSeconds * ancestral.faith;
  report.faith = Math.min(capacity, report.veinFaith + guardFaith);
  report.veinFaith = Math.min(capacity, report.veinFaith);
  nextState.sect = {
    ...state.sect,
    disciples, outerCarry,
    controlledVeins,
    expedition,
    faith: state.sect.faith + report.faith,
    ...(freeRecruitRefreshes !== undefined ? { freeRecruitRefreshes } : {}),
    ...(recruitRefreshProgressSec !== undefined ? { recruitRefreshProgressSec } : {}),
  };
  if (essence > 0) nextState.daoEssence = creditDaoEssence(state.daoEssence, essence);
  if (report.stones > 0) nextState.spiritStones = state.spiritStones + report.stones;
  if (report.fragments > 0) nextState.clones = { ...state.clones, fragments: state.clones.fragments + report.fragments };
  if (Object.keys(report.herbs).length) {
    const herbs = { ...state.herbs };
    const codex = new Set(state.discoveredCodex);
    for (const [id, count] of Object.entries(report.herbs)) {
      herbs[id] = (herbs[id] ?? 0) + count;
      codex.add(HERB_MAP[id].codexId);
    }
    nextState.herbs = herbs;
    nextState.discoveredCodex = [...codex];
  }
  return { nextState, report };
}

export function appointChiefDisciple(state: GameState, id: number | null) {
  if (state.realmIndex < 6 || !state.sect.name ||
      (id !== null && !state.sect.disciples.some((disciple) => disciple.id === id))) return null;
  return { chiefDiscipleId: id };
}

export function chiefDiscipleCombat(state: GameState) {
  const chief = state.sect.disciples.find(({ id }) => id === state.chiefDiscipleId);
  if (!chief || state.realmIndex < 6) return undefined;
  const force = Math.min(2.4, .43 + disciplePower(chief, state.discipleTraining[chief.id]) / 980) * (hasTalent(state, 'spirit_apex') ? 1.25 : 1);
  return {
    name: chief.name, interval: Math.max(2, 5 - chief.rank * .38), force,
    style: chief.root === 'water' || chief.root === 'wood' ? 'ward' as const : chief.root === 'fire' ? 'thunder' as const : 'sword' as const,
  };
}

export function sectInvasionOpponent(state: GameState): import('./combat/duelPatterns').DuelOpponent | null {
  const invasion = state.sectInvasion;
  if (!invasion || !sectExpeditionUnlocked(state) || !state.sect.controlledVeins.includes(invasion.veinId)) return null;
  const vein = VEIN_MAP[invasion.veinId];
  return { id: 'sect_invasion_' + invasion.serial, name: vein.name + '·外宗掌旗使',
    openingLine: '将地脉的印信交出来，还可保全山门。', awakeningLine: '既是山河契，便拿第二面旗来争。',
    maxHp: 2400 + vein.defense * 3, damage: 34 + vein.tier * 18, speed: 120, preferredRange: 220,
    patterns: ['cross_grid', 'turret_summon', 'golden_reflect'], forceAwakening: true };
}

export function sectDefenseReward(wins: number, tier: number) {
  const rewards = ['vein_globe', 'incense_tablet', 'sect_compass', 'ancestral_focus'] as const;
  return { curio: rewards[Math.min(wins, rewards.length - 1)], points: 1, stones: 1400 * tier };
}

export function recordSectDefense(state: GameState, serial: number): Partial<GameState> | null {
  if (!state.sectInvasion || state.sectInvasion.serial !== serial || !sectInvasionOpponent(state)) return null;
  const { curio, points, stones } = sectDefenseReward(state.sectDefenseWins, VEIN_MAP[state.sectInvasion.veinId].tier);
  return {
    ...grantCurio(state, curio),
    ...talentPointGrant(state, points),
    daoEvidence: { ...state.daoEvidence, sectRescueWon: true },
    sectInvasion: null, sectDefenseWins: state.sectDefenseWins + 1,
    spiritStones: state.spiritStones + stones,
  };
}

export function elderCombat(state: GameState) {
  const full = activeSealRelease(state, 'sect_court');
  if (!full && !sectInfusionUnlocked(state)) return [];
  const styles = ['sword', 'thunder', 'ward'] as const;
  return (full ? state.sect.disciples : state.sect.disciples.filter(({ job }) => job === 'guard').slice(0, 1)).map((disciple) => ({
    name: disciple.name,
    style: styles[disciple.id % styles.length],
    force: (.8 + disciple.rank * .16) * (full ? .45 + .55 * full : .45),
  }));
}
