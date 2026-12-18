import { Math_floor, Math_max, Math_min, Object_values } from '../data/natalCraft/builtinRules';
import { K_controlledVeins, K_daoTiers, K_everDaoTiers, K_filter, K_firstClearedVeins, K_hereditaryVeinId, K_includes, K_length, K_lifeNumber, K_realmIndex, K_reincarnationCount, K_relicId, K_sectCauldronLife, K_sectLegacyElders, K_sectLegacyPending, K_sectLegacySupplies, K_sectRts, K_sectSteles, K_sectTeaching, K_sect_court, K_stones } from '../data/natalCraft/compactKeys';
import type { GameState } from '../types/game';
import { FAITH_CAP, FIRST_SECT_VEIN, VEIN_MAP } from '../data/sect';
import { hyperbolic } from './mathCurves';

export const emptySectLegacySupplies = () => ({ [K_stones]: 0, grass: 0, fragments: 0, pages: 0 });

export function isSectRelicGifted(state: Partial<Pick<GameState, 'sectTeaching'>>, id: string) {
  return Object_values(state[K_sectTeaching] ?? {}).some(({ [K_relicId]: relicId }) => relicId === id);
}

export function hasLaterSectCauldron(state: GameState) {
  return state[K_sectCauldronLife] !== null && (state[K_everDaoTiers][K_sect_court] ?? 0) === 7 &&
    state[K_reincarnationCount] + 1 > state[K_sectCauldronLife];
}

export function personallyHeldVeins(state: GameState) {
  return state.sect[K_controlledVeins][K_filter]((id) => state[K_sectRts][K_firstClearedVeins][K_includes](id));
}

export function sectLegacyReward(faith: number, personalVeins: number) {
  const share = .60 * hyperbolic(Math_min(FAITH_CAP, Math_max(0, faith)), 18000) +
    .40 * hyperbolic(Math_min(10, Math_max(0, personalVeins)), 7);
  return { [K_stones]: Math_floor(680 * share), grass: Math_floor(18 * share), fragments: Math_floor(6 * share), pages: Math_floor(2 * share) };
}

export function claimSectLegacy(state: GameState) {
  const pending = state[K_sectLegacyPending];
  if (state[K_realmIndex] < 2 || !pending || pending.claimed || pending.claimLife !== state[K_reincarnationCount] + 1) return null;
  return { [K_sectLegacyPending]: { ...pending, claimed: true }, [K_sectLegacySupplies]: sectLegacyReward(pending.faith, pending.personalVeins) };
}

export function sectLegacyAtRebirth(state: GameState) {
  const life = state[K_reincarnationCount] + 1;
  const tier = state[K_daoTiers][K_sect_court] ?? 0;
  const veins = personallyHeldVeins(state);
  const strongest = veins.reduce<string | null>((best, id) =>
    !best || VEIN_MAP[id].tier > VEIN_MAP[best].tier ||
      (VEIN_MAP[id].tier === VEIN_MAP[best].tier && VEIN_MAP[id].defense > VEIN_MAP[best].defense) ? id : best, null);
  return {
    [K_sectSteles]: state[K_sectSteles],
    [K_sectCauldronLife]: state[K_sectCauldronLife],
    [K_hereditaryVeinId]: tier >= 7 ? strongest ?? state[K_hereditaryVeinId] : state[K_hereditaryVeinId],
    [K_sectLegacyPending]: tier >= 5 ? { sourceLife: life, claimLife: life + 1, faith: state.sect.faith,
      personalVeins: veins[K_length], claimed: false } : null,
  };
}

export function sectLegacyElderChoices(state: GameState) {
  if (state[K_realmIndex] < 2 || (state[K_everDaoTiers][K_sect_court] ?? 0) < 6) return [];
  return state[K_sectSteles][K_filter](({ [K_lifeNumber]: lifeNumber }) => lifeNumber <= state[K_reincarnationCount]);
}

export function sectElderSpeed(state: GameState) {
  const release = [1, .8, .6, .4, .2][state[K_realmIndex] - 2] ?? 0;
  return 1 + .075 * Math_min(2, state[K_sectLegacyElders][K_length]) * release;
}

export function hereditaryVeinRates(state: GameState) {
  const id = state[K_hereditaryVeinId];
  if (!id || !hasLaterSectCauldron(state) || state[K_realmIndex] < 6 || !state.sect.name ||
      !state[K_sectRts][K_firstClearedVeins][K_includes](FIRST_SECT_VEIN) || state.sect[K_controlledVeins][K_includes](id)) {
    return { faith: 0, [K_stones]: 0 };
  }
  const stage = Math_min(4, state[K_realmIndex] - 6);
  const release = [.04, .12, .32, .65, 1][stage];
  const cap = [100, 180, 480, 1400, Infinity][stage] / 3600;
  return { faith: Math_min(cap, Math_min(VEIN_MAP[id].faithRate, VEIN_MAP.broken_tide.faithRate) * release), [K_stones]: Math_min(VEIN_MAP[id].stonesRate, VEIN_MAP.broken_tide.stonesRate) * release };
}
