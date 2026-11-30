import { describe, expect, it } from 'vitest';
import { CAVE_BUILDING_MAP, ELEMENT_META } from '../data/buildings';
import { createEmptyCaveGrid, evaluateCaveGrid } from './caveGrid';

const LOOP = [
  [0, 0, 'spirit_spring'], [0, 1, 'herb_plot'], [0, 2, 'pill_furnace_node'], [0, 3, 'meditation_mat'],
  [1, 3, 'sword_pool'], [2, 3, 'spirit_spring'], [2, 2, 'herb_plot'], [2, 1, 'pill_furnace_node'],
  [2, 0, 'meditation_mat'], [1, 0, 'sword_pool'],
] as const;

describe('五行棋盘', () => {
  it('结算正交相生、相克和丹台废丹增益', () => {
    const grid = createEmptyCaveGrid();
    grid[1][1].buildingId = 'pill_furnace_node';
    grid[1][0].buildingId = 'herb_plot';
    grid[1][2].buildingId = 'spirit_spring';
    grid[0][0].buildingId = 'spirit_spring'; // 斜角不生克
    const result = evaluateCaveGrid(grid);
    expect(result.cells[1][1]).toMatchObject({ generatesBonusCount: 1, counteredCount: 1, efficiencyMult: 1.25 });
    expect(result.wastePillToxicityBonus).toBeGreaterThan(0);
    expect(result.relations.filter((r) => r.to.row === 1 && r.to.col === 1).map((r) => r.delta)).toEqual([0.6, -0.35]);
    expect(evaluateCaveGrid(grid, true).cells[1][1].efficiencyMult).toBe(1.5);
  });

  it('仅对真实的正交相生闭环生效，返回绘制流光的格子顺序', () => {
    const grid = createEmptyCaveGrid();
    for (const [row, col, id] of LOOP) grid[row][col].buildingId = id;
    const result = evaluateCaveGrid(grid);
    expect(result.hasFiveElementCycle).toBe(true);
    expect(result.cycle).toHaveLength(10);
    result.cycle.forEach((from, index, cycle) => {
      const to = cycle[(index + 1) % cycle.length];
      expect(Math.abs(from.row - to.row) + Math.abs(from.col - to.col)).toBe(1);
      const fromElement = CAVE_BUILDING_MAP[grid[from.row][from.col].buildingId!].element;
      const toElement = CAVE_BUILDING_MAP[grid[to.row][to.col].buildingId!].element;
      expect(ELEMENT_META[fromElement].generates).toBe(toElement);
    });
    expect(result.cells[0][1].efficiencyMult).toBeCloseTo((1 + 0.6) * 2.2);
    grid[1][0].buildingId = null;
    expect(evaluateCaveGrid(grid).hasFiveElementCycle).toBe(false);
  });
});
