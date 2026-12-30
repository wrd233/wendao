import { computeAttributeBasis } from './attributeEngine';
import { evaluateGameCave } from './caveGrid';
import { ATTRIBUTE_BASE } from '../data/attributes';
import { RETREAT_INTENTS } from '../data/balance';
import { canSetRetreatIntent } from './sinkEngine';
import { towerBenefits } from './towerProgress';
import { Math_floor, Math_max, Math_min, Math_sqrt } from '../data/natalCraft/builtinRules';
import { K_activeDestinyId, K_activeSchoolId, K_bestTowerWave, K_bodyTemperExp, K_breakthroughReq, K_bridgeEffect, K_companion23, K_deductionPoints, K_deductionPointsEarned, K_equippedRelics, K_equippedTechniques, K_includes, K_length, K_lightning, K_realmIndex, K_spirit, K_spiritStones, K_targetRealmIndex, K_tribulation, K_unlockCostStones, K_unlockedTechniques } from '../data/natalCraft/compactKeys';
import {finishRite23} from './natalCraft/lifetime/rites';
import { activeSealRelease } from './daoLadderEngine';
import { singularityActive } from '../data/singularities';
import { DEDUCTION_SPIRIT_COST } from '../data/attributes';
import { destinyBonuses, DESTINY_MAP } from '../data/destinies';
import { grandCultivationBarView, migrateLegacyFloorToGrandStage } from '../data/grandTower';
import { readArtifactAggregateBonuses } from './reincarnationArtifactEngine';
import { getRealmByIndex, nextGrandRealm, realmForState } from '../data/realms';
import { RELIC_MAP, TECHNIQUE_MAP } from '../data/relicsAndTechniques';
import type { GameState, TechniqueConfig } from '../types/game';
import { hasTalent } from './talentEngine';
import { lawRules } from './lawEngine';
import { legacyUnsealScale, phantomStage } from './phantomEngine';
import { subStageGains } from '../data/heartDemon';
import { addUpToCap, hyperbolic, softcap } from './mathCurves';

export const TIME_DEW_CAP = 120;
export const DEW_SECONDS = 900;
export const MAX_WARP_SECONDS = 7200;
export const MAX_RELIC_LEVEL = 10;
export const RELIC_MAX_EXP = MAX_RELIC_LEVEL ** 2 * 25;

export function canLearnTechnique(state: GameState, technique: TechniqueConfig): boolean {
  return !technique.treasureOnly && !state[K_unlockedTechniques][K_includes](technique.id) && state[K_realmIndex] >= (technique.minRealmIndex ?? 4) &&
    state[K_bestTowerWave] >= (state.grandTowerScale === 600 ? migrateLegacyFloorToGrandStage(technique.unlockWave ?? 0) : technique.unlockWave ?? 0) && state[K_spiritStones] >= technique[K_unlockCostStones];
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
  const spent = Math_max(0, state.qi - realmForState(state).qiCap) * fraction;
  const next = state[K_bodyTemperExp] + overflowTemper(spent, realmForState(state)[K_breakthroughReq].qi);
  return next > state[K_bodyTemperExp] ? { qi: state.qi - spent, [K_bodyTemperExp]: next } : null;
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

// Replace the legacy cultivation and minor multipliers after attribute
// assembly so the new rate does not also raise qiPower and compound itself.
export function cultivationRate(state: GameState, derivedRate: number) {
  if (state.grandTowerScale !== 600) return derivedRate;
  const artMult = readArtifactAggregateBonuses(state).cultivationMult;
  if (state.realmIndex === 0) return derivedRate * artMult;
  const realm = getRealmByIndex(state.realmIndex);
  const old = (realm.cultivationMultiplier ?? 1) * subStageGains(state.realmIndex, state.realmSubStage).breath;
  const { attributes: { qiPower }, modifiers } = computeAttributeBasis(state, evaluateGameCave(state));
  // The legacy foundation flat bonus and realm multipliers also feed 灵力
  // (including the laser stat). Leave only non-realm sources in that bridge.
  let flat = 1.5;
  let cycle = 0;
  for (const mod of modifiers) {
    if (mod.stat !== 'qiPerSec' || mod.bucket !== 'flat') continue;
    flat += mod.value;
    if (mod.id === 'cycle_breath') cycle = mod.value;
  }
  const legacy = qiPower.sources.reduce((sum, row) => row.label === realm.name ||
    row.label === '境内修为' || row.label === '周天气海' ? sum + row.value : sum, 0);
  const neutral = 1 + .22 * hyperbolic(Math.max(0, qiPower.value - ATTRIBUTE_BASE - legacy), 800);
  const base = derivedRate / old * ((flat - cycle) / flat) * neutral / qiPower.effects.qiRateMultiplier;
  return base * grandCultivationBarView(state).cultivationMultiplier * artMult;
}

export const meditationSeconds = (rate: number) => Math_max(6 / rate, 1.4);
export const meditationGain = (state: GameState, rate: number) => {
  const actual = cultivationRate(state, rate);
  return producedQi(state, actual, meditationSeconds(actual));
};

export function dewBonus(state: GameState, rate: number, seconds: number) {
  return Math_min(Math_max(0, retreatQiAllowance(state) - state.retreatBonusQi),
    4 * Math_min(seconds, state.timeWarpRemainingSec) * rate);
}

export function nextSecondQi(state: GameState, rate: number) {
  const actual = cultivationRate(state, rate);
  if (state.grandTowerScale !== 600) return producedQi(state, actual, 1) + dewBonus(state, actual, 1);
  // Match the production loop: retreat affects practice, never the dew allowance.
  const breakthrough = state.retreatIntent === 'breakthrough' || !canSetRetreatIntent(state, state.retreatIntent);
  const practice = state.alchemy.batch && !state.alchemy.batch.autoWarm ? 1 : towerBenefits(state).offlineRate;
  return producedQi(state, actual * (breakthrough ? RETREAT_INTENTS.breakthrough.qi : 1), practice) + dewBonus(state, actual, 1);
}

export function settleCultivation(state: GameState, qiRate: number, effectiveSec: number, conversion = 1) {
  const cap = realmForState(state).qiCap;
  const production = producedQi(state, qiRate, effectiveSec);
  const excess = Math_max(0, production - Math_max(0, cap - state.qi));
  const dewCost = Math_max(800, cap * .55, qiRate * 1200);
  const dewYield = excess / dewCost *
    (1 + (state.daoUpgrades.dao_spirit_cap ?? 0) * .25 * legacyUnsealScale(state[K_realmIndex])) *
    (destinyBonuses(state)?.dewYield ?? 1) * (lawRules(state).dewYield ?? 1);
  return { qi: state.qi + production, timeDew: addUpToCap(state.timeDew, dewYield * conversion, TIME_DEW_CAP) };
}

export function breakthroughReserve(state: GameState) {
  const old = realmForState(state)[K_breakthroughReq].qi;
  const cap = Math_floor(.20 * (state.grandTowerScale === 600
    ? grandCultivationBarView({ ...state, ...nextGrandRealm(state), minorSubStage: 0 }).target
    : getRealmByIndex(state[K_realmIndex] + 1)[K_breakthroughReq].qi));
  const balance = Math_max(0, state.qi - (state.grandTowerScale === 600 ? old : .65 * old));
  return { ...finishRite23(state,state[K_tribulation]?.[K_companion23],!!state[K_tribulation]&&state[K_tribulation][K_targetRealmIndex]===state[K_realmIndex]+1&&state[K_tribulation].strike===(getRealmByIndex(state[K_realmIndex]+1)[K_tribulation]?.[K_lightning][K_length]??0)-1), qi: Math_min(balance, cap),
    [K_bodyTemperExp]: state[K_bodyTemperExp] + overflowTemper(Math_max(0, balance - cap), old),
    retreatBonusQi: 0 };
}

export function retreatQiAllowance(state: GameState) {
  const q = realmForState(state)[K_breakthroughReq].qi;
  return q * (state[K_realmIndex] < 2 ? .15 : [3, 4, 5, 7, 8, 9, 10][K_includes](state[K_realmIndex]) ? .62 : .60);
}

export function spiritRecovery(spirit: number, reference: number, rate: number, seconds: number) {
  const production = rate * seconds;
  const full = Math_min(production, Math_max(0, 2.5 * reference - spirit));
  return full + (production - full) * .25;
}
