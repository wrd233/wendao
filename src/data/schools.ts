import type { CaveEvalSummary } from '../engine/caveGrid';
import { PILL_MAP } from './pills';
import { RELIC_MAP, TECHNIQUE_MAP } from './relicsAndTechniques';
import type { AttributeId } from '../types/attributes';
import type { ArchetypeTag, GameState } from '../types/game';

export interface SchoolTrial {
  id: string;
  label: string;
  target: number;
  read: (state: GameState, cave: CaveEvalSummary) => number;
}

interface School {
  name: string;
  archetype: ArchetypeTag;
  requirements: Partial<Record<AttributeId, number>>;
  caveRequirement?: { formations: number; buildings: number };
  privileges: string;
  seal: string;
  stock: readonly string[];
  trials: readonly SchoolTrial[];
}

const schools = {
  qingyun: {
    name: '青云剑宗', archetype: 'sword', requirements: { swordDao: 165 },
    privileges: '剑类寻宝权重 ×1.45，入塔自带一层剑意，剑道与飞剑独立增强。',
    seal: '剑道 ×1.05。',
    stock: ['blueprint:jade_temper_pool', 'blueprint:sword_tomb', 'technique:tech_sword_rain_intent', 'curated:sword'],
    trials: [
      { id: 'qingyun_tower', label: '攻破锁妖塔第 10 层', target: 10, read: (state) => state.bestTowerWave },
      { id: 'qingyun_warmth', label: '将一件法宝温养至器灵五阶', target: 625, read: (state) => Math.max(0, ...Object.values(state.relicSpiritExp)) },
      { id: 'qingyun_sword', label: '装配一件至少三星的剑系法宝或功法', target: 3, read: (state) => swordStar(state) },
    ],
  },
  baicao: {
    name: '百草丹谷', archetype: 'poison', requirements: { qiPower: 170, spiritSense: 155 },
    privileges: '试药保留主药，成丹返还神识，灵田变异率 +16 个百分点。',
    seal: '灵田变异率 +3 个百分点。',
    stock: ['seed:nether_lotus', 'pill:hidden_reverie_pill', 'pill:star_breakthrough_pill', 'curated:medicine'],
    trials: [
      { id: 'baicao_plots', label: '同时种植三种灵草', target: 3, read: (state) => new Set(state.caveGrid.flatMap((row) => row.flatMap((cell) => cell.farm ? [cell.farm.herbId] : []))).size },
      { id: 'baicao_recipe', label: '参透两张隐藏丹方', target: 2, read: (state) => state.learnedRecipes.length },
      { id: 'baicao_pills', label: '持有三枚非废丹', target: 3, read: (state) => Object.entries(state.pills).reduce((total, [id, count]) => total + (PILL_MAP[id].isWaste ? 0 : count), 0) },
    ],
  },
  xuantian: {
    name: '玄天阵阁', archetype: 'formation', requirements: { qiPower: 180 }, caveRequirement: { formations: 1, buildings: 5 },
    privileges: '洞府建造及升阶灵石 ×0.80，多阵法同开额外放大产出。',
    seal: '洞府新增一枚先天地眼。',
    stock: ['blueprint:celestial_observatory', 'blueprint:taiyin_pool', 'blueprint:bagua_furnace', 'curated:formation'],
    trials: [
      { id: 'xuantian_layout', label: '同时激活两种洞府阵法', target: 2, read: (_, cave) => cave.formations.length },
      { id: 'xuantian_level', label: '将一座建筑升至六阶', target: 6, read: (state) => Math.max(0, ...state.caveGrid.flat().map((cell) => cell.level ?? 0)) },
      { id: 'xuantian_cycle', label: '激活五行大周天', target: 1, read: (_, cave) => Number(cave.hasFiveElementCycle) },
    ],
  },
  wanbao: {
    name: '万宝天机楼', archetype: 'universal', requirements: { fortune: 165 },
    privileges: '仙坊货品 85 折，多锁一格，每次完成至少十分钟闭关添一次免费刷新。',
    seal: '每世开局获得两次额外免费刷新。',
    stock: ['token:large', 'blueprint:celestial_observatory', 'technique:tech_quiet_light', 'curated:fortune'],
    trials: [
      { id: 'wanbao_blueprint', label: '收藏两种洞府图纸', target: 2, read: (state) => Object.values(state.bazaar.blueprints).filter((count) => count > 0).length },
      { id: 'wanbao_draw', label: '本世寻宝十次', target: 10, read: (state) => state.gacha.totalDraws - state.lifeStartTreasureDraws },
      { id: 'wanbao_catalogue', label: '本世新收录十项万象图鉴', target: 10, read: (state) => state.discoveredCodex.length - state.lifeStartCodexCount },
    ],
  },
  jiuyou: {
    name: '九幽魔殿', archetype: 'poison', requirements: { karmaBane: 148 },
    privileges: '免除丹毒与心魔的负面惩罚，将两者额外转为剑道与灵力。',
    seal: '丹毒与心魔的转化软上限各 ×1.30。',
    stock: ['blueprint:bane_banner', 'pill:hidden_venom_pill', 'scroll:tech_toad_codex', 'curated:bane'],
    trials: [
      { id: 'jiuyou_toxin', label: '积至 90 丹毒', target: 90, read: (state) => state.pillToxicity },
      { id: 'jiuyou_demon', label: '积至 35 心魔', target: 35, read: (state) => state.heartDemon },
      { id: 'jiuyou_inscription', label: '持有一件已淬铭法宝', target: 1, read: (state) => Number(Object.keys(state.relicInscriptions).length > 0) },
    ],
  },
} satisfies Record<string, School>;

export type SchoolId = keyof typeof schools;
export const SCHOOLS: Record<SchoolId, School> = schools;
export const SCHOOL_LIST = Object.entries(SCHOOLS) as [SchoolId, School][];
export const SCHOOL_TRIAL_MAP = Object.fromEntries(SCHOOL_LIST.flatMap(([, school]) => school.trials.map((trial) => [trial.id, trial])));

function swordStar(state: GameState) {
  return Math.max(0,
    ...state.equippedRelics.filter((id) => RELIC_MAP[id].archetype === 'sword').map((id) => state.relicStars[id] ?? 1),
    ...state.equippedTechniques.filter((id) => TECHNIQUE_MAP[id].archetype === 'sword').map((id) => state.techniqueStars[id] ?? 1));
}
