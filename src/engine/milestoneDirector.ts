import type { StoryChapterId } from '../data/mainQuest';
import type { StoryActKind } from '../data/storyScript';
import type { GameState, SystemId } from '../types/game';

import { canOpenPrologue, milestoneStoryAllowed } from './chronicle/livesClock';
import { hasSeenMilestoneBeat, type MilestoneBeatId } from './storyJournalEngine';
import { equipmentDisclosure } from './equipmentDisclosure';

export { MILESTONE_BEAT_IDS, type MilestoneBeatId } from './storyJournalEngine';

export interface MilestoneBeatTrigger {
  kind: 'prologue' | 'story-act' | 'milestone-beat';
  beatId: MilestoneBeatId;
  /** 若绑定现有主线章节剧场（如 awakening:intro / awakening:climax），同步给出章节引用 */
  chapterId?: StoryChapterId;
  act?: StoryActKind;
  /** 关联玩法系统与读完/跳过后的推荐首操锚点 */
  system: SystemId | 'hub';
  followAnchor?: string;
  /** 触发场所：hub = 归山/仙山触发；scene = 首次进入对应殿堂触发 */
  surface: 'hub' | 'scene';
}

export interface MilestoneDirectorContext {
  blocked: boolean;
  search?: string;
  automated?: boolean;
  original?: string | null;
}

type Snapshot = GameState & { saveStatus?: string; saveEpoch?: number };

function allowed(s: Snapshot, c: MilestoneDirectorContext) {
  return !c.blocked && milestoneStoryAllowed(s, c.search ?? '', c.automated ?? false);
}

/** A later floor supersedes earlier lessons. Never drain a backlog from a veteran save. */
export function nextHubMilestoneBeat(state: Snapshot, context: MilestoneDirectorContext): MilestoneBeatTrigger | null {
  if (!allowed(state, context) || state.reincarnationCount || state.ascensionCount || state.realmIndex > 2) return null;
  const { realmIndex, bestTowerWave: floor, unlockedMeridians: nodes } = state;
  const seen = (id: MilestoneBeatId) => hasSeenMilestoneBeat(state, id);
  const hub = (beatId: MilestoneBeatId, system: MilestoneBeatTrigger['system'], followAnchor: string,
    act?: StoryActKind): MilestoneBeatTrigger | null => seen(beatId) ? null : {
    beatId, system, followAnchor, surface: 'hub',
    ...(act ? { kind: 'story-act', chapterId: 'awakening', act } : { kind: 'milestone-beat' }),
  };

  if (floor >= 10) return state.imprintedSweepWave < 10 ? hub('beat_tower_ten_stele', 'combat', 'tower-imprint') : null;
  if (realmIndex === 2) return state.unlockedSystems.includes('cave') && !state.mainQuest.plant_herb
    ? hub('beat_foundation_cave', 'cave', 'cave-grid') : null;
  if (floor >= 5 || state.storyChoices.awakening || state.storyBossVictories.length ||
      state.storyJournal?.seenActs.includes('awakening:epilogue')) return null;
  if (floor >= 2 && floor <= 4 && !seen('beat_tower_two_shenlv'))
    return hub('beat_tower_two_shenlv', nodes.includes('sword_1') ? 'combat' : 'meridian',
      nodes.includes('sword_1') ? 'tower-enter' : 'meridian-sword_1', 'climax');
  if (floor === 3 && !seen('beat_tower_three_weapon')) return hub('beat_tower_three_weapon',
    state.unlockedSystems.includes('gear') ? 'gear' : 'combat', state.unlockedSystems.includes('gear') ? 'gear-inspect' : 'tower-enter');
  if (floor === 4 || nodes.includes('small_cycle')) return hub('beat_small_cycle_boss5', 'combat', 'tower-enter');
  if (floor >= 3) return null;
  if (floor === 1 && !seen('beat_first_tower_win')) return realmIndex
    ? hub('beat_first_tower_win', 'gear', 'gear-enhance') : hub('beat_first_tower_win', 'hub', 'breakthrough');
  if (nodes.includes('sword_1')) return hub('beat_sword_bone_dual', 'combat', 'tower-enter');
  if (floor || realmIndex || seen('beat_tower_two_shenlv')) return null;
  if (nodes.includes('qi_1')) return hub('beat_first_meridian', 'combat', 'tower-enter', 'intro');
  return !seen('prologue_snow_night') && !seen('beat_first_meridian') &&
    canOpenPrologue(state, context.original ?? null, context.search ?? '', context.automated ?? false)
    ? { kind: 'prologue', beatId: 'prologue_snow_night', system: 'meridian', followAnchor: 'dantian', surface: 'hub' } : null;
}

export function nextSceneMilestoneBeat(state: Snapshot, scene: SystemId, context: MilestoneDirectorContext): MilestoneBeatTrigger | null {
  if (!allowed(state, context)) return null;
  const level = state.realmIndex;
  const open = state.unlockedSystems.includes(scene);
  const show = (beatId: MilestoneBeatId, followAnchor: string, unlocked = open): MilestoneBeatTrigger | null =>
    !unlocked || hasSeenMilestoneBeat(state, beatId) ? null :
      { kind: 'milestone-beat', beatId, system: scene, followAnchor, surface: 'scene' };
  switch (scene) {
    case 'gear': return show('beat_gear_hall_open', 'gear-enhance');
    case 'forge': return show('beat_forge_hall_star', 'forge-dissolve',
      state.unlockedSystems.includes('gear') && equipmentDisclosure(state).showForgeHall);
    case 'cave': return level >= 8 ? show('beat_void_pocket', 'pocket-prepare') : show('beat_foundation_cave', 'cave-grid');
    case 'market': return show('beat_market_opening', 'market-bazaar');
    case 'alchemy': return show('beat_golden_core_alchemy', 'furnace');
    case 'refining': return show('beat_refining_hall', 'refine-start',
      open || state.unlockedSystems.includes('gear') && equipmentDisclosure(state).showInscribeHall);
    case 'clones': return show('beat_nascent_clones', 'clone-job-0');
    case 'talents': return show('beat_nascent_clones', 'nascent-first-star');
    case 'sect': return show('beat_deity_sect', 'sect-found');
    case 'laws': return show('beat_concord_laws', 'law-essence');
    case 'prestige': return show('beat_mahayana_ascension', 'ascend-start', open && level === 10);
    default: return null;
  }
}
