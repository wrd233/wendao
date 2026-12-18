import { Math_ceil, Math_floor, Math_min, Number_isFinite, Object_hasOwn } from '../data/natalCraft/builtinRules';
import { K_activeSchoolId, K_ascensionResult, K_ascensionTrial, K_attack, K_bucket, K_companion23, K_daoEvidence, K_effects, K_equippedRelics, K_guard, K_guardCost, K_heartDemon, K_includes, K_inscription, K_items, K_lastHit, K_length, K_lightning, K_maxHp, K_minSpirit, K_natalWeaponId, K_nextState, K_nineThunderRelics, K_original23, K_ownedRelics, K_realmIndex, K_refiningResult, K_refiningTrial, K_relicCharges, K_relicId, K_relicInscriptions, K_relicLifetime, K_relicSpiritExp, K_remainingSec, K_result, K_source, K_species, K_spirit, K_spiritStones, K_stones, K_strikeTimeLeft, K_swordTrials, K_thunderProof, K_tribulation, K_tribulationFoundation, K_tribulationResult, K_unlockedTalents, K_value, V_gear_soul, V_inscription, V_refinery, V_stones } from '../data/natalCraft/compactKeys';
import {finishRite23,startRite23} from './natalCraft/lifetime/rites';
import { ambiguous23,body23,projectLifetime,readLifetime,resolveOriginal } from './natalCraft/lifetime/core';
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
  const multiplier = (destinyBonuses(state)?.refiningCost ?? 1) * (state[K_activeSchoolId] === 'taixu' ? .62 : 1);
  return {
    [K_stones]: Math_ceil(tier[K_stones] * multiplier),
    karma: Math_ceil(tier.karma * multiplier),
    [K_minSpirit]: Math_ceil(tier[K_minSpirit] * multiplier),
    [K_guardCost]: Math_ceil(tier[K_guardCost] * multiplier * (state[K_unlockedTalents][K_includes]('thunder_ward') ? .65 : 1)),
  };
}

export function canBeginRefining(state: GameState, relicId: string, tier: RefiningTier, payment: RefiningPayment, objectId?: string) {
  if (!objectId && ambiguous23(state,relicId)) return false;
  if (state[K_ascensionTrial] || state[K_ascensionResult]) return false;
  const cost = refiningCosts(state, tier);
  return state[K_realmIndex] >= tier[K_realmIndex] && state[K_ownedRelics][K_includes](relicId) && state[K_spirit] >= cost[K_minSpirit] &&
    !state[K_tribulation] && !state[K_tribulationResult] && !state[K_refiningTrial] && !state[K_refiningResult] &&
    (payment === V_stones ? state[K_spiritStones] >= cost[K_stones] : state[K_heartDemon] >= cost.karma);
}

export function swordThunderExamOffer(state: GameState) {
  const relicId = state[K_natalWeaponId];
  if (!relicId || !state[K_equippedRelics][K_includes](relicId) || state[K_swordTrials][K_thunderProof] || state[K_daoEvidence].thunderInscribed ||
    daoTier(state, V_gear_soul) !== 3 || state[K_realmIndex] < 4 || state[K_realmIndex] >= 6) return null;
  const detail = daoTierStatus(state, V_gear_soul).detail;
  if (!detail?.terms) return null;
  const tier = REFINING_TIER_MAP.silver;
  const { examCost, examWindow, examAttack } = detail.terms;
  return {
    [K_relicId]: relicId, [K_stones]: Math_ceil(tier[K_stones] * examCost), [K_minSpirit]: Math_ceil(tier[K_minSpirit] * examCost),
    [K_guardCost]: Math_ceil(tier[K_guardCost] * examCost), guardWindow: examWindow, [K_attack]: examAttack,
  };
}

export function startRefining(state: GameState, relicId: string, tierId: string, payment: RefiningPayment, random = Math.random, daoExam = false, objectId?:string) {
  if (!Object_hasOwn(REFINING_TIER_MAP, tierId) || (payment !== V_stones && payment !== 'karma')) return null;
  const subject=objectId||state[K_relicLifetime] ? resolveOriginal(readLifetime(state),objectId??relicId) : null;
  if ((objectId||state[K_relicLifetime])&&(!subject||!body23(subject)||subject[K_species]!==relicId||objectId&&subject.id!==objectId))return null;
  const tier = REFINING_TIER_MAP[tierId];
  const offer = daoExam ? swordThunderExamOffer(state) : null;
  if (daoExam ? !offer || offer[K_relicId] !== relicId || state[K_spirit] < offer[K_minSpirit] || state[K_spiritStones] < offer[K_stones] ||
    state[K_tribulation] || state[K_tribulationResult] || state[K_refiningTrial] || state[K_refiningResult] || state[K_ascensionTrial] || state[K_ascensionResult]
    : !canBeginRefining(state, relicId, tier, payment, objectId)) return null;
  const normal = refiningCosts(state, tier);
  const cost = offer ?? normal;
  const level = relicSpiritLevel(subject?.[K_spirit] ?? state[K_relicSpiritExp][relicId] ?? 0);
  const maxHp = 100 + level * 2 + Math_min(12, state[K_tribulationFoundation]);
  const wildcardWeight = hasKarmaClear(state, 'thunder_pool') ? 2 * (INSCRIPTIONS[K_length] - 1) / (INSCRIPTIONS[K_length] - 2) : 1;
  const affix = pickWeighted(INSCRIPTIONS, ({ id }) => id === 'set_wildcard' ? wildcardWeight : 1, random);
  const refiningTrial: RefiningTrial = {
    [K_relicId]: relicId, tierId, affixId: affix.id, ...startRite23(state,V_refinery,tierId+':'+relicId+':'+(daoExam?'exam':V_inscription),relicId,objectId), [K_maxHp]: maxHp, hp: maxHp, strike: 0, [K_strikeTimeLeft]: strikeDuration(0),
    [K_relicCharges]: 1 + Math_floor(level / 4), [K_guard]: null, insight: 0, [K_lastHit]: null,
    ...(subject ? {[K_original23]:subject.id}:{}),
    ...(offer ? { daoExam: { [K_guardCost]: offer[K_guardCost], guardWindow: offer.guardWindow, [K_attack]: offer[K_attack] } } : {}),
    strain: state[K_activeSchoolId] === 'jiuyou' ? 0 : Math_min(2, Math_floor(state[K_heartDemon] / 120)) + Number(payment === 'karma'),
  };
  return {
    [K_refiningTrial]: refiningTrial,
    [K_spiritStones]: state[K_spiritStones] - (payment === V_stones ? cost[K_stones] : 0),
    [K_heartDemon]: state[K_heartDemon] - (payment === 'karma' ? normal.karma : 0),
  };
}

export function guardRefining(state: GameState, guard: 'spirit' | 'relic') {
  const trial = state[K_refiningTrial];
  if (!trial) return null;
  const defended = lightningGuard(trial, guard, state[K_spirit],
    trial.daoExam?.[K_guardCost] ?? refiningCosts(state, REFINING_TIER_MAP[trial.tierId])[K_guardCost], trial.daoExam?.guardWindow);
  return defended ? { [K_refiningTrial]: { ...defended.trial, guardedByPlayer: true as const, manualGuards: (trial.manualGuards ?? 0) + 1 }, [K_spirit]: defended[K_spirit] } : null;
}

export function advanceRefining(state: GameState, elapsedSec: number): { nextState: Partial<GameState>; result: RefiningResult | null; struck: boolean } {
  const initial = state[K_refiningTrial];
  if (!initial || !Number_isFinite(elapsedSec) || elapsedSec <= 0) return { [K_nextState]: {}, [K_result]: null, struck: false };
  let trial: RefiningTrial = initial;
  const tier = REFINING_TIER_MAP[trial.tierId];
  const lightning = initial.daoExam ? tier[K_lightning].map((value) => value * initial.daoExam![K_attack]) : tier[K_lightning];
  let remaining = elapsedSec;
  let struck = false;
  while (remaining > 0) {
    const advanced = advanceLightning(trial, lightning, remaining, trial.strain);
    trial = advanced.trial;
    remaining = advanced[K_remainingSec];
    struck ||= advanced.outcome !== 'waiting';
    if (advanced.outcome === 'success' || advanced.outcome === 'failed') {
      const passed = advanced.outcome === 'success' && !!trial.guardedByPlayer;
      if (trial.daoExam) return {
        [K_nextState]: {
          [K_refiningTrial]: null,
          ...finishRite23(state,initial[K_companion23],passed),
          ...(passed ? { [K_swordTrials]: { ...state[K_swordTrials], [K_thunderProof]: true } } : {}),
        },
        [K_result]: { [K_relicId]: trial[K_relicId], [K_inscription]: null, daoProof: passed },
        struck,
      };
      const completeNine = passed && trial.manualGuards === lightning[K_length];
      const inscription = advanced.outcome === 'success' ? { id: trial.affixId, tierId: trial.tierId } : null;
      const clue = recordDaoActivity(state, V_gear_soul, [{ [K_source]: 'refining' }]);
      const proof = inscription ? verifyWeaponClue({ ...state, ...clue }, 'refining') : {};
      const history=finishRite23(state,initial[K_companion23],!!inscription);
      let etched:Partial<GameState>={...history,[K_relicInscriptions]:inscription?{...state[K_relicInscriptions],[trial[K_relicId]]:inscription}:state[K_relicInscriptions]};
      // New or old single-body starts can carry an exact witness even without
      // original23. Never give its fully hand-guarded inscription to a sibling.
      const original=trial.original23??initial.companion23?.objects[0];
      if(original&&inscription){
        const book=readLifetime({...state,...history}),subject=book[K_items].find(o=>o.id===original&&o[K_species]===trial[K_relicId]&&body23(o));
        if(!subject)return {[K_nextState]:{[K_refiningTrial]:null},[K_result]:{[K_relicId]:trial[K_relicId],[K_inscription]:null},struck};
        subject[K_inscription]=inscription;if(completeNine)subject.guardedNine=true;etched=projectLifetime(state,book);
      }
      return {
        [K_nextState]: {
          ...clue, ...proof, ...etched,
          ...(inscription && trial.guardedByPlayer ? { [K_daoEvidence]: { ...state[K_daoEvidence], thunderInscribed: true } } : {}),
          [K_refiningTrial]: null,
          ...(completeNine&&!original ? { [K_swordTrials]: { ...state[K_swordTrials],
            [K_nineThunderRelics]: [...new Set([...state[K_swordTrials][K_nineThunderRelics], trial[K_relicId]])],
          } } : {}),
        },
        [K_result]: { [K_relicId]: trial[K_relicId], [K_inscription]: inscription },
        struck,
      };
    }
  }
  return { [K_nextState]: { [K_refiningTrial]: trial }, [K_result]: null, struck };
}

export function inscriptionModifiers(relicId: string, inscription: RelicInscription, strengthScale = 1): StatModifier[] {
  const affix = INSCRIPTION_MAP[inscription.id];
  const strength = REFINING_TIER_MAP[inscription.tierId].strength * strengthScale;
  return affix[K_effects].map((effect) => ({
    ...effect,
    id: `inscription_${relicId}_${effect.stat}`,
    [K_source]: affix.name,
    [K_value]: effect[K_bucket] === 'more' ? 1 + (effect[K_value] - 1) * strength : effect[K_value] * strength,
  }));
}
