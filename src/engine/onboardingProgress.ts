import { RELIC_MAP } from '../data/relicsAndTechniques';
import type { GameState, SystemId } from '../types/game';
import { cultivationGoal } from './attentionEngine';
import { evaluateGameCave } from './caveGrid';
import { equipRelicSlot } from './gearSetEngine';
import { body23, readLifetime } from './natalCraft/lifetime/core';
import { trainingPrice24 } from './natalCraft/growth/training';
import { affordableMeridians } from './meridianEngine';
import { meditationMastered } from './questProgressFacts';
import { mainQuestView, storyChaptersView } from './questEngine';

/** Current visit only. A host supplies actual observations, never pre-populates them from a save. */
export interface OnboardingEvents {
  /** The host actually observed this life before its first bout. Never inferred on a high-level import. */
  firstOpening?: boolean;
  /** Hides this spotlight only. Main tracking remains active. */
  spotlightMuted?: boolean;
  dismissed?: boolean;
  exploring?: SystemId;
  returnedHome?: boolean;
  pendingConfirmation?: boolean;
  acquiredRelicId?: string;
  /** Skipping the optional purchase does not dismiss the rematch. */
  skippedEnhanceId?: string;
  gearSurface?: 'gear' | 'combat';
  towerAttempt?: 'manual' | 'auto';
  gear?: {
    id: string;
    comparison: 'seen' | 'kept' | 'equipped' | 'reverted';
    /** A second attempt AFTER that decision; losing and opting into auto both count. */
    retriedTower?: 'manual' | 'auto';
  };
}

/** Component observations are visit-local. A launch (or cancelled preview) is not a settlement.
 * The teaching session can corroborate an accepted terminal in RAM even when an old host did not
 * persist the optional gearPractice marker. Neither path writes, claims or changes a choice. */
export function reconcileOpeningVisit(s: GameState, observed: OnboardingEvents, settled?: OnboardingEvents['gear']): OnboardingEvents {
  const gear = observed.gear;
  if (!gear) return observed;
  const slot = RELIC_MAP[gear.id]?.slot;
  if (!slot || !s.ownedRelics.includes(gear.id) || s.phantomRelicIds.includes(gear.id))
    return { ...observed, gear: undefined };
  const worn = s.equippedBySlot[slot] === gear.id;
  const choice = gear.comparison === 'equipped' && !worn || (gear.comparison === 'kept' || gear.comparison === 'reverted') && worn
    ? 'seen' : gear.comparison;
  // A previous item's graduation is not the new item's rematch. The durable flag
  // suppresses the tutorial globally, never proves a specific current-visit action.
  const retry = choice !== 'seen' && settled?.id === gear.id && settled.comparison === choice ? settled.retriedTower : undefined;
  return { ...observed, gear: { id: gear.id, comparison: choice, ...(retry && { retriedTower: retry }) } };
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
  'compare-gear' | 'decide-gear' | 'enhance-gear' | 'retry-tower';
interface OpeningStep {
  skill: OpeningSkill;
  reason: OpeningReason;
  system: SystemId;
  anchor?: string;
  sheet?: 'combat:prepare';
  control?: {attribute:'data-kit-relic'; value:string} | {attribute:'data-kit';value:'change';forRelic:string};
  entityId: string | null;
}
export type InvitationBlock = 'dismissed' | 'exploring' | 'returning' | 'tracking-off' | 'confirmation' |
  'opening-incomplete' | 'not-home' | 'cave-locked' | 'no-qi-gap' | 'no-cave-income';
const step = (skill: OpeningSkill, reason: OpeningReason, system: SystemId, anchor: string, entityId: string | null = null): OpeningStep =>
  ({ skill, reason, system, anchor, entityId });

// The decision concerns the drop. The expense belongs to the actual weapon
// still worn after keeping, equipping or reverting, even with same-name copies.
function firstEnhancement(state: GameState, events: OnboardingEvents) {
  if (state.realmIndex > 1 || !state.unlockedSystems.includes('gear') ||
      state.spiritStones < trainingPrice24('enhance', 1).stones) return null;
  const bag = readLifetime(state);
  const weapon = bag.items.find(o => o.id === bag.slots.weapon);
  if (!weapon || !body23(weapon) || weapon.form !== weapon.species || (weapon.enhance ?? 0) !== 0 ||
      state.pendingRelicRoll?.relicId === weapon.species || events.skippedEnhanceId === weapon.species) return null;
  return step('gear', 'enhance-gear', 'gear', 'gear-enhance', weapon.species);
}

/** Pure proposal. Looking at the existing formation is free; never recommends buying/rearranging. */
export function onboardingProgress(state: GameState, events: OnboardingEvents = {}) {
  const owns = (id: string) => !!RELIC_MAP[id] && state.ownedRelics.includes(id) && !state.phantomRelicIds.includes(id);
  const canCompare = (id: string) => owns(id) && !state.equippedRelics.includes(id) &&
    !!equipRelicSlot(state, RELIC_MAP[id].slot, id);
  const gearOpen = state.unlockedSystems.includes('gear');
  const kitOpen = gearOpen || state.unlockedSystems.includes('combat');
  const compare = (reason: 'compare-gear' | 'decide-gear', id: string): OpeningStep => gearOpen && events.gearSurface !== 'combat'
    ? step('gear', reason, 'gear', 'gear-inspect', id)
    : {skill:'gear', reason, system:'combat', sheet:'combat:prepare', control:reason==='compare-gear' ? {attribute:'data-kit-relic',value:id} : {attribute:'data-kit',value:'change',forRelic:id}, entityId:id};
  const practiced = !!state.towerInk.gearPractice;
  const comparison = events.gear && kitOpen && state.ownedRelics.length > 1 && owns(events.gear.id) &&
    (state.equippedRelics.includes(events.gear.id) || canCompare(events.gear.id)) ? events.gear : undefined;
  const decision = comparison && comparison.comparison !== 'seen' ? comparison : undefined;
  const acquired = events.acquiredRelicId;
  const candidate = kitOpen && !practiced
    ? (acquired && canCompare(acquired) ? acquired :
      // A returning Foundation save may have yesterday's starter in its bag.
      // Only a witnessed acquisition is new; a fresh first-life route may still inspect its found item.
      state.realmIndex < 2 || events.firstOpening !== false
        ? state.ownedRelics.find(id => state.lives?.finds?.[id] && canCompare(id)) ?? state.ownedRelics.find(canCompare)
        : undefined) : undefined;
  const meditation = meditationEvidence(state);
  const nodeOpen = state.unlockedMeridians.some(id => id !== 'dantian');
  // Records can spare veterans a repeated lesson, not prove a human fought or viewed gear.
  const manualFloor = state.lifeManualTowerWave;
  // Actual equipment or a previous floor may bypass a lesson. A fresh victory
  // before the first second weapon must still leave a next reachable fight.
  const handEntry = !!events.towerAttempt || state.towerInk.bouts > 0 || manualFloor > 0;
  const learning = !state.reincarnationCount && !state.ascensionCount &&
    (events.firstOpening || state.realmIndex < 2) && !state.storyBossVictories.length;
  const chainCleared = state.grandTowerScale === 600 &&
    (state.bestTowerWave > 0 || manualFloor > 0 || state.towerManualFirstClears.length > 0);
  const towerKnown = chainCleared || handEntry || !!comparison?.retriedTower || !learning && state.bestTowerWave > 0;
  // A player may learn a node and willingly fight on passive qi. Stop asking for
  // an earlier gesture; never turn this route preference into a meditation receipt.
  const bypassBreath = nodeOpen && (manualFloor > 0 || state.towerInk.bouts > 0 || !!events.towerAttempt);
  const breathQuiet = meditation.mastered || bypassBreath;
  const returning = state.reincarnationCount > 0 || state.ascensionCount > 0 || state.storyBossVictories.length > 0 || (state.realmIndex > 2 && !events.firstOpening);
  const skipped: OpeningSkill[] = [];
  if (breathQuiet || returning) skipped.push('meditate');
  if (nodeOpen || returning) skipped.push('meridian');
  if (towerKnown || returning) skipped.push('tower');
  if (practiced || decision?.retriedTower || returning) skipped.push('gear');
  const muted: InvitationBlock | null = events.spotlightMuted || events.dismissed ? 'dismissed' : events.exploring ? 'exploring' :
    state.tracking === 'off' ? 'tracking-off' : returning ? 'returning' : null;
  let next: OpeningStep | null = null;
  if (!muted && !events.pendingConfirmation && !practiced) {
    if (!breathQuiet) next = step('meditate', 'first-breath', 'meridian', 'dantian');
    else if (!nodeOpen) {
      const node = affordableMeridians(state)[0];
      next = node ? step('meridian', 'open-node', 'meridian', 'meridian-' + node.id, node.id) :
        step('meridian', 'gather-for-node', 'meridian', 'dantian');
    } else if (learning && !candidate && !comparison && state.towerInk.seen.includes(5) &&
        !state.towerInk.conquered.includes(5) && state.bestTowerWave < 5) {
      // Reaching a guardian is not defeating it. Offer a funded recovery without
      // replacing the original weapon; after payment, the same fight remains available.
      const node = affordableMeridians(state).find(n => n.id === 'sword_1');
      next = node ? step('meridian', 'open-node', 'meridian', 'meridian-' + node.id, node.id) :
        step('tower', 'try-tower', 'combat', 'tower-enter');
    } else if (!towerKnown || learning && !candidate && !comparison && state.bestTowerWave < 5)
      next = step('tower', 'try-tower', 'combat', 'tower-enter');
    else if (comparison && !decision) next = compare('decide-gear', comparison.id);
    else if (decision && !decision.retriedTower) {
      next = firstEnhancement(state, events) ?? step('tower', 'retry-tower', 'combat', 'tower-enter', decision.id);
    } else if (!decision && acquired && acquired === state.equippedBySlot.weapon && owns(acquired) &&
        state.ownedRelics.some(id => id !== acquired && owns(id))) {
      // A drop may already be worn. Don't compare it to itself or invent a comparison receipt.
      next = firstEnhancement(state, events) ?? step('tower', 'retry-tower', 'combat', 'tower-enter', acquired);
    } else if (!decision && candidate) next = compare('compare-gear', candidate);
  }
  if (chainCleared && next?.skill === 'tower') next = null;
  let blocked: InvitationBlock | null = muted ?? (events.pendingConfirmation ? 'confirmation' :
    !practiced && (!breathQuiet || !nodeOpen || !towerKnown || !decision?.retriedTower) ? 'opening-incomplete' :
    !events.returnedHome || !decision?.retriedTower ? 'not-home' : !state.unlockedSystems.includes('cave') ? 'cave-locked' : null);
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
