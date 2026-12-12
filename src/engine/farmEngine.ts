import { singularityActive } from '../data/singularities';
import { getActiveSynergies } from '../data/codex';
import { immortalTalentRank } from '../data/ascension';
import { destinyBonuses } from '../data/destinies';
import type { GameState, HerbConfig } from '../types/game';
import { legacyUnsealScale } from './phantomEngine';

export function mutationBonus(state: Pick<GameState, 'discoveredCodex' | 'activeDestinyId' | 'realmIndex'>): number {
  const codexBonus = getActiveSynergies(state.discoveredCodex, state.realmIndex)
    .reduce((sum, synergy) => sum + (synergy.mutationChanceBonus ?? 0), 0);
  return codexBonus * legacyUnsealScale(state.realmIndex) + (destinyBonuses(state)?.mutationChance ?? 0);
}

export function mutationChance(herb: HerbConfig, nurturingNeighbors: number, bonus: number): number {
  return herb.mutatesIntoId ? Math.min(.45, (herb.mutationChance ?? .08) + .05 * nurturingNeighbors + bonus) : 0;
}

export function rollMutations(harvests: number, chance: number, random = Math.random): number {
  // Keep an imported backlog of millions of harvests from blocking the game clock.
  if (harvests > 1_000_000) return Math.floor(harvests * chance + random());
  let mutations = 0;
  for (let i = 0; i < harvests; i++) if (random() < chance) mutations++;
  return mutations;
}

type SeedState = Pick<GameState, 'discoveredCodex' | 'ascensionCount' | 'immortalTalents'>;

export function rollFarmMutations(
  state: SeedState & Pick<GameState, 'activeSingularities'>, herb: HerbConfig, harvests: number, neighbors: number, bonus: number, random = Math.random, rate = 1,
): { id: string; count: number }[] {
  const mutations: { id: string; count: number }[] = [];
  if (herb.mutatesIntoId) {
    const count = rollMutations(harvests, Math.min(1, mutationChance(herb, neighbors, bonus) * rate), random);
    if (count > 0) mutations.push({ id: herb.mutatesIntoId, count });
  }
  if (state.ascensionCount && herb.ascendedMutationId) {
    const garden = immortalTalentRank(state, 'heavenly_garden');
    const count = rollMutations(harvests, Math.min(.45, .05 + .04 * neighbors + .12 * garden + bonus), random);
    if (count > 0) mutations.push({ id: herb.ascendedMutationId, count });
  }
  if (singularityActive(state, 'cave_world')) {
    const count = rollMutations(harvests, .30, random);
    if (count > 0) mutations.push({ id: herb.ascendedMutationId ?? herb.mutatesIntoId ?? 'star_purple_lingzhi', count });
  }
  return mutations;
}

export function canPlantHerb(herb: HerbConfig | undefined, state: SeedState & Pick<GameState, 'bazaar'>): herb is HerbConfig {
  return !!herb && (state.bazaar.seeds[herb.id] > 0 || (herb.seedCostStones > 0 &&
    (!herb.upperRealm || (!!state.ascensionCount && immortalTalentRank(state, 'heavenly_garden') > 0)) &&
    (!herb.seedUnlockCodexId || state.discoveredCodex.includes(herb.seedUnlockCodexId))));
}

export function herbSeedPrice(herb: HerbConfig, state: Pick<GameState, 'bazaar'> & Partial<Pick<GameState, 'sectLegacySupplies'>>): number {
  if (herb.id === 'green_spirit_grass' && state.sectLegacySupplies?.grass) return 0;
  return state.bazaar.seeds[herb.id] > 0 ? 0 : herb.seedCostStones;
}

export function infusionCost(qi: number) {
  return Math.max(80, qi * .2);
}
