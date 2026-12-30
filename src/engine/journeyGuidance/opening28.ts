/** On-demand facts for the V8-28 A adapter. A normal entrance is never a second
 * recommendation. This pure projection does not grant access, money or a receipt. */
import {ARENA_UNLOCK_REALM} from '../../data/arena';
import type {GameState} from '../../types/game';
import {readVisit28} from './visit28';
import {body23} from '../natalCraft/lifetime/core';
import {nextAction} from '../nextAction';
import {reconcileOpeningVisit, type OnboardingEvents} from '../onboardingProgress';

type Exposure = 'focus' | 'available' | 'defer' | 'locked';
type Live = GameState & {saveStatus?: string;saveEpoch?: number};

export function readOpening28(s: Live, visit: OnboardingEvents = {}, owner?: object) {
  // Pass the unwrapped host.getState (worldStore and useGameStore share it).
  // No host/unknown visit: return only what the save or an explicit UI observation proves.
  const witnessed = owner && readVisit28(owner,s);
  const observation = witnessed ? { ...witnessed, ...visit,
    dismissed:witnessed.dismissed || visit.dismissed, pendingConfirmation:witnessed.pendingConfirmation || visit.pendingConfirmation } : visit;
  const practiced = !!s.towerInk.gearPractice;
  const veteran = !!(s.reincarnationCount || s.ascensionCount || s.storyBossVictories.length || s.realmIndex > 2 && !observation.firstOpening);
  const early = !practiced && !veteran;
  const busy = !!(s.saveStatus && s.saveStatus !== 'ready' || observation.pendingConfirmation || s.pendingOfflineSummary || s.pendingDestinyChoices.length ||
    s.tribulation || s.tribulationResult || s.refiningTrial || s.refiningResult || s.ascensionTrial || s.ascensionResult || s.realmCelebration);
  // Same first suggestion after returning home or dismissing the offline receipt.
  // FirstOpening is a witnessed fact, not guessed on reload. Low realm + genuine
  // frontier/receipts can still recover an unfinished opening.
  const observed = reconcileOpeningVisit(s, observation, witnessed?.gear);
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
    // Tracking is a preference control, not a second action signal for its target.
    track: exposure(true),
  };
  const id = decision?.entityId;
  const itemId = decision?.target.kind === 'opening' && id && s.ownedRelics.includes(id) ? id : undefined;
  const originals = itemId ? s.relicLifetime?.items.filter(o => o.species === itemId && body23(o)) : undefined;
  // A legacy species-only bag, a pair of same-name originals, or a projection
  // cannot truthfully name this physical UID. Never substitute the species.
  return { decision, phase, surfaces, practiced, itemId, objectId: originals?.length === 1 ? originals[0].id : undefined };
}
