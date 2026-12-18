import type { CurioId } from './curios';
import type { StarCoreId } from './starCores';
import type { DuelArenaTheme, DuelOpponent } from '../engine/combat/duelPatterns';
import type { SystemId } from '../types/game';
import { CONCORD_REALM_INDEX, VOID_REALM_INDEX } from './realms';

type QuestReward = { kind: 'stones' | 'dew' | 'grass' | 'spirit'; amount: number };

interface QuestStep {
  id: string;
  title: string;
  system: SystemId;
  reward: QuestReward;
}

// Declare the stable fixed quest together with its payout, once per row.
function fixedStep<Id extends string, Title extends string, System extends SystemId, Kind extends QuestReward['kind'], Amount extends number>(
  id: Id, title: Title, system: System, kind: Kind, amount: Amount,
) {
  return { id, title, system, reward: { kind, amount } } as const;
}

const QUEST_VOLUMES = [
  { name: '卷一 · 初入仙途', realm: 0, steps: [
    fixedStep('meditate', '吐纳一口天地灵气', 'meridian', 'stones', 8),
    fixedStep('first_meridian', '冲开第一处穴位', 'meridian', 'stones', 10),
    fixedStep('tower_two', '闯过锁妖塔第 2 层', 'combat', 'stones', 16),
    fixedStep('small_cycle', '冲开百会，贯通小周天', 'meridian', 'dew', 1),
    fixedStep('foundation', '渡雷劫，踏入筑基', 'meridian', 'stones', 25),
  ] },
  { name: '卷二 · 洞府道基', realm: 2, steps: [
    fixedStep('first_generation', '摆出一对五行相生建筑', 'cave', 'stones', 20),
    fixedStep('plant_herb', '亲手播下一株灵草', 'cave', 'grass', 3),
    fixedStep('inspect_sword', '检视一件本命法宝', 'gear', 'stones', 30),
    fixedStep('tower_ten', '闯过锁妖塔第 10 层', 'combat', 'stones', 40),
    fixedStep('imprint_ten', '拓印第 10 层战绩', 'combat', 'dew', 1),
    fixedStep('golden_core', '渡雷劫，凝结金丹', 'meridian', 'grass', 4),
  ] },
  { name: '卷三 · 丹道流派', realm: 4, steps: [
    fixedStep('first_pill', '炼成第一炉丹药', 'alchemy', 'grass', 2),
    fixedStep('hidden_recipe', '试药得一张隐藏丹方', 'alchemy', 'stones', 90),
    fixedStep('new_technique', '运转一门新功法', 'gear', 'stones', 75),
    fixedStep('tower_twenty', '闯过玄铁重甲域第 20 层', 'combat', 'dew', 1),
    fixedStep('nascent_soul', '碎丹成婴', 'meridian', 'stones', 150),
  ] },
  { name: '卷四 · 元婴轮回', realm: 5, steps: [
    fixedStep('dispatch_clone', '派两具分身游历与修行', 'clones', 'stones', 100),
    fixedStep('journey_letter', '处理一封游历或拍卖信札', 'clones', 'dew', 1),
    fixedStep('deity_or_rebirth', '踏入化神，或兵解重修', 'meridian', 'stones', 180),
  ] },
  { name: '卷五 · 宗门问道', realm: 6, steps: [
    fixedStep('found_sect', '为山门立一个名号', 'sect', 'stones', 260),
    fixedStep('recruit_disciple', '招纳第一位弟子', 'sect', 'stones', 220),
    fixedStep('first_vein', '夺下首条灵脉', 'sect', 'dew', 1),
    fixedStep('first_inscription', '淬出第一道天劫铭文', 'refining', 'spirit', 120),
    fixedStep('void_refiner', '问鼎炼虚', 'meridian', 'dew', 2),
  ] },
  { name: '卷六 · 洞天法则', realm: VOID_REALM_INDEX, steps: [
    fixedStep('seal_pocket', '封装第一枚掌中洞天核', 'cave', 'stones', 2400),
    fixedStep('place_pocket', '在新阵盘嵌入洞天核', 'cave', 'stones', 1600),
    fixedStep('concord_realm', '渡九雷，踏入合体', 'meridian', 'dew', 2),
    fixedStep('weave_law', '织入第一道天道法则', 'laws', 'dew', 2),
    fixedStep('nest_pocket', '将旧核炼成二代洞天', 'cave', 'stones', 4500),
  ] },
  { name: '卷七 · 飞升无尽', realm: CONCORD_REALM_INDEX, steps: [
    fixedStep('mahayana_realm', '渡九雷，证得大乘圆满', 'meridian', 'dew', 3),
    fixedStep('ascend_immortal', '渡过九霄仙劫，飞升上界', 'prestige', 'dew', 3),
    fixedStep('immortal_talent', '将一道仙源天赋铭入纪元', 'prestige', 'stones', 6000),
    fixedStep('abyss_first', '破开无尽深渊第 101 层', 'combat', 'dew', 4),
    fixedStep('abyss_imprint', '将深渊战绩拓入闭关玉简', 'combat', 'stones', 16_000),
  ] },
] as const satisfies readonly { name: string; realm: number; steps: readonly QuestStep[] }[];

export const MAIN_QUEST = QUEST_VOLUMES.flatMap(({ name, realm, steps }) =>
  steps.map((step) => ({ ...step, volume: name, realm })));

export type MainQuestId = (typeof MAIN_QUEST)[number]['id'];
export type MainQuestStep = (typeof MAIN_QUEST)[number];
export type MainQuestProgress = Partial<Record<MainQuestId, 'complete' | 'claimed' | 'archived'>>;

export function questRewardLabel({ kind, amount }: QuestReward) {
  switch (kind) {
    case 'stones': return `灵石 ×${amount}`;
    case 'dew': return `凝露 ×${amount}`;
    case 'grass': return `青灵草 ×${amount}`;
    case 'spirit': return `神识 +${amount}`;
  }
}

export type StoryGoal = MainQuestId | 'chief_appointed' | 'star_home' | 'two_constellations' |
  'socket_core' | 'meridian_route' | 'two_laws' | 'three_laws' | 'tower_fifty' | 'fourth_star' | 'abyss_rank_one' |
  'abyss_rank_three' | 'abyss_rank_five' | 'abyss_hundred' | 'codex_eighty' | 'arena_streak';

export const STORY_GOAL_DETAILS: Record<Exclude<StoryGoal, MainQuestId>, { title: string; system: SystemId }> = {
  chief_appointed: { title: '任命一位亲传大弟子', system: 'sect' },
  star_home: { title: '点亮八枚问道星印', system: 'talents' },
  two_constellations: { title: '点亮两座上古星宿', system: 'talents' },
  socket_core: { title: '在虚空星孔嵌入一枚星核', system: 'talents' },
  meridian_route: { title: '贯通大周天，运转一道行气路线', system: 'meridian' },
  two_laws: { title: '领悟两道天道法则', system: 'laws' },
  three_laws: { title: '领悟三道天道法则', system: 'laws' },
  tower_fifty: { title: '攻破锁妖塔第 50 层', system: 'combat' },
  fourth_star: { title: '同时激活四座上古星宿', system: 'talents' },
  abyss_rank_one: { title: '击败第一重守关仙尊', system: 'prestige' },
  abyss_rank_three: { title: '击败第三重守关仙尊', system: 'prestige' },
  abyss_rank_five: { title: '击败第五重守关仙尊', system: 'prestige' },
  abyss_hundred: { title: '攻破混沌深渊第 100 层', system: 'combat' },
  codex_eighty: { title: '在万象仙录收录八十条', system: 'codex' },
  arena_streak: { title: '赢得一轮群英连斩', system: 'arena' },
};

const STORY_ROWS = [
  ['awakening', '凡胎初醒', '一灯照见尘中我。', 0, ['meditate', 'first_meridian', 'tower_two', 'small_cycle', 'foundation'], '问灯道人', '灯火将熄，你来添哪味灯油？', '此灯照的是你心中最后一点尘。',
    ['expanding_rings', 'hazard_zones', 'spiral_barrage', 'golden_reflect'], 'ember'],
  ['foundation_sword', '筑基问剑', '剑自寒潭一寸鸣。', 2, ['first_generation', 'plant_herb', 'inspect_sword', 'imprint_ten', 'golden_core'], '寒潭剑客', '山外的剑可懂潭底无声？', '潭水已沸，再接一剑。',
    ['blink_slash', 'sword_rain', 'orbit_blades', 'expanding_rings'], 'sword'],
  ['golden_truth', '金丹破妄', '炉中一粒判虚实。', 4, ['first_pill', 'hidden_recipe', 'new_technique', 'tower_twenty', 'nascent_soul'], '丹蜕夫人', '炉里炼的是一张旧皮。', '旧皮裂了，才见此身。',
    ['toxic_tide', 'hazard_zones', 'spiral_barrage', 'mirror_clones'], 'venom'],
  ['wandering_soul', '元婴出窍', '离壳方知归路长。', 5, ['dispatch_clone', 'journey_letter', 'meridian_route', 'deity_or_rebirth'], '渡魂翁', '一叶舟只载一个魂。', '也罢，两岸都由潮水来判。',
    ['vortex_pull', 'mirror_clones', 'expanding_rings', 'safe_eye'], 'void'],
  ['sect_banner', '宗门逐鹿', '山门一诺九州闻。', 6, ['found_sect', 'recruit_disciple', 'first_vein', 'first_inscription', 'chief_appointed'], '夺脉山君', '你立山门，问过山川没有？', '山川作证，且听我鼓。',
    ['quake_slam', 'golden_reflect', 'turret_summon', 'expanding_rings'], 'stone'],
  ['buried_stars', '剑冢星图', '折剑擎天引宿光。', 6, ['tower_twenty', 'star_home', 'two_constellations', 'socket_core'], '无铭星客', '剑有故主，星无旧名。', '照见剑冢之下，还有一层夜。',
    ['sword_rain', 'star_beams', 'orbit_blades', 'cross_grid'], 'astral'],
  ['pocket_world', '炼虚洞天', '袖底山河自有春。', 8, ['void_refiner', 'seal_pocket', 'place_pocket', 'nest_pocket'], '芥子真人', '折叠山河的人，也能藏住自己吗？', '这方天地尚余一线，接好了。',
    ['safe_eye', 'turret_summon', 'vortex_pull', 'hazard_zones'], 'five_elements'],
  ['weaving', '合体织法', '以身作梭补天衣。', 9, ['concord_realm', 'weave_law', 'two_laws', 'three_laws'], '断纬道母', '每添一线，便须偿还一线。', '此衣既断，便以身为经。',
    ['cross_grid', 'star_beams', 'mirror_clones', 'thunder_pillars'], 'astral'],
  ['heaven_gate', '大乘叩关', '满山俱寂一声雷。', 10, ['void_refiner', 'concord_realm', 'mahayana_realm', 'tower_fifty'], '叩关石灵', '天门无锁，只认来人的脚步。', '石中有雷，听见了吗？',
    ['quake_slam', 'thunder_pillars', 'golden_reflect', 'expanding_rings'], 'stone'],
  ['immortal_crossing', '九霄飞升', '九雷尽处见初光。', 10, ['mahayana_realm', 'ascend_immortal', 'immortal_talent', 'fourth_star'], '九霄巡使', '愿舍什么，便留下什么。', '人间最后一雷，请接。',
    ['thunder_pillars', 'cross_grid', 'safe_eye', 'sword_rain'], 'thunder'],
  ['upper_world', '上界五阶', '步步星霜步步关。', 11, ['abyss_first', 'abyss_imprint', 'abyss_rank_one', 'abyss_rank_three', 'abyss_rank_five'], '玄关仙尊', '上界无路可走，只有关可过。', '一印不能封你，便起五方印。',
    ['safe_eye', 'expanding_rings', 'star_beams', 'quake_slam'], 'five_elements'],
  ['primordial', '问鼎太初', '长生回首见来时。', 11, ['abyss_rank_five', 'abyss_hundred', 'codex_eighty', 'arena_streak'], '太初执卷人', '末页留白，来写你的道。', '读完这卷，再从第一字读起。',
    ['star_beams', 'mirror_clones', 'safe_eye', 'sword_rain'], 'astral'],
] as const satisfies readonly (readonly [string, string, string, number, readonly StoryGoal[], string, string, string, DuelOpponent['patterns'], DuelArenaTheme])[];

export type StoryChapterId = typeof STORY_ROWS[number][0];
export type HeartChoice = 'resolve' | 'mercy';

type StoryReward =
  | { type: 'supplies'; stones: number; essence?: number; grass?: number; dew?: number }
  | { type: 'core'; reward: StarCoreId }
  | { type: 'curio'; reward: CurioId };

const EARLY_STORY_REWARDS: readonly (readonly [StoryReward, StoryReward])[] = [
  [{ type: 'supplies', essence: 60, stones: 120 }, { type: 'supplies', dew: 3, stones: 120 }],
  [{ type: 'supplies', grass: 12, stones: 280 }, { type: 'supplies', essence: 120, stones: 280 }],
  [{ type: 'supplies', essence: 200, stones: 450 }, { type: 'supplies', grass: 24, stones: 450 }],
];
const STORY_CORE_REWARDS: readonly StarCoreId[] = ['dual_core', 'body_core', 'constellation_core',
  'curio_core', 'set_core', 'thunder_core', 'eclipse_core', 'spirit_core', 'dawn_core'];
const STORY_CURIO_REWARDS: readonly CurioId[] = ['traveler_ink', 'vein_globe', 'astral_chart',
  'sect_compass', 'jade_calculator', 'dragon_tooth', 'star_fragment', 'abyss_ice', 'celestial_anchor'];
export const STORY_CHAPTERS = STORY_ROWS.map(([id, name, epigraph, realm, goals, boss, openingLine, awakeningLine, patterns, arenaTheme], index) => {
  const [resolve, mercy]: readonly [StoryReward, StoryReward] = EARLY_STORY_REWARDS[index] ?? [
    { type: 'core', reward: STORY_CORE_REWARDS[index - EARLY_STORY_REWARDS.length] },
    { type: 'curio', reward: STORY_CURIO_REWARDS[index - EARLY_STORY_REWARDS.length] },
  ];
  return {
    id, name, epigraph, realm, goals,
    choices: {
      resolve: { title: '守志·' + name, ...resolve },
      mercy: { title: '守仁·' + name, ...mercy },
    },
    opponent: { id: 'story_' + id, name: boss, openingLine, awakeningLine, forceAwakening: true,
      maxHp: Math.round(180 * 1.48 ** realm), damage: Math.round(9 * 1.22 ** realm), speed: 92 + index * 3,
      preferredRange: [150, 240, 285][index % 3], patterns, arenaTheme } satisfies DuelOpponent,
  };
});
export const STORY_CHAPTER_MAP = Object.fromEntries(STORY_CHAPTERS.map((chapter) => [chapter.id, chapter])) as Record<StoryChapterId, typeof STORY_CHAPTERS[number]>;
