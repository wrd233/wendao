import type { DiscipleJob } from '../types/longLife';

export const MAX_DISCIPLES = 6;
export const BASE_OUTER_DISCIPLES = 18;
export const MAX_TOTAL_DISCIPLES = 36;
export const RECRUIT_POOL_SIZE = 3;
export const MAX_FREE_RECRUIT_REFRESHES = 3;
export const RECRUIT_REFRESH_SECONDS = 600;
export const MAX_DISCIPLE_RANK = 7;
export const SECT_CYCLE_SECONDS = 300;
export const FAITH_CAP = 36000;
export const FIRST_SECT_VEIN = 'jade_spring';
export const CORE_SECT_VEINS = ['nine_horizons', 'broken_tide'] as const;
export const SECT_CHALLENGE_VEINS = ['eastern_tide', 'thunder_ridge'];
export const SECT_DRILL_SECONDS = 300;
export const SECT_STELE_LIMIT = 6;

export const SECT_TACTICS = {
  press: { name: '破阵', beats: 'feint', hint: '破虚招' },
  guard: { name: '固守', beats: 'press', hint: '御强攻' },
  feint: { name: '变招', beats: 'guard', hint: '绕固守' },
} as const;

export const SECT_STRATAGEMS = {
  counter: { name: '借势反制', hint: '强化克制招式' },
  harmony: { name: '五行换位', hint: '扩大灵根相克' },
  art: { name: '绝学压阵', hint: '选招失利时，以克敌绝学接阵' },
} as const;
export type SectStratagem = keyof typeof SECT_STRATAGEMS;

export const SECT_TOURNAMENT_ROUNDS = ['四分之一决赛', '半决赛', '决赛'] as const;
export const SECT_RIVALS = {
  regular: ['青岚剑宗', '归潮山庄', '玄极道院'],
  champion: ['停云天宫', '五曜仙门', '太玄祖庭'],
} as const;
export const SECT_FIELD_SUPPLY = ['vein_globe', 'incense_tablet', 'sect_compass', 'ancestral_focus'] as const;

export const DISCIPLE_JOBS: Record<DiscipleJob, { name: string; note: string }> = {
  mine: { name: '灵脉采掘', note: '开采灵石，已占灵脉会加强采掘。' },
  garden: { name: '药园照料', note: '培育灵草，水木灵根尤为擅长。' },
  expedition: { name: '秘境探险', note: '搜集灵材、灵石和古宝碎片。' },
  guard: { name: '护宗战堂', note: '凝炼香火，参与护宗合击及灵脉争夺。' },
};

export const SPIRIT_ROOTS = {
  metal: { name: '金灵根', power: 1.16, job: 'mine' },
  wood: { name: '木灵根', power: 1, job: 'garden' },
  water: { name: '水灵根', power: 1.04, job: 'garden' },
  fire: { name: '火灵根', power: 1.13, job: 'guard' },
  earth: { name: '土灵根', power: 1.1, job: 'expedition' },
} as const;

interface DiscipleTrait {
  name: string;
  note: string;
  power: number;
  output: Partial<Record<DiscipleJob, number>>;
}

export const DISCIPLE_TRAITS: Readonly<Record<string, DiscipleTrait>> = {
  blade_bone: { name: '天生剑骨', note: '战力 +28%，护宗战堂香火 +20%。', power: 1.28, output: { guard: 1.2 } },
  furnace_fan: { name: '丹痴', note: '药园灵草产出 +35%。', power: 1, output: { garden: 1.35 } },
  plant_tender: { name: '灵植圣手', note: '药园灵草产出 +55%，战力 −6%。', power: .94, output: { garden: 1.55 } },
  lucky: { name: '气运之子', note: '秘境探险与采掘产出 +40%，战力 +4%。', power: 1.04, output: { expedition: 1.4, mine: 1.4 } },
  cursed: { name: '厄运缠身', note: '战力 +34%，采掘与药园产出 −20%。', power: 1.34, output: { mine: .8, garden: .8 } },
  tireless: { name: '耕云不倦', note: '采掘与药园产出 +20%。', power: 1, output: { mine: 1.2, garden: 1.2 } },
  spirit_eye: { name: '照魂灵瞳', note: '战力 +20%，护宗香火 +28%，秘境产出 +12%。', power: 1.20, output: { guard: 1.28, expedition: 1.12 } },
  river_heart: { name: '江河澄心', note: '战力 +7%，药园产出 +24%，护宗香火 +15%。', power: 1.07, output: { garden: 1.24, guard: 1.15 } },
  thunder_child: { name: '雷池童子', note: '战力 +38%，护宗战堂香火 +30%。', power: 1.38, output: { guard: 1.30 } },
  stone_whisperer: { name: '听石辨脉', note: '战力 +5%，灵脉采掘产出 +50%。', power: 1.05, output: { mine: 1.50 } },
  wanderer: { name: '九州客', note: '战力 +14%，秘境探险产出 +50%。', power: 1.14, output: { expedition: 1.50 } },
  steady_hand: { name: '临危不乱', note: '战力 +12%，四堂差事产出各 +10%。', power: 1.12, output: { mine: 1.10, guard: 1.10, expedition: 1.10, garden: 1.10 } },
};

export interface SpiritVein {
  id: string;
  tier: 1 | 2 | 3 | 4;
  name: string;
  description: string;
  prerequisite: string[];
  seconds: number;
  defense: number;
  spiritMin: number;
  faithRate: number;
  stonesRate: number;
}

export const SPIRIT_VEINS: readonly SpiritVein[] = [
  { id: 'jade_spring', tier: 1, name: '玉壶浅脉', description: '山门东侧的小型灵泉，可作第一处驻地。',
    prerequisite: [], seconds: 180, defense: 300, spiritMin: 850, faithRate: 0.05, stonesRate: .36 },
  { id: 'ember_valley', tier: 1, name: '赤霞矿谷', description: '朱砂岩层下灵石丰饶，关隘由赤霞剑客驻守。',
    prerequisite: ['jade_spring'], seconds: 360, defense: 730, spiritMin: 1300, faithRate: 0.08, stonesRate: .7 },
  { id: 'bamboo_glen', tier: 1, name: '竹海灵涧', description: '竹海地脉绵长，沿途药修愿为宗门供奉香火。',
    prerequisite: ['jade_spring'], seconds: 420, defense: 870, spiritMin: 1500, faithRate: 0.111, stonesRate: .43 },
  { id: 'dragon_crown', tier: 2, name: '龙首天脉', description: '两大支脉交汇，守关老祖坐镇龙脊。',
    prerequisite: ['ember_valley', 'bamboo_glen'], seconds: 720, defense: 1640, spiritMin: 2200, faithRate: 0.176, stonesRate: 1.1 },
  { id: 'eastern_tide', tier: 2, name: '青州潮脉', description: '东海潮生于此，灵水通地府。',
    prerequisite: ['bamboo_glen'], seconds: 660, defense: 1450, spiritMin: 1950, faithRate: 0.192, stonesRate: .8 },
  { id: 'western_gold', tier: 2, name: '雍州西金脉', description: '庚金凝作沙流，西境真君镇守。',
    prerequisite: ['ember_valley'], seconds: 690, defense: 1560, spiritMin: 2050, faithRate: 0.143, stonesRate: 1.22 },
  { id: 'cloud_seat', tier: 3, name: '云台飞仙脉', description: '云台之下留有仙使遗迹。',
    prerequisite: ['dragon_crown', 'eastern_tide'], seconds: 1100, defense: 2600, spiritMin: 3200, faithRate: 0.299, stonesRate: 1.65 },
  { id: 'thunder_ridge', tier: 3, name: '冀州紫极脉', description: '九重劫雷汇聚北岭。',
    prerequisite: ['dragon_crown', 'western_gold'], seconds: 1200, defense: 3050, spiritMin: 4000, faithRate: 0.286, stonesRate: 1.95 },
  { id: 'nine_horizons', tier: 3, name: '九州祖脉', description: '九洲脉息最终汇入同一处幽窍。',
    prerequisite: ['cloud_seat', 'thunder_ridge'], seconds: 1800, defense: 4200, spiritMin: 5800, faithRate: 0.429, stonesRate: 2.65 },
  { id: 'broken_tide', tier: 4, name: '断潮古渡', description: '三宗隔水而立，两座剑炉镇住祖脉潮眼。',
    prerequisite: ['nine_horizons'], seconds: 2100, defense: 5800, spiritMin: 7200, faithRate: 0.585, stonesRate: 220 / 60 },
  { id: 'misty_ford', tier: 1, name: '寒烟古渡', description: '寒雾笼罩三洲，古坛依水而立。',
    prerequisite: ['jade_spring'], seconds: 400, defense: 810, spiritMin: 1400, faithRate: 0.091, stonesRate: 0.52 },
  { id: 'vermilion_steppe', tier: 2, name: '丹阳火原', description: '开阔火原正中涌出一眼灵泉。',
    prerequisite: ['ember_valley'], seconds: 700, defense: 1590, spiritMin: 2110, faithRate: 0.16, stonesRate: 1.05 },
  { id: 'emerald_abyss', tier: 3, name: '万木灵渊', description: '深谷沃土滋长，渊心有妖巢盘踞。',
    prerequisite: ['cloud_seat'], seconds: 1500, defense: 3500, spiritMin: 4800, faithRate: 0.346, stonesRate: 2.18 },
  { id: 'sword_grave_rift', tier: 4, name: '断剑天裂', description: '断剑横空成桥，庚金炉火不息。',
    prerequisite: ['nine_horizons'], seconds: 2250, defense: 6250, spiritMin: 7700, faithRate: 0.61, stonesRate: 3.72 },
  { id: 'nether_crossroads', tier: 4, name: '幽冥渡口', description: '阴阳裂隙连通各处暗渡。',
    prerequisite: ['nine_horizons'], seconds: 2330, defense: 6600, spiritMin: 8050, faithRate: 0.63, stonesRate: 3.82 },
  { id: 'taixuan_apex', tier: 4, name: '太玄仙脊', description: '仙门隔潮对峙，太玄尊者镇守。',
    prerequisite: ['broken_tide'], seconds: 2500, defense: 7200, spiritMin: 8800, faithRate: 0.65, stonesRate: 3.95 },
];

export const VEIN_MAP: Readonly<Record<string, SpiritVein>> = Object.fromEntries(SPIRIT_VEINS.map((vein) => [vein.id, vein]));

const LEGACY_VEIN_IDS = [
  'jade_spring', 'ember_valley', 'bamboo_glen', 'dragon_crown', 'eastern_tide', 'western_gold', 'cloud_seat',
  'thunder_ridge', 'nine_horizons', 'broken_tide',
] as const;
export const SECT_LEGACY_VEIN_COUNT = LEGACY_VEIN_IDS.length;
const legacyVeins = LEGACY_VEIN_IDS.map((id) => VEIN_MAP[id]);
const legacyVeinIncomeCap = {
  faith: legacyVeins.reduce((sum, vein) => sum + vein.faithRate, 0),
  stones: legacyVeins.reduce((sum, vein) => sum + vein.stonesRate, 0),
};

export function rtsVeinIncome(ids: readonly string[]) {
  const total = ids.reduce((sum, id) => ({
    faith: sum.faith + VEIN_MAP[id].faithRate, stones: sum.stones + VEIN_MAP[id].stonesRate,
  }), { faith: 0, stones: 0 });
  return { faith: Math.min(legacyVeinIncomeCap.faith, total.faith), stones: Math.min(legacyVeinIncomeCap.stones, total.stones) };
}

export const DISCIPLE_NAMES = [
  '陆承松', '苏映雪', '谢惊鸿', '裴听澜', '沈南烛', '柳照霜', '宁拂云', '闻人青',
  '顾沧溟', '林知微', '江逐月', '楚怀玉', '叶孤舟', '宋清晏', '白寒川', '洛书瑶',
  '秦望舒', '萧长风', '唐明微', '季凌霜', '许问剑', '周栖梧', '魏青崖', '程云深',
  '韩霜降', '虞轻鸿', '薛尘歌', '方既白', '温如玉', '傅玄衣', '孟昭然', '何寄尘',
] as const;

export const DISCIPLE_REALMS = ['炼气', '筑基', '筑基圆满', '金丹', '元婴', '化神', '化神圆满'] as const;
