import { CAVE_BUILDING_MAP, ELEMENT_META } from '../data/buildings';
import type { CaveCellState, ElementType } from '../types/game';

export interface CellEvalResult {
  row: number;
  col: number;
  generatesBonusCount: number;
  counteredCount: number;
  efficiencyMult: number;
  qiPerSec: number;
  spiritPerSec: number;
}

export interface CaveEvalSummary {
  cells: CellEvalResult[][];
  hasFiveElementCycle: boolean;
  totalQiPerSec: number;
  totalSpiritPerSec: number;
  furnaceQualityBonus: number;
  /** 水克火时催生的废丹与丹毒增益（邪修毒爆流钩子） */
  wastePillToxicityBonus: number;
  swordPoolCount: number;
}

const DIRS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
] as const;

const CYCLE_ORDER: ElementType[] = ['water', 'wood', 'fire', 'earth', 'metal'];

export function createEmptyCaveGrid(size = 5): CaveCellState[][] {
  return Array.from({ length: size }, (_, row) =>
    Array.from({ length: size }, (_, col) => ({
      row,
      col,
      buildingId: null,
    })),
  );
}

/**
 * 检测 5×5 洞府中是否存在相连的 水→木→火→土→金→水 五行大周天闭环
 */
function detectFiveElementCycle(grid: CaveCellState[][]): boolean {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;

  const getElem = (r: number, c: number): ElementType => {
    const id = grid[r]?.[c]?.buildingId;
    return id ? (CAVE_BUILDING_MAP[id]?.element ?? 'none') : 'none';
  };

  const dfs = (r: number, c: number, stepIdx: number, startR: number, startC: number): boolean => {
    if (stepIdx === CYCLE_ORDER.length - 1) {
      // 最后一个节点为 metal，需要相邻回到起点 water
      return DIRS.some(([dr, dc]) => r + dr === startR && c + dc === startC);
    }
    const targetElem = CYCLE_ORDER[stepIdx + 1];
    for (const [dr, dc] of DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && getElem(nr, nc) === targetElem) {
        if (dfs(nr, nc, stepIdx + 1, startR, startC)) return true;
      }
    }
    return false;
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (getElem(r, c) === 'water') {
        if (dfs(r, c, 0, r, c)) return true;
      }
    }
  }
  return false;
}

export function evaluateCaveGrid(grid: CaveCellState[][], extraElementBoost = false): CaveEvalSummary {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const hasFiveElementCycle = detectFiveElementCycle(grid);
  const cycleMult = hasFiveElementCycle ? 2.2 : 1;
  const genStep = extraElementBoost ? 0.85 : 0.6;

  let totalQiPerSec = 0;
  let totalSpiritPerSec = 0;
  let furnaceQualityBonus = 0;
  let wastePillToxicityBonus = 0;
  let swordPoolCount = 0;

  const cells: CellEvalResult[][] = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => {
      const cell = grid[r][c];
      const b = cell.buildingId ? CAVE_BUILDING_MAP[cell.buildingId] : null;
      if (!b) {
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
        const nbId = grid[r + dr]?.[c + dc]?.buildingId;
        if (!nbId) continue;
        const nb = CAVE_BUILDING_MAP[nbId];
        if (!nb) continue;
        if (ELEMENT_META[nb.element].generates === b.element) {
          generatesBonusCount += 1;
        }
        if (ELEMENT_META[nb.element].counters === b.element) {
          counteredCount += 1;
        }
      }

      const rawMult = Math.max(0.25, 1 + generatesBonusCount * genStep - counteredCount * 0.35);
      const efficiencyMult = rawMult * cycleMult;
      const qiPerSec = b.baseQiPerSec * efficiencyMult;
      const spiritPerSec = b.baseSpiritPerSec * efficiencyMult;

      totalQiPerSec += qiPerSec;
      totalSpiritPerSec += spiritPerSec;

      if (b.role === 'furnace') {
        furnaceQualityBonus += 0.08 * efficiencyMult;
        if (counteredCount > 0) {
          // 故意水克火：猛产废丹与高纯丹毒！
          wastePillToxicityBonus += 0.45 * counteredCount;
        }
      }
      if (b.role === 'pool') {
        swordPoolCount += 1;
      }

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
    totalQiPerSec,
    totalSpiritPerSec,
    furnaceQualityBonus,
    wastePillToxicityBonus,
    swordPoolCount,
  };
}
