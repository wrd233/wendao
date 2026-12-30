import { POCKET_CORE_LIMIT, POCKET_MIN_QI_PER_SEC } from '../data/balance';
import { POCKET_CORE_BUILDING } from '../data/buildings';
import { pocketCoresUnlocked, pocketUpgradeUnlocked } from './progressionUnlocks';
import type { CaveCellState, GameState, PocketCore } from '../types/game';
import { canPlaceFootprint } from './caveFootprint';
import { caveCareOf } from './farmEngine';
import { caveBuildCost, caveUpgradeCost, createEmptyCaveGrid, evaluateGameCave } from './caveGrid';
import { leylineBonuses } from './sinkEngine';
import { pocketYield } from './mathCurves';

const CORE_SLOTS = Array.from({ length: POCKET_CORE_LIMIT }, (_, index) => index + 1);

export function highestPocketGeneration(state: Pick<GameState, 'pocketCores'>) {
  return Math.max(0, ...state.pocketCores.map((core) => core.generation));
}

export function installedPocketIds(grid: CaveCellState[][]) {
  const ids = new Set<number>();
  for (const row of grid) for (const cell of row) {
    if (cell.buildingId === POCKET_CORE_BUILDING && cell.pocketCoreId !== undefined) ids.add(cell.pocketCoreId);
  }
  return ids;
}

export function inspectPocketSeal(state: GameState, cave = evaluateGameCave(state)) {
  const installed = installedPocketIds(state.caveGrid);
  const absorbed = state.pocketCores.filter((core) => installed.has(core.id));
  const retained = state.pocketCores.filter((core) => !installed.has(core.id));
  const slots = CORE_SLOTS.filter((slot) => !retained.some((core) => core.id === slot));
  const reason: 'realm' | 'cycle' | 'output' | 'capacity' | 'dao' | null = !pocketCoresUnlocked(state) ? 'realm' : !cave.hasFiveElementCycle ? 'cycle' :
    cave.totalQiPerSec < POCKET_MIN_QI_PER_SEC ? 'output' : slots.length === 0 ? 'capacity' : absorbed.length && !pocketUpgradeUnlocked(state) ? 'dao' : null;
  const yieldRate = leylineBonuses(state.leylineLevel).core;
  const generation = Math.min(Number.MAX_SAFE_INTEGER, 1 + highestPocketGeneration({ pocketCores: absorbed }));
  return {
    reason, slots, retained, absorbed,
    yield: {
      generation,
      qiPerSec: pocketYield(cave.totalQiPerSec, 'pocketQi', yieldRate),
      spiritPerSec: pocketYield(cave.totalSpiritPerSec, 'pocketSpirit', yieldRate),
      relicExpPerSec: pocketYield(cave.relicExpPerSec, 'pocketWarming', yieldRate),
    },
  };
}

/** 首次赠一次护阵；以后按原阵重建所需的灵石计，不能无成本连刷道韵。 */
export function preserveFormationCost(state: GameState) {
  if (!state.caveCare?.gentleSealUsed) return 0;
  let stones = 0;
  for (const cell of state.caveGrid.flat()) {
    if (!cell.buildingId || cell.buildingId === POCKET_CORE_BUILDING) continue;
    stones += caveBuildCost(state, cell.buildingId);
    for (let level = 1; level < (cell.level ?? 1); level++) {
      stones += caveUpgradeCost(state, cell.buildingId, level).stones;
    }
  }
  return stones;
}

export function sealPocketCosmos(state: GameState, slot?: number, gentle = false) {
  const seal = inspectPocketSeal(state);
  const id = slot ?? seal.absorbed[0]?.id ?? seal.slots[0];
  if (seal.reason || !seal.slots.includes(id)) return null;
  const cost = gentle ? preserveFormationCost(state) : 0;
  if (cost > state.spiritStones || (!gentle && state.caveGrid.some(row => row.some(cell => cell.farm?.keptSec !== undefined)))) return null;
  const core: PocketCore = { id, ...seal.yield };
  return {
    // 嵌入的旧核已参与合炼，原位留空；不能让阵盘再次引用被吸收的核。
    caveGrid: gentle ? state.caveGrid.map(line => line.map(cell => cell.buildingId === POCKET_CORE_BUILDING
      ? { row: cell.row, col: cell.col, buildingId: null } : cell)) : createEmptyCaveGrid(state.caveGrid.length),
    ...(gentle ? {
      caveCare: { ...caveCareOf(state), gentleSealUsed: true },
      spiritStones: state.spiritStones - cost,
    } : {}),
    pocketCores: [...seal.retained, core].sort((left, right) => left.id - right.id),
    core,
    daoEvidence: core.generation === 1 ? { ...state.daoEvidence, sealedCore: core.id } : state.daoEvidence,
  };
}

export function placePocketCore(state: GameState, id: number, row: number, col: number): CaveCellState[][] | null {
  if (!pocketCoresUnlocked(state) || !canPlaceFootprint(state.caveGrid, POCKET_CORE_BUILDING, { row, col }) ||
    !state.pocketCores.some((core) => core.id === id) || installedPocketIds(state.caveGrid).has(id)) return null;
  return replaceCell(state.caveGrid, { row, col, buildingId: POCKET_CORE_BUILDING, level: 1, pocketCoreId: id });
}

export function stowPocketCore(state: GameState, row: number, col: number): CaveCellState[][] | null {
  if (state.caveGrid[row]?.[col]?.buildingId !== POCKET_CORE_BUILDING) return null;
  return replaceCell(state.caveGrid, { row, col, buildingId: null });
}

function replaceCell(grid: CaveCellState[][], cell: CaveCellState) {
  return grid.map((row, index) => index === cell.row ? row.map((entry, col) => col === cell.col ? cell : entry) : row);
}
