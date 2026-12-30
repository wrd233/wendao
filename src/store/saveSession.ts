import { readGameBackup } from '../engine/historicalSave';
import { createInitialState, resumeCultivation, SAVE_KEY } from '../engine/saveEngine';
import type { GameState } from '../types/game';

export type SaveStatus = 'ready' | 'invalid' | 'unavailable' | 'stale';
const backupKey = SAVE_KEY + ':previous';
const restoreKey = SAVE_KEY + ':beforeReplace';
const historicalKey = SAVE_KEY + ':v19-original';
const damagedKey = SAVE_KEY + ':damaged';
// Only SAVE_KEY grants game rights. A receipt is private to this origin: its
// short, per-publication address is *not* a save identity. Match the entire
// reversible UTF-16 phrase stream, including lone surrogates and key order.
const legacyPrefix = SAVE_KEY + ':paid:';
const receiptPrefix = legacyPrefix + 'r:';
const directory = SAVE_KEY + ':paid-slots';
const committedSlot = SAVE_KEY + ':paid-current';
function proofOf(raw: string): string {
  if (raw.length < 1024) return 'R' + raw;
  // Each output pair is (already defined phrase, next literal code unit).
  // One final phrase terminates the stream. Both ends reset the dictionary
  // at the same size; no static game keys, locale or hash is involved.
  const phrases = new Map<number, number>();
  let phrase = 0, packed = '';
  for (let i = 0; i < raw.length; i++) {
    const unit = raw.charCodeAt(i), pair = phrase * 65536 + unit;
    const next = phrases.get(pair);
    if (next !== undefined) { phrase = next; continue; }
    packed += String.fromCharCode(phrase, unit);
    phrases.set(pair, phrases.size + 1);
    if (phrases.size === 65535) phrases.clear();
    phrase = 0;
  }
  packed += String.fromCharCode(phrase);
  return packed.length < raw.length ? 'P' + packed : 'R' + raw;
}
function findReceipt(raw: string, proof?: string) {
  const hints = localStorage.getItem(directory);
  const read = (key: string, value: string, mark: string) => {
    const coordinates = mark.split(',').map(Number);
    if (/^-?\d+(?:,\d+)?$/.test(mark) && coordinates.every(Number.isSafeInteger))
      return { key, value, coordinates };
  };
  const match = (key: string) => {
    const value = localStorage.getItem(key);
    const split = value?.indexOf('\n') ?? -1;
    if (value && split > 0 && value.slice(split + 1) === (proof ??= proofOf(raw)))
      return read(key, value, value.slice(0, split));
  };
  const committed = localStorage.getItem(committedSlot);
  if (committed) {
    const winner = match(receiptPrefix + committed);
    if (winner) return winner;
  }
  // A primary can outlive interruption before its fast committed pointer.
  // One exact candidate suffices. Different proposed times for those *same*
  // bytes without a published winner are ambiguous: preserve the save, stop.
  let selected: ReturnType<typeof match>;
  const consider = (key: string) => {
    const candidate = match(key);
    if (!candidate) return;
    if (selected && selected.value !== candidate.value) throw Error('conflicting receipts');
    selected ??= candidate;
  };
  if (hints) {
    for (const id of hints.split(',')) consider(receiptPrefix + id);
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(receiptPrefix)) consider(key);
    }
  }
  const key = legacyPrefix + raw, value = localStorage.getItem(key);
  return selected ?? (value ? read(key, value, value) : undefined);
}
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
  let witness = '', witnessValue = '';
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
    witness = witnessValue = '';
    paid = opened = otherClock = 0;
    hidden = null;
    const wall = Date.now();
    try {
      expected = typeof window === 'undefined' ? null : localStorage.getItem(SAVE_KEY);
      if (expected !== null) {
        const receipt = findReceipt(expected);
        if (receipt) {
          const [offset, gap = 0] = receipt.coordinates;
          witness = receipt.key; witnessValue = receipt.value;
          paid = JSON.parse(expected).lastSavedAt - gap;
          otherClock = offset;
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
    const priorProof = witness.startsWith(receiptPrefix) ? witnessValue.slice(witnessValue.indexOf('\n') + 1) : undefined;
    const moved = () => {
      const live = expected === null ? undefined : findReceipt(expected, priorProof);
      return (live?.key ?? '') !== witness || (live?.value ?? '') !== witnessValue;
    };
    try {
      // Compare the complete original, including V20 and equal-timestamp imports.
      if (localStorage.getItem(SAVE_KEY) !== expected || moved()) return 'stale';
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
      const reuse = raw === expected && witness.startsWith(receiptPrefix);
      const next = track && trusted ? (reuse ? witness : receiptPrefix + Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(16).padStart(8, '0')).join('')) : '';
      const offset = replace ? 0 : otherClock;
      // A genuine visibility pause has no foreground ticks. Housekeeping (or
      // collecting an old entitlement) can save without producing this time.
      const through = replace ? data.lastSavedAt : Math.max(floor, settled ?? Math.min(data.lastSavedAt, hidden ?? data.lastSavedAt));
      const gap = Math.trunc(data.lastSavedAt - through), mark = gap ? offset + ',' + gap : String(offset);
      const entry = next ? mark + '\n' + (reuse ? priorProof : proofOf(raw)) : '';
      const publishReceipt = () => {
        if (!next || (reuse && entry === witnessValue)) return;
        if (!reuse) {
          // Fully prepare both lookup routes before writing the new record.
          // If either write fails, the old bytes and exact witness still agree.
          if (localStorage.getItem(next) !== null) throw Error('occupied receipt');
          const previousId = witness.startsWith(receiptPrefix) ? ',' + witness.slice(receiptPrefix.length) : '';
          localStorage.setItem(directory, next.slice(receiptPrefix.length) + previousId);
        }
        localStorage.setItem(next, entry);
        if (!reuse) staged = next;
      };
      const retireImport = () => {
        if (!replace) return;
        let old;
        while ((old = findReceipt(raw))) {
          if (localStorage.removeItem) localStorage.removeItem(old.key);
          else localStorage.setItem(old.key, ''); // embedders with a read/write-only adapter
          if (localStorage.getItem(old.key)) throw Error('receipt retained');
        }
      };
      const formerSlot = localStorage.getItem(committedSlot);
      if (raw !== expected) { retireImport(); publishReceipt(); }
      const current = localStorage.getItem(SAVE_KEY);
      if (current !== expected || moved()) {
        if (staged) discardWitness(staged, null);
        return 'stale';
      }
      // Even an unchanged primary is an explicit durability probe (e.g. cloud import).
      // Only redundant witness/backup writes may be elided, never this failure signal.
      localStorage.setItem(SAVE_KEY, raw);
      // Identical primary bytes cannot distinguish the two receipts: probe the
      // primary first. If either write fails, the old marker remains valid.
      if (raw === expected && (next || replace)) {
        if (localStorage.getItem(SAVE_KEY) !== raw || moved()) return 'stale';
        retireImport(); publishReceipt();
      }
      if (next && !reuse) {
        // A late stager cannot overwrite this winner merely by publishing
        // lookup hints. Exact staged data remains durable without this fast path.
        try {
          if (localStorage.getItem(SAVE_KEY) === raw && localStorage.getItem(committedSlot) === formerSlot)
            localStorage.setItem(committedSlot, next.slice(receiptPrefix.length));
        } catch { /* recover from unambiguous staged evidence */ }
      }
      // Cleanup after commit is non-authoritative. Never remove a witness
      // whose exact primary bytes another writer has just made current.
      if (witness && witness !== next) discardWitness(witness, expected === raw ? null : expected);
      witness = next; witnessValue = entry;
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
