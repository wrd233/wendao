import type { StoryChapterId } from '../data/mainQuest';
import type { StoryActKind } from '../data/storyScript';
import type { GameState } from '../types/game';
import { canOpenPrologue, openingStoryAllowed } from './chronicle/livesClock';
import { hasSeenMilestoneBeat } from './storyJournalEngine';

export type OpeningStoryBeat =
  | { kind: 'prologue' }
  | { kind: 'story-act'; chapterId: StoryChapterId; act: StoryActKind; banner?: string };

export interface OpeningStoryContext {
  onMountain: boolean;
  /** Includes an active theatre, sheet, settlement, save replacement or battle. */
  blocked: boolean;
  search?: string;
  automated?: boolean;
  original?: string | null;
  /** Snapshot on leaving the mountain in this save epoch. Keep through blockers,
   * consume on presentation. Omit on load/reset, never infer a return from a save. */
  beforeExcursion?: Pick<GameState, 'unlockedMeridians' | 'bestTowerWave'>;
}

/** Sample on entry or return. The host holds the selected beat until close,
 * since the theatre records seenActs as soon as it mounts. */
export function nextOpeningStoryBeat(state: GameState & { saveStatus?: string; saveEpoch?: number }, context: OpeningStoryContext): OpeningStoryBeat | null {
  const { onMountain, blocked, search = '', automated = false, beforeExcursion: before } = context;
  if (!onMountain || blocked) return null;
  const chapterId = 'awakening';
  if (hasSeenMilestoneBeat(state, 'beat_tower_two_shenlv') || state.storyJournal?.seenActs.includes('awakening:epilogue')) return null;
  if (!before) {
    return !hasSeenMilestoneBeat(state, 'beat_first_meridian') && !hasSeenMilestoneBeat(state, 'prologue_snow_night') &&
      canOpenPrologue(state, context.original ?? null, search, automated) ? { kind: 'prologue' } : null;
  }
  if (!openingStoryAllowed(state, search, automated)) return null;
  // A single outing may cross both milestones. Never play the earlier scene afterwards.
  if (state.bestTowerWave >= 2) {
    return before.bestTowerWave < 2
      ? { kind: 'story-act', chapterId, act: 'climax', banner: '塔前盘查 · 沈律拦路' } : null;
  }
  if (!hasSeenMilestoneBeat(state, 'beat_first_meridian') && !before.unlockedMeridians.some(id => id !== 'dantian') &&
      state.unlockedMeridians.some(id => id !== 'dantian')) {
    return { kind: 'story-act', chapterId, act: 'intro', banner: '无字册与封条' };
  }
  return null;
}
