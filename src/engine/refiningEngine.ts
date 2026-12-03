import { recordDaoActivity, verifyWeaponClue } from './daoLadderEngine';
import { hasTalent } from './talentEngine';
import { destinyBonuses } from '../data/destinies';
import { hasKarmaClear } from '../data/karmaRealms';
import { pickWeighted } from '../utils/random';
import { INSCRIPTIONS, INSCRIPTION_MAP, REFINING_TIER_MAP } from '../data/refining';
import type { RefiningTier } from '../data/refining';
import type { GameState } from '../types/game';
import type { RefiningResult, RefiningTrial, RelicInscription } from '../types/longLife';
import type { StatModifier } from '../types/modifiers';
import { relicSpiritLevel } from './progressionEngine';
import { advanceLightning, lightningGuard, strikeDuration } from './tribulationEngine';

export type RefiningPayment = 'stones' | 'karma';

export function refiningCosts(state: Pick<GameState, 'activeDestinyId' | 'activeSchoolId' | 'unlockedTalents'>, tier: RefiningTier) {
  const multiplier = (destinyBonuses(state)?.refiningCost ?? 1) * (state.activeSchoolId === 'taixu' ? .62 : 1);
  return {
    stones: Math.ceil(tier.stones * multiplier),
    karma: Math.ceil(tier.karma * multiplier),
    minSpirit: Math.ceil(tier.minSpirit * multiplier),
    guardCost: Math.ceil(tier.guardCost * multiplier * (hasTalent(state, 'thunder_ward') ? .65 : 1)),
  };
}

export function canBeginRefining(state: GameState, relicId: string, tier: RefiningTier, payment: RefiningPayment) {
  if (state.ascensionTrial || state.ascensionResult) return false;
  const cost = refiningCosts(state, tier);
  return state.realmIndex >= tier.realmIndex && state.ownedRelics.includes(relicId) && state.spirit >= cost.minSpirit &&
    !state.tribulation && !state.tribulationResult && !state.refiningTrial && !state.refiningResult &&
    (payment === 'stones' ? state.spiritStones >= cost.stones : state.heartDemon >= cost.karma);
}

export function startRefining(state: GameState, relicId: string, tierId: string, payment: RefiningPayment, random = Math.random) {
  if (!Object.hasOwn(REFINING_TIER_MAP, tierId) || (payment !== 'stones' && payment !== 'karma')) return null;
  const tier = REFINING_TIER_MAP[tierId];
  if (!canBeginRefining(state, relicId, tier, payment)) return null;
  const cost = refiningCosts(state, tier);
  const level = relicSpiritLevel(state.relicSpiritExp[relicId] ?? 0);
  const maxHp = 100 + level * 2 + Math.min(12, state.tribulationFoundation);
  const wildcardWeight = hasKarmaClear(state, 'thunder_pool') ? 2 * (INSCRIPTIONS.length - 1) / (INSCRIPTIONS.length - 2) : 1;
  const affix = pickWeighted(INSCRIPTIONS, ({ id }) => id === 'set_wildcard' ? wildcardWeight : 1, random);
  const refiningTrial: RefiningTrial = {
    relicId, tierId, affixId: affix.id, maxHp, hp: maxHp, strike: 0, strikeTimeLeft: strikeDuration(0),
    relicCharges: 1 + Math.floor(level / 4), guard: null, insight: 0, lastHit: null,
    strain: state.activeSchoolId === 'jiuyou' ? 0 : Math.min(2, Math.floor(state.heartDemon / 120)) + Number(payment === 'karma'),
  };
  return {
    refiningTrial,
    spiritStones: state.spiritStones - (payment === 'stones' ? cost.stones : 0),
    heartDemon: state.heartDemon - (payment === 'karma' ? cost.karma : 0),
  };
}

export function guardRefining(state: GameState, guard: 'spirit' | 'relic') {
  const trial = state.refiningTrial;
  if (!trial) return null;
  const defended = lightningGuard(trial, guard, state.spirit, refiningCosts(state, REFINING_TIER_MAP[trial.tierId]).guardCost);
  return defended ? { refiningTrial: { ...defended.trial, guardedByPlayer: true as const }, spirit: defended.spirit } : null;
}

export function advanceRefining(state: GameState, elapsedSec: number): { nextState: Partial<GameState>; result: RefiningResult | null; struck: boolean } {
  const initial = state.refiningTrial;
  if (!initial || !Number.isFinite(elapsedSec) || elapsedSec <= 0) return { nextState: {}, result: null, struck: false };
  let trial: RefiningTrial = initial;
  const tier = REFINING_TIER_MAP[trial.tierId];
  let remaining = elapsedSec;
  let struck = false;
  while (remaining > 0) {
    const advanced = advanceLightning(trial, tier.lightning, remaining, trial.strain);
    trial = advanced.trial;
    remaining = advanced.remainingSec;
    struck ||= advanced.outcome !== 'waiting';
    if (advanced.outcome === 'success' || advanced.outcome === 'failed') {
      const inscription = advanced.outcome === 'success' ? { id: trial.affixId, tierId: trial.tierId } : null;
      const clue = recordDaoActivity(state, 'gear_soul', [{ source: 'refining' }]);
      const proof = inscription ? verifyWeaponClue({ ...state, ...clue }, 'refining') : {};
      return {
        nextState: {
          ...clue, ...proof,
          ...(inscription && trial.guardedByPlayer ? { daoEvidence: { ...state.daoEvidence, thunderInscribed: true } } : {}),
          refiningTrial: null,
          relicInscriptions: inscription ? { ...state.relicInscriptions, [trial.relicId]: inscription } : state.relicInscriptions,
        },
        result: { relicId: trial.relicId, inscription },
        struck,
      };
    }
  }
  return { nextState: { refiningTrial: trial }, result: null, struck };
}

export function inscriptionModifiers(relicId: string, inscription: RelicInscription, strengthScale = 1): StatModifier[] {
  const affix = INSCRIPTION_MAP[inscription.id];
  const strength = REFINING_TIER_MAP[inscription.tierId].strength * strengthScale;
  return affix.effects.map((effect) => ({
    ...effect,
    id: `inscription_${relicId}_${effect.stat}`,
    source: affix.name,
    value: effect.bucket === 'more' ? 1 + (effect.value - 1) * strength : effect.value * strength,
  }));
}
