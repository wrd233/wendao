import { getActiveSynergies } from '../data/codex';
import { destinyBonuses } from '../data/destinies';
import type { GameState, HerbConfig } from '../types/game';

export function mutationBonus(state: Pick<GameState, 'discoveredCodex' | 'activeDestinyId'>): number {
  return getActiveSynergies(state.discoveredCodex).reduce((sum, synergy) => sum + (synergy.mutationChanceBonus ?? 0),
    destinyBonuses(state)?.mutationChance ?? 0);
}

export function mutationChance(herb: HerbConfig, nurturingNeighbors: number, bonus: number): number {
  return herb.mutatesIntoId ? Math.min(.45, (herb.mutationChance ?? .08) + .05 * nurturingNeighbors + bonus) : 0;
}

export function rollMutations(harvests: number, chance: number, random = Math.random): number {
  let mutations = 0;
  for (let i = 0; i < harvests; i++) if (random() < chance) mutations++;
  return mutations;
}

export function canPlantHerb(herb: HerbConfig | undefined, discovered: readonly string[]): herb is HerbConfig {
  return !!herb?.seedCostStones && (!herb.seedUnlockCodexId || discovered.includes(herb.seedUnlockCodexId));
}
