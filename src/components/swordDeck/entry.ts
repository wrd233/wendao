import { swordTombBoonChoices } from '../../engine/daoExamEngine';
import type { GameState } from '../../types/game';
import { openTomb } from './world';

const key = 'wendao:sword-deck:intro:v1';
// This device marker only records that the introduction was seen or skipped.
// It never grants a puzzle victory or alters the main save.
let dismissed = false;

export function offerIntro() {
  if (dismissed) return false;
  try { return localStorage.getItem(key) !== 'done'; }
  catch { return true; }
}

export function dismissIntro() { dismissed = true; }

export function completeIntro() {
  dismissIntro();
  try { localStorage.setItem(key, 'done'); }
  catch { /* A practice session still works if the browser denies storage. */ }
}

// A direct jump is an explicit *new* journey, never a way around the
// continuation or borrow-a-move screens. Recheck at click, not just render.
export function canStartShallow(world: GameState, occupied: boolean) {
  return !occupied && openTomb(world) && !swordTombBoonChoices(world).length;
}
