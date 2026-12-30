import { HERB_MAP } from '../data/herbs';
import type { GameState } from '../types/game';
import { creditDaoEssence } from './lawEngine';
import { SUPPRESS_PERIOD, validTarget, type TowerInk } from './towerInkState';

/** All conquered patrols through the named atlas. Keep a bounded recent tail for the unbounded abyss. */
export function availableTargets(state: Pick<GameState, 'bestTowerWave'>): number[] {
  if (!Number.isSafeInteger(state.bestTowerWave) || state.bestTowerWave < 5) return [];
  const count = Math.floor(state.bestTowerWave / 5);
  const rows = Array.from({ length: Math.min(200, count) }, (_, i) => (i + 1) * 5);
  for (let n = Math.max(201, count - 7); n <= count; n++) rows.push(n * 5);
  return rows;
}

/** A directed material route deliberately does not replace ordinary sweep income. */
export function suppressionYield(floor: number) {
  const material = floor >= 120 ? 'cloud_lotus' : floor >= 105 ? 'heaven_reed' :
    floor === 5 ? 'corrosive_vine' : floor === 10 ? 'crimson_ginseng' :
    ['snowbell', 'thunder_fungus', 'ancient_star_lotus', 'scorpion_grass'][Math.floor(floor / 5) % 4];
  return {
    stone: 3 + Math.floor(Math.sqrt(floor) * 2), dao: floor >= 15 ? 1 + Number(floor >= 50) : 0,
    material, count: 1, seconds: SUPPRESS_PERIOD,
  };
}

export function dispatchSuppression(state: GameState, floor: number | null): TowerInk | null {
  const tower = state.towerInk;
  if (floor === tower.suppression || (floor !== null && (!validTarget(floor, state.bestTowerWave) ||
    (HERB_MAP[suppressionYield(floor).material].upperRealm && !state.ascensionCount)))) return null;
  const carry = { ...tower.suppressionCarry };
  if (tower.suppression !== null && tower.suppressionSeconds) carry[tower.suppression] = tower.suppressionSeconds;
  const seconds = floor === null ? 0 : carry[floor] ?? 0;
  if (floor !== null) delete carry[floor];
  return { ...tower, suppression: floor, suppressionSeconds: seconds, suppressionCarry: carry };
}

/** Count real elapsed time once. Each target retains only its own partial patrol, never a transferable advance. */
export function advanceSuppression(state: GameState, seconds: number): Partial<GameState> {
  const tower = state.towerInk;
  const floor = tower.suppression;
  if (floor === null || !validTarget(floor, state.bestTowerWave) || !(seconds > 0) || !Number.isFinite(seconds)) return {};
  const route = suppressionYield(floor);
  const herb = HERB_MAP[route.material];
  if (herb.upperRealm && !state.ascensionCount) return {};
  const elapsed = tower.suppressionSeconds + seconds;
  const rounds = Math.floor((elapsed + 1e-8) / route.seconds);
  const towerInk = { ...tower, suppressionSeconds: Math.max(0, elapsed - rounds * route.seconds) };
  if (!rounds) return { towerInk };
  return {
    towerInk,
    spiritStones: state.spiritStones + rounds * route.stone,
    daoEssence: creditDaoEssence(state.daoEssence, rounds * route.dao),
    herbs: { ...state.herbs, [herb.id]: (state.herbs[herb.id] ?? 0) + route.count * rounds },
    discoveredCodex: [...new Set([...state.discoveredCodex, herb.codexId])],
  };
}
