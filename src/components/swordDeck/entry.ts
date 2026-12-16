import { swordTombBoonChoices } from '../../engine/daoExamEngine';
import type { GameState } from '../../types/game';
import { openTomb } from './world';

const key = 'wendao:sword-deck:intro:v1';
// Declining is not a victory. Suppress the large invitation for this visit
// without writing anything. Only a finished exercise gets a device marker.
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
