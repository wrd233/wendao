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

/** Sample only at the first mountain render, before App saves or starts
 * ticking. A fresh body already carries 20 gifted qi. Even a pristine-looking
 * existing save, an import/reset or a damaged fallback is not a new reader.
 * Explicit opt-in only lifts the unattended browser default, never save guards. */
export function canOpenPrologue(s: GameState & { saveEpoch: number; saveStatus: string },
  original: string | null, search: string, automated: boolean) {
  if (original !== null || s.saveStatus !== 'ready' || s.saveEpoch !== 0 || s.lives || s.tiandao ||
      s.realmIndex !== 0 || s.reincarnationCount !== 0 || s.ascensionCount !== 0 || s.qi !== 20 ||
      s.unlockedMeridians.length !== 1 || s.mainQuest.meditate || s.pendingOfflineSummary) return false;
  const query = new URLSearchParams(search);
  return !query.has('sandbox') && query.get('skipPrologue') !== '1' && (!automated || query.get('prologue') === '1');
}

export function hasLivesMail(s: GameState) {
  if (s.pendingDestinyChoices.length) return false;
  const book = livesOf(s);
  return (!book.students.length && canReceiveVisitors(s)) ||
    book.students.some(p => studentReady(s, p) || (!!p.choice && !p.read)) ||
    book.history.some(leaf => leaf.students.some(p => !book.visits[echoKey(book, leaf, p)]?.met));
}
