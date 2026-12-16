import type { GameState } from '../types/game';
import { validPoolHistory } from './exploration/pool';
import type { Scrolls } from './exploration/model';
import { intact } from './exploration/paper';

export interface TowerPlan {
  form: 'sword' | 'blade' | 'thunder' | 'gu' | 'star';
  stance: 'A' | 'B';
  auto: boolean;
}

export interface TowerInk extends TowerPlan {
  /** Old independent tower runs have no proof of having personally met any particular king. */
  started: boolean;
  seen: number[];
  conquered: number[];
  requested: number | null;
  trusted: number | null;
  /** Only time saved on the road. It is never added to a combat stat or accrued as loot. */
  momentum: number;
  suppression: number | null;
  suppressionSeconds: number;
  suppressionCarry: Record<number, number>;
  discoveries: string[];
  scrolls?: Scrolls;
  bouts: number;
  /** A no-medicine auto victory under this precise equipment and form. */
  proofs: Record<number, string>;
}

export function initialTowerInk(previous?: TowerInk): TowerInk {
  return {
    form: previous?.form ?? 'sword', stance: previous?.stance ?? 'A', auto: previous?.auto ?? true,
    seen: previous?.seen.slice() ?? [], conquered: previous?.conquered.slice() ?? [],
    discoveries: previous?.discoveries.slice() ?? [], proofs: { ...previous?.proofs },
    ...(previous?.scrolls && { scrolls: structuredClone(previous.scrolls) }),
    started: previous?.started ?? false, bouts: previous?.bouts ?? 0, trusted: null, requested: null,
    momentum: 0, suppression: null, suppressionSeconds: 0, suppressionCarry: {},
  };
}

export const readTower = (state: Pick<GameState, 'towerInk'>) => state.towerInk;
export const isTowerPlan = (plan: TowerPlan) =>
  ['sword', 'blade', 'thunder', 'gu', 'star'].includes(plan.form) &&
  (plan.stance === 'A' || plan.stance === 'B') && typeof plan.auto === 'boolean';
export const isFloor = (n: number) => Number.isSafeInteger(n) && n > 0;
export const MOMENTUM_CAP = 1800;
export const SUPPRESS_PERIOD = 300;
export const validTarget = (wave: number, best: number) => isFloor(wave) && wave % 5 === 0 && wave <= best;
const remainder = (n: number) => Number.isFinite(n) && n >= 0 && n < SUPPRESS_PERIOD;
const setOf = <T>(items: T[], valid: (item: T) => boolean) =>
  Array.isArray(items) && new Set(items).size === items.length && items.every(valid);

/** Distinguish absent, old fields from damaged records. Never resurrect a grant from an invalid balance. */
export function readSavedTower(value: TowerInk | undefined, best: number): TowerInk | null {
  if (value === undefined) return { ...initialTowerInk(), started: best > 0 };
  if (!value || !isTowerPlan(value) || typeof value.started !== 'boolean' ||
      !Number.isSafeInteger(value.bouts) || value.bouts < 0 || !Number.isFinite(value.momentum) ||
      value.momentum < 0 || value.momentum > MOMENTUM_CAP || !setOf(value.seen, isFloor) ||
      !setOf(value.conquered, (wave) => value.seen.includes(wave)) ||
      !validPoolHistory(value.discoveries) || !intact(value.scrolls)) return null;
  if ((value.requested !== null && (value.requested !== best + 1 || !value.seen.includes(value.requested))) ||
      (value.trusted !== null && value.trusted !== value.requested)) return null;
  if ((value.suppression !== null && !validTarget(value.suppression, best)) ||
      !remainder(value.suppressionSeconds) || (value.suppression === null && value.suppressionSeconds !== 0) ||
      !value.suppressionCarry || typeof value.suppressionCarry !== 'object' || Array.isArray(value.suppressionCarry) ||
      !value.proofs || typeof value.proofs !== 'object' || Array.isArray(value.proofs)) return null;
  for (const [key, seconds] of Object.entries(value.suppressionCarry)) {
    if (String(+key) !== key || !validTarget(+key, best) || +key === value.suppression || !remainder(seconds)) return null;
  }
  for (const [key, proof] of Object.entries(value.proofs)) {
    if (String(+key) !== key || !value.conquered.includes(+key) || typeof proof !== 'string' ||
        !/^[a-z0-9]{1,16}$/.test(proof)) return null;
  }
  return value;
}
