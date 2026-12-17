import { parseSave } from '../../../../src/engine/saveEngine';
import { observeJourney } from '../../../../src/engine/firstJourney/replay';
import { isTaskTarget, readJourneyTasks } from '../../../../src/engine/journeyGuidance/taskRoutes';
import { assessTeaching } from '../../../../src/engine/journeyGuidance/disclosure';
import { startTeachingVisit, teachingObservations } from '../../../../src/engine/journeyGuidance/teaching';
import { diagnoseJourneyBlock } from '../../../../src/engine/firstJourney/diagnosis';
import { readReturnLedger, settleReturnForReview } from '../../../../src/engine/returnLedger';

function read(raw: string) {
  const input: unknown = JSON.parse(raw);
  if (!input || typeof input !== 'object' || !('schemaVersion' in input) || input.schemaVersion !== 21 ||
      !('lastSavedAt' in input) || typeof input.lastSavedAt !== 'number' || !Number.isFinite(input.lastSavedAt))
    throw new Error('Expected a desensitized V21 test export with its original timestamp.');
  const s = parseSave(raw, input.lastSavedAt);
  if (!s) throw new Error('V21 parser rejected the test export.');
  return s;
}

/** Static snapshot inspection; not a command executor or a claim preview cache. */
export function inspectExport(current: string, target?: unknown, prior?: string) {
  const s = read(current);
  if (target !== undefined && !isTaskTarget(target)) throw new Error('Unrecognized task target.');
  const query = target === undefined ? {source:'home' as const} : {source:'chapter' as const,target};
  const visit = startTeachingVisit(0, s);
  const previous = prior === undefined ? undefined : read(prior);
  if (previous && s.lastSavedAt < previous.lastSavedAt) throw Error('The before export is newer than the current export.');
  const simulated = previous && settleReturnForReview(previous, s.lastSavedAt);
  // Re-run deterministic same-pair verification. Live action/refresh races can make
  // the snapshot disagree, in which case do not present replayed values as a receipt.
  const ledger = readReturnLedger(s, simulated?.receipt ?? null, previous);
  return {
    schema:21, scope:'desensitized-test-save', snapshotTime:s.lastSavedAt,
    journey:observeJourney(s, {...query,onboarding:teachingObservations(visit,s)}),
    tasks:readJourneyTasks(s,query),
    teaching:{scope:'no-runtime-events', ...assessTeaching(s,visit,query)},
    blocked:diagnoseJourneyBlock(s, {target}),
    returnLedger:{...ledger,receiptOrigin: ledger.context === 'same-settlement' && simulated?.receipt ? 'replayed-from-paired-exports' : 'absent-or-unverified'},
  };
}
