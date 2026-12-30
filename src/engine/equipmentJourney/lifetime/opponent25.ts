import type { GameState } from '../../../types/game';
import { compareOriginalTrial23, type OriginalTrialInput23 } from './trial';

/** Evaluate ONE explicitly supplied alternative, never change a selected enemy or issue an entry.
 * Call on demand (or in the caller's worker), not while rendering a list or scanning locked floors. */
export function measureShowcaseOpponent25(a: GameState, b: GameState, selectedFloor: number, candidate: OriginalTrialInput23, objectId: string) {
  const result = compareOriginalTrial23(a, b, { ...candidate, recordEvents25: false });
  if (!result.ok) return { selectedFloor, candidate: candidate.floor, offer: null, reason: result.reason } as const;
  const measure = (side: typeof result.before) => {
    const traces = side.relicEvents.filter(t => t.objectId === objectId || t.parties?.includes(objectId));
    // Shared-link participation is not individual credit, and raw HP is not counted twice.
    const own = traces.filter(e => e.source !== 'link'), shared = traces.filter(e => e.source === 'link');
    const tally = (log: typeof traces) => ({ releases: log.filter(e => e.phase === 'launch' && !e.strand).length,
      hp: log.reduce((n,e) => n + (e.phase === 'hit' ? e.amount : 0), 0),
      interceptions: log.filter(e => e.why === 'intercepted-locked-threat').length,
      misses: log.filter(e => e.phase === 'miss').length });
    return { own: tally(own), shared: tally(shared), outcome: side.result.reason, ticks: side.result.ticks };
  };
  const before = measure(result.before), after = measure(result.after);
  const attributable = JSON.stringify(before.own) !== JSON.stringify(after.own) || JSON.stringify(before.shared) !== JSON.stringify(after.shared);
  return { selectedFloor, candidate: candidate.floor, offer: attributable ? { encounter: result.encounter, objectId, before, after } : null,
    reason: attributable ? null : 'no-measured-carrier-difference' } as const;
}
