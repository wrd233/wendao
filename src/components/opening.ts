import { useSyncExternalStore } from 'react';
import { canOpenPrologue } from '../engine/chronicle/livesClock';
import { saveSession } from '../store/saveSession';
import { useWorldStore } from '../store/worldStore';
import type { OnboardingEvents } from '../engine/onboardingProgress';

// These observations belong to a visit. They have no save representation.
type Visit = OnboardingEvents & { inspectId?: string };
let visit: Visit = {};
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function useOpening() {
  return useSyncExternalStore(subscribe, () => visit);
}
export function resetOpening() {
  // hardReset writes a fresh snapshot, then shallow-merges it into the store.
  // An omitted optional journal can survive that merge. Reconcile only a
  // pristine replacement, before the next autosave can copy old acts into it.
  const state = useWorldStore.getState();
  const raw = saveSession.original();
  if (state.saveEpoch > 0 && state.storyJournal && raw && canOpenPrologue(state, raw, '', false) &&
      !Object.hasOwn(JSON.parse(raw), 'storyJournal')) {
    useWorldStore.setState({ storyJournal: undefined });
  }
  visit = {};
  listeners.forEach(notify => notify());
}
export function patchOpening(patch: Partial<Visit>) {
  if ((Object.keys(patch) as (keyof Visit)[]).every(key => visit[key] === patch[key])) return;
  visit = { ...visit, ...patch };
  listeners.forEach(notify => notify());
}
export function skipOpeningEnhance(weaponId: string) {
  patchOpening({ skippedEnhanceId: weaponId });
}
export function practicedGear() {
  return visit.gear?.retriedTower ? visit.gear.id : undefined;
}
export function noteAttempt(mode: NonNullable<Visit['towerAttempt']>) {
  const { gear } = visit;
  patchOpening({
    towerAttempt: mode,
    gear: gear && gear.comparison !== 'seen' ? { ...gear, retriedTower: mode } : gear,
  });
}
