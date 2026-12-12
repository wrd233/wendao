import type { GameState } from '../types/game';
import { FAITH_CAP, FIRST_SECT_VEIN, VEIN_MAP } from '../data/sect';
import { hyperbolic } from './mathCurves';

export const emptySectLegacySupplies = () => ({ stones: 0, grass: 0, fragments: 0, pages: 0 });

export function isSectRelicGifted(state: Partial<Pick<GameState, 'sectTeaching'>>, id: string) {
  return Object.values(state.sectTeaching ?? {}).some(({ relicId }) => relicId === id);
}

export function hasLaterSectCauldron(state: GameState) {
  return state.sectCauldronLife !== null && (state.everDaoTiers.sect_court ?? 0) === 7 &&
    state.reincarnationCount + 1 > state.sectCauldronLife;
}

export function personallyHeldVeins(state: GameState) {
  return state.sect.controlledVeins.filter((id) => state.sectRts.firstClearedVeins.includes(id));
}

export function sectLegacyReward(faith: number, personalVeins: number) {
  const share = .60 * hyperbolic(Math.min(FAITH_CAP, Math.max(0, faith)), 18000) +
    .40 * hyperbolic(Math.min(10, Math.max(0, personalVeins)), 7);
  return { stones: Math.floor(680 * share), grass: Math.floor(18 * share), fragments: Math.floor(6 * share), pages: Math.floor(2 * share) };
}

export function claimSectLegacy(state: GameState) {
  const pending = state.sectLegacyPending;
  if (state.realmIndex < 2 || !pending || pending.claimed || pending.claimLife !== state.reincarnationCount + 1) return null;
  return { sectLegacyPending: { ...pending, claimed: true }, sectLegacySupplies: sectLegacyReward(pending.faith, pending.personalVeins) };
}

export function sectLegacyAtRebirth(state: GameState) {
  const life = state.reincarnationCount + 1;
  const tier = state.daoTiers.sect_court ?? 0;
  const veins = personallyHeldVeins(state);
  const strongest = veins.reduce<string | null>((best, id) =>
    !best || VEIN_MAP[id].tier > VEIN_MAP[best].tier ||
      (VEIN_MAP[id].tier === VEIN_MAP[best].tier && VEIN_MAP[id].defense > VEIN_MAP[best].defense) ? id : best, null);
  return {
    sectSteles: state.sectSteles,
    sectCauldronLife: state.sectCauldronLife,
    hereditaryVeinId: tier >= 7 ? strongest ?? state.hereditaryVeinId : state.hereditaryVeinId,
    sectLegacyPending: tier >= 5 ? { sourceLife: life, claimLife: life + 1, faith: state.sect.faith,
      personalVeins: veins.length, claimed: false } : null,
  };
}

export function sectLegacyElderChoices(state: GameState) {
  if (state.realmIndex < 2 || (state.everDaoTiers.sect_court ?? 0) < 6) return [];
  return state.sectSteles.filter(({ lifeNumber }) => lifeNumber <= state.reincarnationCount);
}

export function sectElderSpeed(state: GameState) {
  const release = [1, .8, .6, .4, .2][state.realmIndex - 2] ?? 0;
  return 1 + .075 * Math.min(2, state.sectLegacyElders.length) * release;
}

export function hereditaryVeinRates(state: GameState) {
  const id = state.hereditaryVeinId;
  if (!id || !hasLaterSectCauldron(state) || state.realmIndex < 6 || !state.sect.name ||
      !state.sectRts.firstClearedVeins.includes(FIRST_SECT_VEIN) || state.sect.controlledVeins.includes(id)) {
    return { faith: 0, stones: 0 };
  }
  const stage = Math.min(4, state.realmIndex - 6);
  const release = [.04, .12, .32, .65, 1][stage];
  const cap = [100, 180, 480, 1400, Infinity][stage] / 3600;
  return { faith: Math.min(cap, Math.min(VEIN_MAP[id].faithRate, VEIN_MAP.broken_tide.faithRate) * release), stones: Math.min(VEIN_MAP[id].stonesRate, VEIN_MAP.broken_tide.stonesRate) * release };
}
