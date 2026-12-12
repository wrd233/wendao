import { GOLDEN_CORE_REALM_INDEX, VOID_REALM_INDEX } from '../data/realms';
import { daoTier, type DaoState } from './daoLadderEngine';
import type { GameState, SingularityId } from '../types/game';

type DaoProgress = DaoState & Pick<GameState, 'realmIndex'>;
type LegacyProgress = DaoProgress & Partial<Pick<GameState, 'legacyV20Privileges'>>;
const opened = (state: DaoProgress, id: SingularityId, realm: number, tier: number) =>
  state.realmIndex >= realm && daoTier(state, id) >= tier;

export const gearCombosUnlocked = (state: DaoProgress) => opened(state, 'gear_soul', 2, 1);
export const gearRefiningUnlocked = (state: Pick<GameState, 'realmIndex'>) => state.realmIndex >= GOLDEN_CORE_REALM_INDEX;
export const gearSoulLockUnlocked = (state: DaoProgress) => opened(state, 'gear_soul', 2, 1);
export const gearReforgeUnlocked = (state: DaoProgress & Pick<GameState, 'natalWeaponId'>, id: string) =>
  gearRefiningUnlocked(state) || state.natalWeaponId === id && gearSoulLockUnlocked(state);
export const gearFourPiecesUnlocked = (state: DaoProgress) => opened(state, 'gear_soul', 3, 2);
export const natalSlotUnlocked = (state: LegacyProgress) => !!state.legacyV20Privileges?.natalSlot || opened(state, 'gear_soul', 4, 4);
export const caveExpansionUnlocked = (state: DaoProgress) => opened(state, 'cave_world', 2, 2);
export const pocketCoresUnlocked = (state: Pick<GameState, 'realmIndex'>) => state.realmIndex >= VOID_REALM_INDEX;
export const pocketUpgradeUnlocked = (state: DaoProgress) => opened(state, 'cave_world', VOID_REALM_INDEX, 3);
export const caveWondersUnlocked = (state: DaoProgress) => opened(state, 'cave_world', 2, 1);
export const alchemyExperimentsUnlocked = (state: DaoProgress) => opened(state, 'alchemy_sage', GOLDEN_CORE_REALM_INDEX, 1);
export const alchemyFireUnlocked = (state: DaoProgress) => opened(state, 'alchemy_sage', GOLDEN_CORE_REALM_INDEX, 2);
export const alchemyTrialUnlocked = (state: DaoProgress) => opened(state, 'alchemy_sage', 4, 3);
export const regularMeridiansUnlocked = (state: DaoProgress) => opened(state, 'meridian_innate', 1, 1);
export const extraordinaryMeridiansUnlocked = (state: DaoProgress) => opened(state, 'meridian_innate', 2, 2);
export const starExtensionsUnlocked = (state: DaoProgress) => opened(state, 'talent_sovereign', GOLDEN_CORE_REALM_INDEX, 1);
export const starFusionUnlocked = (state: DaoProgress) => opened(state, 'talent_sovereign', GOLDEN_CORE_REALM_INDEX, 2);
export const starApexUnlocked = (state: DaoProgress) => opened(state, 'talent_sovereign', 8, 3);
export const sectFoundingUnlocked = (state: DaoProgress) => opened(state, 'sect_court', 6, 1);
export const sectExpeditionUnlocked = (state: DaoProgress) => opened(state, 'sect_court', 6, 2);
export const sectInfusionUnlocked = (state: LegacyProgress) => !!state.legacyV20Privileges?.sectInfusion || opened(state, 'sect_court', 6, 3);
export const curioRackUnlocked = (state: DaoProgress) => opened(state, 'market_tycoon', 3, 1);
export const curioSynthesisUnlocked = (state: DaoProgress) => opened(state, 'market_tycoon', 3, 2);
