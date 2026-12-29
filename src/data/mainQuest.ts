import { GRAND_ABYSS_START, toGrandStageRef } from './grandTowerContract';
import type { CurioId } from './curios';
import type { StarCoreId } from './starCores';
import type { DuelArenaTheme, DuelOpponent } from '../engine/combat/duelPatterns';
import type { DuelArenaMechanic } from '../engine/combat/duelArena';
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
    fixedStep('meditate', '打坐吐纳一次灵气', 'meridian', 'stones', 8),
    fixedStep('first_meridian', '冲开第一个穴位', 'meridian', 'stones', 10),
    fixedStep('tower_two', '通关锁妖塔第 2 层', 'combat', 'stones', 16),
    fixedStep('small_cycle', '冲开百会穴，打通小周天', 'meridian', 'dew', 1),
    fixedStep('foundation', '渡雷劫，突破到筑基', 'meridian', 'stones', 25),
  ] },
  { name: '卷二 · 洞府筑基', realm: 2, steps: [
    fixedStep('first_generation', '摆出 1 组五行相生建筑', 'cave', 'stones', 20),
    fixedStep('plant_herb', '在灵田种下 1 株灵草', 'cave', 'grass', 3),
    fixedStep('inspect_sword', '查看一件法宝详情', 'gear', 'stones', 30),
    fixedStep('tower_ten', '通关锁妖塔第 10 层', 'combat', 'stones', 40),
    fixedStep('imprint_ten', '拓印第 10 层用于挂机扫荡', 'combat', 'dew', 1),
    fixedStep('golden_core', '渡雷劫，突破到金丹', 'meridian', 'grass', 4),
  ] },
  { name: '卷三 · 炼丹定流派', realm: 4, steps: [
    fixedStep('first_pill', '炼出第一炉丹药', 'alchemy', 'grass', 2),
    fixedStep('hidden_recipe', '试药解锁 1 张隐藏丹方', 'alchemy', 'stones', 90),
    fixedStep('new_technique', '装备 1 门新功法', 'gear', 'stones', 75),
    fixedStep('tower_twenty', '通关锁妖塔第 20 层', 'combat', 'dew', 1),
    fixedStep('nascent_soul', '突破到元婴', 'meridian', 'stones', 150),
  ] },
  { name: '卷四 · 元婴分身与轮回', realm: 5, steps: [
    fixedStep('dispatch_clone', '派 2 个分身去干活或游历', 'clones', 'stones', 100),
    fixedStep('journey_letter', '处理 1 封游历或拍卖来信', 'clones', 'dew', 1),
    fixedStep('deity_or_rebirth', '突破化神，或转生重修一次', 'meridian', 'stones', 180),
  ] },
  { name: '卷五 · 自建宗门', realm: 6, steps: [
    fixedStep('found_sect', '给宗门起个名字正式建宗', 'sect', 'stones', 260),
    fixedStep('recruit_disciple', '招收第一位弟子', 'sect', 'stones', 220),
    fixedStep('first_vein', '占领第一条灵脉', 'sect', 'dew', 1),
    fixedStep('first_inscription', '给法宝刻上第一道天劫铭文', 'refining', 'spirit', 120),
    fixedStep('void_refiner', '突破到炼虚', 'meridian', 'dew', 2),
  ] },
  { name: '卷六 · 袖珍洞天与法则', realm: VOID_REALM_INDEX, steps: [
    fixedStep('seal_pocket', '封装第一颗袖珍洞天核', 'cave', 'stones', 2400),
    fixedStep('place_pocket', '把洞天核嵌进新阵盘', 'cave', 'stones', 1600),
    fixedStep('concord_realm', '渡九雷，突破到合体', 'meridian', 'dew', 2),
    fixedStep('weave_law', '装备第一道天道法则', 'laws', 'dew', 2),
    fixedStep('nest_pocket', '把旧核炼成二代洞天核', 'cave', 'stones', 4500),
  ] },
  { name: '卷七 · 飞升与深渊', realm: CONCORD_REALM_INDEX, steps: [
    fixedStep('mahayana_realm', '渡九雷，突破到大乘圆满', 'meridian', 'dew', 3),
    fixedStep('ascend_immortal', '渡过九霄仙劫，飞升上界', 'prestige', 'dew', 3),
    fixedStep('immortal_talent', '点亮 1 项上界仙源天赋', 'prestige', 'stones', 6000),
    fixedStep('abyss_first', '通关无尽深渊第 101 层', 'combat', 'dew', 4),
    fixedStep('abyss_imprint', '把深渊层数拓印到挂机扫荡', 'combat', 'stones', 16_000),
  ] },
] as const satisfies readonly { name: string; realm: number; steps: readonly QuestStep[] }[];

export const MAIN_QUEST = QUEST_VOLUMES.flatMap(({ name, realm, steps }) =>
  steps.map((step) => ({ ...step, volume: name, realm })));

export type MainQuestId = (typeof MAIN_QUEST)[number]['id'];
export type MainQuestStep = Omit<(typeof MAIN_QUEST)[number], 'title'> & { title: string };
export type MainQuestProgress = Partial<Record<MainQuestId, 'complete' | 'claimed' | 'archived'>>;

export function questRewardLabel({ kind, amount }: QuestReward) {
  switch (kind) {
    case 'stones': return `灵石 ×${amount}`;
    case 'dew': return `凝露 ×${amount}`;
    case 'grass': return `青灵草 ×${amount}`;
    case 'spirit': return `神识 +${amount}`;
  }
}

export const GRAND_QUEST_STAGES = {
  tower_two: 5, tower_ten: 25, imprint_ten: 15, tower_twenty: 100, tower_fifty: 250,
  abyss_first: GRAND_ABYSS_START, abyss_imprint: GRAND_ABYSS_START, abyss_hundred: GRAND_ABYSS_START + 99,
} as const;

export function grandQuestTitle(id: keyof typeof GRAND_QUEST_STAGES) {
  const label = toGrandStageRef(GRAND_QUEST_STAGES[id]).label;
  if (id === 'imprint_ten' || id === 'abyss_imprint') return `通关 ${label}，自动记录挂机战绩`;
  return `通关${id.startsWith('abyss') ? '混沌深渊' : '锁妖塔'} ${label}`;
}

export type StoryGoal = MainQuestId | 'chief_appointed' | 'star_home' | 'two_constellations' |
  'socket_core' | 'meridian_route' | 'two_laws' | 'three_laws' | 'tower_fifty' | 'fourth_star' | 'abyss_rank_one' |
  'abyss_rank_three' | 'abyss_rank_five' | 'abyss_hundred' | 'codex_eighty' | 'arena_streak';

const storyGoal = (title: string, system: SystemId) => ({ title, system });

export const STORY_GOAL_DETAILS: Record<Exclude<StoryGoal, MainQuestId>, { title: string; system: SystemId }> = {
  chief_appointed: storyGoal('任命一位亲传大弟子', 'sect'),
  star_home: storyGoal('点亮八枚问道星印', 'talents'),
  two_constellations: storyGoal('点亮两座上古星宿', 'talents'),
  socket_core: storyGoal('在虚空星孔嵌入一枚星核', 'talents'),
  meridian_route: storyGoal('贯通大周天，运转一道行气路线', 'meridian'),
  two_laws: storyGoal('领悟两道天道法则', 'laws'),
  three_laws: storyGoal('领悟三道天道法则', 'laws'),
  tower_fifty: storyGoal('攻破锁妖塔第 50 层', 'combat'),
  fourth_star: storyGoal('同时激活四座上古星宿', 'talents'),
  abyss_rank_one: storyGoal('击败第一重守关仙尊', 'prestige'),
  abyss_rank_three: storyGoal('击败第三重守关仙尊', 'prestige'),
  abyss_rank_five: storyGoal('击败第五重守关仙尊', 'prestige'),
  abyss_hundred: storyGoal('攻破混沌深渊第 100 层', 'combat'),
  codex_eighty: storyGoal('在万象仙录收录八十条', 'codex'),
  arena_streak: storyGoal('赢得一轮群英连斩', 'arena'),
};

const STORY_ROWS = [
  ['awakening', '无字残卷', '宿命碎了一万年，寒山雪夜只剩一本无字账。', 0, ['meditate', 'first_meridian', 'tower_two', 'small_cycle', 'foundation'], '执律使·沈律', '塔底石碑跳了半寸。把怀里的无字册交出来！', '敢跟执律司叫板，封命五桩全开——钉死在这儿！',
    ['expanding_rings', 'hazard_zones', 'spiral_barrage', 'golden_reflect'], 'ember', 'five_nodes'],
  ['foundation_sword', '残窍灵泉', '地下挖出一块旧历仙窍，井水半甜半血。', 2, ['first_generation', 'plant_herb', 'inspect_sword', 'imprint_ten', 'golden_core'], '夺窍使·赤鸦', '跟我合伙抽干支脉，还是连人带村一起进炉？', '断剑压阵——把地下残窍给我吐出来！',
    ['blink_slash', 'sword_rain', 'orbit_blades', 'expanding_rings'], 'sword', 'sword_graves'],
  ['golden_truth', '毒火丹坊', '漫山灵草皆带劫煞，正道卖净丹，黑市烧毒火。', 4, ['first_pill', 'hidden_recipe', 'new_technique', 'tower_twenty', 'nascent_soul'], '名门长老·陆青瓷', '依八门公约，私炼邪丹者，古方与法宝一律充公。', '动名门饭碗的散修，三百年来没一个活过金丹！',
    ['toxic_tide', 'hazard_zones', 'spiral_barrage', 'mirror_clones'], 'venom', 'venom_pools'],
  ['wandering_soul', '死局轮回', '新天庭要重铸二代宿命，断潮渡口先收你的命。', 5, ['dispatch_clone', 'journey_letter', 'meridian_route', 'deity_or_rebirth'], '天罗暗探·渡魂使', '交出收脉密信与无字书，留你一个全尸。', '江潮锁界，连人带船沉进断潮河吧！',
    ['vortex_pull', 'mirror_clones', 'expanding_rings', 'safe_eye'], 'void', 'five_nodes'],
  ['sect_banner', '山河棋盘', '开山立宗那天起，每条灵脉都标着人命的价。', 6, ['found_sect', 'recruit_disciple', 'first_vein', 'first_inscription', 'chief_appointed'], '镇脉将·岳山君', '半日之内拆旗缴脉，否则今晚血洗重山！', '山川皆归新天庭管，看你一杆破旗撑几时！',
    ['quake_slam', 'golden_reflect', 'turret_summon', 'expanding_rings'], 'stone', 'lightning_rods'],
  ['buried_stars', '剑冢落星', '星盘请来的不是神明，是天裂里嵌了万年的残影。', 6, ['tower_twenty', 'star_home', 'two_constellations', 'socket_core'], '执星官·白司星', '每多抽一缕旧代星影，天裂就宽半分。退回去！', '你们散修永远不懂秩序有多贵——周天星束！',
    ['sword_rain', 'star_beams', 'orbit_blades', 'cross_grid'], 'astral', 'star_eyes'],
  ['pocket_world', '掌中旧界', '把山河装进口袋的人，自己两只脚还踩在山河里。', 8, ['void_refiner', 'seal_pocket', 'place_pocket', 'nest_pocket'], '炼天炉主·芥子魔君', '干干净净的洞天核，正好补上古祖当年崩掉的炉底！', '既然走上洞天路，就看谁把谁炼进炉里！',
    ['safe_eye', 'turret_summon', 'vortex_pull', 'hazard_zones'], 'five_elements', 'five_nodes'],
  ['weaving', '盗写天律', '裂隙左边是旧天庭补天网，右边是烧了一万年的炼火。', 9, ['concord_realm', 'weave_law', 'two_laws', 'three_laws'], '残律织手·断纬使', '私法皆是祸根，把真法并入补天网，饶你不死。', '你织的线，经得起天意几道雷劈！',
    ['cross_grid', 'star_beams', 'mirror_clones', 'thunder_pillars'], 'astral', 'star_eyes'],
  ['heaven_gate', '旧账清场', '赶路快的人以为甩掉了债主，山顶门槛早坐满了人。', 10, ['void_refiner', 'concord_realm', 'mahayana_realm', 'tower_fifty'], '伪命碑主·镇关大司律', '前八卷的血账今天一并清了。钉进石碑，二代宿命便成！', '伪命石碑降世，把你从头到脚碾成齑粉！',
    ['quake_slam', 'thunder_pillars', 'golden_reflect', 'expanding_rings'], 'stone', 'lightning_rods'],
  ['immortal_crossing', '九霄断绳', '天门早就不产仙人了，只剩清理异数的九道残雷。', 10, ['mahayana_realm', 'ascend_immortal', 'immortal_talent', 'fourth_star'], '九霄清道使·巡天将', '下界异数携碎天遗页叩关。弃尽凡缘，或就地抹杀。', '残律清场——接九霄最后一雷！',
    ['thunder_pillars', 'cross_grid', 'safe_eye', 'sword_rain'], 'thunder', 'lightning_rods'],
  ['upper_world', '长夜坟场', '爬上云端才闻见，上界全是万年战后烧焦的砖头味。', 11, ['abyss_first', 'abyss_imprint', 'abyss_rank_one', 'abyss_rank_three', 'abyss_rank_five'], '五印守墓尊·玄关仙尊', '墙外就是混沌潮水，里面是姓古月留下的东西。过关再说！', '五方镇渊印合鸣——让我称称你肩膀有多宽！',
    ['safe_eye', 'expanding_rings', 'star_beams', 'quake_slam'], 'five_elements', 'five_nodes'],
  ['primordial', '万年一问', '一万年前掀桌子的人走了，冷茶旁还留着一缕炼天真意。', 11, ['abyss_rank_five', 'abyss_hundred', 'codex_eighty', 'arena_streak'], '炼天真意·古月残影', '不用讲大道理。把你写满的《长生录》拿过来，先过我这一剑。', '连我留在界膜上的一缕残意都接不住，怎么写末页？',
    ['star_beams', 'mirror_clones', 'safe_eye', 'sword_rain'], 'astral', 'star_eyes'],
] as const satisfies readonly (readonly [string, string, string, number, readonly StoryGoal[], string, string, string, DuelOpponent['patterns'], DuelArenaTheme, DuelArenaMechanic])[];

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
export const STORY_CHAPTERS = STORY_ROWS.map(([id, name, epigraph, realm, goals, boss, openingLine, awakeningLine, patterns, arenaTheme, arenaMechanic], index) => {
  const [resolve, mercy]: readonly [StoryReward, StoryReward] = EARLY_STORY_REWARDS[index] ?? [
    { type: 'core', reward: STORY_CORE_REWARDS[index - EARLY_STORY_REWARDS.length] },
    { type: 'curio', reward: STORY_CURIO_REWARDS[index - EARLY_STORY_REWARDS.length] },
  ];
  return {
    id, name, epigraph, realm, goals,
    choices: {
      resolve: { title: '炼天·' + name, ...resolve },
      mercy: { title: '立锚·' + name, ...mercy },
    },
    opponent: { id: 'story_' + id, name: boss, openingLine, awakeningLine, forceAwakening: true,
      maxHp: Math.round(180 * 1.48 ** realm), damage: Math.round(9 * 1.22 ** realm), speed: 92 + index * 3,
      preferredRange: [150, 240, 285][index % 3], patterns, arenaTheme, arenaMechanic } satisfies DuelOpponent,
  };
});
export const STORY_CHAPTER_MAP = Object.fromEntries(STORY_CHAPTERS.map((chapter) => [chapter.id, chapter])) as Record<StoryChapterId, typeof STORY_CHAPTERS[number]>;
