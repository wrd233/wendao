import { Array_isArray, Number_isFinite, Number_isSafeInteger, Object_entries } from '../data/natalCraft/builtinRules';
import { K_conquered, K_every, K_includes, K_length, K_momentum, K_requested, K_slice, K_stance, K_suppression, K_suppressionCarry, K_suppressionSeconds, K_towerInk, V_boolean, V_object, V_string, V_sword, V_thunder } from '../data/natalCraft/compactKeys';
import { DAO_IDS } from '../data/daoLadder';
import type { GameState, SingularityId } from '../types/game';
import { validPoolHistory } from './exploration/pool';
import type { Scrolls } from './exploration/model';
import { intact } from './exploration/paper';

export interface TowerPlan {
  form: 'sword' | 'blade' | 'thunder' | 'gu' | 'star';
  stance: 'A' | 'B';
  auto: boolean;
  /** 锁妖塔 2.0 生态编排与空间波次导演（仅运行时开启，不污染存档结构） */
  ecology?: boolean;
  /** 爬塔前选定的附身大道；null 为主动不附身，undefined 时回退主印或最高已入门大道 */
  attachedDao?: SingularityId | null;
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
  /** Only suppress a repeated opening prompt. No rewards or claims of mastery. */
  gearPractice?: true;
  /** A no-medicine auto victory under this precise equipment and form. */
  proofs: Record<number, string>;
}

export function initialTowerInk(previous?: TowerInk): TowerInk {
  return {
    form: previous?.form ?? V_sword, [K_stance]: previous?.[K_stance] ?? 'A', auto: previous?.auto ?? true,
    ...(previous?.attachedDao !== undefined ? { attachedDao: previous.attachedDao } : {}),
    seen: previous?.seen[K_slice]() ?? [], [K_conquered]: previous?.[K_conquered][K_slice]() ?? [],
    discoveries: previous?.discoveries[K_slice]() ?? [], proofs: { ...previous?.proofs },
    ...(previous?.scrolls && { scrolls: structuredClone(previous.scrolls) }),
    started: previous?.started ?? false, bouts: previous?.bouts ?? 0, trusted: null, [K_requested]: null,
    [K_momentum]: 0, [K_suppression]: null, [K_suppressionSeconds]: 0, [K_suppressionCarry]: {},
  };
}

export const readTower = (state: Pick<GameState, 'towerInk'>) => state[K_towerInk];
export const isTowerPlan = (plan: TowerPlan) =>
  [V_sword, 'blade', V_thunder, 'gu', 'star'][K_includes](plan.form) &&
  (plan[K_stance] === 'A' || plan[K_stance] === 'B') && typeof plan.auto === V_boolean &&
  (plan.attachedDao === undefined || plan.attachedDao === null || DAO_IDS.includes(plan.attachedDao));
export const isFloor = (n: number) => Number_isSafeInteger(n) && n > 0;
export const MOMENTUM_CAP = 1800;
export const SUPPRESS_PERIOD = 300;
export const validTarget = (wave: number, best: number) => isFloor(wave) && wave % 5 === 0 && wave <= best;
const remainder = (n: number) => Number_isFinite(n) && n >= 0 && n < SUPPRESS_PERIOD;
const setOf = <T>(items: T[], valid: (item: T) => boolean) =>
  Array_isArray(items) && new Set(items).size === items[K_length] && items[K_every](valid);

/** Distinguish absent, old fields from damaged records. Never resurrect a grant from an invalid balance. */
export function readSavedTower(value: TowerInk | undefined, best: number): TowerInk | null {
  if (value === undefined) return { ...initialTowerInk(), started: best > 0 };
  if (!value || !isTowerPlan(value) || typeof value.started !== V_boolean ||
      !Number_isSafeInteger(value.bouts) || value.bouts < 0 || !Number_isFinite(value[K_momentum]) ||
      value[K_momentum] < 0 || value[K_momentum] > MOMENTUM_CAP || !setOf(value.seen, isFloor) ||
      !setOf(value[K_conquered], (wave) => value.seen[K_includes](wave)) ||
      !validPoolHistory(value.discoveries) || !intact(value.scrolls)) return null;
  if ((value[K_requested] !== null && (value[K_requested] !== best + 1 || !value.seen[K_includes](value[K_requested]))) ||
      (value.trusted !== null && value.trusted !== value[K_requested])) return null;
  if ((value[K_suppression] !== null && !validTarget(value[K_suppression], best)) ||
      !remainder(value[K_suppressionSeconds]) || (value[K_suppression] === null && value[K_suppressionSeconds] !== 0) ||
      !value[K_suppressionCarry] || typeof value[K_suppressionCarry] !== V_object || Array_isArray(value[K_suppressionCarry]) ||
      !value.proofs || typeof value.proofs !== V_object || Array_isArray(value.proofs)) return null;
  for (const [key, seconds] of Object_entries(value[K_suppressionCarry])) {
    if (String(+key) !== key || !validTarget(+key, best) || +key === value[K_suppression] || !remainder(seconds)) return null;
  }
  for (const [key, proof] of Object_entries(value.proofs)) {
    if (String(+key) !== key || !value[K_conquered][K_includes](+key) || typeof proof !== V_string ||
        !/^[a-z0-9]{1,16}$/.test(proof)) return null;
  }
  if (value.gearPractice !== undefined && value.gearPractice !== true) return null;
  return value;
}
