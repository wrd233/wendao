import type { ArchetypeTag } from '../types/game';
import type { StatId, StatModifier } from '../types/modifiers';

export const TALENT_BRANCHES = {
  path: { name: '主干大道', archetype: null },
  cave: { name: '洞天阵道', archetype: 'formation' },
  sword: { name: '剑道伐戮', archetype: 'sword' },
  alchemy: { name: '丹毒器道', archetype: 'poison' },
  fortune: { name: '天机气运', archetype: 'universal' },
  spirit: { name: '神念御世', archetype: 'thunder' },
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

export const TALENT_NODES = [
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
    ['cave_ray', '以阵御星', 4, '洞府灵气折算星轨伤害，转化系数至少为 0.85。'],
    ['cave_body', '洞天即身', 5, '每种激活阵法令六维各独立 ×1.06，星轨转化系数提高至 1.65 + 阵法数 ×0.30。'],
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

export const TALENT_MAP = Object.fromEntries(TALENT_NODES.map((node) => [node.id, node]));
export const TALENT_POINT_LIMIT = 28;
export const WISH_CHANGE_SPIRIT = 60;
export const DEDUCTION_EXCHANGE_LIMIT = 8;
export const SPIRIT_RESONANCE_TIERS = [500, 2_000, 8_000, 32_000];
