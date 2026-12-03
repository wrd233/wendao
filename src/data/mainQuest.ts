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

const QUEST_VOLUMES = [
  { name: '卷一 · 初入仙途', realm: 0, steps: [
    { id: 'meditate', title: '吐纳一口天地灵气', system: 'meridian', reward: { kind: 'stones', amount: 8 } },
    { id: 'first_meridian', title: '冲开第一处穴位', system: 'meridian', reward: { kind: 'stones', amount: 10 } },
    { id: 'tower_two', title: '闯过锁妖塔第 2 层', system: 'combat', reward: { kind: 'stones', amount: 16 } },
    { id: 'small_cycle', title: '冲开百会，贯通小周天', system: 'meridian', reward: { kind: 'dew', amount: 1 } },
    { id: 'foundation', title: '渡雷劫，踏入筑基', system: 'meridian', reward: { kind: 'stones', amount: 25 } },
  ] },
  { name: '卷二 · 洞府道基', realm: 2, steps: [
    { id: 'first_generation', title: '摆出一对五行相生建筑', system: 'cave', reward: { kind: 'stones', amount: 20 } },
    { id: 'plant_herb', title: '亲手播下一株灵草', system: 'cave', reward: { kind: 'grass', amount: 3 } },
    { id: 'inspect_sword', title: '检视一件本命法宝', system: 'gear', reward: { kind: 'stones', amount: 30 } },
    { id: 'tower_ten', title: '闯过锁妖塔第 10 层', system: 'combat', reward: { kind: 'stones', amount: 40 } },
    { id: 'imprint_ten', title: '拓印第 10 层战绩', system: 'combat', reward: { kind: 'dew', amount: 1 } },
    { id: 'golden_core', title: '渡雷劫，凝结金丹', system: 'meridian', reward: { kind: 'grass', amount: 4 } },
  ] },
  { name: '卷三 · 丹道流派', realm: 4, steps: [
    { id: 'first_pill', title: '炼成第一炉丹药', system: 'alchemy', reward: { kind: 'grass', amount: 2 } },
    { id: 'hidden_recipe', title: '试药得一张隐藏丹方', system: 'alchemy', reward: { kind: 'stones', amount: 90 } },
    { id: 'new_technique', title: '运转一门新功法', system: 'gear', reward: { kind: 'stones', amount: 75 } },
    { id: 'tower_twenty', title: '闯过玄铁重甲域第 20 层', system: 'combat', reward: { kind: 'dew', amount: 1 } },
    { id: 'nascent_soul', title: '碎丹成婴', system: 'meridian', reward: { kind: 'stones', amount: 150 } },
  ] },
  { name: '卷四 · 元婴轮回', realm: 5, steps: [
    { id: 'dispatch_clone', title: '给第一具分身派个差事', system: 'clones', reward: { kind: 'stones', amount: 100 } },
    { id: 'journey_letter', title: '处理一封游历或拍卖信札', system: 'clones', reward: { kind: 'dew', amount: 1 } },
    { id: 'deity_or_rebirth', title: '踏入化神，或兵解重修', system: 'meridian', reward: { kind: 'stones', amount: 180 } },
  ] },
  { name: '卷五 · 宗门问道', realm: 6, steps: [
    { id: 'found_sect', title: '为山门立一个名号', system: 'sect', reward: { kind: 'stones', amount: 260 } },
    { id: 'recruit_disciple', title: '招纳第一位弟子', system: 'sect', reward: { kind: 'stones', amount: 220 } },
    { id: 'first_vein', title: '夺下首条灵脉', system: 'sect', reward: { kind: 'dew', amount: 1 } },
    { id: 'first_inscription', title: '淬出第一道天劫铭文', system: 'refining', reward: { kind: 'spirit', amount: 120 } },
    { id: 'void_refiner', title: '问鼎炼虚', system: 'meridian', reward: { kind: 'dew', amount: 2 } },
  ] },
  { name: '卷六 · 洞天法则', realm: VOID_REALM_INDEX, steps: [
    { id: 'seal_pocket', title: '封装第一枚掌中洞天核', system: 'cave', reward: { kind: 'stones', amount: 2400 } },
    { id: 'place_pocket', title: '在新阵盘嵌入洞天核', system: 'cave', reward: { kind: 'stones', amount: 1600 } },
    { id: 'concord_realm', title: '渡九雷，踏入合体', system: 'meridian', reward: { kind: 'dew', amount: 2 } },
    { id: 'weave_law', title: '织入第一道天道法则', system: 'laws', reward: { kind: 'dew', amount: 2 } },
    { id: 'nest_pocket', title: '将旧核炼成二代洞天', system: 'cave', reward: { kind: 'stones', amount: 4500 } },
  ] },
  { name: '卷七 · 飞升无尽', realm: CONCORD_REALM_INDEX, steps: [
    { id: 'mahayana_realm', title: '渡九雷，证得大乘圆满', system: 'meridian', reward: { kind: 'dew', amount: 3 } },
    { id: 'ascend_immortal', title: '渡过九霄仙劫，飞升上界', system: 'prestige', reward: { kind: 'dew', amount: 3 } },
    { id: 'immortal_talent', title: '将一道仙源天赋铭入纪元', system: 'prestige', reward: { kind: 'stones', amount: 6000 } },
    { id: 'abyss_first', title: '破开无尽深渊第 101 层', system: 'combat', reward: { kind: 'dew', amount: 4 } },
    { id: 'abyss_imprint', title: '将深渊战绩拓入闭关玉简', system: 'combat', reward: { kind: 'stones', amount: 16_000 } },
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
