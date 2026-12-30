import type { StatId } from '../types/modifiers';

type CurioSource = 'tower' | 'arena' | 'market' | 'sect' | 'journey' | 'mutation' | 'alchemy' | 'abyss';
type CurioRow = readonly [id: string, name: string, source: CurioSource, threshold: number, stat: StatId, value: number];
const rows = [
  ['bronze_mirror', '照妖铜镜', 'tower', 10, 'swordTrueFraction', .04],
  ['sword_rubbing', '古剑碑拓', 'tower', 20, 'swordDamage', 1.15],
  ['ward_plate', '镇妖护甲', 'tower', 30, 'breakthroughSuccessBonus', .06],
  ['dragon_tooth', '妖龙断牙', 'tower', 40, 'critMultiplier', .24],
  ['altar_censer', '古坛香炉', 'tower', 55, 'ultimateDamageMultiplier', 1.18],
  ['hero_tassel', '论剑红缨', 'arena', 1, 'swordAttackSpeed', 1.12],
  ['duel_jade', '天骄玉佩', 'arena', 3, 'critChance', .035],
  ['arena_banner', '擂台战旗', 'arena', 6, 'ultimateDamageMultiplier', 1.15],
  ['last_challenger', '剑圣手札', 'arena', 9, 'swordDamage', 1.22],
  ['merchant_weights', '聚财铜秤', 'market', 0, 'dropRateMultiplier', 1.12],
  ['jade_calculator', '灵玉算盘', 'market', 0, 'spiritMax', 160],
  ['old_vault_key', '宝库铜钥匙', 'market', 0, 'dropRateMultiplier', 1.20],
  ['vein_globe', '聚灵宝珠', 'sect', 1, 'qiPerSec', 1.12],
  ['incense_tablet', '宗门香火牌', 'sect', 2, 'spiritPerSec', 1.15],
  ['sect_compass', '寻脉罗盘', 'sect', 3, 'caveLaserDps', 1.20],
  ['ancestral_focus', '开宗大印', 'sect', 4, 'ultimateDamageMultiplier', 1.25],
  ['traveler_ink', '游侠笔记', 'journey', 2, 'spiritPerSec', 1.10],
  ['caravan_jade', '商道行玉', 'journey', 5, 'dropRateMultiplier', 1.10],
  ['astral_chart', '星海航图', 'journey', 10, 'caveLaserDps', 1.16],
  ['distant_bell', '引雷古钟', 'journey', 18, 'thunderDamageMultiplier', 1.19],
  ['seed_amber', '万年灵种珀', 'mutation', 1, 'herbGrowthSpeed', 1.16],
  ['living_root', '长生灵木根', 'mutation', 2, 'qiPerSec', 1.18],
  ['moon_leaf', '月光银叶', 'mutation', 3, 'spiritMax', 240],
  ['pill_ladle', '炼丹银勺', 'alchemy', 1, 'alchemyQualityBonus', .07],
  ['red_elixir', '丹圣火蜡', 'alchemy', 2, 'poisonDamageMultiplier', 1.20],
  ['furnace_gasket', '聚火丹盖', 'alchemy', 3, 'alchemyQualityBonus', .12],
  ['abyss_ice', '深渊寒冰', 'abyss', 65, 'swordTrueFraction', .07],
  ['void_blackstone', '深渊黑毒石', 'abyss', 75, 'poisonDamageMultiplier', 1.24],
  ['star_fragment', '破星雷砂', 'abyss', 85, 'thunderDamageMultiplier', 1.24],
  ['celestial_anchor', '镇海仙锚', 'abyss', 95, 'caveLaserDps', 1.25],
] as const satisfies readonly CurioRow[];

export type CurioId = typeof rows[number][0];
export const CURIO_SOURCES: Record<CurioSource, string> = {
  tower: '锁妖塔', arena: '天骄论道', market: '黑市奇货', sect: '宗门灵脉',
  journey: '分身游历', mutation: '灵田异变', alchemy: '丹房秘方', abyss: '混沌深渊',
};
const flatStats = new Set<StatId>(['swordTrueFraction', 'critMultiplier', 'critChance', 'breakthroughSuccessBonus', 'spiritMax', 'alchemyQualityBonus']);
export const curioCodexId = (id: string) => 'codex_curio_' + id;
export const CURIOS = rows.map(([id, name, source, threshold, stat, value]) => ({
  id, name, source, threshold, codexId: curioCodexId(id),
  modifier: { id, source: name, stat, bucket: flatStats.has(stat) ? 'flat' as const : 'more' as const, value },
}));
export const CURIO_MAP = Object.fromEntries(CURIOS.map((curio) => [curio.id, curio])) as Record<CurioId, typeof CURIOS[number]>;

export const CURIO_RESONANCES = [
  { id: 'antiques', name: '古董三绝', members: ['bronze_mirror', 'traveler_ink', 'merchant_weights'], stat: 'dropRateMultiplier', value: 1.24 },
  { id: 'alchemist', name: '百草丹圣', members: ['seed_amber', 'pill_ladle', 'red_elixir'], stat: 'herbGrowthSpeed', value: 1.45 },
  { id: 'sword_tomb', name: '剑冢遗韵', members: ['sword_rubbing', 'hero_tassel'], stat: 'swordDamage', value: 1.28 },
  { id: 'vault', name: '天机聚宝', members: ['merchant_weights', 'jade_calculator', 'old_vault_key'], stat: 'dropRateMultiplier', value: 1.5 },
  { id: 'starwatch', name: '星海观天', members: ['astral_chart', 'star_fragment'], stat: 'caveLaserDps', value: 1.35 },
  { id: 'abyss_seal', name: '镇渊封魔', members: ['abyss_ice', 'void_blackstone', 'celestial_anchor'], stat: 'ultimateDamageMultiplier', value: 1.5 },
  { id: 'veins', name: '九州同气', members: ['vein_globe', 'sect_compass'], stat: 'qiPerSec', value: 1.3 },
  { id: 'thunder', name: '古钟引劫', members: ['distant_bell', 'dragon_tooth'], stat: 'thunderDamageMultiplier', value: 1.37 },
] as const satisfies readonly { id: string; name: string; members: readonly CurioId[]; stat: StatId; value: number }[];

type Material = readonly ['herb' | 'blueprint', id: string, amount: number] |
  readonly ['stones' | 'spirit' | 'fragments' | 'tokens' | 'star-shards', amount: number];
type Output = readonly ['core' | 'relic' | 'curio' | 'blueprint', id: string] | readonly ['reforge', amount: number];
const recipes = [
  ['verdant_core', '合成丹火星核', 4, [['herb', 'jade_dew_orchid', 4], ['spirit', 120]], ['core', 'alchemy_core']],
  ['dawn_core', '合成灵田星核', 4, [['herb', 'ancient_star_lotus', 6], ['stones', 3000]], ['core', 'dawn_core']],
  ['cave_core', '合成阵法星核', 5, [['blueprint', 'wind_bell_pavilion', 2], ['fragments', 4]], ['core', 'cave_core']],
  ['dual_core', '合成双修星核', 6, [['fragments', 10], ['spirit', 600]], ['core', 'dual_core']],
  ['set_core', '合成套装星核', 6, [['tokens', 5], ['star-shards', 2]], ['core', 'set_core']],
  ['curio_core', '合成奇珍星核', 7, [['herb', 'star_purple_lingzhi', 4], ['spirit', 1000]], ['core', 'curio_core']],
  ['sword_robe', '锻造青冥剑衣', 4, [['fragments', 5], ['stones', 2500]], ['relic', 'relic_qingming_robe']],
  ['venom_blade', '锻造万毒短刺', 5, [['herb', 'nether_lotus', 3], ['fragments', 6]], ['relic', 'relic_jiuyou_blade']],
  ['storm_armor', '锻造紫霄雷甲', 6, [['tokens', 6], ['stones', 6000]], ['relic', 'relic_jiuxiao_armor']],
  ['lotus_beads', '锻造火莲念珠', 7, [['herb', 'ancient_star_lotus', 8], ['spirit', 800]], ['relic', 'relic_danhuo_beads']],
  ['vault_key', '合成宝库铜钥匙', 5, [['stones', 7000], ['fragments', 6]], ['curio', 'old_vault_key']],
  ['old_bell', '复原引雷古钟', 6, [['fragments', 8], ['blueprint', 'soul_stele', 2]], ['curio', 'distant_bell']],
  ['rare_reforge', '合成洗练石 ×2', 4, [['herb', 'crimson_ginseng', 12], ['stones', 1200]], ['reforge', 2]],
  ['mythic_reforge', '合成洗练石 ×5', 6, [['herb', 'nether_lotus', 4], ['tokens', 2]], ['reforge', 5]],
  ['taiji_plan', '合成五行池图纸', 6, [['blueprint', 'taiyin_pool', 2], ['spirit', 900]], ['blueprint', 'taiji_pool']],
  ['thunder_plan', '合成天雷殿图纸', 6, [['blueprint', 'thunder_pavilion', 2], ['stones', 7800]], ['blueprint', 'thunder_hall']],
] as const satisfies readonly (readonly [string, string, number, readonly Material[], Output])[];

export const SYNTHESIS_RECIPES = recipes.map(([id, name, realm, materials, output]) => ({ id, name, realm, materials, output }));
export type SynthesisRecipeId = typeof recipes[number][0];
export const SYNTHESIS_MAP = Object.fromEntries(SYNTHESIS_RECIPES.map((recipe) => [recipe.id, recipe])) as Record<SynthesisRecipeId, typeof SYNTHESIS_RECIPES[number]>;
