import { RELIC_POOL_EXP_PER_SEC } from '../data/balance';
import { CAVE_BUILDING_MAP, ELEMENT_META, POCKET_CORE_BUILDING } from '../data/buildings';
import { getActiveSynergies } from '../data/codex';
import { DESTINY_MAP } from '../data/destinies';
import { lawRules } from './lawEngine';
import { activePracticeTrial, cycleBonus } from './trialEngine';
import type { CaveCellState, ElementType, GameState, PocketCore } from '../types/game';

export interface GridPosition {
  row: number;
  col: number;
}

export interface CellRelation {
  from: GridPosition;
  to: GridPosition;
  kind: 'generate' | 'counter' | 'resonate';
  delta: number;
}

export interface CellEvalResult extends GridPosition {
  generatesBonusCount: number;
  counteredCount: number;
  efficiencyMult: number;
  qiPerSec: number;
  spiritPerSec: number;
}

export interface CaveEvalSummary {
  cells: CellEvalResult[][];
  hasFiveElementCycle: boolean;
  cycle: GridPosition[];
  cycleMultiplier: number;
  relations: CellRelation[];
  totalQiPerSec: number;
  totalSpiritPerSec: number;
  furnaceQualityBonus: number;
  /** 水克火时催生的废丹与丹毒增益（邪修毒爆流钩子） */
  wastePillToxicityBonus: number;
  swordPoolCount: number;
  relicExpPerSec: number;
}

const DIRS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
] as const;

export const CYCLE_MULTIPLIER = 2.2;
const CYCLE_ORDER: readonly ElementType[] = ['water', 'wood', 'fire', 'earth', 'metal'];
const REVERSED_CYCLE: readonly ElementType[] = ['water', 'fire', 'metal', 'wood', 'earth'];

export interface CaveRules {
  boosted: boolean;
  reversed: boolean;
  cycleBonus: number;
  pocketCores?: readonly PocketCore[];
  counterResonance?: number;
}

export function generationOrder(reversed = false) {
  return reversed ? REVERSED_CYCLE : CYCLE_ORDER;
}

export function caveRules(state: GameState): CaveRules {
  return {
    boosted: hasElementBoost(state), reversed: !!activePracticeTrial(state)?.rules.reverseElements,
    cycleBonus: cycleBonus(state),
    pocketCores: state.pocketCores,
    counterResonance: lawRules(state).counterResonance,
  };
}

export function evaluateGameCave(state: GameState): CaveEvalSummary {
  return evaluateCaveGrid(state.caveGrid, caveRules(state));
}

export function elementGenerationBonus(boosted = false): number {
  return boosted ? 0.85 : 0.6;
}

export function hasElementBoost(state: Pick<GameState, 'activeDestinyId' | 'discoveredCodex'>): boolean {
  return Boolean(state.activeDestinyId && DESTINY_MAP[state.activeDestinyId]?.specialFlags?.caveElementBoost) ||
    getActiveSynergies(state.discoveredCodex).some((synergy) => synergy.elementBoost);
}

function elementAt(grid: CaveCellState[][], row: number, col: number): ElementType {
  return CAVE_BUILDING_MAP[grid[row]?.[col]?.buildingId ?? '']?.element ?? 'none';
}

export function createEmptyCaveGrid(size = 5): CaveCellState[][] {
  return Array.from({ length: size }, (_, row) =>
    Array.from({ length: size }, (_, col) => ({
      row,
      col,
      buildingId: null,
    })),
  );
}

export function findFiveElementCycle(grid: CaveCellState[][], order = CYCLE_ORDER): GridPosition[] {
  // 正交闭环只能有偶数格。五行顺序重复两轮才有最短的十格闭环。
  const maxLength = Math.floor(grid.flat().length / 10) * 10;
  const path: GridPosition[] = [];
  const used = new Set<CaveCellState>();
  const visit = (row: number, col: number): boolean => {
    const cell = grid[row][col];
    path.push({ row, col });
    used.add(cell);
    const start = path[0];
    if (path.length >= 10 && path.length % 10 === 0 &&
      Math.abs(row - start.row) + Math.abs(col - start.col) === 1) return true;
    const next = order[path.length % order.length];
    for (const [dr, dc] of DIRS) {
      const nr = row + dr;
      const nc = col + dc;
      const neighbor = grid[nr]?.[nc];
      if (path.length < maxLength && neighbor && !used.has(neighbor) &&
        elementAt(grid, nr, nc) === next && visit(nr, nc)) return true;
    }
    used.delete(cell);
    path.pop();
    return false;
  };

  for (const [row, cells] of grid.entries()) {
    for (const col of cells.keys()) {
      if (elementAt(grid, row, col) === 'water' && visit(row, col)) return path;
    }
  }
  return [];
}

export function evaluateCaveGrid(grid: CaveCellState[][], options: CaveRules | boolean = false): CaveEvalSummary {
  const rules = typeof options === 'boolean' ? { boosted: options, reversed: false, cycleBonus: 0 } : options;
  const cycle = findFiveElementCycle(grid, generationOrder(rules.reversed));
  const hasFiveElementCycle = cycle.length > 0;
  const cycleMultiplier = CYCLE_MULTIPLIER + rules.cycleBonus;
  const cycleMult = hasFiveElementCycle ? cycleMultiplier : 1;
  const genStep = elementGenerationBonus(rules.boosted);
  const counterStep = rules.counterResonance ?? -.35;
  const relations: CellRelation[] = [];

  let totalQiPerSec = 0;
  let totalSpiritPerSec = 0;
  let furnaceQualityBonus = 0;
  let wastePillToxicityBonus = 0;
  let swordPoolCount = 0;
  let pocketExp = 0;
  const coreAt = (cell: CaveCellState | undefined) => cell?.buildingId === POCKET_CORE_BUILDING
    ? rules.pocketCores?.find((core) => core.id === cell.pocketCoreId) : undefined;

  const cells: CellEvalResult[][] = grid.map((row, r) =>
    row.map((cell, c) => {
      const b = cell.buildingId ? CAVE_BUILDING_MAP[cell.buildingId] : null;
      const core = coreAt(cell);
      if (!b || (b.role === 'pocket' && !core)) {
        return {
          row: r,
          col: c,
          generatesBonusCount: 0,
          counteredCount: 0,
          efficiencyMult: 1,
          qiPerSec: 0,
          spiritPerSec: 0,
        };
      }

      let generatesBonusCount = 0;
      let counteredCount = 0;

      for (const [dr, dc] of DIRS) {
        const from = { row: r + dr, col: c + dc };
        const to = { row: r, col: c };
        const element = elementAt(grid, from.row, from.col);
        const neighbor = ELEMENT_META[element];
        const sharesPocket = (core && element !== 'none') || (b.element !== 'none' && coreAt(grid[from.row]?.[from.col]));
        if (sharesPocket || (rules.reversed ? neighbor.counters : neighbor.generates) === b.element) {
          generatesBonusCount += 1;
          relations.push({ from, to, kind: 'generate', delta: genStep });
        }
        if ((rules.reversed ? neighbor.generates : neighbor.counters) === b.element) {
          counteredCount += 1;
          relations.push({ from, to, kind: counterStep > 0 ? 'resonate' : 'counter', delta: counterStep });
        }
      }

      const rawMult = Math.max(0.25, 1 + generatesBonusCount * genStep + counteredCount * counterStep);
      const efficiencyMult = rawMult * cycleMult;
      const qiPerSec = (core?.qiPerSec ?? b.baseQiPerSec) * efficiencyMult;
      const spiritPerSec = (core?.spiritPerSec ?? b.baseSpiritPerSec) * efficiencyMult;

      totalQiPerSec += qiPerSec;
      totalSpiritPerSec += spiritPerSec;

      if (b.role === 'furnace') {
        furnaceQualityBonus += 0.08 * efficiencyMult;
        if (counteredCount > 0) {
          // 相克丹台易炸炉并淬炼高纯丹毒。
          wastePillToxicityBonus += 0.45 * counteredCount;
        }
      }
      if (b.role === 'pool') {
        swordPoolCount += 1;
      }
      if (core) pocketExp += core.relicExpPerSec * efficiencyMult;

      return {
        row: r,
        col: c,
        generatesBonusCount,
        counteredCount,
        efficiencyMult,
        qiPerSec,
        spiritPerSec,
      };
    }),
  );

  return {
    cells,
    hasFiveElementCycle,
    cycle,
    cycleMultiplier,
    relations,
    totalQiPerSec,
    totalSpiritPerSec,
    furnaceQualityBonus,
    wastePillToxicityBonus,
    swordPoolCount,
    relicExpPerSec: swordPoolCount * RELIC_POOL_EXP_PER_SEC + pocketExp,
  };
}
