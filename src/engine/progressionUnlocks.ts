import { GOLDEN_CORE_REALM_INDEX, VOID_REALM_INDEX } from '../data/realms';
import { TALENT_MAP } from '../data/talents';
import { daoTier, type DaoState } from './daoLadderEngine';
import type { GameState, SingularityId } from '../types/game';

type DaoProgress = DaoState & Pick<GameState, 'realmIndex'>;
const opened = (state: DaoProgress, id: SingularityId, realm: number, tier: number) =>
  state.realmIndex >= realm && daoTier(state, id) >= tier;

export const gearCombosUnlocked = (state: DaoProgress) => opened(state, 'gear_soul', 2, 1);
export const gearRefiningUnlocked = (state: Pick<GameState, 'realmIndex'>) => state.realmIndex >= GOLDEN_CORE_REALM_INDEX;
export const gearSoulLockUnlocked = (state: DaoProgress) => opened(state, 'gear_soul', GOLDEN_CORE_REALM_INDEX, 1);
export const gearFourPiecesUnlocked = (state: DaoProgress) => opened(state, 'gear_soul', GOLDEN_CORE_REALM_INDEX, 2);
export const natalSlotUnlocked = (state: DaoProgress) => opened(state, 'gear_soul', 6, 3);
export const caveExpansionUnlocked = (state: DaoProgress) => opened(state, 'cave_world', 4, 2);
export const pocketCoresUnlocked = (state: Pick<GameState, 'realmIndex'>) => state.realmIndex >= VOID_REALM_INDEX;
export const pocketUpgradeUnlocked = (state: DaoProgress) => opened(state, 'cave_world', VOID_REALM_INDEX, 3);
export const caveWondersUnlocked = (state: DaoProgress) => opened(state, 'cave_world', 2, 1);
export const alchemyExperimentsUnlocked = (state: DaoProgress) => opened(state, 'alchemy_sage', GOLDEN_CORE_REALM_INDEX, 1);
export const alchemyFireUnlocked = (state: DaoProgress) => opened(state, 'alchemy_sage', GOLDEN_CORE_REALM_INDEX, 2);
export const alchemyTrialUnlocked = (state: DaoProgress) => opened(state, 'alchemy_sage', 5, 3);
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
export const curioRackUnlocked = (state: DaoProgress) => opened(state, 'market_tycoon', 3, 1);
export const curioSynthesisUnlocked = (state: DaoProgress) => opened(state, 'market_tycoon', GOLDEN_CORE_REALM_INDEX, 2);
