import { singularityActive } from '../data/singularities';
import { DEDUCTION_SPIRIT_COST } from '../data/attributes';
import { destinyBonuses, DESTINY_MAP } from '../data/destinies';
import { getRealmByIndex } from '../data/realms';
import { RELIC_MAP, TECHNIQUE_MAP } from '../data/relicsAndTechniques';
import type { GameState, TechniqueConfig } from '../types/game';
import { hasTalent } from './talentEngine';
import { lawRules } from './lawEngine';
import { legacyUnsealScale, phantomStage } from './phantomEngine';
import { addUpToCap } from './mathCurves';

export const TIME_DEW_CAP = 120;
export const MAX_WARP_SECONDS = 300;
export const MAX_RELIC_LEVEL = 10;
export const RELIC_MAX_EXP = MAX_RELIC_LEVEL ** 2 * 25;

export function canLearnTechnique(state: GameState, technique: TechniqueConfig): boolean {
  return !technique.treasureOnly && !state.unlockedTechniques.includes(technique.id) && state.realmIndex >= (technique.minRealmIndex ?? 4) &&
    state.bestTowerWave >= (technique.unlockWave ?? 0) && state.spiritStones >= technique.unlockCostStones;
}

export function relicSpiritLevel(exp: number): number {
  return Math.min(MAX_RELIC_LEVEL, Math.floor(Math.sqrt(Math.max(0, exp) / 25)));
}

export function warmRelic(exp: number, rate: number, seconds: number): number {
  return addUpToCap(exp, seconds * rate, RELIC_MAX_EXP);
}

export function toxicityDecayPerSec(state: GameState): number {
  if (singularityActive(state, 'alchemy_sage')) return 0;
  const alchemyBridge = state.equippedTechniques.some((id) => TECHNIQUE_MAP[id]?.bridgeEffect === 'toxicity_to_damage');
  const relicBridge = state.equippedRelics.some((id) => phantomStage(state, id) >= 3 && RELIC_MAP[id]?.bridgeEffect === 'toxicity_to_damage');
  const destiny = state.activeDestinyId && DESTINY_MAP[state.activeDestinyId]?.specialFlags?.toxicImmunityAndBoost;
  return state.activeSchoolId === 'jiuyou' || hasTalent(state, 'alchemy_bane') ? .03 : alchemyBridge || relicBridge || destiny ? .08 : .65;
}

export type InvestmentFraction = 0.25 | 1;

export function temperBody(state: GameState, fraction: InvestmentFraction) {
  const spent = Math.max(0, state.qi - getRealmByIndex(state.realmIndex).qiCap) * fraction;
  return spent > 0 ? { qi: state.qi - spent, bodyTemperExp: state.bodyTemperExp + spent } : null;
}

export function myriadDeduce(state: GameState, fraction: InvestmentFraction) {
  const spent = state.spirit * fraction;
  if (spent <= 0) return null;
  const earned = spent / DEDUCTION_SPIRIT_COST * (hasTalent(state, 'spirit_deduce') ? 1.60 : 1);
  return { spirit: state.spirit - spent, deductionPoints: state.deductionPoints + earned,
    deductionPointsEarned: state.deductionPointsEarned + earned };
}

export function settleCultivation(state: GameState, qiRate: number, effectiveSec: number) {
  const cap = getRealmByIndex(state.realmIndex).qiCap;
  const compounded = singularityActive(state, 'meridian_innate') ? Math.expm1(.000018 * effectiveSec) : 0;
  const production = compounded ? (state.qi + qiRate / .000018) * compounded : qiRate * effectiveSec;
  const excess = Math.max(0, production - Math.max(0, cap - state.qi));
  const dewCost = Math.max(800, cap * .55, qiRate * 1200);
  const dewYield = excess / dewCost *
    (1 + (state.daoUpgrades.dao_spirit_cap ?? 0) * .25 * legacyUnsealScale(state.realmIndex)) *
    (destinyBonuses(state)?.dewYield ?? 1) * (lawRules(state).dewYield ?? 1);
  return { qi: state.qi + production, timeDew: addUpToCap(state.timeDew, dewYield, TIME_DEW_CAP) };
}
