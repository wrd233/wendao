import { RELIC_MAP } from '../data/relicsAndTechniques';
import type { GameState, SystemId } from '../types/game';
import { cultivationGoal } from './attentionEngine';
import { evaluateGameCave } from './caveGrid';
import { equipRelicSlot } from './gearSetEngine';
import { affordableMeridians } from './meridianEngine';
import { meditationMastered } from './questProgressFacts';
import { mainQuestView, storyChaptersView } from './questEngine';

/** Current visit only. A host supplies actual observations, never pre-populates them from a save. */
export interface OnboardingEvents {
  dismissed?: boolean;
  exploring?: SystemId;
  returnedHome?: boolean;
  pendingConfirmation?: boolean;
  acquiredRelicId?: string;
  towerAttempt?: 'manual' | 'auto';
  gear?: {
    id: string;
    comparison: 'seen' | 'kept' | 'equipped' | 'reverted';
    /** A second attempt AFTER that decision; losing and opting into auto both count. */
    retriedTower?: 'manual' | 'auto';
  };
}

export function meditationEvidence(state: GameState) {
  const mark = state.mainQuest.meditate;
  const mastered = meditationMastered(state);
  const recorded = mark === 'complete' || mark === 'claimed' ? 'recorded' : mark === 'archived' ? 'unknown' : 'unrecorded';
  const settlement = mark === 'claimed' || mark === 'archived' ? mark : 'unclaimed';
  return { recorded, settlement, mastered, skipTeaching: mastered } as const;
}

export type OpeningSkill = 'meditate' | 'meridian' | 'tower' | 'gear';
export type OpeningReason = 'first-breath' | 'gather-for-node' | 'open-node' | 'try-tower' |
  'compare-gear' | 'decide-gear' | 'retry-tower';
interface OpeningStep {
  skill: OpeningSkill;
  reason: OpeningReason;
  system: SystemId;
  anchor: string;
  entityId: string | null;
}
export type InvitationBlock = 'dismissed' | 'exploring' | 'returning' | 'tracking-off' | 'confirmation' |
  'opening-incomplete' | 'not-home' | 'cave-locked' | 'no-qi-gap' | 'no-cave-income';
const step = (skill: OpeningSkill, reason: OpeningReason, system: SystemId, anchor: string, entityId: string | null = null): OpeningStep =>
  ({ skill, reason, system, anchor, entityId });

/** Pure proposal. Looking at the existing formation is free; never recommends buying/rearranging. */
export function onboardingProgress(state: GameState, events: OnboardingEvents = {}) {
  const owns = (id: string) => !!RELIC_MAP[id] && state.ownedRelics.includes(id);
  const canCompare = (id: string) => owns(id) && !state.equippedRelics.includes(id) &&
    !!equipRelicSlot(state, RELIC_MAP[id].slot, id);
  const gearOpen = state.unlockedSystems.includes('gear');
  const comparison = events.gear && gearOpen && state.ownedRelics.length > 1 && owns(events.gear.id) &&
    (state.equippedRelics.includes(events.gear.id) || canCompare(events.gear.id)) ? events.gear : undefined;
  const decision = comparison && comparison.comparison !== 'seen' ? comparison : undefined;
  const acquired = events.acquiredRelicId;
  const candidate = gearOpen
    ? (acquired && canCompare(acquired) ? acquired : state.ownedRelics.find(canCompare)) : undefined;
  const meditation = meditationEvidence(state);
  const nodeOpen = state.unlockedMeridians.some(id => id !== 'dantian');
  // Records can spare veterans a repeated lesson, not prove a human fought or viewed gear.
  const manualFloor = state.lifeManualTowerWave;
  const towerKnown = !!events.towerAttempt || !!comparison?.retriedTower || manualFloor > 0 || state.bestTowerWave > 0;
  const returning = state.reincarnationCount > 0 || state.ascensionCount > 0 || state.realmIndex > 2;
  const skipped: OpeningSkill[] = [];
  if (meditation.mastered || returning) skipped.push('meditate');
  if (nodeOpen || returning) skipped.push('meridian');
  if (towerKnown || returning) skipped.push('tower');
  if (decision?.retriedTower || returning) skipped.push('gear');
  const muted: InvitationBlock | null = events.dismissed ? 'dismissed' : events.exploring ? 'exploring' :
    state.tracking === 'off' ? 'tracking-off' : returning ? 'returning' : null;
  let next: OpeningStep | null = null;
  if (!muted && !events.pendingConfirmation) {
    if (!meditation.mastered) next = step('meditate', 'first-breath', 'meridian', 'dantian');
    else if (!nodeOpen) {
      const node = affordableMeridians(state)[0];
      next = node ? step('meridian', 'open-node', 'meridian', 'meridian-' + node.id, node.id) :
        step('meridian', 'gather-for-node', 'meridian', 'dantian');
    } else if (!towerKnown) next = step('tower', 'try-tower', 'combat', 'tower-enter');
    else if (comparison && !decision) next = step('gear', 'decide-gear', 'gear', 'gear-inspect', comparison.id);
    else if (decision && !decision.retriedTower) next = step('tower', 'retry-tower', 'combat', 'tower-enter', decision.id);
    else if (!decision && candidate) next = step('gear', 'compare-gear', 'gear', 'gear-inspect', candidate);
  }
  let blocked: InvitationBlock | null = muted ?? (events.pendingConfirmation ? 'confirmation' :
    !meditation.mastered || !nodeOpen || !towerKnown || !decision?.retriedTower ? 'opening-incomplete' :
    !events.returnedHome ? 'not-home' : !state.unlockedSystems.includes('cave') ? 'cave-locked' : null);
  let fifth: { system: 'cave'; anchor: 'cave-grid'; qiGap: number; qiPerSec: number } | null = null;
  if (!blocked) {
    const cave = evaluateGameCave(state);
    const goal = cultivationGoal(state, cave.totalQiPerSec, cave);
    const missing = goal.gates.filter(g => g.current < g.required);
    if (goal.ready || goal.trialGate || state.tribulation || state.ascensionTrial || state.pendingRelicRoll ||
        state.pendingOfflineSummary || mainQuestView(state, cave)?.ready ||
        storyChaptersView(state, cave).some(ch => ch.ready && !ch.choice || ch.challengeReady)) blocked = 'confirmation';
    else if (missing.length !== 1 || missing[0].id !== 'qi') blocked = 'no-qi-gap';
    else if (!(cave.totalQiPerSec > 0)) blocked = 'no-cave-income';
    else fifth = { system: 'cave', anchor: 'cave-grid', qiGap: missing[0].required - missing[0].current, qiPerSec: cave.totalQiPerSec };
  }
  return { next, skipped, meditation, tower: { record: state.bestTowerWave, manualFloor, observed: events.towerAttempt ?? null },
    comparison: comparison ?? null, nextSystem: fifth, invitationBlock: blocked };
}
