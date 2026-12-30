import type { GameState } from '../types/game';
import type { DerivedStats } from '../types/modifiers';
import { autoSetup, towerRegion, type InkSetup } from './towerFusion';
import { ARENA_HZ, ARENA_LIMIT, runInkDuel } from './towerInk';
import { towerWorldLimit } from './combat/runRules';
import { MOMENTUM_CAP, type TowerInk } from './towerInkState';

// A failed retry may stay at the door for hours. Cache no inventory, clock or
// permission here: only the result of the same pure battle, for this build.
let lastTrial: { key: string; won: boolean; ticks: number } | undefined;
function tryWithoutPills(setup: InkSetup) {
  const key = JSON.stringify(setup);
  if (lastTrial?.key === key) return lastTrial;
  const { won, ticks } = runInkDuel(setup);
  return lastTrial = { key, won, ticks };
}

// Once the five old rank seals are open, a full battle has a longer
// horizon than the first edition's 28-second power estimate.
export const LAST_RANK_SEAL = towerWorldLimit(true, 4);
export const RETRY_BUDGET = 6 * ARENA_LIMIT;

export interface Passage {
  simulatedTicks?: number;
  deferred?: boolean;
  allowed: boolean;
  waiting: boolean;
  duration: number;
  proof?: string;
  entrusted?: boolean;
}

/** Estimate only unremarkable steps. An invitation, a defeat or a conquest
 * is stronger evidence than a power ratio, in either direction. */
export function passage(state: GameState, tower: TowerInk, stats: DerivedStats, wave: number,
  ratio: number, duration: number, budget = RETRY_BUDGET): Passage {
  const ordinary = { allowed: ratio >= 1, waiting: false, duration };
  if (!tower.started) return ordinary;
  const wonBefore = tower.conquered.includes(wave);
  const { gate } = towerRegion(wave);
  const met = tower.seen.includes(wave);

  const patrol = !gate && !met;
  if (patrol && (ordinary.allowed || wave <= LAST_RANK_SEAL)) return ordinary;
  const entrusted = met && tower.trusted === wave && tower.requested === wave;
  if (!patrol && !entrusted && (tower.requested === wave || !wonBefore)) {
    return { allowed: false, waiting: true, duration };
  }
  if (budget < ARENA_LIMIT) return { ...ordinary, allowed: false, deferred: true };
  const setup = autoSetup(state, tower, wave, stats);
  const trial = tryWithoutPills(setup);
  // An ordinary patrol can be underestimated because a simple estimate
  // ignores chains and counterattacks. A win here still isn't a personal meeting.
  if (patrol) return {
    allowed: trial.won, waiting: false, simulatedTicks: trial.ticks,
    duration: Math.max(duration, Math.ceil(trial.ticks / ARENA_HZ)),
  };
  const same = wonBefore && tower.proofs[wave] === setup.fingerprint;
  return {
    allowed: trial.won, waiting: !trial.won, simulatedTicks: trial.ticks, proof: setup.fingerprint, entrusted,
    duration: entrusted ? Math.ceil(trial.ticks / ARENA_HZ) : same ? 1 : Math.max(1, Math.floor(duration / 2)),
  };
}

export function waitAtDoor(tower: TowerInk, wave: number, seconds: number): TowerInk {
  const momentum = Math.min(MOMENTUM_CAP, tower.momentum + seconds * 4);
  const requested = tower.seen.includes(wave) ? wave : null;
  return requested === tower.requested && momentum === tower.momentum ? tower : { ...tower, momentum, requested };
}

export function passed(tower: TowerInk, wave: number, path: Passage): TowerInk {
  if (!path.proof) return tower;
  return {
    ...tower, requested: null, trusted: null,
    conquered: tower.conquered.includes(wave) ? tower.conquered : [...tower.conquered, wave],
    proofs: { ...tower.proofs, [wave]: path.proof },
  };
}
