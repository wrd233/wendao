import { HERB_MAP } from '../../data/herbs';
import type { GameState } from '../../types/game';

/** 读的是哪一层意思，不只是点了哪里；晚到的同一次察看不能替人再取下一层。 */
export const TOWER_DISCOVERIES = ['stele', 'pool', 'plum', 'echo', 'root', 'frost', 'return'] as const;
export type TowerClue = typeof TOWER_DISCOVERIES[number];
export type PoolSpot = 'stele' | 'pool' | 'plum';

/** Only rules belong in the startup graph. Tower art, notes and AVG scores
 * stay behind the gate, but the original synchronous store action still works. */
export const POOL_SITES = {
  stele: 'stele', pool: 'pool', plum: 'plum', echo: 'pool', root: 'stele', frost: 'pool', return: 'plum',
} as const;
export const POOL_HERBS: Partial<Record<TowerClue, string>> = {
  stele: 'green_spirit_grass', echo: 'snowbell', frost: 'frost_pollen',
};

export function poolWitness(state: GameState) {
  return {
    cleared: state.bestTowerWave >= 5,
    peak: Math.max(state.towerPeakWave, state.abyssBestWave, state.bestTowerWave),
    foundation: state.realmIndex >= 2,
    alchemy: (state.daoTiers.alchemy_sage ?? 0) > 0,
    sword: (state.daoTiers.gear_soul ?? 0) > 0,
    discoveries: state.towerInk.discoveries,
  };
}
type Witness = ReturnType<typeof poolWitness>;

function memories(view: Witness, spot: PoolSpot) {
  return TOWER_DISCOVERIES.filter((key) => POOL_SITES[key] === spot && view.discoveries.includes(key));
}

/** 只翻这处已见过的几幕。读过更深一层，仍能想起最早发现了什么。 */
export function earlierReading(view: Witness, clue: TowerClue): TowerClue | undefined {
  const past = memories(view, POOL_SITES[clue]);
  if (past.length < 2 || !past.includes(clue)) return;
  return past.at(past.indexOf(clue) - 1);
}

/** 先看见实物，再问缘由。高境初访也不能替玩家选过行动。 */
export function poolReading(view: Witness, spot: PoolSpot): TowerClue {
  const known = view.discoveries;
  if (!known.includes(spot)) return spot;
  if (!view.cleared) return memories(view, spot).at(-1) ?? spot;
  if (spot === 'stele' && (view.foundation || known.includes('root'))) return 'root';
  if (spot === 'plum' && (view.peak >= 10 || view.sword || known.includes('return'))) return 'return';
  if (spot === 'pool' && known.includes('plum') && known.includes('stele')) {
    if (known.includes('echo') && (view.alchemy || known.includes('frost'))) return 'frost';
    return 'echo';
  }
  return spot;
}

// 读旧迹只验因果顺序，不拿今生境界否定前世见闻。
export function validPoolHistory(discoveries: string[]): boolean {
  if (!Array.isArray(discoveries) || discoveries.length > TOWER_DISCOVERIES.length) return false;
  const prior = new Set<string>();
  for (const key of discoveries) {
    if (prior.has(key) || !TOWER_DISCOVERIES.some((id) => id === key)) return false;
    if (key === 'root' && !prior.has('stele')) return false;
    if (key === 'return' && !prior.has('plum')) return false;
    if (key === 'echo' && !['stele', 'plum', 'pool'].every((id) => prior.has(id))) return false;
    if (key === 'frost' && !prior.has('echo')) return false;
    prior.add(key);
  }
  return true;
}

export function applyTowerClue(state: GameState, clue: TowerClue): Partial<GameState> | null {
  const view = poolWitness(state);
  if (!view.cleared || !validPoolHistory(view.discoveries) || !TOWER_DISCOVERIES.includes(clue) ||
      view.discoveries.includes(clue)) return null;
  if (clue !== poolReading(view, POOL_SITES[clue])) return null;
  const id = POOL_HERBS[clue];
  const herb = id && HERB_MAP[id];
  const stock = herb ? state.herbs[herb.id] ?? 0 : 0;
  if (!Number.isSafeInteger(stock) || stock < 0 || stock >= Number.MAX_SAFE_INTEGER) return null;
  return {
    towerInk: { ...state.towerInk, discoveries: [...view.discoveries, clue] },
    ...(herb ? {
      herbs: { ...state.herbs, [herb.id]: stock + 1 },
      discoveredCodex: [...new Set([...state.discoveredCodex, herb.codexId])],
    } : {}),
  };
}
