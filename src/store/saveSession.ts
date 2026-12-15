import { readGameBackup } from '../engine/historicalSave';
import { createInitialState, resumeCultivation, SAVE_KEY } from '../engine/saveEngine';
import type { GameState } from '../types/game';

export type SaveStatus = 'ready' | 'invalid' | 'unavailable' | 'stale';
const backupKey = SAVE_KEY + ':previous';
const restoreKey = SAVE_KEY + ':beforeReplace';
const historicalKey = SAVE_KEY + ':v19-original';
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
  let historical = false;
  let invalid = false;
  let unreadable = false;
  function load(): { state: GameState; saveStatus: SaveStatus } {
    historical = invalid = unreadable = false;
    try {
      expected = typeof window === 'undefined' ? null : localStorage.getItem(SAVE_KEY);
    } catch {
      unreadable = true;
      return { state: createInitialState(), saveStatus: 'unavailable' };
    }
    if (expected === null) return { state: createInitialState(), saveStatus: 'ready' };
    const data = readGameBackup(expected);
    const state = data && resumeSnapshot(data.state);
    historical = !!state && !!data?.historical;
    invalid = !state;
    return { state: state ?? createInitialState(), saveStatus: invalid ? 'invalid' : 'ready' };
  }

  function write(raw: string, replace = false): SaveStatus {
    if (unreadable) return 'unavailable';
    if (invalid && !replace) return 'invalid';
    try {
      // Compare the complete original, including V20 and equal-timestamp imports.
      if (localStorage.getItem(SAVE_KEY) !== expected) return 'stale';
      if (historical && expected !== null) {
        localStorage.setItem(historicalKey, expected);
        if (localStorage.getItem(historicalKey) !== expected) return 'unavailable';
      }
      if (expected !== null) localStorage.setItem(invalid ? damagedKey : backupKey, expected);
      if (replace && expected !== null && !invalid) localStorage.setItem(restoreKey, expected);
      localStorage.setItem(SAVE_KEY, raw);
      expected = raw;
      historical = invalid = false;
      return 'ready';
    } catch {
      return 'unavailable';
    }
  }

  function originalJourney() {
    try {
      return historical ? expected : localStorage.getItem(historicalKey);
    } catch {
      return null;
    }
  }

  return { load, write, originalJourney, beforeReplace: () => localStorage.getItem(restoreKey), previous: () => localStorage.getItem(backupKey), original: () => expected };
}
export const saveSession = createSaveSession();
