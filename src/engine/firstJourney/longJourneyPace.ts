// Optional, read at the end of a return session. Never schedule a notification, issue a Store
// command, or claim to know the exact next time a player can progress.
import type { GameState } from '../../types/game';
import { cultivationGoal } from '../attentionEngine';
import { readAscensionRecovery } from './ascensionRecovery';

type Intent = 'observe' | 'tower-only' | 'ascend';
type PaceSource = GameState & { saveEpoch: number };
export function captureLongJourneyReturn(state: PaceSource, atMs: number, intent: Intent) {
  if (!Number.isSafeInteger(atMs) || atMs < 0) throw new RangeError('atMs');
  const goal = cultivationGoal(state);
  return {
    atMs, intent, epoch: state.saveEpoch, life: state.reincarnationCount, era: state.ascensionCount,
    realm: state.realmIndex, stage: state.realmSubStage, floor: state.bestTowerWave,
    qi: state.qi, stones: state.spiritStones, essence: state.relicEssence,
    gates: goal.gates.filter(x => x.current < x.required).map(({id, current, required}) => ({id, current, required})),
    ready: goal.ready,
    pending: Boolean(state.tribulation || state.ascensionTrial || state.refiningTrial ||
      state.tribulationResult || state.ascensionResult || state.refiningResult || state.realmCelebration || state.pendingDestinyChoices.length),
    // Only an explicit request for ascension advice can generate a next step. Resting is a choice.
    recovery: intent === 'ascend' ? readAscensionRecovery(state, atMs)?.step ?? null : null,
  };
}
export type LongJourneyReturn = ReturnType<typeof captureLongJourneyReturn>;
const sameRun = (a: LongJourneyReturn, b: LongJourneyReturn) =>
  a.epoch === b.epoch && a.life === b.life && a.era === b.era && a.intent === b.intent;
const sameFrontier = (a: LongJourneyReturn, b: LongJourneyReturn) =>
  a.realm === b.realm && a.stage === b.stage && a.floor === b.floor;
/** Call with chronological, host-owned observations. Incomplete evidence never means a dead end.
 * A repeated return at the same millisecond is idempotent. A load/rewind invalidates the history.
 * The front-end can supplement a 'not-proven' response with an explicit tower proof, not a guess. */
export function readLongJourneyPace(history: readonly LongJourneyReturn[]) {
  const last = history.at(-1);
  if (!last) return null;
  let start = last, repeatedReturns = 0;
  for (let i = history.length - 2; i >= 0; i--) {
    const sample = history[i];
    if (!sameRun(sample, start) || sample.atMs > start.atMs || !sameFrontier(sample, start)) break;
    if (sample.atMs < start.atMs) repeatedReturns++;
    start = sample;
  }
  const step = last.recovery;
  // Holding a blueprint does not fund the project, and elapsed wall time is not crop growth.
  // Leave broad research leads as facts, never mark them as executable player commands.
  const executable = step && (step.action === 'challenge-for-fixed-plan' ||
    (step.action === 'equip-verified-law' && !step.requiresChosenReplacement) ||
    (step.action === 'witness-active-laws' && !!step.equipBeforeWitness) ||
    step.action === 'advance-dao' || step.action === 'review-rescue' || step.action === 'exchange-grown-herb' ||
    step.action === 'review-keep-plant' || step.action === 'review-pocket-seal' ||
    (step.action === 'review-visible-offer' && step.shortfall === 0) ||
    (step.action === 'plan-crossing' && step.plan.shortfall === 0));
  const reason = last.pending ? 'pending-player-resolution'
    : last.intent === 'observe' ? 'rest-by-choice'
    : last.intent === 'tower-only' ? 'limited-to-tower'
    : last.ready ? 'breakthrough-available'
    : executable ? 'specific-recovery'
    : step ? 'recorded-gate'
    : 'not-proven';
  const opportunity = reason === 'breakthrough-available' ? {action:'review-breakthrough'} as const
    : reason === 'specific-recovery' ? last.recovery : null;
  return {
    reason, opportunity, diagnostic: reason === 'recorded-gate' ? step : null, observedMs: last.atMs - start.atMs, repeatedReturns,
    sample: {from: start.atMs, to: last.atMs},
    netWhileFrontierUnchanged: {qi: last.qi - start.qi, stones: last.stones - start.stones, essence: last.essence - start.essence},
    // The scheduler did not assert that ANY period of this wall time was an unavoidable global wait.
    forcedGlobalWaitMs: null,
  };
}
