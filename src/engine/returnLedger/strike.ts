import { advanceRefining } from '../refiningEngine';
import type { GameState } from '../../types/game';

// A V20 manual transfer encoded the unattended refining interval in whole
// seconds. Recognize the validated input envelope, not the long-lived V20
// privilege bit on a modern V21 save. Do not round its other production.
const importedTrials = new WeakSet<NonNullable<GameState['refiningTrial']>>();
export function openImportedClock<T>(s: GameState, code: string, resume: (v:GameState) => T) {
  if (!s.refiningTrial || !s.legacyV20Privileges) return resume(s);
  // readGameBackup has already validated this JSON. Decode base64 as UTF-8
  // too: a valid byte-order mark must not turn into three Latin-1 characters.
  const raw=code.trimStart().startsWith('{') ? code
    : new TextDecoder().decode(Uint8Array.from(atob(code.trim()),c=>c.charCodeAt(0)));
  const envelope: {schemaVersion?:unknown} | null = JSON.parse(raw);
  if (envelope?.schemaVersion !== 20) return resume(s);
  const trial=s.refiningTrial;
  importedTrials.add(trial);
  try { return resume(s); } finally { importedTrials.delete(trial); }
}

/** Decimal millisecond boundaries can straddle one another by an IEEE-754
 * rounding bit (1.85 - .5 - .5 - .85). Only snap that final rounding residue;
 * preserve genuine partial strikes in the original paid trial and use the
 * existing lightning/inscription resolver. No other clock receives this time. */
export function advancePaidRefining(...[state, dt]: Parameters<typeof advanceRefining>) {
  const step = advanceRefining(state, state.refiningTrial && importedTrials.has(state.refiningTrial) ? Math.floor(dt) : dt);
  const left = step.nextState.refiningTrial?.strikeTimeLeft;
  return left !== undefined && left > 0 && left < 1e-12
    ? advanceRefining({ ...state, ...step.nextState }, left) : step;
}
