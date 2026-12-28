import { OFFLINE_ECONOMY } from './balance';
import { CURIOS } from './curios';
import { STAR_CORE_MAP } from './starCores';
import { SPIRIT_FIRES } from './alchemyDepth';
import type { ArchetypeTag } from '../types/game';
import type { BazaarCategory, MarketRarity } from '../types/market';
import { CAVE_BUILDING_MAP } from './buildings';
import { CODEX_MAP } from './codex';
import { HERB_MAP } from './herbs';
import { PILL_MAP } from './pills';
import { TECHNIQUE_MAP } from './relicsAndTechniques';

export const BAZAAR_SLOT_COUNT = 5;
export const ODDITY_SLOT_INDEX = BAZAAR_SLOT_COUNT + 1;
export const ODDITY_LIFETIME_MS = 45 * 60 * 1000;
export const BAZAAR_FREE_REROLLS = 1;
export const BAZAAR_REFRESH_RESET_SEC = 2 * 3600;
export const BAZAAR_REROLL_BASE = { stones: 55, spirit: 20 } as const;
export const BAZAAR_DISCOUNT = .2;
export const TECHNIQUE_SCROLLS_REQUIRED = 3;

export interface BazaarProduct {
  id: string;
  name: string;
  category: BazaarCategory;
  rarity: MarketRarity;
  price: number;
  amount: number;
  archetype: ArchetypeTag;
  targetId: string;
}

function product(
  category: BazaarCategory, targetId: string, name: string, rarity: MarketRarity,
  price: number, archetype: ArchetypeTag, amount = 1,
): BazaarProduct {
  return { id: `${category}:${targetId}`, category, targetId, name, rarity, price, archetype, amount };
}

function seed(id: string, price: number, archetype: ArchetypeTag) {
  return product('seed', id, `${HERB_MAP[id].name}种子`, HERB_MAP[id].rarity, price, archetype);
}

function pill(id: string, rarity: MarketRarity, price: number, archetype: ArchetypeTag) {
  return product('pill', id, PILL_MAP[id].name, rarity, price, archetype);
}

function technique(category: 'scroll' | 'technique', id: string, rarity: MarketRarity, price: number) {
  const item = TECHNIQUE_MAP[id];
  return product(category, id, `${item.name}${category === 'scroll' ? '残卷' : ''}`, rarity, price, item.archetype);
}

function codex(id: string, price: number, archetype: ArchetypeTag) {
  const item = CODEX_MAP[id];
  return product('codex', id, `${item.name}定向匣`, item.rarity, price, archetype);
}

function blueprint(id: string, rarity: MarketRarity, price: number, archetype: ArchetypeTag) {
  return product('blueprint', id, `${CAVE_BUILDING_MAP[id].name}图纸`, rarity, price, archetype);
}

export const BAZAAR_PRODUCTS = [
  product('token', 'small', '寻仙令小包', 'common', 260, 'universal'),
  seed('crimson_ginseng', 45, 'universal'),
  technique('scroll', 'tech_wind_edge', 'rare', 55),
  pill('frost_thunder_pill', 'epic', 140, 'thunder'),
  blueprint('wind_bell_pavilion', 'rare', 135, 'sword'),
  product('token', 'large', '寻仙令礼匣', 'epic', 680, 'universal', 3),
  seed('ancient_star_lotus', 130, 'formation'),
  seed('moon_spirit_rice', 155, 'formation'),
  seed('jade_dew_orchid', 150, 'universal'),
  seed('nether_lotus', 280, 'poison'),
  pill('hidden_venom_pill', 'epic', 150, 'poison'),
  pill('hidden_reverie_pill', 'mythic', 320, 'universal'),
  pill('star_breakthrough_pill', 'epic', 220, 'formation'),
  technique('scroll', 'tech_earth_manual', 'rare', 90),
  technique('scroll', 'tech_toad_codex', 'rare', 95),
  technique('scroll', 'tech_thunder_gate', 'epic', 210),
  technique('technique', 'tech_quiet_light', 'epic', 540),
  technique('technique', 'tech_sword_rain_intent', 'mythic', 880),
  codex('codex_herb_jade_orchid', 175, 'formation'),
  codex('codex_herb_nether_lotus', 290, 'poison'),
  codex('codex_world_ink_library', 100, 'universal'),
  codex('codex_tech_sword_rain', 410, 'sword'),
  blueprint('thunder_pavilion', 'epic', 400, 'thunder'),
  blueprint('celestial_observatory', 'mythic', 750, 'formation'),
  blueprint('treasure_basin', 'rare', 165, 'universal'),
  blueprint('soul_stele', 'rare', 225, 'universal'),
  blueprint('aura_monolith', 'epic', 360, 'formation'),
  blueprint('bane_banner', 'epic', 290, 'poison'),
  blueprint('jade_temper_pool', 'epic', 430, 'sword'),
  blueprint('taiyin_pool', 'mythic', 720, 'formation'),
  blueprint('bagua_furnace', 'mythic', 795, 'formation'),
  blueprint('sword_tomb', 'mythic', 900, 'sword'),
];

export const SCHOOL_CURATED_PRODUCTS = [
  product('curated', 'sword', '青云定向匣', 'epic', 510, 'sword'),
  product('curated', 'medicine', '百草定向匣', 'epic', 480, 'poison'),
  product('curated', 'formation', '玄天定向匣', 'epic', 560, 'formation'),
  product('curated', 'fortune', '天机定向匣', 'mythic', 530, 'universal'),
  product('curated', 'bane', '九幽定向匣', 'epic', 520, 'poison'),
  product('curated', 'vajra', '金刚秘藏', 'epic', 1900, 'universal'),
  product('curated', 'storm', '太虚雷匣', 'epic', 2300, 'thunder'),
  product('curated', 'astral', '古阁星匣', 'mythic', 2900, 'formation'),
];

// Foundation oddities are discounted double packs of an existing seed.
export const FOUNDATION_PACK = BAZAAR_PRODUCTS.find(p => p.id === 'seed:moon_spirit_rice')!;
export const BLACK_MARKET_PRODUCTS = [
  product('spirit-fire', 'nether', SPIRIT_FIRES.nether.name, 'mythic', 19_000, 'poison'),
  product('spirit-fire', 'chaos', SPIRIT_FIRES.chaos.name, 'mythic', 65_000, 'universal'),
  blueprint('sword_corridor', 'mythic', 16_000, 'sword'),
  blueprint('thunder_hall', 'mythic', 24_000, 'thunder'),
  blueprint('taiji_pool', 'mythic', 40_000, 'formation'),
  product('reforge-stone', 'superb', '极品洗练石', 'epic', 5200, 'universal', 2),
  product('relic-blank', 'relic_thunder_box', '蓄雷剑匣器胚', 'mythic', 32_000, 'thunder'),
  ...CURIOS.filter(({ source }) => source === 'market').map(({ id, name }, index) =>
    product('curio', id, name, 'mythic', 12000 + 4000 * index, 'universal')),
  ...([ 'fortune_core', 'alchemy_core', 'constellation_core' ] as const).map((id, index) =>
    product('star-core', id, STAR_CORE_MAP[id].name, 'mythic', 14000 + 5000 * index, 'universal')),
];

export const CURIO_RESERVATIONS = CURIOS.map(({ id, name }, index) =>
  product('curio', id, name, 'mythic', 12000 + 1000 * index, 'universal'));

export const BAZAAR_PRODUCT_MAP = Object.fromEntries([...BAZAAR_PRODUCTS, ...SCHOOL_CURATED_PRODUCTS, ...CURIO_RESERVATIONS, ...BLACK_MARKET_PRODUCTS].map((item) => [item.id, item]));

export function bazaarBasePrice(product: BazaarProduct, realmIndex: number) {
  return Math.round(product.price * OFFLINE_ECONOMY.bazaarPriceScale[realmIndex]);
}
