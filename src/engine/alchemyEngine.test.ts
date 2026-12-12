import { describe, expect, it } from 'vitest';
import { PILL_MAP } from '../data/pills';
import { REALMS } from '../data/realms';
import { useGameStore } from '../store/useGameStore';
import { alchemyPlan, advanceAlchemyBatch, canSuppress, evaluatePillConsume, furnaceDanger, startAlchemyBatch, SUPPRESSION_THRESHOLD } from './alchemyEngine';
import { createEmptyCaveGrid, evaluateCaveGrid } from './caveGrid';
import { retreatQiAllowance } from './progressionEngine';
import { createInitialState } from './saveEngine';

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

  it('各品阶灵气丹按境界比例递增且共享本境加速上限', () => {
    const base = {
      ...createInitialState(),
      realmIndex: 4,
      pills: {
        qi_gathering_pill: 10,
        star_breakthrough_pill: 2,
        qi_gathering_pill_fine: 2,
        qi_gathering_pill_celestial: 1,
      },
      combinedFinePills: { qi_gathering_pill_fine: 1 },
    };
    const q = REALMS[4].breakthroughReq.qi;
    const plain = evaluatePillConsume(base, 'qi_gathering_pill', 1)!;
    const star = evaluatePillConsume(base, 'star_breakthrough_pill', 1)!;
    const combinedFine = evaluatePillConsume(base, 'qi_gathering_pill_fine', 1)!;
    const manualFine = evaluatePillConsume({ ...base, combinedFinePills: {} }, 'qi_gathering_pill_fine', 1)!;
    const celestial = evaluatePillConsume(base, 'qi_gathering_pill_celestial', 1)!;

    expect(plain.scaledBonus).toBeCloseTo(q * 0.0004, 4);
    expect(star.scaledBonus).toBeCloseTo(q * 0.002, 4);
    expect(combinedFine.scaledBonus).toBeCloseTo(q * 0.005, 4);
    expect(manualFine.scaledBonus).toBeCloseTo(q * 0.015, 4);
    expect(celestial.scaledBonus).toBeCloseTo(q * 0.022, 4);
    // 十丹合一仍严格优于生吞 10 枚普通聚气丹的境界比例
    expect(combinedFine.scaledBonus).toBeGreaterThan(plain.scaledBonus * 10);

    const capped = evaluatePillConsume({ ...base, retreatBonusQi: retreatQiAllowance(base) }, 'qi_gathering_pill_celestial', 1)!;
    expect(capped.scaledBonus).toBe(0);
    expect(capped.totalQi).toBeCloseTo(1800 * 1.6, 4);
  });
});

it('十分钟文火按实际炉次消耗，续炉、最后一炉与行囊速率一致', async () => {
  const { advanceFurnace, furnaceStock, warmSeconds } = await import('./alchemyEngine');
  const { specialtyInventory } = await import('./specialtyInventory');
  const { computeDerivedStats } = await import('./modifierEngine');
  const state = { ...createInitialState(), realmIndex: 4, unlockedSystems: [...REALMS[4].unlocksSystems], herbs: { green_spirit_grass: 12 } };
  const cave = evaluateCaveGrid(state.caveGrid);
  const stats = computeDerivedStats(state, cave);
  const conditions = { enabled: true, autoGuard: false, seconds: 600, spiritRate: 0, spiritReference: 30, quality: 0, cave };
  const result = advanceFurnace(state, conditions, () => .99);
  expect(warmSeconds()).toBe(105);
  expect(warmSeconds(2)).toBe(95);
  expect(result.produced.map(({ count }) => count)).toEqual([1, 1, 1, 1, 1]);
  expect(result.state.alchemy.batch?.elapsedSec).toBe(75);
  expect(furnaceStock(PILL_MAP.qi_gathering_pill, result.state.herbs).batches).toBe(0);
  const rate = (s: typeof state | ReturnType<typeof createInitialState>) => specialtyInventory(s, stats, cave).find(item => item.name === '丹药')!.rate;
  expect(rate(state) * 60).toBeCloseTo(.6, 1);
  expect(rate({ ...state, ...result.state })).toBe(0);
});
