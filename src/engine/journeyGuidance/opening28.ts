/** On-demand facts for the V8-28 A adapter. A normal entrance is never a second
 * recommendation. This pure projection does not grant access, money or a receipt. */
import {ARENA_UNLOCK_REALM} from '../../data/arena';
import type {GameState} from '../../types/game';
import {nextAction} from '../nextAction';
import {reconcileOpeningVisit, type OnboardingEvents} from '../onboardingProgress';

type Exposure = 'focus' | 'available' | 'defer' | 'locked';
type Live = GameState & {saveStatus?: string};

export function readOpening28(s: Live, visit: OnboardingEvents = {}) {
  const practiced = !!s.towerInk.gearPractice;
  const veteran = !!(s.reincarnationCount || s.ascensionCount || s.storyBossVictories.length || s.realmIndex > 2 && !visit.firstOpening);
  const early = !practiced && !veteran;
  const busy = !!(s.saveStatus && s.saveStatus !== 'ready' || visit.pendingConfirmation || s.pendingDestinyChoices.length ||
    s.tribulation || s.tribulationResult || s.refiningTrial || s.refiningResult || s.ascensionTrial || s.ascensionResult || s.realmCelebration);
  // Same first suggestion after returning home or dismissing the offline receipt.
  // FirstOpening is a witnessed fact, not guessed on reload. Low realm + genuine
  // frontier/receipts can still recover an unfinished opening.
  const observed = reconcileOpeningVisit(s, visit);
  const decision = busy || observed.dismissed || observed.exploring ? null :
    nextAction(s, {source:'home', onboarding:observed}).primary;
  const phase = busy ? 'pending' : practiced ? 'practiced' : veteran ? 'established' :
    observed.dismissed || observed.exploring || s.tracking === 'off' ? 'quiet' : decision?.reason ?? 'quiet';
  const exposure = (legal: boolean, focus = false): Exposure =>
    !legal ? 'locked' : !busy && focus ? 'focus' : early ? 'defer' : 'available';
  const surfaces = {
    map: exposure(true), rank: exposure(s.realmIndex >= ARENA_UNLOCK_REALM && s.unlockedSystems.includes('arena'),decision?.system === 'arena'),
    // TowerThreshold offers background advance after a genuine first clear. The
    // separate in-battle aim/assist switch is not a background/access unlock.
    idle: exposure(s.bestTowerWave > 0 && s.unlockedSystems.includes('combat')),
    track: exposure(true, !!decision && s.tracking !== 'main' && s.tracking !== 'off'),
  };
  return { decision, phase, surfaces, practiced };
}
