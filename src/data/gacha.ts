import type { ArchetypeTag } from '../types/game';
import type { MarketRarity, TreasureKind } from '../types/market';
import { RELICS, TECHNIQUE_MAP } from './relicsAndTechniques';

export const TREASURE_RARITIES = ['common', 'rare', 'epic', 'mythic'] as const;
export const EPIC_PITY = 10;
export const MYTHIC_PITY = 50;
export const MAX_ITEM_STARS = 5;
export const MAX_ITEM_REFINE = 10;
export const TREASURE_UP_RATE = .65;
export const HEAVEN_EXCHANGE_COST = 12;
export const TREASURE_DRAW_COST = { token: 1, stones: 300 } as const;
export const TREASURE_BASE_WEIGHTS = { common: 61, rare: 28, epic: 9, mythic: 2 };
export const DUPLICATE_SHARDS = { common: 1, rare: 2, epic: 3, mythic: 5 };
export const WISH_WEIGHT = 1.35;
export const TOWER_BOSS_INTERVAL = 5;
export const SWEEP_TOKEN_MIN_WAVE = 20;
export const SWEEP_RUNS_PER_TOKEN = 6;

export interface TreasureItem {
  itemId: string;
  kind: TreasureKind;
  rarity: MarketRarity;
  archetype: ArchetypeTag;
  upperRealm?: true;
}

const TECHNIQUE_POOL_RARITIES: Record<string, MarketRarity> = {
  tech_qingyun_sword: 'common', tech_wind_edge: 'common', tech_cloud_step: 'rare',
  tech_ember_script: 'rare', tech_jade_dragon: 'epic', tech_earth_manual: 'epic',
  tech_toad_codex: 'epic', tech_quiet_light: 'rare', tech_poison_sutra: 'epic',
  tech_five_elements_cannon: 'epic', tech_sword_rain_intent: 'mythic', tech_thunder_gate: 'mythic',
  tech_taixu_heart: 'mythic',
};

export const TECHNIQUE_TREASURE_RARITIES: Record<string, MarketRarity> = {
  ...TECHNIQUE_POOL_RARITIES,
  tech_moon_guard: 'epic', tech_viper_heart: 'epic', tech_storm_return: 'epic',
  tech_sacred_pivot: 'mythic', tech_immortal_blade: 'mythic',
};

export const TREASURE_POOL: TreasureItem[] = [
  ...RELICS.filter((item) => item.dropWave || item.id === 'relic_wooden_sword' || item.id === 'relic_jade_thunder_chime')
    .map(({ id, rarity, archetype, upperRealm }) => ({ itemId: id, kind: 'relic' as const, rarity, archetype, upperRealm })),
  ...Object.entries(TECHNIQUE_POOL_RARITIES).map(([itemId, rarity]) => ({
    itemId, kind: 'technique' as const, rarity, archetype: TECHNIQUE_MAP[itemId].archetype,
  })),
];
