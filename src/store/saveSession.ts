import { readGameBackup } from '../engine/historicalSave';
import { createInitialState, resumeCultivation, SAVE_KEY } from '../engine/saveEngine';
import type { GameState } from '../types/game';

export type SaveStatus = 'ready' | 'invalid' | 'unavailable' | 'stale';
const backupKey = SAVE_KEY + ':previous';
const restoreKey = SAVE_KEY + ':beforeReplace';
const historicalKey = SAVE_KEY + ':v19-original';
const damagedKey = SAVE_KEY + ':damaged';
// The complete local V21 string is the receipt's address: two writers staging
// different saves, even at the same millisecond, never overwrite one another's
// witness. Do not rely on a truncated hash or duplicate a third-party save ID.
// No receipt is exported. Only SAVE_KEY is authoritative for items and rights.
const clockKey = (raw: string) => SAVE_KEY + ':paid:' + raw;
function discardWitness(key: string, bytes: string | null) {
  // A failed cleanup never turns an already published primary into a reported
  // failure. In particular do not remove the current winner's receipt.
  try { if (bytes !== localStorage.getItem(SAVE_KEY)) localStorage.removeItem?.(key); } catch { /* unreferenced receipt */ }
}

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
  let witness = '';
  let paid = 0, opened = 0;
  let otherClock = 0, hidden: number | null = null;
  // A time zone/DST rollback is not an epoch change. If a *known local*
  // clock instead jumps back by over a month, start a new local coordinate
  // without gifting time. Remember the old coordinate so restoring the
  // mis-set device year cannot pay those same hours again.
  const discontinuity = 32 * 86_400_000;
  let returned = false;
  let historical = false;
  let invalid = false;
  let unreadable = false;
  function load(): { state: GameState; saveStatus: SaveStatus } {
    returned = historical = invalid = unreadable = false;
    witness = '';
    paid = opened = otherClock = 0;
    hidden = null;
    const wall = Date.now();
    try {
      expected = typeof window === 'undefined' ? null : localStorage.getItem(SAVE_KEY);
      if (expected !== null) {
        const key = clockKey(expected);
        const mark = localStorage.getItem(key)?.split(',').map(Number);
        if (mark && mark.every(Number.isSafeInteger) && (mark[1] ?? 0) >= 0) {
          witness = key;
          paid = JSON.parse(expected).lastSavedAt - (mark[1] ?? 0);
          otherClock = mark[0];
          if (otherClock && Math.abs(paid - wall) > discontinuity &&
              Math.abs(paid + otherClock - wall) < Math.abs(paid - wall)) {
            paid += otherClock;
            otherClock = -otherClock;
          }
          if (paid - wall > discontinuity) { otherClock = paid - wall; paid = wall; }
        }
      }
    } catch {
      unreadable = true;
      return { state: createInitialState(), saveStatus: 'unavailable' };
    }
    if (expected === null) return { state: createInitialState(), saveStatus: 'ready' };
    const data = readGameBackup(expected, wall);
    if (data && witness) data.state.lastSavedAt = paid; // validated local snapshot; only its time coordinate changes
    const state = data && resumeSnapshot(data.state);
    returned = !!state && !!data && state.lastSavedAt > data.state.lastSavedAt;
    historical = !!state && !!data?.historical;
    invalid = !state;
    paid = opened = state?.lastSavedAt ?? 0;
    return { state: state ?? createInitialState(), saveStatus: invalid ? 'invalid' : 'ready' };
  }

  function write(raw: string, replace = false, settled?: number): SaveStatus {
    if (unreadable) return 'unavailable';
    if (invalid && !replace) return 'invalid';
    let staged = '';
    try {
      // Compare the complete original, including V20 and equal-timestamp imports.
      if (localStorage.getItem(SAVE_KEY) !== expected) return 'stale';
      if (historical && expected !== null) {
        localStorage.setItem(historicalKey, expected);
        if (localStorage.getItem(historicalKey) !== expected) return 'unavailable';
      }
      if (expected !== null) {
        const previous = invalid ? damagedKey : backupKey;
        if (localStorage.getItem(previous) !== expected) localStorage.setItem(previous, expected);
      }
      if (replace && expected !== null && !invalid) localStorage.setItem(restoreKey, expected);
      const data: {lastSavedAt: number} = JSON.parse(raw);
      // Fresh worlds and ordinary raw writes retain their original format and
      // durable-write behaviour; never infer a return from a clock stamp alone.
      const track = !replace && (!!witness || hidden !== null || settled !== undefined || (returned && data.lastSavedAt >= opened));
      const floor = track ? paid : 0;
      if (data.lastSavedAt < floor) {
        // Includes older native action writers which still stamp their raw
        // snapshot with the wall clock instead of the last settlement.
        data.lastSavedAt = floor;
        raw = JSON.stringify(data);
      }
      const trusted = Number.isFinite(data.lastSavedAt) && data.lastSavedAt <= Math.max(Date.now(), floor);
      const next = track && trusted ? clockKey(raw) : '';
      const offset = replace ? 0 : otherClock;
      // A genuine visibility pause has no foreground ticks. Housekeeping (or
      // collecting an old entitlement) can save without producing this time.
      const through = replace ? data.lastSavedAt : Math.max(floor, settled ?? Math.min(data.lastSavedAt, hidden ?? data.lastSavedAt));
      const gap = Math.trunc(data.lastSavedAt - through), mark = gap ? offset + ',' + gap : String(offset);
      const changedMark = next && localStorage.getItem(next) !== mark;
      if (changedMark && raw !== expected) {
        localStorage.setItem(next, mark);
        staged = next;
      }
      const current = localStorage.getItem(SAVE_KEY);
      if (current !== expected) {
        if (staged && current !== raw) discardWitness(staged, raw);
        return 'stale';
      }
      // Even an unchanged primary is an explicit durability probe (e.g. cloud import).
      // Only redundant witness/backup writes may be elided, never this failure signal.
      localStorage.setItem(SAVE_KEY, raw);
      // Identical primary bytes cannot distinguish the two receipts: probe the
      // primary first. If either write fails, the old marker remains valid.
      if (changedMark && raw === expected) {
        if (localStorage.getItem(SAVE_KEY) !== raw) return 'stale';
        localStorage.setItem(next, mark);
      }
      // Cleanup after commit is non-authoritative. Never remove a witness
      // whose exact primary bytes another writer has just made current.
      if (witness && witness !== next) discardWitness(witness, replace && expected === raw ? null : expected);
      witness = next;
      otherClock = offset;
      if (replace || settled !== undefined) hidden = null;
      paid = trusted ? through : 0;
      if (replace) opened = paid;
      expected = raw;
      returned = historical = invalid = false;
      return 'ready';
    } catch {
      if (staged) discardWitness(staged, raw);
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

  return { load, write, pause: (wall: number) => { hidden ??= wall; }, pauseStart: () => hidden, endPause: () => { hidden = null; }, paidThrough: (atOpen = false) => atOpen ? opened : paid, originalJourney, beforeReplace: () => localStorage.getItem(restoreKey), previous: () => localStorage.getItem(backupKey), original: () => expected };
}
export const saveSession = createSaveSession();
