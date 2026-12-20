import type {GameState} from '../../types/game';
import {matchesTeachingVisit, teachingObservations, type TeachingVisit} from './teaching';

// The 27 host already sends real comparison/decision/bout/leave gestures to one
// coordinator. Share that immutable visit, not a second lesson or save slot.
// Do not install an observer when a consumer merely opens a read-only guide.
const visits = new WeakMap<object, { publisher: object; visit: TeachingVisit }>();
export function publishVisit28(owner: object, publisher: object, visit?: TeachingVisit) {
  if (visit) visits.set(owner, {publisher, visit});
  else if (visits.get(owner)?.publisher === publisher) visits.delete(owner);
}
export function readVisit28(owner:object, s:GameState & {saveEpoch?:number}) {
  const visit = visits.get(owner)?.visit;
  if (!visit || !matchesTeachingVisit(visit,s)) return undefined;
  return teachingObservations(visit,s);
}
