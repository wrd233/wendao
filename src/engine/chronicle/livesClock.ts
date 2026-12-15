import type { GameState } from '../../types/game';
import type { LivesState, Persona, Pupil, SavedLeaf } from './livesTypes';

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

export function visitors(s: GameState) {
  const names: Persona[] = [];
  if (!s.pendingDestinyChoices.length) {
    if ((s.realmIndex >= 2 && s.bestTowerWave >= 5) || s.realmIndex >= 4) names.push('qingxuan');
    if (s.realmIndex >= 3 && (s.bestTowerWave >= 15 || s.realmIndex >= 5)) names.push('asheng');
    if (s.realmIndex >= 4 && (s.alchemyBrewCount > 0 || s.realmIndex >= 6)) names.push('zhiyao');
  }
  return names.filter((persona) => !s.lives?.students.some(p => p.persona === persona));
}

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

export function hasLivesMail(s: GameState) {
  if (s.pendingDestinyChoices.length) return false;
  const book = livesOf(s);
  return (!book.students.length && visitors(s).length > 0) ||
    book.students.some(p => studentReady(s, p) || (!!p.choice && !p.read)) ||
    book.history.some(leaf => leaf.students.some(p => !book.visits[echoKey(book, leaf, p)]?.met));
}
