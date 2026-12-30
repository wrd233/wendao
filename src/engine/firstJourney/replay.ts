import type { GameState } from '../../types/game';
import { nextAction, type NextQuery } from '../nextAction';
import { onboardingProgress } from '../onboardingProgress';
import { cultivationGoal } from '../attentionEngine';

/** A read model for an external, isolated replay; no timers, hidden inventory, save keys or writes. */
export function observeJourney(state: GameState, query: NextQuery = { source: 'home' }) {
  const result = nextAction(state, query);
  const lesson = onboardingProgress(state, query.onboarding);
  const goal = cultivationGoal(state);
  const primary = result.primary;
  return {
    realm: [state.realmIndex, state.realmSubStage] as const, life: state.reincarnationCount + 1, era: state.ascensionCount,
    floor: state.bestTowerWave, imprint: state.imprintedSweepWave, gear: [...state.equippedRelics],
    qi: state.qi, stones: state.spiritStones, spirit: state.spirit, fixed: result.history.fixed.length,
    next: primary ? { target: primary.target, reason: primary.reason, anchor: primary.anchor, status: primary.status } : null,
    focus: result.focus, pending: result.pending, lesson: lesson.next?.reason ?? null, muted: lesson.invitationBlock,
    tracking: state.tracking, gaps: goal.gates.filter(g => g.current < g.required)
      .map(g => ({ id:g.id, current:g.current, required:g.required, system:g.system })),
  };
}

export interface JourneyClaim {
  elapsedMs: number;
  previousLife: number;
  life: number;
  beforeFloor: number;
  afterFloor: number;
  foughtFloor: number;
  won: boolean;
  newFixed: number;
  fixedBefore: number;
  fixedAfter: number;
}

/** Applies to one tower settlement only, not an arbitrary sample containing offline advancement.
 *  New task receipts and combat wins are separate transactions. Report the first bad coordinate. */
export function checkJourneyClaim(claim: JourneyClaim): string | null {
  if (!Number.isFinite(claim.elapsedMs) || claim.elapsedMs <= 0) return 'elapsedMs';
  for (const key of ['previousLife', 'life', 'foughtFloor'] as const) {
    if (!Number.isSafeInteger(claim[key]) || claim[key] < 1) return key;
  }
  for (const key of ['beforeFloor', 'afterFloor', 'fixedBefore', 'fixedAfter', 'newFixed'] as const) {
    if (!Number.isSafeInteger(claim[key]) || claim[key] < 0) return key;
  }
  if (claim.life !== claim.previousLife) return 'life';
  if (claim.foughtFloor > claim.beforeFloor + 1) return 'foughtFloor';
  const frontier = claim.foughtFloor === claim.beforeFloor + 1 && claim.won;
  if (claim.afterFloor !== claim.beforeFloor + Number(frontier)) return 'afterFloor';
  if (claim.fixedAfter !== claim.fixedBefore + claim.newFixed || claim.newFixed !== 0) return 'fixedAfter';
  return null;
}
