import type { GameState } from '../../types/game';
import type { LivesState, Pupil, SavedLeaf } from './livesTypes';

// This clock measures the world, not furnace work or amplified qi. One real
// half-hour is a year. A generation passes between leaving and returning.
export const YEAR_SEC = 1800;
export const INTERVAL_YEARS = 61;
export const livesOf = (s: GameState): LivesState =>
  s.lives ?? { start: 1, elapsed: 0, students: [], history: [], visits: {}, plan: {} };

export function worldYear(s: GameState) {
  const book = s.lives;
  return book ? book.start + Math.floor((book.elapsed + 1e-7) / YEAR_SEC) : 1;
}

export function elapseLives(s: GameState, seconds: number): LivesState {
  const book = livesOf(s);
  return { ...book, elapsed: Math.min(1e12, book.elapsed + seconds) };
}

export function studentReady(s: GameState, p: Pupil) {
  return !p.choice && !!(p.technique || p.gift || p.recipe || worldYear(s) > p.admitted);
}

// Anyone eligible for 阿生 (realm 3 + floor 15 or realm 5) or 芷药
// (realm 4+), with no students admitted yet, is already eligible for 清玄.
// The lamp needs only this threshold; the guest list belongs in the hall.
export const canReceiveVisitors = (s: GameState) =>
  (s.realmIndex >= 2 && s.bestTowerWave >= 5) || s.realmIndex >= 4;

// Only a voluntary change of lifetime closes an old crossing. Leaving the
// app for months cannot substitute a farewell for a promised living meeting.
export function naturalEnd(leaf: SavedLeaf, p: Pupil) {
  const years = p.persona === 'asheng' ? 45 + (p.technique ? 22 : 0) :
    p.persona === 'zhiyao' ? 101 : 106;
  return leaf.end + years + (p.recipe ? 8 : 0) + (p.gift ? 3 : 0);
}
export function lastYear(leaf: SavedLeaf, p: Pupil, book: LivesState) {
  return Math.max(naturalEnd(leaf, p), (book.visits[p.id]?.met ?? 0) + 1);
}
export const echoKey = (book: LivesState, leaf: SavedLeaf, p: Pupil) =>
  book.start >= lastYear(leaf, p, book) ? p.id + ':letter' : p.id;

/** The host owns transient overlays and combat. Save-backed interruptions
 * apply equally to the mountain entrance and to a later return. */
export function openingStoryAllowed(s: GameState & { saveStatus?: string }, search: string, automated: boolean) {
  return s.realmIndex <= 1 && !s.reincarnationCount && !s.ascensionCount &&
    !s.storyBossVictories.length && !s.storyChoices.awakening && milestoneStoryAllowed(s, search, automated);
}

export function milestoneStoryAllowed(s: GameState & { saveStatus?: string }, search: string, automated: boolean) {
  if (s.storyJournal?.skipStoryBeats || (s.saveStatus !== undefined && s.saveStatus !== 'ready') ||
      s.pendingOfflineSummary || s.pendingDestinyChoices.length || s.pendingCuratedPick || s.pendingRelicRoll ||
      s.realmCelebration || s.tribulation || s.tribulationResult || s.refiningTrial || s.refiningResult ||
      s.ascensionTrial || s.ascensionResult) return false;
  const query = new URLSearchParams(search);
  return !query.has('sandbox') && query.get('skipPrologue') !== '1' && (!automated || query.get('prologue') === '1');
}

/** An autosave, idle income and a reset all leave the opening unread.
 * The session already validated the bytes. Only actual progress closes this window. */
export function canOpenPrologue(s: GameState & { saveEpoch?: number; saveStatus?: string },
  original: string | null, search: string, automated: boolean) {
  // An unattended raw fixture is not a live entrance. A resumed clock or an
  // explicit reset can still exercise the sequence with ?prologue=1.
  if (automated && original !== null && !s.saveEpoch && !s.lives) return false;
  return s.lives?.prologue === undefined && !s.tiandao && s.realmIndex === 0 &&
    !s.bestTowerWave && !s.towerInk.bouts && !s.towerInk.gearPractice &&
    s.unlockedMeridians.length === 1 && !Object.keys(s.mainQuest).length &&
    !s.storyMarks.length && openingStoryAllowed(s, search, automated);
}

export function hasLivesMail(s: GameState) {
  if (s.pendingDestinyChoices.length) return false;
  const book = livesOf(s);
  return (!book.students.length && canReceiveVisitors(s)) ||
    book.students.some(p => studentReady(s, p) || (!!p.choice && !p.read)) ||
    book.history.some(leaf => leaf.students.some(p => !book.visits[echoKey(book, leaf, p)]?.met));
}
