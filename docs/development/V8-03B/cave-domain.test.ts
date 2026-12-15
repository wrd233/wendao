import { describe, expect, it } from 'vitest';
import { HERB_MAP } from '../../../src/data/herbs';
import { REALMS } from '../../../src/data/realms';
import { daoPaths } from '../../../src/engine/attentionEngine';
import { buildCaveCell } from '../../../src/engine/caveBlueprint';
import { moveCaveFootprint, planCaveMove, reverseCaveMove } from '../../../src/engine/caveFootprint';
import { createEmptyCaveGrid, evaluateGameCave } from '../../../src/engine/caveGrid';
import {
  advanceGarden, agedHerbYield, caveCareOf, herbRings, tendCave,
} from '../../../src/engine/farmEngine';
import { calculateOfflineProgress, offlineEfficiencyCap } from '../../../src/engine/offlineEngine';
import { inspectPocketSeal, placePocketCore, preserveFormationCost, sealPocketCosmos } from '../../../src/engine/pocketCosmosEngine';
import { createInitialState, parseSave, serializeSave } from '../../../src/engine/saveEngine';
import { CAVE_LOOP } from '../../../src/test/lifeSimulation';
import type { GameState } from '../../../src/types/game';

const now = 1_790_000_000_000;
const grass = HERB_MAP.green_spirit_grass;
const field = { row: 0, col: 1 };
function garden(size = 5): GameState {
  const state = { ...createInitialState(now, () => .5), realmIndex: 8, unlockedSystems: REALMS[8].unlocksSystems,
    caveGrid: createEmptyCaveGrid(size), caveLeylines: [] };
  for (const [row, col, id] of CAVE_LOOP) state.caveGrid[row][col] = { ...buildCaveCell(row, col, id, now), level: 3 };
  return state;
}

describe('五方洞府 · 随盆而行', () => {
  it.each([5, 6])('%d 方阵盘：换位打断周天，撤回只动位置，不吃掉新长的年轮', size => {
    const state = garden(size);
    const grid = tendCave(state, { type: 'keep', ...field })!.caveGrid!;
    const corner = { row: size - 1, col: size - 1 };
    const move = planCaveMove(grid, field, corner)!;
    const after = moveCaveFootprint(grid, move.from, move.to)!;
    expect(evaluateGameCave(state).hasFiveElementCycle).toBe(true);
    expect(evaluateGameCave({ ...state, caveGrid: after }).hasFiveElementCycle).toBe(false);
    const planted = after[corner.row][corner.col];
    planted.farm = advanceGarden(planted.farm!, grass, 120, 2, true).farm;
    const undo = reverseCaveMove(after, move)!;
    const back = moveCaveFootprint(after, undo.from, undo.to)!;
    expect(back[0][1]).toMatchObject({ level: 3, farm: { keptSec: 120, progressSec: 240 } });
    expect(evaluateGameCave({ ...state, caveGrid: back }).totalQiPerSec).toEqual(evaluateGameCave(state).totalQiPerSec);
    expect(reverseCaveMove(back, move)).toBeNull();
    expect(grid[0][1].farm).toMatchObject({ keptSec: 0, progressSec: 0 });
  });

  it('交换时保留双方等级，改建后旧撤回失效，越界不出方案', () => {
    const grid = garden().caveGrid;
    const adjacent = { row: 0, col: 0 };
    const move = planCaveMove(grid, field, adjacent)!;
    const after = moveCaveFootprint(grid, move.from, move.to)!;
    expect(after[0][0]).toMatchObject({ buildingId: 'herb_plot', level: 3 });
    expect(after[0][1]).toMatchObject({ buildingId: 'spirit_spring', level: 3 });
    const undo = reverseCaveMove(after, move)!;
    expect(moveCaveFootprint(after, undo.from, undo.to)).toEqual(grid);
    after[0][1].level = 4;
    expect(reverseCaveMove(after, move)).toBeNull();
    expect(planCaveMove(grid, field, { row: -1, col: 0 })).toBeNull();
  });

  it('自动归仓在成熟边界收一茬，分拍与整段同余；手采不欠收、珍株绝不混入', () => {
    const state = garden();
    const plot = state.caveGrid[0][1].farm!;
    expect(caveCareOf(state).autoGather).toBe(true);
    const whole = advanceGarden(plot, grass, 600, 1, true);
    let farm = plot;
    let total = 0;
    for (let i = 0; i < 6000; i++) {
      const next = advanceGarden(farm, grass, .1, 1, true);
      total += next.harvests;
      farm = next.farm;
    }
    expect(whole.harvests).toBe(2);
    expect({ farm, harvests: total }).toEqual(whole);
    const held = advanceGarden(plot, grass, 2400, 1, false);
    expect(held).toMatchObject({ harvests: 0, farm: { progressSec: grass.growthSec } });
    const hand = { ...state, ...tendCave(state, { type: 'auto' }) };
    hand.caveGrid[0][1].farm = held.farm;
    hand.caveGrid[2][2].farm = { ...held.farm, keptSec: 60_000 };
    const picked = { ...hand, ...tendCave(hand, { type: 'gather' }, 0, () => 1) };
    expect(picked.herbs[grass.id]).toBe((state.herbs[grass.id] ?? 0) + 1);
    expect(picked.caveGrid[2][2].farm).toEqual(hand.caveGrid[2][2].farm);
    expect(tendCave(picked, { type: 'gather' }, 0)).toBeNull();
    expect(advanceGarden(held.farm, grass, 1, 1, true)).toMatchObject({ harvests: 1, farm: { progressSec: 1 } });
  });

  it('筑基亲采真实异变也点亮丹道实证，普通收成和采珍赠药不冒充异变', () => {
    const state = { ...garden(), realmIndex: 3, unlockedSystems: REALMS[3].unlocksSystems };
    const hand = { ...state, ...tendCave(state, { type: 'auto' }) };
    hand.caveGrid[0][1].farm!.progressSec = grass.growthSec;
    const normal = { ...hand, ...tendCave(hand, { type: 'gather' }, 0, () => .99) };
    const rare = { ...hand, ...tendCave(hand, { type: 'gather' }, 0, () => 0) };
    expect(normal.farmMutationRecords).toEqual([]);
    expect(rare.farmMutationRecords).toEqual(['jade_dew_orchid']);
    expect(daoPaths(rare)?.seals.find(s => s.id === 'alchemy')?.progress).toBe(1);
    expect(daoPaths(normal)?.seals.find(s => s.id === 'alchemy')?.progress).toBe(0);
    hand.caveGrid[0][1].farm!.keptSec = 60_000;
    const aged = { ...hand, ...tendCave(hand, { type: 'pluck', ...field }) };
    expect(aged.farmMutationRecords).toEqual([]);
  });

  it('仅留两株，含零岁标记可往返；灌溉倍率不增龄，解除不补收', () => {
    const state = garden();
    state.caveGrid[4][0] = buildCaveCell(4, 0, 'herb_plot', now);
    const first = { ...state, ...tendCave(state, { type: 'keep', ...field }) };
    const second = { ...first, ...tendCave(first, { type: 'keep', row: 2, col: 2 }) };
    expect(tendCave(second, { type: 'keep', row: 4, col: 0 })).toBeNull();
    const loaded = parseSave(serializeSave(second, now), now)!;
    const held = advanceGarden(loaded.caveGrid[0][1].farm!, grass, 59_999, 100, true);
    expect(held).toMatchObject({ harvests: 0, farm: { keptSec: 59_999, progressSec: 300 } });
    expect(agedHerbYield(held.farm)).toBeNull();
    loaded.caveGrid[0][1].farm = held.farm;
    const released = tendCave(loaded, { type: 'keep', ...field })!.caveGrid!;
    expect(released[0][1].farm).not.toHaveProperty('keptSec');
    expect(advanceGarden(released[0][1].farm!, grass, 10, 1, true)).toMatchObject({ harvests: 1, farm: { progressSec: 10 } });
  });

  it('超过闭关满效上限也长真实年轮，不再增加田间收成或触发额外变异', () => {
    const s = garden();
    const state = { ...s, ...tendCave(s, { type: 'keep', ...field }) };
    const cap = offlineEfficiencyCap(state);
    const stop = calculateOfflineProgress(state, cap, () => .99);
    const longer = calculateOfflineProgress(state, cap + 6000, () => .99);
    expect(longer.summary.overflowSec).toBe(6000);
    expect(longer.nextState.caveGrid![0][1].farm?.keptSec).toBeCloseTo(cap + 6000, 6);
    expect(longer.nextState.caveGrid![2][2].farm).toEqual(stop.nextState.caveGrid![2][2].farm);
    expect(longer.summary.herbsHarvested).toEqual(stop.summary.herbsHarvested);
    expect(longer.summary.mutatedHerbs).toEqual(stop.summary.mutatedHerbs);
  });

  it.each([[60_000, '百年', 1], [600_000, '千年', 2]] as const)('留养满 %i 秒：%s 药韵只能手采一次，根继续留养', (age, tier, count) => {
    const state = garden();
    const plot = state.caveGrid[0][1];
    const held = advanceGarden({ ...plot.farm!, keptSec: 0 }, grass, age, 2, true);
    expect(held.harvests).toBe(0);
    expect(herbRings(held.farm.keptSec!).tier).toBe(tier);
    plot.farm = held.farm;
    const harvest = { ...state, ...tendCave(state, { type: 'pluck', ...field }) };
    expect(harvest.herbs.jade_dew_orchid).toBe((state.herbs.jade_dew_orchid ?? 0) + count);
    expect(harvest.herbs.green_spirit_grass).toBe((state.herbs.green_spirit_grass ?? 0) + 1);
    expect(harvest.discoveredCodex).toContain(HERB_MAP.jade_dew_orchid.codexId);
    expect(harvest.caveGrid[0][1].farm).toMatchObject({ progressSec: 0, keptSec: 0 });
    expect(tendCave(harvest, { type: 'pluck', ...field })).toBeNull();
  });

  it('陈设随档，两件封顶；收起重放不占格，不增产', () => {
    const state = garden();
    const pine = { ...state, ...tendCave(state, { type: 'decor', id: 'pine' }) };
    const tea = { ...pine, ...tendCave(pine, { type: 'decor', id: 'tea' }) };
    expect(tendCave(tea, { type: 'decor', id: 'sword' })).toBeNull();
    expect(parseSave(serializeSave(tea, now), now)!.caveCare?.decor).toEqual(['pine', 'tea']);
    expect(tendCave(tea, { type: 'decor', id: 'pine' })!.caveCare?.decor).toEqual(['tea']);
    expect(tea.caveGrid).toBe(state.caveGrid);
    expect(evaluateGameCave(tea)).toEqual(evaluateGameCave(state));
  });

  it('温和封装不动原田，不破境界门槛；升代吸收旧核并付护阵费，不会白刷', () => {
    const state = garden();
    const kept = { ...state, ...tendCave(state, { type: 'keep', ...field }) };
    expect(inspectPocketSeal(kept).reason).toBeNull();
    expect(sealPocketCosmos(kept)).toBeNull();
    expect(sealPocketCosmos({ ...kept, realmIndex: 7 }, undefined, true)).toBeNull();
    const seal = sealPocketCosmos(kept, undefined, true)!;
    expect(seal.caveGrid).toEqual(kept.caveGrid);
    expect(seal.caveCare?.gentleSealUsed).toBe(true);
    expect(seal.spiritStones).toBe(kept.spiritStones);
    const once = { ...kept, ...seal };
    const next = { ...once, caveGrid: placePocketCore(once, seal.core.id, 1, 1)!, daoTiers: { cave_world: 3 } };
    const cost = preserveFormationCost(next);
    expect(cost).toBeGreaterThan(0);
    expect(sealPocketCosmos({ ...next, spiritStones: cost - 1 }, undefined, true)).toBeNull();
    const nested = sealPocketCosmos({ ...next, spiritStones: cost }, undefined, true)!;
    expect(nested.spiritStones).toBe(0);
    expect(nested.core.generation).toBe(2);
    expect(nested.pocketCores).toHaveLength(1);
    expect(nested.caveGrid[1][1].buildingId).toBeNull();
    expect(nested.caveGrid[0][1]).toEqual(kept.caveGrid[0][1]);
  });
});
