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
  outer: { name: '外垣辅星', archetype: null },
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
  apex?: boolean;
  requiresAny?: readonly string[];
  requiresEarlierFork?: StarPalace;
  x: number;
  y: number;
  maxRank: 1 | 3;
  modifiers: StatModifier[];
}

type Bonus = [StatId, StatModifier['bucket'], number];
type Step = [id: string, name: string, realm: number, description: string, bonuses?: Bonus[]];

function branch(id: TalentBranch, root: string | null, steps: Step[]): TalentNode[] {
  return steps.map(([key, name, minRealm, description, bonuses = []], index) => {
    const keystone = id !== 'path' && index === steps.length - 1;
    return {
      id: key, name, branch: id, description, minRealm, keystone, maxRank: 1, x: 50, y: 50,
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
    ['path_concord', '合道织星', 9, '星轨与落雷伤害各 +20%。', [['caveLaserDps', 'more', 1.2], ['thunderDamageMultiplier', 'more', 1.2]]],
    ['path_heaven', '天门问道', 10, '飞剑与大招伤害 ×1.35，六维各 +45。', [['swordDamage', 'more', 1.35], ['ultimateDamageMultiplier', 'more', 1.35]]],
    ['path_immortal', '太初星海', 11, '神识产出与大招伤害各 +30%。', [['spiritPerSec', 'more', 1.3], ['ultimateDamageMultiplier', 'more', 1.3]]],
  ]),
  ...branch('cave', 'path_breath', [
    ['cave_mason', '地脉营造', 2, '升级洞府建筑时，灵石和灵气都能省下 25%。'],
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
    ['fortune_embodied', '气运加身', 5, '气运越高，暴击率和暴击伤害越高，寻宝也更容易出高品。'],
  ]),
  ...branch('spirit', 'path_breath', [
    ['spirit_deduce', '一念千机', 2, '万念推演产出 ×1.60。'],
    ['spirit_echo', '分念寻仙', 3, '分身效率 ×2，扫塔或游历每完成 6 次额外带回一枚寻仙令。'],
    ['spirit_infusion', '指授玄功', 4, '给弟子灌顶时，只需支付原来 60% 的灵气。'],
    ['spirit_faith', '百念成香', 6, '宗门香火收入 ×1.65，香火合击 ×1.35。'],
    ['spirit_unified', '万念归一', 6, '神识储备每跨一档，实战与分身、宗门产出各增加 12%，最多四档。'],
  ]),
];

const NEW_NODES = [
  ...branch('body', 'path_breath', [
    ['body_root', '铜皮铁骨', 2, '气血上限 +10%。'],
    ['body_recover', '百炼回春', 2, '击杀敌人回复气血。'],
    ['body_guard', '镇岳不动', 3, '受到的伤害额外 −8%。'],
    ['body_blood', '气血如洪', 4, '根骨越高，飞剑伤害越高。'],
    ['body_avatar', '法身镇海', 5, '大招伤害 +30%。', [['ultimateDamageMultiplier', 'more', 1.3]]],
    ['body_indestructible', '万劫不坏', 6, '气血上限 +40%。'],
  ]),
  ...branch('thunder', 'path_breath', [
    ['thunder_seed', '引雷入脉', 2, '落雷伤害 +30%。', [['thunderDamageMultiplier', 'more', 1.3]]],
    ['thunder_eye', '雷眼悬空', 2, '暴击时概率落天雷。'],
    ['thunder_flow', '劫火回流', 3, '大招攒怒速度 +30%。'],
    ['thunder_ward', '御劫法衣', 4, '渡劫与引雷护法消耗的神识减少。'],
    ['thunder_burst', '雷池奔涌', 5, '大招伤害 +40%。', [['ultimateDamageMultiplier', 'more', 1.4]]],
    ['thunder_sky', '雷动九天', 6, '落雷伤害 +70%。', [['thunderDamageMultiplier', 'more', 1.7]]],
  ]),
];

const FORKS = [
  ['cave', 'cave_resonance', [
    ['cave_garden', '百草仙园', 4, '灵田生长速度翻倍，变异率额外 +24%。', [['herbGrowthSpeed', 'more', 2]]],
    ['cave_battle', '太古战阵', 4, '洞府每秒灵气转化为 3 倍星轨光束伤害。'],
  ], ['cave_source', '五岳同息', 6, '灵气产出 +40%。', [['qiPerSec', 'more', 1.4]]]],
  ['sword', 'sword_break', [
    ['sword_many', '万剑连绵', 4, '飞剑 +3，飞剑攻速 +40%。', [['swordCount', 'flat', 3], ['swordAttackSpeed', 'more', 1.4]]],
    ['sword_great', '独孤重剑', 4, '把飞剑合成 1 把重剑，单剑伤害变为 6.5 倍，还能破甲。', [['swordDamage', 'more', 6.5]]],
  ], ['sword_return', '剑返太虚', 6, '飞剑伤害 +40%。', [['swordDamage', 'more', 1.4]]]],
  ['alchemy', 'alchemy_stars', [
    ['alchemy_plague', '万毒瘟疫', 4, '飞剑附毒且毒伤 +70%，毒爆传染更远。', [['poisonDamageMultiplier', 'more', 1.7]]],
    ['alchemy_gold', '九转金丹', 4, '丹药和战备丹效果 ×2.5，大幅降低丹毒负面影响。'],
  ], ['alchemy_lotus', '炉生宝莲', 6, '炼丹品质 +15%，更容易出上品。', [['alchemyQualityBonus', 'flat', .15]]]],
  ['fortune', 'fortune_pity', [
    ['fortune_broker', '黑市巨贾', 4, '万宝仙坊全线 8 折、多锁 2 格，黑市奇货更常见。'],
    ['fortune_weapon', '气运神兵', 4, '气运按比例加暴击并提高寻宝出高品概率。'],
  ], ['fortune_bounty', '福照万山', 6, '战利品掉率 +40%。', [['dropRateMultiplier', 'more', 1.4]]]],
  ['spirit', 'spirit_infusion', [
    ['spirit_clones', '万念化身', 5, '分身和宗门干活速度翻倍。'],
    ['spirit_strike', '一念斩神', 5, '神识越高，打妖王和高手的第一击越痛。'],
  ], ['spirit_tide', '心海生潮', 7, '神识产出 +60%。', [['spiritPerSec', 'more', 1.6]]]],
  ['body', 'body_guard', [
    ['body_reflect', '金刚反震', 4, '受击或闪避时反震周围敌人。'],
    ['body_rage', '燃血狂战', 4, '生命上限降到原来的 70%，换来吸血和额外 1.35 的暴击倍率。', [['critMultiplier', 'flat', 1.35]]],
  ]],
  ['thunder', 'thunder_flow', [
    ['thunder_chain', '连环紫霄', 4, '暴击时连续落 2 道天雷。'],
    ['thunder_nova', '天劫一击', 4, '大招单发伤害 ×2.8。', [['ultimateDamageMultiplier', 'more', 2.8]]],
  ]],
] satisfies [TalentBranch, string, [Step, Step], Step?][];

const existing = [...CLASSIC_NODES, ...NEW_NODES].map((node) =>
  node.id === 'path_heaven' ? { ...node, requires: 'path_void' } : node);
const depth = FORKS.flatMap(([id, root, choices, extension]) => [
  ...choices.map((step) => ({ ...branch(id, root, [step])[0], exclusiveGroup: id, cost: 2 })),
  ...(extension ? branch(id, existing.filter((node) => node.branch === id).at(-1)!.id, [extension]) : []),
]);

const FUSIONS: [TalentBranch, TalentBranch, Step][] = [
  ['sword', 'alchemy', ['fusion_venom', '淬毒剑心', 5, '飞剑与毒伤各 +40%。', [['swordDamage', 'more', 1.4], ['poisonDamageMultiplier', 'more', 1.4]]]],
  ['cave', 'fortune', ['fusion_cave', '聚宝洞天', 5, '灵草生长与战利品掉率各 +50%。', [['herbGrowthSpeed', 'more', 1.5], ['dropRateMultiplier', 'more', 1.5]]]],
  ['body', 'thunder', ['fusion_body', '雷锻金身', 5, '气血上限 +20%，落雷伤害 +50%。', [['thunderDamageMultiplier', 'more', 1.5]]]],
  ['sword', 'spirit', ['fusion_sword', '剑神分影', 5, '飞剑 +1，攻速 +30%。', [['swordCount', 'flat', 1], ['swordAttackSpeed', 'more', 1.3]]]],
  ['alchemy', 'body', ['fusion_alchemy', '毒骨霸体', 5, '毒伤 +50%，击杀敌人回血。', [['poisonDamageMultiplier', 'more', 1.5]]]],
  ['fortune', 'spirit', ['fusion_spirit', '天机衍道', 5, '神识产出 +80%，掉率 +30%。', [['spiritPerSec', 'more', 1.8], ['dropRateMultiplier', 'more', 1.3]]]],
  ['cave', 'thunder', ['fusion_storm', '九宫雷阵', 6, '星轨光束与落雷伤害各 +40%。', [['caveLaserDps', 'more', 1.4], ['thunderDamageMultiplier', 'more', 1.4]]]],
  ['sword', 'body', ['fusion_iron', '金身化剑', 6, '飞剑额外附带 +15% 无视护甲真伤。', [['swordTrueFraction', 'flat', .15]]]],
  ['alchemy', 'spirit', ['fusion_elixir', '神炼化丹', 6, '神识上限 +30%，炼丹品质 +12%。', [['spiritMax', 'more', 1.3], ['alchemyQualityBonus', 'flat', .12]]]],
  ['fortune', 'thunder', ['fusion_luck', '劫市寻珍', 6, '掉率与大招伤害各 +40%。', [['dropRateMultiplier', 'more', 1.4], ['ultimateDamageMultiplier', 'more', 1.4]]]],
];

export const STAR_PALACES = ['cave', 'sword', 'alchemy', 'fortune', 'spirit', 'body', 'thunder'] as const;
export type StarPalace = typeof STAR_PALACES[number];

const PALACE_TRACKS = {
  cave: ['斗柄', '坤维', '地极', '玄垣', 'qiPerSec', 'caveLaserDps'],
  sword: ['剑脊', '寒芒', '玉锋', '剑阙', 'swordDamage', 'swordAttackSpeed'],
  alchemy: ['文火', '玄毒', '九转', '丹霞', 'herbGrowthSpeed', 'poisonDamageMultiplier'],
  fortune: ['天钱', '金匮', '嘉兆', '福垣', 'dropRateMultiplier', 'qiPerSec'],
  spirit: ['照念', '游魂', '心台', '御神', 'spiritPerSec', 'spiritMax'],
  body: ['铸骨', '气海', '金刚', '龙象', 'swordDamage', 'swordTrueFraction'],
  thunder: ['紫电', '轰雷', '雷鼓', '天威', 'thunderDamageMultiplier', 'ultimateDamageMultiplier'],
} as const satisfies Record<StarPalace, readonly [string, string, string, string, StatId, StatId]>;

const APEX_EFFECTS: Record<StarPalace, string> = {
  cave: '星轨光束击中敌人后会折射，接着打到旁边的敌人。',
  sword: '剑意满 5 层就触发剑雨，擂台每 5 剑追加剑影。',
  alchemy: '废丹自动提纯，飞剑命中自动挂丹毒。',
  fortune: '黑市奇货更常见，万宝仙坊全线再打 9 折。',
  spirit: '分身干活提速，亲传护法助战伤害提高。',
  body: '每场战斗首次濒死时自动回血到 30%。',
  thunder: '战斗中会定时落雷，每落下 6 道雷就再引来一次小天劫。',
};

function expandPalace(palace: StarPalace): TalentNode[] {
  const chain = [...existing, ...depth].filter((node) => node.branch === palace && !node.exclusiveGroup);
  const firstFork = depth.filter((node) => node.exclusiveGroup === palace);
  const [upper, lower, merge, apexName, firstStat, secondStat] = PALACE_TRACKS[palace];
  const stem = chain.at(-1)!.id;
  const node = (suffix: string, name: string, requires: string, x: number, y: number, stat: StatId, value: number, maxRank: 1 | 3 = 1): TalentNode => ({
    ...branch(palace, requires, [[palace + '_' + suffix, name, suffix === 'apex' ? 8 : 5,
      stat === 'swordTrueFraction' ? '增加飞剑真伤。' : '每重提升对应星脉的收益。',
      [[stat, stat === 'swordTrueFraction' ? 'flat' : 'more', stat === 'swordTrueFraction' ? .05 : value]]]])[0],
    x, y, maxRank, cost: suffix === 'apex' ? 3 : 1, keystone: suffix === 'apex',
    ...(suffix === 'apex' ? { description: APEX_EFFECTS[palace] } : {}),
  });
  const upperTrack = {
    ...node('upper', upper, stem, 52, 26, firstStat, 1.08, 3),
    minRealm: firstFork[0].minRealm,
    requires: null,
    requiresAny: [stem, ...firstFork.map(({ id }) => id)],
  };
  const lowerTrack = node('lower', lower, stem, 52, 74, secondStat, 1.08, 3);
  const focus = { ...node('focus', merge, stem, 61, 50, firstStat, 1.15),
    requiresAny: [upperTrack.id, lowerTrack.id] };
  const secondGroup = palace + '_late';
  const upperFork = { ...node('zenith', upper + '凌霄', focus.id, 77, 26, firstStat, 1.30), exclusiveGroup: secondGroup, cost: 2 };
  const lowerFork = { ...node('nadir', lower + '通幽', focus.id, 77, 74, secondStat, 1.30), exclusiveGroup: secondGroup, cost: 2 };
  return [
    ...chain.map((old, i) => {
      const x = [5, 16, 16, 31, 31, 43][i];
      const y = [50, 26, 74, 26, 74, 50][i];
      return { ...old, x, y };
    }),
    ...firstFork.map((old, i) => ({ ...old, x: 30, y: i ? 97 : 3 })),
    upperTrack, lowerTrack, focus, upperFork, lowerFork,
    node('orbit', merge + '巡天', focus.id, 77, 50, firstStat, 1.10, 3),
    node('vault', merge + '照玄', focus.id, 92, 74, secondStat, 1.10, 3),
    { ...node('apex', apexName, palace + '_vault', 96, 50, firstStat, 1.45), apex: true,
      requiresAny: [upperFork.id, lowerFork.id],
      requiresEarlierFork: palace },
  ];
}

export const TALENT_NODES: TalentNode[] = [
  ...existing.filter(({ branch }) => branch === 'path').map((node, i) => ({ ...node, x: 6 + i * 11, y: 50 })),
  ...STAR_PALACES.flatMap(expandPalace),
  ...FUSIONS.map(([first, second, step], i) => ({
    ...branch('hybrid', null, [step])[0], hybridBranches: [first, second] as const, x: 10 + i % 5 * 20, y: i < 5 ? 30 : 70,
  })),
  ...branch('outer', 'path_foundation', [
    ['outer_east', '东垣照野', 2, '灵草生长速度 +10%。', [['herbGrowthSpeed', 'more', 1.1]]],
    ['outer_south', '南垣映火', 4, '大招伤害 +10%。', [['ultimateDamageMultiplier', 'more', 1.1]]],
    ['outer_west', '西垣引剑', 5, '飞剑伤害 +10%。', [['swordDamage', 'more', 1.1]]],
    ['outer_north', '北垣归元', 6, '神识产出 +10%。', [['spiritPerSec', 'more', 1.1]]],
  ]).map((node, i) => ({ ...node, keystone: false, cost: 1, x: [84, 50, 16, 50][i], y: [50, 84, 50, 16][i] })),
];

export const TALENT_MAP = Object.fromEntries(TALENT_NODES.map((node) => [node.id, node]));
export const TALENT_POINT_LIMIT = 96;
export const WISH_CHANGE_SPIRIT = 60;
export const DEDUCTION_EXCHANGE_LIMIT = 16;
export const SPIRIT_RESONANCE_TIERS = [500, 2_000, 8_000, 32_000];
