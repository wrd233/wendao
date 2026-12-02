import type { CurioId } from './curios';
import type { StarCoreId } from './starCores';

type SideMetric = 'fires' | 'qingming' | 'constellations' | 'jiuyou' | 'curios' | 'disciples' |
  'meridians' | 'veins' | 'journeys' | 'masters' | 'depth' | 'recipes';
export type SideReward = readonly ['core', StarCoreId] | readonly ['curio', CurioId] |
  readonly ['relic', string] | readonly ['points', number];
const SIDE_ROWS = [
  ['five_fires', '五色异火录', 'fires', [1, 3, 5], ['core', 'alchemy_core']],
  ['four_swords', '青冥四宝考', 'qingming', [1, 2, 4], ['relic', 'relic_qingming_case']],
  ['old_constellations', '十二星宿残碑', 'constellations', [1, 3, 6], ['core', 'constellation_core']],
  ['venom_origin', '九幽毒源志', 'jiuyou', [1, 2, 4], ['curio', 'red_elixir']],
  ['artisan_curios', '奇珍百工录', 'curios', [2, 6, 12], ['core', 'curio_core']],
  ['puppet_master', '剑傀宗师传', 'disciples', [1, 3, 5], ['relic', 'relic_shennian_mask']],
  ['sky_circuits', '经络观天记', 'meridians', [8, 13, 18], ['core', 'dual_core']],
  ['vein_survey', '九州寻脉图', 'veins', [1, 3, 6], ['curio', 'ancestral_focus']],
  ['journey_letters', '十方行脚笺', 'journeys', [1, 6, 15], ['curio', 'distant_bell']],
  ['arena_tales', '天骄寻剑帖', 'masters', [1, 4, 8], ['core', 'fortune_core']],
  ['abyss_traces', '归墟沉碑', 'depth', [61, 75, 95], ['curio', 'celestial_anchor']],
  ['hidden_pills', '丹房秘牒', 'recipes', [1, 2, 3], ['points', 4]],
] as const satisfies readonly (readonly [string, string, SideMetric, readonly [number, number, number], SideReward])[];

export type SideQuestId = typeof SIDE_ROWS[number][0];
export const SIDE_QUESTS = SIDE_ROWS.map(([id, name, metric, goals, reward]) => ({ id, name, metric, goals, reward, codexId: 'codex_side_' + id }));
export const SIDE_QUEST_MAP = Object.fromEntries(SIDE_QUESTS.map((quest) => [quest.id, quest])) as Record<SideQuestId, typeof SIDE_QUESTS[number]>;
export type SideQuestProgress = Partial<Record<SideQuestId, number>>;
