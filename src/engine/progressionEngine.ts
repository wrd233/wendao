import { destinyBonuses, DESTINY_MAP } from '../data/destinies';
import { getRealmByIndex } from '../data/realms';
import { RELIC_MAP, TECHNIQUE_MAP } from '../data/relicsAndTechniques';
import type { GameState, TechniqueConfig } from '../types/game';
import { lawRules } from './lawEngine';

export const TIME_DEW_CAP = 120;
export const MAX_WARP_SECONDS = 300;
export const MAX_RELIC_LEVEL = 10;
export const RELIC_MAX_EXP = MAX_RELIC_LEVEL ** 2 * 25;

export function canLearnTechnique(state: GameState, technique: TechniqueConfig): boolean {
  return !state.unlockedTechniques.includes(technique.id) && state.realmIndex >= (technique.minRealmIndex ?? 4) &&
    state.bestTowerWave >= (technique.unlockWave ?? 0) && state.spiritStones >= technique.unlockCostStones;
}

export function relicSpiritLevel(exp: number): number {
  return Math.min(MAX_RELIC_LEVEL, Math.floor(Math.sqrt(Math.max(0, exp) / 25)));
}

export function warmRelic(exp: number, rate: number, seconds: number): number {
  return exp + Math.max(0, Math.min(RELIC_MAX_EXP - exp, seconds * rate));
}

export function toxicityDecayPerSec(state: GameState): number {
  const alchemyBridge = state.equippedTechniques.some((id) => TECHNIQUE_MAP[id]?.bridgeEffect === 'toxicity_to_damage');
  const relicBridge = state.equippedRelics.some((id) => RELIC_MAP[id]?.bridgeEffect === 'toxicity_to_damage');
  const destiny = state.activeDestinyId && DESTINY_MAP[state.activeDestinyId]?.specialFlags?.toxicImmunityAndBoost;
  return alchemyBridge || relicBridge || destiny ? .08 : .65;
}

export function settleCultivation(state: GameState, qiRate: number, effectiveSec: number, condensedSec = 0) {
  const cap = getRealmByIndex(state.realmIndex).qiCap;
  const production = qiRate * effectiveSec;
  const qiGain = Math.min(production, Math.max(0, cap - state.qi));
  const excess = production - qiGain + qiRate * condensedSec;
  const dewCost = Math.max(800, cap * .55, qiRate * 1200);
  const dewGain = Math.max(0, Math.min(TIME_DEW_CAP - state.timeDew, excess / dewCost *
    (1 + (state.daoUpgrades.dao_spirit_cap ?? 0) * .25) * (destinyBonuses(state)?.dewYield ?? 1) * (lawRules(state).dewYield ?? 1)));
  return { qi: Math.min(cap, state.qi + qiGain), timeDew: state.timeDew + dewGain };
}
