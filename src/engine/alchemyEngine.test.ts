import { describe, expect, it } from 'vitest';
import { PILL_MAP } from '../data/pills';
import { useGameStore } from '../store/useGameStore';
import { alchemyPlan, advanceAlchemyBatch, canSuppress, furnaceDanger, startAlchemyBatch, SUPPRESSION_THRESHOLD } from './alchemyEngine';
import { createEmptyCaveGrid, evaluateCaveGrid } from './caveGrid';

describe('控火炼丹', () => {
  const recipe = PILL_MAP.qi_gathering_pill;
  const cave = evaluateCaveGrid(createEmptyCaveGrid());

  it('投料扣费一次，库存不足与废丹不会启动炼炉', () => {
    const herbs = { green_spirit_grass: 2 };
    expect(startAlchemyBatch(recipe, 'gentle', {}, 0, cave)).toBeNull();
    expect(startAlchemyBatch(PILL_MAP.waste_pill, 'gentle', herbs, 0, cave)).toBeNull();
    expect(startAlchemyBatch(recipe, 'gentle', herbs, 0, cave)?.herbs.green_spirit_grass).toBe(0);
    expect(herbs.green_spirit_grass).toBe(2);
  });

  it.each(['gentle', 'fierce', 'demonic'] as const)('%s 有可达黄金窗口，窗口外与神识不足时拒绝压炉', (mode) => {
    const batch = alchemyPlan(recipe, mode, 0, cave);
    const hot = { ...batch, elapsedSec: batch.durationSec * .65 };
    expect(furnaceDanger(hot)).toBeGreaterThanOrEqual(SUPPRESSION_THRESHOLD);
    expect(canSuppress(batch, 100)).toBe(false);
    expect(canSuppress(hot, 0)).toBe(false);
    expect(canSuppress(hot, 100)).toBe(true);
  });

  it('水克火更易炸炉，压炉结算后再次点击不能产丹', () => {
    const grid = createEmptyCaveGrid();
    grid[0][0].buildingId = 'spirit_spring';
    grid[0][1].buildingId = 'pill_furnace_node';
    const plan = alchemyPlan(recipe, 'fierce', 0, evaluateCaveGrid(grid));
    expect(plan.failChance).toBeGreaterThan(alchemyPlan(recipe, 'fierce', 0, cave).failChance);
    expect(advanceAlchemyBatch(plan, 10, () => 0).result).toEqual({ pillId: 'refined_waste_pill', count: 2 });

    const store = useGameStore;
    const previous = store.getState();
    try {
      store.setState({ spirit: 100, pills: {}, alchemy: { ...previous.alchemy, batch: null } });
      store.getState().suppressFurnaceWithSpirit();
      expect(store.getState().pills).toEqual({});
      store.setState({ alchemy: { ...previous.alchemy, batch: { ...plan, elapsedSec: plan.durationSec * .65 } } });
      store.getState().suppressFurnaceWithSpirit();
      store.getState().suppressFurnaceWithSpirit();
      expect(store.getState().pills).toEqual({ qi_gathering_pill_fine: 2 });
      expect(store.getState().spirit).toBe(80);
    } finally {
      store.setState(previous, true);
    }
  });
});
