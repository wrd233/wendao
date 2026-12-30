import { CAVE_BUILDING_MAP, POCKET_CORE_BUILDING } from '../data/buildings';
import { HERB_MAP } from '../data/herbs';
import type { CaveCellState, GameState } from '../types/game';
import { buildCaveCell } from './caveBlueprint';
import { cavePositionKey, footprintAt, withPlacement } from './caveFootprint';
import {
  caveBuildCost, caveRules, createEmptyCaveGrid, evaluateCaveGrid, generationOrder,
  type CaveEvalSummary, type CaveRules, type GridPosition,
} from './caveGrid';

export function caveBestPlacements(grid: CaveCellState[][], buildingId: string, rules: CaveRules, limit = 3) {
  const baseline = evaluateCaveGrid(grid, rules);
  const active = new Set(baseline.formations.map(({ id }) => id));
  return grid.flat().flatMap((cell) => {
    const placed = withPlacement(grid, buildCaveCell(cell.row, cell.col, buildingId, 0));
    if (!placed) return [];
    const result = evaluateCaveGrid(placed, rules);
    const formations = result.formations.filter(({ id }) => !active.has(id)).map(({ id }) => id);
    return [{ row: cell.row, col: cell.col, formations,
      qiDelta: result.totalQiPerSec - baseline.totalQiPerSec,
      spiritDelta: result.totalSpiritPerSec - baseline.totalSpiritPerSec,
      warmthDelta: result.relicExpPerSec - baseline.relicExpPerSec }];
  }).sort((a, b) => b.formations.length - a.formations.length || b.qiDelta - a.qiDelta ||
    b.warmthDelta - a.warmthDelta || b.spiritDelta - a.spiritDelta).slice(0, limit);
}

export const CAVE_TEMPLATES = {
  herbs: { name: '灵草丹房阵', purpose: '双灵田共承灵泉与丹台，适合收草炼丹。' },
  qi: { name: '聚灵冲境阵', purpose: '外圈接五行大周天，中枢引灵助冲境。' },
  swords: { name: '两仪剑气阵', purpose: '双剑翼共鸣，温养器灵以备塔战。' },
} as const;

export type CaveTemplateId = keyof typeof CAVE_TEMPLATES;

interface TemplateSlot extends GridPosition {
  choices: string[];
}

function templateSlots(id: CaveTemplateId, size: number, reversed: boolean): TemplateSlot[] {
  const slot = (row: number, col: number, ...choices: string[]) => ({ row, col, choices });
  const mid = Math.floor((size - 1) / 2);
  if (id === 'herbs') return [
    slot(mid - 1, mid - 1, 'taiyin_pool', 'spirit_spring'), slot(mid - 1, mid, 'herb_plot'),
    slot(mid, mid - 1, 'herb_plot'), slot(mid, mid, 'bagua_furnace', 'pill_furnace_node'),
  ];
  if (id === 'swords') return [
    slot(mid, mid, 'thunder_hall', 'thunder_pavilion', 'spirit_spring'),
    slot(mid, mid - 1, 'sword_corridor', 'sword_tomb', 'wind_bell_pavilion', 'sword_pool'),
    slot(mid, mid + 1, 'sword_corridor', 'sword_tomb', 'wind_bell_pavilion', 'sword_pool'),
    slot(mid - 1, mid, 'jade_temper_pool'),
  ];

  const byElement = {
    water: 'spirit_spring', wood: 'herb_plot', fire: 'pill_furnace_node', earth: 'meditation_mat', metal: 'sword_pool', none: '',
  };
  const order = generationOrder(reversed);
  const edge = size - 1;
  const ring = [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [1, 4], [1, 3], [1, 2], [1, 1], [1, 0]];
  return [...ring.map(([row, col], index) => slot(row, col + edge - 4, byElement[order[index % order.length]])),
    slot(2, mid, 'aura_monolith', 'spirit_spring')];
}

function slotPosition(slot: TemplateSlot, buildingId: string, id: CaveTemplateId, mid: number) {
  const { row, col } = slot;
  return { row, col: id === 'swords' && col === mid - 1 ? col - ((CAVE_BUILDING_MAP[buildingId].footprint?.cols ?? 1) - 1) : col };
}

export function planCaveTemplate(state: GameState, id: CaveTemplateId, now = state.lastSavedAt) {
  const current = state.caveGrid;
  const size = current.length;
  const mid = Math.floor((size - 1) / 2);
  const rules = caveRules(state);
  const slots = templateSlots(id, size, rules.reversed);
  const spare = current.flat().filter(({ buildingId }) => buildingId !== null);
  const recommended = new Map<string, string>();
  const unfilled: TemplateSlot[] = [];
  let grid = createEmptyCaveGrid(size);

  // Cores are independent of the templates and keep their installed anchor.
  for (const cell of spare.filter(({ buildingId }) => buildingId === POCKET_CORE_BUILDING)) {
    grid = withPlacement(grid, cell)!;
    spare.splice(spare.indexOf(cell), 1);
  }
  for (const slot of slots) {
    let placed = false;
    for (const buildingId of slot.choices) {
      const pos = slotPosition(slot, buildingId, id, mid);
      const owned = spare.filter((cell) => cell.buildingId === buildingId)
        .sort((a, b) => (b.level ?? 1) - (a.level ?? 1) || Number(cavePositionKey(b) === cavePositionKey(pos)) -
          Number(cavePositionKey(a) === cavePositionKey(pos)))[0];
      if (!owned) continue;
      const next = withPlacement(grid, { ...owned, ...pos });
      if (!next) continue;
      grid = next;
      recommended.set(cavePositionKey(pos), buildingId);
      spare.splice(spare.indexOf(owned), 1);
      placed = true;
      break;
    }
    if (!placed) unfilled.push(slot);
  }

  // Try to keep missing template slots free while returning all unused buildings to the board.
  const pendingSpots = new Set(unfilled.map(cavePositionKey));
  spare.sort((a, b) => footprintAt(b.buildingId!, b).length - footprintAt(a.buildingId!, a).length);
  for (const cell of spare) {
    const positions = [cell, ...grid.flat()];
    const fitsOutsideTemplate = (pos: GridPosition) => footprintAt(cell.buildingId!, pos)
      .every((part) => !pendingSpots.has(cavePositionKey(part)));
    const preferred = positions.filter(fitsOutsideTemplate);
    const remaining = positions.filter((pos) => !fitsOutsideTemplate(pos));
    let next = null;
    for (const pos of [...preferred, ...remaining]) {
      next = withPlacement(grid, { ...cell, row: pos.row, col: pos.col });
      if (next) break;
    }
    if (!next) {
      grid = current;
      recommended.clear();
      unfilled.splice(0, unfilled.length, ...slots.filter((slot) => !slot.choices.some((buildingId) => {
        const pos = slotPosition(slot, buildingId, id, mid);
        if (current[pos.row][pos.col].buildingId !== buildingId) return false;
        recommended.set(cavePositionKey(pos), buildingId);
        return true;
      })));
      break;
    }
    grid = next;
  }

  let withNew = grid;
  const missing = unfilled.map((slot) => {
    const buildingId = slot.choices[slot.choices.length - 1];
    const pos = slotPosition(slot, buildingId, id, mid);
    const price = caveBuildCost(state, buildingId);
    // The core template can be supplemented with basic buildings. Optional upgrades come from inventory.
    const next = !CAVE_BUILDING_MAP[buildingId].blueprint &&
      withPlacement(withNew, buildCaveCell(pos.row, pos.col, buildingId, now));
    if (next) withNew = next;
    return { buildingId, ...pos, price, canAdd: !!next };
  }).filter(({ buildingId }) => !CAVE_BUILDING_MAP[buildingId].blueprint);
  const baseline = evaluateCaveGrid(current, rules);
  return {
    grid, withNew, recommended, missing,
    cost: missing.reduce((total, entry) => total + (entry.canAdd ? entry.price : 0), 0),
    changed: grid.some((row, r) => row.some((cell, c) => {
      const before = current[r][c];
      return cell.buildingId !== before.buildingId || cell.level !== before.level || cell.farm !== before.farm;
    })),
    gain: caveTemplateYield(grid, evaluateCaveGrid(grid, rules), baseline, current),
    builtGain: caveTemplateYield(withNew, evaluateCaveGrid(withNew, rules), baseline, current),
  };
}

function caveTemplateYield(grid: CaveCellState[][], result: CaveEvalSummary, baseline: CaveEvalSummary, current: CaveCellState[][]) {
  const cropRate = (layout: CaveCellState[][], summary: CaveEvalSummary) => layout.flat().reduce((total, cell) => {
    const herb = cell.farm?.herbId && HERB_MAP[cell.farm.herbId];
    return herb ? total + summary.cells[cell.row][cell.col].efficiencyMult / herb.growthSec : total;
  }, 0);
  return {
    qi: result.totalQiPerSec - baseline.totalQiPerSec,
    herbs: (cropRate(grid, result) - cropRate(current, baseline)) * 60,
    furnace: result.doublePillChance - baseline.doublePillChance,
    warmth: result.relicExpPerSec - baseline.relicExpPerSec,
    formations: result.formations.map(({ id }) => id),
  };
}
