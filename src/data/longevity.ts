import type { ChestFocus, GameState } from '../types/game';
import { IMMORTAL_REALM_INDEX, VOID_REALM_INDEX } from './realms';

export const LONGEVITY_CHEST_INTERVAL_SEC = 4 * 3600;

export const LONGEVITY_HERB_TIERS = [
  { minRealm: IMMORTAL_REALM_INDEX, herbId: 'heaven_orchid' },
  { minRealm: VOID_REALM_INDEX, herbId: 'star_purple_lingzhi' },
  { minRealm: 3, herbId: 'nether_lotus' },
  { minRealm: 0, herbId: 'jade_dew_orchid' },
] as const;

// A blocked roll is priced once, before adding its fractional share to the patrol bank.
export const blockedLootPrices = (stage: number) => ({
  herb: 12 + Math.min(12, Math.floor(stage / 2)), essence: 80, token: 88,
  reforge: 120, daoEssence: 800, timeDew: 12,
});

type Progress = Pick<GameState, 'realmIndex' | 'unlockedSystems' | 'bestTowerWave'>;

export function chestSinks(state: Progress) {
  return {
    herb: state.realmIndex >= 2 || state.unlockedSystems.includes('cave'),
    token: state.realmIndex >= 3 || state.unlockedSystems.includes('market'),
    daoEssence: state.realmIndex >= VOID_REALM_INDEX || state.bestTowerWave >= 50 || state.unlockedSystems.includes('laws'),
  };
}

export function longevityChestContents(realmIndex: number, state: Progress = { realmIndex, unlockedSystems: [], bestTowerWave: 0 }) {
  const herb = 1 + Math.floor(realmIndex / 4);
  const daoEssence = realmIndex >= VOID_REALM_INDEX ? 1 + realmIndex - VOID_REALM_INDEX : 0;
  const open = chestSinks(state);
  const prices = blockedLootPrices(state.realmIndex);
  const baseStones = Math.round(160 * 1.8 ** realmIndex);
  const extra = (open.herb ? 0 : herb * prices.herb) + (open.token ? 0 : prices.token) +
    (open.daoEssence ? 0 : daoEssence * prices.daoEssence);
  return {
    baseStones, spiritStones: baseStones + extra,
    spirit: 120 * (realmIndex + 1),
    herbId: LONGEVITY_HERB_TIERS.find((tier) => realmIndex >= tier.minRealm)!.herbId,
    herbCount: open.herb ? herb : 0,
    timeDew: 4 + Math.floor(realmIndex / 2),
    daoEssence: open.daoEssence ? daoEssence : 0,
    immortalSeekTokens: Number(open.token),
  };
}

export const CHEST_FOCUS = [
  ['balanced', '均衡'], ['herbs', '偏灵草'], ['essence', '偏器魄'], ['dao', '偏道韵'],
] as const satisfies readonly (readonly [ChestFocus, string])[];
