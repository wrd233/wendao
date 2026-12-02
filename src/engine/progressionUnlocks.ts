import { GOLDEN_CORE_REALM_INDEX, VOID_REALM_INDEX } from '../data/realms';
import { TALENT_MAP } from '../data/talents';
import type { GameState } from '../types/game';

export const gearCombosUnlocked = (state: Pick<GameState, 'realmIndex'>) => state.realmIndex >= 2;
export const gearRefiningUnlocked = (state: Pick<GameState, 'realmIndex'>) => state.realmIndex >= GOLDEN_CORE_REALM_INDEX;
export const natalSlotUnlocked = (realm: number) => realm >= 6;
export const caveExpansionUnlocked = (state: Pick<GameState, 'realmIndex'>) => state.realmIndex >= 5;
export const pocketCoresUnlocked = (state: Pick<GameState, 'realmIndex'>) => state.realmIndex >= VOID_REALM_INDEX;
export const caveWondersUnlocked = (state: Pick<GameState, 'realmIndex' | 'reincarnationCount'>, formations: number) =>
  formations > 0 || state.realmIndex >= 2 && state.reincarnationCount > 0;
export const alchemyExperimentsUnlocked = (state: GameState) =>
  state.realmIndex >= GOLDEN_CORE_REALM_INDEX && (state.alchemyBrewCount >= 5 || state.reincarnationCount > 0);
export const alchemyFireUnlocked = (state: GameState) =>
  state.realmIndex >= GOLDEN_CORE_REALM_INDEX && (state.learnedRecipes.length > 0 || state.spiritFires.length > 0 || state.reincarnationCount > 0);
export const starExtensionsUnlocked = (state: GameState) =>
  state.realmIndex >= GOLDEN_CORE_REALM_INDEX && (state.unlockedTalents.length >= 6 ||
    state.litConstellations.length > 0 || state.starCoreSockets.some(Boolean) || state.reincarnationCount > 0);
export function starFusionUnlocked(state: GameState) {
  if (state.realmIndex < GOLDEN_CORE_REALM_INDEX) return false;
  if (state.reincarnationCount > 0) return true;
  const ranks = new Map<string, number>();
  for (const id of state.unlockedTalents) {
    const branch = TALENT_MAP[id].branch;
    if (branch === 'path' || branch === 'hybrid' || branch === 'outer') continue;
    ranks.set(branch, (ranks.get(branch) ?? 0) + state.talentRanks[id]);
  }
  return [...ranks.values()].filter((rank) => rank >= 5).length >= 2;
}
export const curioRackUnlocked = (state: GameState) =>
  state.discoveredCodex.length >= 20 || state.ownedCurios.length >= 2 || state.realmIndex >= 2 && state.reincarnationCount > 0;
export const curioSynthesisUnlocked = (state: GameState) => state.realmIndex >= GOLDEN_CORE_REALM_INDEX;
