import type { DiscipleJob } from '../types/longLife';

export const SECT_FOUNDING_COST = 3200;
export const MAX_DISCIPLES = 6;
export const MAX_DISCIPLE_RANK = 7;
export const SECT_CYCLE_SECONDS = 300;
export const FAITH_CAP = 36000;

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
  blade_bone: { name: '天生剑骨', note: '战力 +28%，战堂香火 +20%。', power: 1.28, output: { guard: 1.2 } },
  furnace_fan: { name: '丹痴', note: '药园产量 +35%。', power: 1, output: { garden: 1.35 } },
  plant_tender: { name: '灵植圣手', note: '药园产量 +55%。', power: .94, output: { garden: 1.55 } },
  lucky: { name: '气运之子', note: '秘境和采掘产量 +40%。', power: 1.04, output: { expedition: 1.4, mine: 1.4 } },
  cursed: { name: '厄运缠身', note: '战力 +34%，采掘和药园产量 −20%。', power: 1.34, output: { mine: .8, garden: .8 } },
  tireless: { name: '耕云不倦', note: '采掘与药园产量 +20%。', power: 1, output: { mine: 1.2, garden: 1.2 } },
};

export interface SpiritVein {
  id: string;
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
  { id: 'jade_spring', name: '玉壶浅脉', description: '山门东侧的小型灵泉，可作第一处驻地。',
    prerequisite: [], seconds: 180, defense: 300, spiritMin: 850, faithRate: .2, stonesRate: .36 },
  { id: 'ember_valley', name: '赤霞矿谷', description: '朱砂岩层下灵石丰饶，关隘由赤霞剑客驻守。',
    prerequisite: ['jade_spring'], seconds: 360, defense: 730, spiritMin: 1300, faithRate: .3, stonesRate: .7 },
  { id: 'bamboo_glen', name: '竹海灵涧', description: '竹海地脉绵长，沿途药修愿为宗门供奉香火。',
    prerequisite: ['jade_spring'], seconds: 420, defense: 870, spiritMin: 1500, faithRate: .43, stonesRate: .43 },
  { id: 'dragon_crown', name: '龙首天脉', description: '两大支脉交汇，守关老祖坐镇龙脊。',
    prerequisite: ['ember_valley', 'bamboo_glen'], seconds: 720, defense: 1640, spiritMin: 2200, faithRate: .68, stonesRate: 1.1 },
];

export const VEIN_MAP: Readonly<Record<string, SpiritVein>> = Object.fromEntries(SPIRIT_VEINS.map((vein) => [vein.id, vein]));

export const DISCIPLE_NAMES = ['陆承松', '苏映雪', '谢惊鸿', '裴听澜', '沈南烛', '柳照霜', '宁拂云', '闻人青'] as const;

export const DISCIPLE_REALMS = ['炼气', '筑基', '筑基圆满', '金丹', '元婴', '化神', '化神圆满'] as const;
