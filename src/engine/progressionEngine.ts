import { Math_floor, Math_max, Math_min, Math_sqrt } from '../data/natalCraft/builtinRules';
import { K_activeDestinyId, K_activeSchoolId, K_bestTowerWave, K_bodyTemperExp, K_breakthroughReq, K_bridgeEffect, K_companion23, K_deductionPoints, K_deductionPointsEarned, K_equippedRelics, K_equippedTechniques, K_includes, K_length, K_lightning, K_realmIndex, K_spirit, K_spiritStones, K_targetRealmIndex, K_tribulation, K_unlockCostStones, K_unlockedTechniques } from '../data/natalCraft/compactKeys';
import {finishRite23} from './natalCraft/lifetime/rites';
import { activeSealRelease } from './daoLadderEngine';
import { singularityActive } from '../data/singularities';
import { DEDUCTION_SPIRIT_COST } from '../data/attributes';
import { destinyBonuses, DESTINY_MAP } from '../data/destinies';
import { getRealmByIndex } from '../data/realms';
import { RELIC_MAP, TECHNIQUE_MAP } from '../data/relicsAndTechniques';
import type { GameState, TechniqueConfig } from '../types/game';
import { hasTalent } from './talentEngine';
import { lawRules } from './lawEngine';
import { legacyUnsealScale, phantomStage } from './phantomEngine';
import { addUpToCap, softcap } from './mathCurves';

export const TIME_DEW_CAP = 120;
export const DEW_SECONDS = 900;
export const MAX_WARP_SECONDS = 7200;
export const MAX_RELIC_LEVEL = 10;
export const RELIC_MAX_EXP = MAX_RELIC_LEVEL ** 2 * 25;

export function canLearnTechnique(state: GameState, technique: TechniqueConfig): boolean {
  return !technique.treasureOnly && !state[K_unlockedTechniques][K_includes](technique.id) && state[K_realmIndex] >= (technique.minRealmIndex ?? 4) &&
    state[K_bestTowerWave] >= (technique.unlockWave ?? 0) && state[K_spiritStones] >= technique[K_unlockCostStones];
}

export function relicSpiritLevel(exp: number): number {
  return Math_min(MAX_RELIC_LEVEL, Math_floor(Math_sqrt(Math_max(0, exp) / 25)));
}

export function warmRelic(exp: number, rate: number, seconds: number): number {
  return addUpToCap(exp, seconds * rate, RELIC_MAX_EXP);
}

export function toxicityDecayPerSec(state: GameState): number {
  if (singularityActive(state, 'alchemy_sage')) return 0;
  const alchemyBridge = state[K_equippedTechniques].some((id) => TECHNIQUE_MAP[id]?.[K_bridgeEffect] === 'toxicity_to_damage');
  const relicBridge = state[K_equippedRelics].some((id) => phantomStage(state, id) >= 3 && RELIC_MAP[id]?.[K_bridgeEffect] === 'toxicity_to_damage');
  const destiny = state[K_activeDestinyId] && DESTINY_MAP[state[K_activeDestinyId]]?.specialFlags?.toxicImmunityAndBoost;
  return state[K_activeSchoolId] === 'jiuyou' || hasTalent(state, 'alchemy_bane') ? .03 : alchemyBridge || relicBridge || destiny ? .08 : .65;
}

export type InvestmentFraction = 0.25 | 1;

export function overflowTemper(qi: number, requirement: number, rate = 1) {
  return Math_floor(.0126 * softcap(qi, requirement, .55) * rate);
}

export function temperBody(state: GameState, fraction: InvestmentFraction) {
  const spent = Math_max(0, state.qi - getRealmByIndex(state[K_realmIndex]).qiCap) * fraction;
  return spent > 0 ? { qi: state.qi - spent, [K_bodyTemperExp]: state[K_bodyTemperExp] + overflowTemper(spent, getRealmByIndex(state[K_realmIndex])[K_breakthroughReq].qi) } : null;
}

export function myriadDeduce(state: GameState, fraction: InvestmentFraction) {
  const spent = state[K_spirit] * fraction;
  if (spent <= 0) return null;
  const earned = spent / DEDUCTION_SPIRIT_COST * (hasTalent(state, 'spirit_deduce') ? 1.60 : 1);
  return { [K_spirit]: state[K_spirit] - spent, [K_deductionPoints]: state[K_deductionPoints] + earned,
    [K_deductionPointsEarned]: state[K_deductionPointsEarned] + earned };
}

function producedQi(state: GameState, qiRate: number, seconds: number) {
  const growth = .000018 * activeSealRelease(state, 'meridian_innate');
  return growth ? (state.qi + qiRate / growth) * Math.expm1(growth * seconds) : qiRate * seconds;
}

export const meditationSeconds = (rate: number) => Math_max(6 / rate, 1.4);
export const meditationGain = (state: GameState, rate: number) => producedQi(state, rate, meditationSeconds(rate));

export function dewBonus(state: GameState, rate: number, seconds: number) {
  return Math_min(Math_max(0, retreatQiAllowance(state) - state.retreatBonusQi),
    4 * Math_min(seconds, state.timeWarpRemainingSec) * rate);
}

export function nextSecondQi(state: GameState, rate: number) {
  return producedQi(state, rate, 1) + dewBonus(state, rate, 1);
}

export function settleCultivation(state: GameState, qiRate: number, effectiveSec: number, conversion = 1) {
  const cap = getRealmByIndex(state[K_realmIndex]).qiCap;
  const production = producedQi(state, qiRate, effectiveSec);
  const excess = Math_max(0, production - Math_max(0, cap - state.qi));
  const dewCost = Math_max(800, cap * .55, qiRate * 1200);
  const dewYield = excess / dewCost *
    (1 + (state.daoUpgrades.dao_spirit_cap ?? 0) * .25 * legacyUnsealScale(state[K_realmIndex])) *
    (destinyBonuses(state)?.dewYield ?? 1) * (lawRules(state).dewYield ?? 1);
  return { qi: state.qi + production, timeDew: addUpToCap(state.timeDew, dewYield * conversion, TIME_DEW_CAP) };
}

export function breakthroughReserve(state: GameState) {
  const old = getRealmByIndex(state[K_realmIndex])[K_breakthroughReq].qi;
  const cap = Math_floor(.20 * getRealmByIndex(state[K_realmIndex] + 1)[K_breakthroughReq].qi);
  const balance = Math_max(0, state.qi - .65 * old);
  return { ...finishRite23(state,state[K_tribulation]?.[K_companion23],!!state[K_tribulation]&&state[K_tribulation][K_targetRealmIndex]===state[K_realmIndex]+1&&state[K_tribulation].strike===(getRealmByIndex(state[K_realmIndex]+1)[K_tribulation]?.[K_lightning][K_length]??0)-1), qi: Math_min(balance, cap),
    [K_bodyTemperExp]: state[K_bodyTemperExp] + overflowTemper(Math_max(0, balance - cap), old),
    retreatBonusQi: 0 };
}

export function retreatQiAllowance(state: GameState) {
  const q = getRealmByIndex(state[K_realmIndex])[K_breakthroughReq].qi;
  return q * (state[K_realmIndex] < 2 ? .15 : [3, 4, 5, 7, 8, 9, 10][K_includes](state[K_realmIndex]) ? .62 : .60);
}

export function spiritRecovery(spirit: number, reference: number, rate: number, seconds: number) {
  const production = rate * seconds;
  const full = Math_min(production, Math_max(0, 2.5 * reference - spirit));
  return full + (production - full) * .25;
}
