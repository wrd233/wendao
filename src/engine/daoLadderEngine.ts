import { getActiveSynergies } from '../data/codex';
import { DAO_CLUES, DAO_LADDER } from '../data/daoLadder';
import { activeTechniqueCombos, TECHNIQUE_MASTERY_RANKS } from '../data/gearDepth';
import { SINGULARITIES } from '../data/singularities';
import type { DaoClue, DaoClueSource, GameState, SingularityId } from '../types/game';
import { curioResonanceScore } from './curioEngine';
import { natalForgeTier, techniqueMasteryRank } from './gearDepthEngine';
import { awakenSingularity, singularityStatus } from './singularityEngine';

export type DaoState = Pick<GameState, 'daoTiers' | 'awakenedSingularities'>;
export const daoTier = (state: DaoState, id: SingularityId) =>
  state.awakenedSingularities.includes(id) ? 4 : state.daoTiers[id] ?? 0;
export const daoPity = (state: GameState, id: SingularityId) => state.daoPity[id] ?? 0;
export const daoDots = (tier: number) => '◆'.repeat(tier) + '◇'.repeat(4 - tier);

export function mainTechniqueCombos(state: GameState) {
  return activeTechniqueCombos(state.equippedTechniques).filter(({ pair }) =>
    pair.some((technique) => technique === state.mainTechniqueId));
}

export function daoClueText({ dao, source }: DaoClue) {
  const clues: typeof DAO_CLUES & Partial<Record<SingularityId, Partial<Record<DaoClueSource, readonly [string, string]>>>> = DAO_CLUES;
  return clues[dao]?.[source];
}

export function daoDeals(state: GameState) {
  return state.daoClues.filter(({ dao, purchased }) => dao === 'market_tycoon' && purchased).length;
}

function hasPriorProof(state: GameState, id: SingularityId, tier: number): boolean {
  const e = state.daoEvidence;
  switch (id) {
    case 'alchemy_sage':
      return [
        (e.manualBrews ?? 0) >= 1,
        state.daoClues.some((clue) => clue.dao === id && clue.verified) && (e.experimentalRecipes?.length ?? 0) >= 2,
        (e.fireBrews ?? 0) >= 3 || (e.poisonBursts ?? 0) >= 20,
      ][tier - 1];
    case 'market_tycoon':
      return [
        !!e.lockedPurchase && getActiveSynergies(state.discoveredCodex, state.realmIndex).length > 0,
        daoDeals(state) >= 1,
        (e.craftedCurios ?? 0) >= 1 && (e.displayedCurioResonance ?? 0) >= 2 && curioResonanceScore(state) >= 2,
      ][tier - 1];
    case 'gear_soul': {
      const main = state.mainTechniqueId;
      return [
        (e.weaponForms?.length ?? 0) >= 2 && !!state.natalWeaponId && natalForgeTier(state, state.natalWeaponId) >= 1,
        !!e.lockedMythic || !!main && !!state.techniqueBranch[main] && techniqueMasteryRank(state.techniqueMasteryExp[main]) >= 3 &&
          (e.combatMastery?.[main] ?? 0) >= TECHNIQUE_MASTERY_RANKS[2].exp,
        !!e.thunderInscribed && mainTechniqueCombos(state).some(({ id: combo }) => e.combatCombos?.includes(combo + ':' + main)),
      ][tier - 1];
    }
    case 'cave_world':
      return [(e.formations?.length ?? 0) >= 2, !!e.placedWonder, !!e.secondaryCycle][tier - 1];
    case 'meridian_innate':
      return [state.unlockedMeridians.length > 0, state.unlockedMeridians.includes('small_cycle'), state.meridianOverclockLevel > 0][tier - 1];
    case 'talent_sovereign':
      return [state.unlockedTalents.length > 0, state.litConstellations.length > 0, state.starCoreSockets.some(Boolean)][tier - 1];
    case 'sect_court':
      return [state.sect.disciples.length > 0, state.sect.controlledVeins.length > 0, state.sect.faith > 0][tier - 1];
  }
}

export function daoTierStatus(state: GameState, id: SingularityId) {
  const tier = daoTier(state, id);
  const next = DAO_LADDER[id].tiers[tier];
  const realmMet = !!next && state.realmIndex >= next[1];
  const familiar = realmMet && tier < 2 && (state.everDaoTiers[id] ?? 0) > tier;
  const extreme = tier === 3 && realmMet ? singularityStatus(state, id) : null;
  const ready = realmMet && state.unlockedSystems.includes(SINGULARITIES[id].system) &&
    (familiar || (extreme ? extreme.ready : hasPriorProof(state, id, tier + 1)));
  return { tier, next, familiar, ready, extreme };
}

export function advanceDaoTier(state: GameState, id: SingularityId): Partial<GameState> | null {
  const { tier, ready } = daoTierStatus(state, id);
  if (!ready) return null;
  const reached = tier + 1;
  return {
    ...reached === 4 ? awakenSingularity(state, id) : null,
    daoTiers: { ...state.daoTiers, [id]: reached },
    everDaoTiers: { ...state.everDaoTiers, [id]: Math.max(reached, state.everDaoTiers[id] ?? 0) },
  };
}

export function recordDaoActivity(state: GameState, id: SingularityId, candidates: readonly Omit<DaoClue, 'dao' | 'verified'>[], random = Math.random) {
  if (daoTier(state, id) < 1 || daoTier(state, id) >= 4) return {};
  const missing = candidates.filter(({ source }) => !state.daoClues.some((clue) => clue.dao === id && clue.source === source));
  if (!missing.length) return {};
  const pity = daoPity(state, id);
  if (pity < 3 && random() >= .25) return { daoPity: { ...state.daoPity, [id]: pity + 1 } };
  return {
    daoPity: { ...state.daoPity, [id]: 0 },
    daoClues: [...state.daoClues, { ...missing[Math.floor(random() * missing.length)], dao: id, verified: false }],
  };
}

export function verifyDaoClue(state: GameState, id: SingularityId, source: DaoClueSource) {
  return state.daoClues.some((clue) => clue.dao === id && clue.source === source && !clue.verified)
    ? { daoClues: state.daoClues.map((clue) => clue.dao === id && clue.source === source ? { ...clue, verified: true } : clue) }
    : {};
}


export function verifyWeaponClue(state: GameState, source: DaoClueSource): Partial<Pick<GameState, 'daoClues' | 'relicEssence'>> {
  const proof = verifyDaoClue(state, 'gear_soul', source);
  return proof.daoClues ? { ...proof, relicEssence: state.relicEssence + 25 } : {};
}
