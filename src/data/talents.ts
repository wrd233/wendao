import type { ArchetypeTag } from '../types/game';
import type { StatId, StatModifier } from '../types/modifiers';

export const TALENT_BRANCHES = {
  path: { name: '主干大道', archetype: null },
  cave: { name: '洞天阵道', archetype: 'formation' },
  sword: { name: '剑道伐戮', archetype: 'sword' },
  alchemy: { name: '丹毒器道', archetype: 'poison' },
  fortune: { name: '天机气运', archetype: 'universal' },
  spirit: { name: '神念御世', archetype: 'thunder' },
  body: { name: '体修霸体', archetype: 'universal' },
  thunder: { name: '雷火天劫', archetype: 'thunder' },
  hybrid: { name: '跨系融合', archetype: null },
} as const satisfies Record<string, { name: string; archetype: ArchetypeTag | null }>;

export type TalentBranch = keyof typeof TALENT_BRANCHES;
export interface TalentNode {
  id: string;
  name: string;
  branch: TalentBranch;
  description: string;
  minRealm: number;
  requires: string | null;
  cost: number;
  exclusiveGroup?: string;
  hybridBranches?: readonly [TalentBranch, TalentBranch];
  keystone: boolean;
  modifiers: StatModifier[];
}

type Bonus = [StatId, StatModifier['bucket'], number];
type Step = [id: string, name: string, realm: number, description: string, bonuses?: Bonus[]];

function branch(id: TalentBranch, root: string | null, steps: Step[]): TalentNode[] {
  return steps.map(([key, name, minRealm, description, bonuses = []], index) => {
    const keystone = id !== 'path' && index === steps.length - 1;
    return {
      id: key, name, branch: id, description, minRealm, keystone,
      requires: index === 0 ? root : steps[index - 1][0],
      cost: keystone ? 3 : id !== 'path' && index === 3 ? 2 : 1,
      modifiers: bonuses.map(([stat, bucket, value]) => ({ id: key, source: name, stat, bucket, value })),
    };
  });
}

const CLASSIC_NODES = [
  ...branch('path', null, [
    ['path_breath', '一炁开天', 1, '吐纳 ×1.30，飞剑伤害 ×1.24。', [['qiPerSec', 'more', 1.30], ['swordDamage', 'more', 1.24]]],
    ['path_foundation', '百脉筑基', 2, '神识产出 ×1.35，道体根骨 +35。', [['spiritPerSec', 'more', 1.35]]],
    ['path_core', '金丹照海', 4, '吐纳 ×1.35，神通伤害 ×1.30。', [['qiPerSec', 'more', 1.35], ['ultimateDamageMultiplier', 'more', 1.30]]],
    ['path_soul', '元神出窍', 5, '神识产出 ×1.45，掉落 ×1.25。', [['spiritPerSec', 'more', 1.45], ['dropRateMultiplier', 'more', 1.25]]],
    ['path_deity', '万法朝元', 6, '飞剑、星轨、落雷和毒伤 ×1.25。', [['swordDamage', 'more', 1.25], ['caveLaserDps', 'more', 1.25], ['thunderDamageMultiplier', 'more', 1.25], ['poisonDamageMultiplier', 'more', 1.25]]],
    ['path_void', '虚室生白', 8, '吐纳 ×1.50，神识产出 ×1.40。', [['qiPerSec', 'more', 1.50], ['spiritPerSec', 'more', 1.40]]],
    ['path_heaven', '天门问道', 10, '飞剑与神通 ×1.35，六维各 +45。', [['swordDamage', 'more', 1.35], ['ultimateDamageMultiplier', 'more', 1.35]]],
  ]),
  ...branch('cave', 'path_breath', [
    ['cave_mason', '地脉营造', 2, '建筑升阶灵石与灵气费用各减 25%。'],
    ['cave_eye', '借眼通幽', 2, '地眼额外增益 ×1.75。'],
    ['cave_resonance', '叠阵通玄', 3, '每多激活一种阵法，洞府产出再提高 12%。'],
    ['cave_ray', '以阵御星', 4, '洞府聚灵越盛，星轨威力越强。'],
    ['cave_body', '洞天即身', 5, '每开一阵，六维各强一分，星轨更猛。'],
  ]),
  ...branch('sword', 'path_breath', [
    ['sword_pair', '分光化影', 2, '飞剑 +1。', [['swordCount', 'flat', 1]]],
    ['sword_warmth', '藏锋温剑', 2, '剑池等设施的温养速度 ×1.80。'],
    ['sword_break', '赤锋裂甲', 3, '暴击有 22% 概率红暴，削去 30% 塔域防护。'],
    ['sword_streak', '百妖试剑', 4, '每次连斩增 4% 飞剑伤害，最多 12 层，每层共用 5 秒续斩窗口。'],
    ['sword_infinite', '剑意无垠', 5, '暴击引雷叠剑意，满 8 层释放剑雨并反哺灵气与神识。飞剑暴击有 30% 概率双剑齐鸣。'],
  ]),
  ...branch('alchemy', 'path_breath', [
    ['alchemy_fire', '双焰同炉', 2, '成丹时双丹概率 +30 个百分点。'],
    ['alchemy_herbs', '采药还真', 3, '常规炼丹每炉节省一份主药，灵田变异率 +8 个百分点。'],
    ['alchemy_stars', '星火炼器', 4, '装配法宝的升星增益 ×1.65。'],
    ['alchemy_waste', '废丹归元', 4, '出炉废丹提纯为精炼废丹，每炉额外产出一枚。'],
    ['alchemy_bane', '以煞养道', 5, '丹毒与心魔同时转为异煞与剑道。心魔可引发毒爆，毒爆回血并在首爆引雷。'],
  ]),
  ...branch('fortune', 'path_breath', [
    ['fortune_reroll', '掌中筹算', 2, '仙坊刷新费用 ×0.70。'],
    ['fortune_lock', '金契留宝', 2, '仙坊允许额外锁定一格。'],
    ['fortune_pity', '天机问宝', 3, '寻宝玄品保底 8 抽，天品保底 40 抽。'],
    ['fortune_luck', '福星入命', 4, '道体气运 +65。'],
    ['fortune_embodied', '气运加身', 5, '气运转化为暴击、暴伤与高品跃升率。'],
  ]),
  ...branch('spirit', 'path_breath', [
    ['spirit_deduce', '一念千机', 2, '万念推演产出 ×1.60。'],
    ['spirit_echo', '分念寻仙', 3, '分身效率 ×2，扫塔或游历每完成 6 次额外带回一枚寻仙令。'],
    ['spirit_infusion', '指授玄功', 4, '弟子灌顶灵气费用 ×0.60。'],
    ['spirit_faith', '百念成香', 6, '宗门香火收入 ×1.65，香火合击 ×1.35。'],
    ['spirit_unified', '万念归一', 6, '神识储备每跨一档，实战与分身、宗门产出各增加 12%，最多四档。'],
  ]),
];

const NEW_NODES = [
  ...branch('body', 'path_breath', [
    ['body_root', '铜皮铁骨', 2, '气血上限提高一成。'],
    ['body_recover', '百炼回春', 2, '斩敌可回复气血。'],
    ['body_guard', '镇岳不动', 3, '抵消额外 8% 伤害。'],
    ['body_blood', '气血如洪', 4, '飞剑随根骨变强。'],
    ['body_avatar', '法身镇海', 5, '神通伤害提高三成。', [['ultimateDamageMultiplier', 'more', 1.3]]],
    ['body_indestructible', '万劫不坏', 6, '气血上限提高四成。'],
  ]),
  ...branch('thunder', 'path_breath', [
    ['thunder_seed', '引雷入脉', 2, '落雷伤害提高三成。', [['thunderDamageMultiplier', 'more', 1.3]]],
    ['thunder_eye', '雷眼悬空', 2, '暴击可引落雷。'],
    ['thunder_flow', '劫火回流', 3, '神通积蓄加快三成。'],
    ['thunder_ward', '御劫法衣', 4, '渡劫与引雷护法所需神识减少。'],
    ['thunder_burst', '雷池奔涌', 5, '神通伤害提高四成。', [['ultimateDamageMultiplier', 'more', 1.4]]],
    ['thunder_sky', '雷动九天', 6, '落雷伤害提高七成。', [['thunderDamageMultiplier', 'more', 1.7]]],
  ]),
];

const FORKS = [
  ['cave', 'cave_resonance', [
    ['cave_garden', '百草仙园', 4, '灵田生长翻倍，异变率额外提高 24%。', [['herbGrowthSpeed', 'more', 2]]],
    ['cave_battle', '太古战阵', 4, '洞府每息聚灵化为三倍星轨伤害。'],
  ], ['cave_source', '五岳同息', 6, '吐纳提高四成。', [['qiPerSec', 'more', 1.4]]]],
  ['sword', 'sword_break', [
    ['sword_many', '万剑连绵', 4, '多御三剑，出剑加快四成。', [['swordCount', 'flat', 3], ['swordAttackSpeed', 'more', 1.4]]],
    ['sword_great', '独孤重剑', 4, '凝成一柄重剑，单剑威力 ×6.5 并贯甲。', [['swordDamage', 'more', 6.5]]],
  ], ['sword_return', '剑返太虚', 6, '飞剑伤害提高四成。', [['swordDamage', 'more', 1.4]]]],
  ['alchemy', 'alchemy_stars', [
    ['alchemy_plague', '万毒瘟疫', 4, '飞剑腐蚀妖邪，毒爆传得更远。', [['poisonDamageMultiplier', 'more', 1.7]]],
    ['alchemy_gold', '九转金丹', 4, '丹药和战备神丹药效 ×2.5，丹毒难再伤身。'],
  ], ['alchemy_lotus', '炉生宝莲', 6, '出炉丹药更易成上品。', [['alchemyQualityBonus', 'flat', .15]]]],
  ['fortune', 'fortune_pity', [
    ['fortune_broker', '黑市巨贾', 4, '仙坊货价八折，多锁两格，奇货更易现身。'],
    ['fortune_weapon', '气运神兵', 4, '气运加持暴击与上品寻宝。'],
  ], ['fortune_bounty', '福照万山', 6, '斩妖掉落提高四成。', [['dropRateMultiplier', 'more', 1.4]]]],
  ['spirit', 'spirit_infusion', [
    ['spirit_clones', '万念化身', 5, '分身与宗门行事效率翻倍。'],
    ['spirit_strike', '一念斩神', 5, '神识越盛，对妖王与高手的第一击越强。'],
  ], ['spirit_tide', '心海生潮', 7, '神识产出提高六成。', [['spiritPerSec', 'more', 1.6]]]],
  ['body', 'body_guard', [
    ['body_reflect', '金刚反震', 4, '受击或闪避时，震伤敌人。'],
    ['body_rage', '燃血狂战', 4, '气血上限乘七成，换取暴伤与吸血。', [['critMultiplier', 'flat', 1.35]]],
  ]],
  ['thunder', 'thunder_flow', [
    ['thunder_chain', '连环紫霄', 4, '暴击后连落两道紫雷。'],
    ['thunder_nova', '天劫一击', 4, '老祖神通单发威力 ×2.8。', [['ultimateDamageMultiplier', 'more', 2.8]]],
  ]],
] satisfies [TalentBranch, string, [Step, Step], Step?][];

const existing = [...CLASSIC_NODES, ...NEW_NODES];
const depth = FORKS.flatMap(([id, root, choices, extension]) => [
  ...choices.map((step) => ({ ...branch(id, root, [step])[0], exclusiveGroup: id, cost: 2 })),
  ...(extension ? branch(id, existing.filter((node) => node.branch === id).at(-1)!.id, [extension]) : []),
]);

const FUSIONS: [TalentBranch, TalentBranch, Step][] = [
  ['sword', 'alchemy', ['fusion_venom', '淬毒剑心', 5, '飞剑与毒伤齐增四成。', [['swordDamage', 'more', 1.4], ['poisonDamageMultiplier', 'more', 1.4]]]],
  ['cave', 'fortune', ['fusion_cave', '聚宝洞天', 5, '灵草生长和寻宝掉落提高五成。', [['herbGrowthSpeed', 'more', 1.5], ['dropRateMultiplier', 'more', 1.5]]]],
  ['body', 'thunder', ['fusion_body', '雷锻金身', 5, '气血上限提高两成，落雷提高五成。', [['thunderDamageMultiplier', 'more', 1.5]]]],
  ['sword', 'spirit', ['fusion_sword', '剑神分影', 5, '多御一剑，出剑加快三成。', [['swordCount', 'flat', 1], ['swordAttackSpeed', 'more', 1.3]]]],
  ['alchemy', 'body', ['fusion_alchemy', '毒骨霸体', 5, '毒伤提高五成，斩敌回复气血。', [['poisonDamageMultiplier', 'more', 1.5]]]],
  ['fortune', 'spirit', ['fusion_spirit', '天机衍道', 5, '神识产出提高八成，寻宝掉落提高三成。', [['spiritPerSec', 'more', 1.8], ['dropRateMultiplier', 'more', 1.3]]]],
];

export const TALENT_NODES: TalentNode[] = [...existing, ...depth,
  ...FUSIONS.map(([first, second, step]) => ({
    ...branch('hybrid', null, [step])[0], hybridBranches: [first, second] as const,
  })),
];

export const TALENT_MAP = Object.fromEntries(TALENT_NODES.map((node) => [node.id, node]));
export const TALENT_POINT_LIMIT = 44;
export const WISH_CHANGE_SPIRIT = 60;
export const DEDUCTION_EXCHANGE_LIMIT = 8;
export const SPIRIT_RESONANCE_TIERS = [500, 2_000, 8_000, 32_000];
