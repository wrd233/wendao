import type { ChestFocus } from '../types/game';
import { IMMORTAL_REALM_INDEX, VOID_REALM_INDEX } from './realms';

export const LONGEVITY_CHEST_INTERVAL_SEC = 4 * 3600;

export const LONGEVITY_HERB_TIERS = [
  { minRealm: IMMORTAL_REALM_INDEX, herbId: 'heaven_orchid' },
  { minRealm: VOID_REALM_INDEX, herbId: 'star_purple_lingzhi' },
  { minRealm: 3, herbId: 'nether_lotus' },
  { minRealm: 0, herbId: 'jade_dew_orchid' },
] as const;

export function longevityChestContents(realmIndex: number) {
  return {
    spiritStones: Math.round(160 * 1.8 ** realmIndex),
    spirit: 120 * (realmIndex + 1),
    herbId: LONGEVITY_HERB_TIERS.find((tier) => realmIndex >= tier.minRealm)!.herbId,
    herbCount: 1 + Math.floor(realmIndex / 4),
    timeDew: 4 + Math.floor(realmIndex / 2),
    daoEssence: realmIndex >= VOID_REALM_INDEX ? 1 + realmIndex - VOID_REALM_INDEX : 0,
    immortalSeekTokens: 1,
  };
}

export const CHEST_FOCUS = [
  ['balanced', '均衡'], ['herbs', '偏灵草'], ['essence', '偏器魄'], ['dao', '偏道韵'],
] as const satisfies readonly (readonly [ChestFocus, string])[];
