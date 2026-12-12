import { createInitialState, parseSave, resumeCultivation, SAVE_KEY } from '../engine/saveEngine';
import type { GameState } from '../types/game';

export type SaveStatus = 'ready' | 'invalid' | 'unavailable' | 'stale';
const backupKey = SAVE_KEY + ':previous';
const restoreKey = SAVE_KEY + ':beforeReplace';
const damagedKey = SAVE_KEY + ':damaged';

export function resumeSnapshot(data: GameState) {
  try {
    return resumeCultivation(data);
  } catch {
    // An inconsistent snapshot must never replace the last playable state.
    return null;
  }
}

export function createSaveSession() {
  let expected: string | null = null;
  let invalid = false;
  let unreadable = false;
  function load(): { state: GameState; saveStatus: SaveStatus } {
    invalid = unreadable = false;
    try {
      expected = typeof window === 'undefined' ? null : localStorage.getItem(SAVE_KEY);
    } catch {
      unreadable = true;
      return { state: createInitialState(), saveStatus: 'unavailable' };
    }
    if (expected === null) return { state: createInitialState(), saveStatus: 'ready' };
    const data = parseSave(expected);
    const state = data && resumeSnapshot(data);
    invalid = !state;
    return { state: state ?? createInitialState(), saveStatus: invalid ? 'invalid' : 'ready' };
  }

  function write(raw: string, replace = false): SaveStatus {
    if (unreadable) return 'unavailable';
    if (invalid && !replace) return 'invalid';
    try {
      // Compare the complete original, including V20 and equal-timestamp imports.
      if (localStorage.getItem(SAVE_KEY) !== expected) return 'stale';
      if (expected !== null) localStorage.setItem(invalid ? damagedKey : backupKey, expected);
      if (replace && expected !== null && !invalid) localStorage.setItem(restoreKey, expected);
      localStorage.setItem(SAVE_KEY, raw);
      expected = raw;
      invalid = false;
      return 'ready';
    } catch {
      return 'unavailable';
    }
  }

  return { load, write, beforeReplace: () => localStorage.getItem(restoreKey), previous: () => localStorage.getItem(backupKey), original: () => expected };
}
export const saveSession = createSaveSession();
