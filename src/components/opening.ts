import { useSyncExternalStore } from 'react';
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
  visit = {};
  listeners.forEach(notify => notify());
}
export function patchOpening(patch: Partial<Visit>) {
  if ((Object.keys(patch) as (keyof Visit)[]).every(key => visit[key] === patch[key])) return;
  visit = { ...visit, ...patch };
  listeners.forEach(notify => notify());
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
