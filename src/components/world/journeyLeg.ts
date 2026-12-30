import { CLONE_JOBS } from '../../data/clones';
import { cloneJobSpeed } from '../../engine/cloneEngine';
import type { GameState } from '../../types/game';
import type { CloneSlot } from '../../types/longLife';

// The save tracks a job, not a GPS location. A brush trail is a reading of that
// job's actual progress along a seat's route, never a new gameplay destination.
const ROADS = [
  ['豫州', '兖州', '青州'],
  ['豫州', '梁州', '荆州'],
  ['豫州', '冀州', '雍州'],
];

export function journeyDestination(index: number) {
  return ROADS[index][2];
}

export function journeyLocation(slot: CloneSlot, index: number): string {
  if (slot.job !== 'travel') return { idle: '仙山', tower: '锁妖塔', furnace: '丹房' }[slot.job];
  const progress = slot.progressSec / CLONE_JOBS.travel.seconds;
  return ROADS[index][progress < .25 ? 0 : progress < .65 ? 1 : 2];
}

export function jobRemaining(state: GameState, slot: CloneSlot): number | null {
  const { seconds } = CLONE_JOBS[slot.job];
  if (!seconds || (slot.job === 'tower' && !state.imprintedSweepWave)) return null;
  return Math.max(0, Math.ceil((seconds - slot.progressSec) / cloneJobSpeed(state, slot.job)));
}
