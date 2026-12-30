import { GOLDEN_CORE_REALM_INDEX, VOID_REALM_INDEX } from '../data/realms';
import { evaluateDisclosureNode } from './disclosureEngine';
import { daoTier, type DaoState } from './daoLadderEngine';
import type { GameState, SingularityId } from '../types/game';

type DaoProgress = DaoState & Pick<GameState, 'realmIndex'>;
type LegacyProgress = DaoProgress & Partial<Pick<GameState, 'legacyV20Privileges'>>;
const requires = (id: SingularityId) => (realm: number, tier: number) => (state: DaoProgress) =>
  state.realmIndex >= realm && daoTier(state, id) >= tier;
const gear = requires('gear_soul'), cave = requires('cave_world'), alchemy = requires('alchemy_sage');
const meridian = requires('meridian_innate'), star = requires('talent_sovereign');
const sect = requires('sect_court'), market = requires('market_tycoon');

export const gearCombosUnlocked = gear(2, 1);
export const gearRefiningUnlocked = (state: Pick<GameState, 'realmIndex'>) => state.realmIndex >= GOLDEN_CORE_REALM_INDEX;
export const gearSoulLockUnlocked = gear(2, 1);
export const gearReforgeUnlocked = (state: GameState, id: string) =>
  state.grandTowerScale === 600 ? evaluateDisclosureNode(state, 'gear_affix_reforge').unlocked :
    gearRefiningUnlocked(state) || state.natalWeaponId === id && gearSoulLockUnlocked(state);
export const gearFourPiecesUnlocked = gear(3, 2);
const natalSlotGate = gear(4, 4);
export const natalSlotUnlocked = (state: LegacyProgress) => !!state.legacyV20Privileges?.natalSlot || natalSlotGate(state);
export const caveExpansionUnlocked = cave(2, 2);
export const pocketCoresUnlocked = (state: Pick<GameState, 'realmIndex'>) => state.realmIndex >= VOID_REALM_INDEX;
export const pocketUpgradeUnlocked = cave(VOID_REALM_INDEX, 3);
export const caveWondersUnlocked = cave(2, 1);
export const alchemyExperimentsUnlocked = alchemy(GOLDEN_CORE_REALM_INDEX, 1);
export const alchemyFireUnlocked = alchemy(GOLDEN_CORE_REALM_INDEX, 2);
export const alchemyTrialUnlocked = alchemy(4, 3);
export const regularMeridiansUnlocked = meridian(1, 1);
export const extraordinaryMeridiansUnlocked = meridian(2, 2);
export const starExtensionsUnlocked = star(GOLDEN_CORE_REALM_INDEX, 1);
export const starFusionUnlocked = star(GOLDEN_CORE_REALM_INDEX, 2);
export const starApexUnlocked = star(8, 3);
export const sectFoundingUnlocked = sect(6, 1);
export const sectExpeditionUnlocked = sect(6, 2);
const sectInfusionGate = sect(6, 3);
export const sectInfusionUnlocked = (state: LegacyProgress) => !!state.legacyV20Privileges?.sectInfusion || sectInfusionGate(state);
export const curioRackUnlocked = market(3, 1);
export const curioSynthesisUnlocked = market(3, 2);
