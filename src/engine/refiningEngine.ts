import { daoTier, daoTierStatus, recordDaoActivity, verifyWeaponClue } from './daoLadderEngine';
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
    guardCost: Math.ceil(tier.guardCost * multiplier * (state.unlockedTalents.includes('thunder_ward') ? .65 : 1)),
  };
}

export function canBeginRefining(state: GameState, relicId: string, tier: RefiningTier, payment: RefiningPayment) {
  if (state.ascensionTrial || state.ascensionResult) return false;
  const cost = refiningCosts(state, tier);
  return state.realmIndex >= tier.realmIndex && state.ownedRelics.includes(relicId) && state.spirit >= cost.minSpirit &&
    !state.tribulation && !state.tribulationResult && !state.refiningTrial && !state.refiningResult &&
    (payment === 'stones' ? state.spiritStones >= cost.stones : state.heartDemon >= cost.karma);
}

export function swordThunderExamOffer(state: GameState) {
  const relicId = state.natalWeaponId;
  if (!relicId || !state.equippedRelics.includes(relicId) || state.swordTrials.thunderProof || state.daoEvidence.thunderInscribed ||
    daoTier(state, 'gear_soul') !== 3 || state.realmIndex < 4 || state.realmIndex >= 6) return null;
  const detail = daoTierStatus(state, 'gear_soul').detail;
  if (!detail?.terms) return null;
  const tier = REFINING_TIER_MAP.silver;
  const { examCost, examWindow, examAttack } = detail.terms;
  return {
    relicId, stones: Math.ceil(tier.stones * examCost), minSpirit: Math.ceil(tier.minSpirit * examCost),
    guardCost: Math.ceil(tier.guardCost * examCost), guardWindow: examWindow, attack: examAttack,
  };
}

export function startRefining(state: GameState, relicId: string, tierId: string, payment: RefiningPayment, random = Math.random, daoExam = false) {
  if (!Object.hasOwn(REFINING_TIER_MAP, tierId) || (payment !== 'stones' && payment !== 'karma')) return null;
  const tier = REFINING_TIER_MAP[tierId];
  const offer = daoExam ? swordThunderExamOffer(state) : null;
  if (daoExam ? !offer || offer.relicId !== relicId || state.spirit < offer.minSpirit || state.spiritStones < offer.stones ||
    state.tribulation || state.tribulationResult || state.refiningTrial || state.refiningResult || state.ascensionTrial || state.ascensionResult
    : !canBeginRefining(state, relicId, tier, payment)) return null;
  const normal = refiningCosts(state, tier);
  const cost = offer ?? normal;
  const level = relicSpiritLevel(state.relicSpiritExp[relicId] ?? 0);
  const maxHp = 100 + level * 2 + Math.min(12, state.tribulationFoundation);
  const wildcardWeight = hasKarmaClear(state, 'thunder_pool') ? 2 * (INSCRIPTIONS.length - 1) / (INSCRIPTIONS.length - 2) : 1;
  const affix = pickWeighted(INSCRIPTIONS, ({ id }) => id === 'set_wildcard' ? wildcardWeight : 1, random);
  const refiningTrial: RefiningTrial = {
    relicId, tierId, affixId: affix.id, maxHp, hp: maxHp, strike: 0, strikeTimeLeft: strikeDuration(0),
    relicCharges: 1 + Math.floor(level / 4), guard: null, insight: 0, lastHit: null,
    ...(offer ? { daoExam: { guardCost: offer.guardCost, guardWindow: offer.guardWindow, attack: offer.attack } } : {}),
    strain: state.activeSchoolId === 'jiuyou' ? 0 : Math.min(2, Math.floor(state.heartDemon / 120)) + Number(payment === 'karma'),
  };
  return {
    refiningTrial,
    spiritStones: state.spiritStones - (payment === 'stones' ? cost.stones : 0),
    heartDemon: state.heartDemon - (payment === 'karma' ? normal.karma : 0),
  };
}

export function guardRefining(state: GameState, guard: 'spirit' | 'relic') {
  const trial = state.refiningTrial;
  if (!trial) return null;
  const defended = lightningGuard(trial, guard, state.spirit,
    trial.daoExam?.guardCost ?? refiningCosts(state, REFINING_TIER_MAP[trial.tierId]).guardCost, trial.daoExam?.guardWindow);
  return defended ? { refiningTrial: { ...defended.trial, guardedByPlayer: true as const, manualGuards: (trial.manualGuards ?? 0) + 1 }, spirit: defended.spirit } : null;
}

export function advanceRefining(state: GameState, elapsedSec: number): { nextState: Partial<GameState>; result: RefiningResult | null; struck: boolean } {
  const initial = state.refiningTrial;
  if (!initial || !Number.isFinite(elapsedSec) || elapsedSec <= 0) return { nextState: {}, result: null, struck: false };
  let trial: RefiningTrial = initial;
  const tier = REFINING_TIER_MAP[trial.tierId];
  const lightning = initial.daoExam ? tier.lightning.map((value) => value * initial.daoExam!.attack) : tier.lightning;
  let remaining = elapsedSec;
  let struck = false;
  while (remaining > 0) {
    const advanced = advanceLightning(trial, lightning, remaining, trial.strain);
    trial = advanced.trial;
    remaining = advanced.remainingSec;
    struck ||= advanced.outcome !== 'waiting';
    if (advanced.outcome === 'success' || advanced.outcome === 'failed') {
      const passed = advanced.outcome === 'success' && !!trial.guardedByPlayer;
      if (trial.daoExam) return {
        nextState: {
          refiningTrial: null,
          ...(passed ? { swordTrials: { ...state.swordTrials, thunderProof: true } } : {}),
        },
        result: { relicId: trial.relicId, inscription: null, daoProof: passed },
        struck,
      };
      const completeNine = passed && trial.manualGuards === lightning.length;
      const inscription = advanced.outcome === 'success' ? { id: trial.affixId, tierId: trial.tierId } : null;
      const clue = recordDaoActivity(state, 'gear_soul', [{ source: 'refining' }]);
      const proof = inscription ? verifyWeaponClue({ ...state, ...clue }, 'refining') : {};
      return {
        nextState: {
          ...clue, ...proof,
          ...(inscription && trial.guardedByPlayer ? { daoEvidence: { ...state.daoEvidence, thunderInscribed: true } } : {}),
          refiningTrial: null,
          ...(completeNine ? { swordTrials: { ...state.swordTrials,
            nineThunderRelics: [...new Set([...state.swordTrials.nineThunderRelics, trial.relicId])],
          } } : {}),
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
