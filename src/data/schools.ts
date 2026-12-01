import type { DuelOpponent } from '../engine/combat/duelPatterns';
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
  minRealm?: number;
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
  jingang: {
    name: '不动金刚寺', archetype: 'universal', minRealm: 4, requirements: { physique: 370 },
    privileges: '护体气血与减伤增强，闪避震退近敌。', seal: '根骨 +95。',
    stock: ['blueprint:jade_temper_pool', 'blueprint:soul_stele', 'curated:vajra'],
    trials: [
      { id: 'jingang_tower', label: '攻破锁妖塔第 20 层', target: 20, read: (s) => s.bestTowerWave },
      { id: 'jingang_guard', label: '累积十二点渡劫底蕴', target: 12, read: (s) => s.tribulationFoundation },
      { id: 'jingang_elder', label: '通过护法长老大比', target: 5, read: (s) => s.schoolRank },
    ],
  },
  taixu: {
    name: '太虚雷宫', archetype: 'thunder', minRealm: 4, requirements: { swordDao: 320, spiritSense: 345 },
    privileges: '神通蓄得更快，飞剑可引二段紫雷，引雷台耗材约六折。', seal: '神识 +95。',
    stock: ['blueprint:thunder_pavilion', 'scroll:tech_thunder_gate', 'curated:storm'],
    trials: [
      { id: 'taixu_tower', label: '攻破锁妖塔第 25 层', target: 25, read: (s) => s.bestTowerWave },
      { id: 'taixu_inscribe', label: '持有两件淬铭法宝', target: 2, read: (s) => Object.keys(s.relicInscriptions).length },
      { id: 'taixu_elder', label: '通过护法长老大比', target: 5, read: (s) => s.schoolRank },
    ],
  },
  xingqiong: {
    name: '星穹古阁', archetype: 'formation', minRealm: 5, requirements: { qiPower: 420, fortune: 340 },
    privileges: '多阵共鸣更盛，奇货更常现身，深塔闭关多得道韵与寻仙令。', seal: '气运 +95。',
    stock: ['blueprint:celestial_observatory', 'token:large', 'curated:astral'],
    trials: [
      { id: 'xingqiong_form', label: '同时开启三种洞府阵法', target: 3, read: (_, cave) => cave.formations.length },
      { id: 'xingqiong_dao', label: '积攒一百点道韵', target: 100, read: (s) => s.daoEssence },
      { id: 'xingqiong_elder', label: '通过护法长老大比', target: 5, read: (s) => s.schoolRank },
    ],
  },
} satisfies Record<string, School>;

export type SchoolId = keyof typeof schools;
export const SCHOOLS: Record<SchoolId, School> = schools;
export const schoolMinRealm = (school: School) => school.minRealm ?? 2;
export const SCHOOL_LIST = Object.entries(SCHOOLS) as [SchoolId, School][];
export const SCHOOL_TRIAL_MAP = Object.fromEntries(SCHOOL_LIST.flatMap(([, school]) => school.trials.map((trial) => [trial.id, trial])));

function swordStar(state: GameState) {
  return Math.max(0,
    ...state.equippedRelics.filter((id) => RELIC_MAP[id].archetype === 'sword').map((id) => state.relicStars[id] ?? 1),
    ...state.equippedTechniques.filter((id) => TECHNIQUE_MAP[id].archetype === 'sword').map((id) => state.techniqueStars[id] ?? 1));
}

export const SCHOOL_RANK_TITLES = ['外门', '内门', '真传', '首席', '护法长老'] as const;
export type SchoolRank = 1 | 2 | 3 | 4 | 5;
export const MAX_SCHOOL_RANK = 5;
export const schoolRankScale = (rank: SchoolRank | 0) => 1 + .25 * Math.max(0, rank - 1);

type RankGate = readonly [name: string, openingLine: string, awakeningLine: string, patterns: DuelOpponent['patterns']];

const SCHOOL_GATES = {
  qingyun: [
    ['师兄宋闻松', '接我三剑，便可入内门。', '你的剑很稳。我再快一分。', ['blink_slash', 'spiral_barrage', 'cross_grid']],
    ['教习裴照水', '真传要会接阵中之剑。', '听水剑阵，起！', ['cross_grid', 'blink_slash', 'golden_reflect']],
    ['首席葛青垣', '你能从万剑中辨出真锋吗？', '这一剑，我留了三年。', ['spiral_barrage', 'blink_slash', 'cross_grid', 'turret_summon']],
    ['执剑长老谢停云', '护住自己的阵脚，再来接剑。', '开剑冢，取我的本命剑。', ['blink_slash', 'cross_grid', 'golden_reflect', 'spiral_barrage']],
  ],
  baicao: [
    ['师姐柳青艾', '试试你认不认得谷里的药火。', '认得药，还得躲得过毒。', ['hazard_zones', 'spiral_barrage', 'blink_slash']],
    ['掌炉师兄许丹岑', '炉火未定，先留意脚下。', '这炉改用猛火。', ['hazard_zones', 'turret_summon', 'cross_grid']],
    ['首席姜紫苓', '三片药圃，只留一条走道。', '我再添几株见血藤。', ['turret_summon', 'hazard_zones', 'spiral_barrage', 'golden_reflect']],
    ['执炉长老白苍术', '能守住这台，才可替谷中护炉。', '百草同燃，火走八方。', ['hazard_zones', 'cross_grid', 'turret_summon', 'blink_slash']],
  ],
  xuantian: [
    ['师兄程守方', '找出两架墨傀的夹角。', '换阵眼，看你跟不跟得上。', ['turret_summon', 'cross_grid', 'spiral_barrage']],
    ['教习祝九宫', '九宫阵中只留一个生门。', '生门易位，你再找一次。', ['cross_grid', 'hazard_zones', 'turret_summon']],
    ['首席周移斗', '打碎阵脚之前，休想近身。', '阵脚已破，我身即阵眼。', ['turret_summon', 'golden_reflect', 'cross_grid', 'blink_slash']],
    ['执阵长老梁定枢', '护法须能在乱阵之中辨位。', '四象齐动，一步都不能错。', ['cross_grid', 'spiral_barrage', 'turret_summon', 'hazard_zones']],
  ],
  wanbao: [
    ['师姐钱袖珠', '一进一退，算清再出手。', '我拿出压箱的那口钟。', ['golden_reflect', 'blink_slash', 'spiral_barrage']],
    ['掌柜穆青筹', '账簿合上，咱们按擂台规矩来。', '我还有两架宝傀压阵。', ['turret_summon', 'golden_reflect', 'cross_grid']],
    ['首席阮藏锋', '见过法器，也得知道怎么拆招。', '那就轮到我的镇楼宝了。', ['golden_reflect', 'hazard_zones', 'turret_summon', 'blink_slash']],
    ['护楼长老金停秤', '想替万宝楼护货，先接一趟劫镖。', '满匣法宝，现在一并开封。', ['turret_summon', 'golden_reflect', 'spiral_barrage', 'cross_grid']],
  ],
  jiuyou: [
    ['师兄屠夜舟', '受不得魔息，就早些退下。', '还站着？把剩的煞气也接住。', ['hazard_zones', 'blink_slash', 'spiral_barrage']],
    ['教习虞骨灯', '这台四角都有我的灯。', '灭灯之后，你还能辨路么？', ['spiral_barrage', 'hazard_zones', 'golden_reflect']],
    ['首席宁沉鸦', '我的步法专找你的盲侧。', '再看看我真正的身法。', ['blink_slash', 'hazard_zones', 'turret_summon', 'cross_grid']],
    ['执法长老殷无烛', '过了这一场，九幽殿门由你亲守。', '殿中积煞，尽听号令。', ['hazard_zones', 'golden_reflect', 'cross_grid', 'blink_slash']],
  ],
  jingang: [
    ['引路僧石山', '先立稳桩，再行叩门。', '来试试第二重金钟。', ['golden_reflect', 'spiral_barrage', 'blink_slash']],
    ['持杵僧明岩', '金刚一杵，接得住么？', '法身已起！', ['blink_slash', 'golden_reflect', 'cross_grid']],
    ['护塔僧明渡', '此钟护过三百卷经。', '一响未尽，再闻一响。', ['golden_reflect', 'turret_summon', 'cross_grid']],
    ['首座慧岳', '山摇而我不动。', '护塔诸相，起！', ['cross_grid', 'golden_reflect', 'turret_summon']],
    ['长老无垢', '试问何处可破金身。', '金刚伏魔！', ['golden_reflect', 'cross_grid', 'blink_slash', 'hazard_zones']],
  ],
  taixu: [
    ['迎雷使顾云', '听见雷响，就走一步。', '两声之间可有生路？', ['cross_grid', 'blink_slash', 'spiral_barrage']],
    ['雷使周霆', '雷从脚下起。', '紫电已经过境！', ['hazard_zones', 'cross_grid', 'blink_slash']],
    ['掌雷师伯闻霄', '认得雷纹便能走出去。', '阵眼移了。', ['cross_grid', 'turret_summon', 'spiral_barrage']],
    ['首席闻惊蛰', '我以剑尖牵雷。', '雷过还要听剑。', ['blink_slash', 'cross_grid', 'golden_reflect']],
    ['雷宫长老萧裂云', '太虚一雷，动九霄。', '第九劫至！', ['cross_grid', 'hazard_zones', 'blink_slash', 'spiral_barrage']],
  ],
  xingqiong: [
    ['司星童秋分', '跟上这枚游星。', '再添一道回环。', ['spiral_barrage', 'turret_summon', 'cross_grid']],
    ['掌灯人曲微', '隐灯处有杀机。', '星色倒转。', ['turret_summon', 'hazard_zones', 'spiral_barrage']],
    ['巡天史简青曜', '照着北斗步法来。', '斗柄西指！', ['cross_grid', 'spiral_barrage', 'blink_slash']],
    ['首席江摇光', '斗转自有轨迹。', '星落便随我行剑。', ['spiral_barrage', 'blink_slash', 'golden_reflect']],
    ['古阁长老崔太微', '既入星穹，先观天幕。', '诸天星落！', ['turret_summon', 'spiral_barrage', 'cross_grid', 'hazard_zones']],
  ],
} satisfies Record<SchoolId, readonly RankGate[]>;

const RANK_DUEL_STATS = [
  { maxHp: 760, damage: 26, speed: 99, talentPoints: 1, tokens: 2 },
  { maxHp: 1700, damage: 43, speed: 111, talentPoints: 2, tokens: 3 },
  { maxHp: 3850, damage: 69, speed: 124, talentPoints: 3, tokens: 5 },
  { maxHp: 8200, damage: 112, speed: 137, talentPoints: 4, tokens: 8 },
] as const;

const SCHOOL_RANGES = { qingyun: 145, baicao: 270, xuantian: 285, wanbao: 220, jiuyou: 180, jingang: 130, taixu: 190, xingqiong: 275 };

interface SchoolRankDuel extends DuelOpponent {
  nextRank: SchoolRank;
  talentPoints: number;
  tokens: number;
}

function rankDuels(school: SchoolId): SchoolRankDuel[] {
  return SCHOOL_GATES[school].map(([name, openingLine, awakeningLine, patterns], index) => {
    const hidden = !!SCHOOLS[school].minRealm;
    const nextRank = (index + (hidden ? 1 : 2)) as SchoolRank;
    const stats = RANK_DUEL_STATS[Math.max(0, nextRank - 2)];
    const scale = hidden ? (nextRank === 1 ? 2.1 : 3.4) : 1;
    return { ...stats, maxHp: Math.round(stats.maxHp * scale), damage: Math.round(stats.damage * Math.sqrt(scale)), id: `${school}:rank:${nextRank}`, name, openingLine, awakeningLine,
      patterns, preferredRange: SCHOOL_RANGES[school], nextRank };
  });
}

export const SCHOOL_RANK_DUELS: Record<SchoolId, readonly SchoolRankDuel[]> = {
  qingyun: rankDuels('qingyun'),
  baicao: rankDuels('baicao'),
  xuantian: rankDuels('xuantian'),
  wanbao: rankDuels('wanbao'),
  jiuyou: rankDuels('jiuyou'),
  jingang: rankDuels('jingang'),
  taixu: rankDuels('taixu'),
  xingqiong: rankDuels('xingqiong'),
};
