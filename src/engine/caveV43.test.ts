import { afterEach, describe, expect, it } from 'vitest';
import { BAZAAR_PRODUCT_MAP } from '../data/bazaar';
import { buildingTier, buildingUpgradeCost, CAVE_BUILDINGS } from '../data/buildings';
import { CAVE_FORMATIONS } from '../data/formations';
import { PILL_MAP } from '../data/pills';
import { GOLDEN_CORE_REALM_INDEX, REALMS } from '../data/realms';
import { useGameStore } from '../store/useGameStore';
import { CAVE_LOOP } from '../test/lifeSimulation';
import type { PocketCore } from '../types/game';
import { alchemyPlan, resolveAlchemyBatch } from './alchemyEngine';
import { computeSixAttributes } from './attributeEngine';
import { makeBazaarSlot } from './bazaarEngine';
import { buildCaveCell } from './caveBlueprint';
import { createEmptyCaveGrid, evaluateCaveGrid, evaluateGameCave } from './caveGrid';
import { meridianOverclockCost } from './meridianEngine';
import { computeDerivedStats } from './modifierEngine';
import { calculateOfflineProgress } from './offlineEngine';
import { createInitialState, parseSave, SCHEMA_VERSION, serializeSave } from './saveEngine';

const core: PocketCore = { id: 1, generation: 2, qiPerSec: 30, spiritPerSec: 2, relicExpPerSec: 1 };
const get = useGameStore.getState;
const set = useGameStore.setState;
const realm = GOLDEN_CORE_REALM_INDEX;
const ready = () => ({
  ...createInitialState(1000), realmIndex: realm, unlockedSystems: REALMS[realm].unlocksSystems,
  qi: 10_000, spirit: 250, spiritStones: 2_000,
});

afterEach(() => set(useGameStore.getInitialState(), true));

describe('V4.3 洞府与经脉', () => {
  it('同时识别七阵，双属奇观和洞天核可接续周天，九宫只放大阵内六维', () => {
    const state = ready();
    const grid = state.caveGrid;
    const extras = [
      [0, 2, 'bagua_furnace'], [0, 3, 'pocket_core'], [0, 4, 'meditation_mat'],
      [1, 1, 'aura_monolith'], [1, 2, 'taiyin_pool'], [2, 4, 'sword_tomb'],
      [3, 1, 'taiyin_pool'], [3, 3, 'taiyin_pool'], [3, 4, 'bane_banner'],
      [4, 0, 'pill_furnace_node'], [4, 4, 'sword_pool'],
    ] as const;
    for (const [row, col, buildingId] of [...CAVE_LOOP, ...extras]) grid[row][col].buildingId = buildingId;
    grid[0][3].pocketCoreId = core.id;
    state.pocketCores = [core];
    const result = evaluateGameCave(state);
    expect(result.formations.map(({ id }) => id).sort()).toEqual(Object.keys(CAVE_FORMATIONS).sort());
    expect(result.formations.find(({ id }) => id === 'celestial_palace')?.patterns[0]).toHaveLength(9);
    expect(result.cycle).toHaveLength(10);
    expect(result.cycle).toContainEqual({ row: 0, col: 3 });
    expect(result.cells[1][2]).toMatchObject({ effectiveLevel: 3, attributeMultiplier: 1.8 });
    expect(result.cells[4][4].attributeMultiplier).toBe(1);
    expect(result.doublePillChance).toBe(.35);
    const stats = computeDerivedStats(state, result);
    expect(stats.herbGrowthSpeed).toBeGreaterThan(1.4);
    expect(stats.critChance).toBeGreaterThan(.19);
    expect(stats.poisonDamageMultiplier).toBeGreaterThan(1.4);
    const plan = alchemyPlan(PILL_MAP.qi_gathering_pill, 'gentle', 0, result);
    const rolls = [.99, .3];
    expect(resolveAlchemyBatch(plan, () => rolls.shift()!, 0, result)).toEqual({ pillId: plan.recipeId, count: 2 });
  });

  it('识别双相克和玄阶四角，移除关键格后取消对应阵法', () => {
    const grid = createEmptyCaveGrid();
    for (const [r, c] of [[0, 0], [0, 4], [4, 0], [4, 4]]) {
      grid[r][c] = { row: r, col: c, buildingId: 'sword_pool', level: 7 };
    }
    grid[2][2].buildingId = 'pill_furnace_node';
    grid[1][2].buildingId = 'taiyin_pool';
    grid[2][3].buildingId = 'spirit_spring';
    const active = () => evaluateCaveGrid(grid).formations.map(({ id }) => id);
    expect(active()).toEqual(['four_symbols', 'reverse_bane']);
    grid[4][4].buildingId = null;
    grid[2][3].buildingId = null;
    expect(active()).toEqual([]);
  });

  it('图纸解锁建造和重复增产，原子换位保留农田与洞天核，升阶与拆除按实结算', () => {
    const state = ready();
    state.pocketCores = [core];
    state.caveGrid[1][1] = { row: 1, col: 1, buildingId: 'pocket_core', pocketCoreId: core.id };
    const blueprint = BAZAAR_PRODUCT_MAP['blueprint:treasure_basin'];
    state.bazaar.slots[0] = makeBazaarSlot(blueprint);
    set(state);
    expect(CAVE_BUILDINGS.filter((building) => !building.footprint)).toHaveLength(16);
    expect(get().placeCaveBuilding(2, 2, 'treasure_basin')).toBe(false);
    expect(get().buyBazaarSlot(0)).toBe(true);
    expect(get().placeCaveBuilding(2, 2, 'treasure_basin')).toBe(true);
    expect(get().placeCaveBuilding(2, 2, 'herb_plot')).toBe(false);
    const firstYield = evaluateGameCave(get()).totalStonesPerSec;
    set({ bazaar: { ...get().bazaar, slots: [makeBazaarSlot(blueprint), ...get().bazaar.slots.slice(1)] } });
    expect(get().buyBazaarSlot(0)).toBe(true);
    expect(evaluateGameCave(get()).totalStonesPerSec).toBeCloseTo(firstYield * 1.12);
    expect(get().placeCaveBuilding(0, 0, 'herb_plot')).toBe(true);
    get().tick(10);
    const planted = get().caveGrid[0][0].farm;
    const { qi, spiritStones } = get();
    const cost = buildingUpgradeCost('herb_plot', 1);
    expect(get().upgradeCaveCell(0, 0)).toBe(true);
    expect(get()).toMatchObject({ qi: qi - cost.qi, spiritStones: spiritStones - cost.stones });
    expect(get().moveOrSwapCaveCell(0, 0, 1, 1)).toBe(true);
    expect(get().caveGrid[1][1]).toMatchObject({ row: 1, col: 1, level: 2, farm: planted });
    expect(get().caveGrid[0][0]).toMatchObject({ row: 0, col: 0, pocketCoreId: core.id });
    expect(get().moveOrSwapCaveCell(1, 1, 4, 4)).toBe(true);
    expect(get().demolishCaveCell(4, 4)).toBe(true);
    expect(get().spiritStones).toBeCloseTo(spiritStones - cost.stones + Math.floor(.6 * (55 + cost.stones)));
    expect([1, 4, 7, 10, 12].map(buildingTier)).toEqual(['凡', '灵', '玄', '天', '天']);
  });

  it('地眼和升阶以同一产率计入在线与离线聚宝铜盆', () => {
    const state = ready();
    state.caveGrid[2][2] = { row: 2, col: 2, buildingId: 'treasure_basin', level: 4 };
    const ordinary = evaluateGameCave({ ...state, caveLeylines: [] });
    const cave = evaluateGameCave(state);
    expect(cave.totalStonesPerSec).toBeCloseTo(ordinary.totalStonesPerSec * 1.5);
    expect(cave.cells[2][2].attributes.fortune).toBeGreaterThan(ordinary.cells[2][2].attributes.fortune! * 1.5);
    const offline = calculateOfflineProgress(state, 600);
    set(state);
    get().tick(600);
    expect(offline.summary.spiritStonesGained).toBeCloseTo(cave.totalStonesPerSec * 600);
    expect(get().spiritStones).toBeCloseTo(offline.nextState.spiritStones!);
  });

  it('金丹小周天扣两种资源，切换导流时注能跟随新属性', () => {
    const state = ready();
    set(state);
    expect(get().overclockMeridian()).toBe(false);
    set({ realmIndex: realm - 1, unlockedMeridians: ['dantian', 'small_cycle'] });
    expect(get().overclockMeridian()).toBe(false);
    set({ realmIndex: realm, meridianFlowFocus: 'sword' });
    const cost = meridianOverclockCost(0);
    expect(get().overclockMeridian()).toBe(true);
    expect(get()).toMatchObject({ qi: state.qi - cost.qi, spirit: state.spirit - cost.spirit, meridianOverclockLevel: 1 });
    const boost = (stat: 'qiPower' | 'swordDao') => computeSixAttributes(get())[stat].sources.find(({ label }) => label === '经脉注能')!.value;
    expect(boost('swordDao')).toBe(4 * boost('qiPower'));
    get().setMeridianFlowFocus('qi');
    expect(boost('qiPower')).toBe(4 * boost('swordDao'));
    expect(get().overclockMeridian()).toBe(false);
  });

  it('V12 迁移确定性补齐三个地眼，保留灵田与洞天核，当前版本往返保留新增字段', () => {
    const state = ready();
    const farm = buildCaveCell(0, 0, 'herb_plot', 1000).farm!;
    state.caveGrid[0][0] = { row: 0, col: 0, buildingId: 'herb_plot', farm: { ...farm, progressSec: 35 } };
    state.caveGrid[1][1] = { row: 1, col: 1, buildingId: 'pocket_core', pocketCoreId: core.id };
    state.pocketCores = [core];
    state.bazaar.blueprints = { thunder_pavilion: 2 };
    const v12 = JSON.stringify({ ...state, schemaVersion: 12, caveLeylines: undefined, meridianOverclockLevel: undefined });
    const migrated = parseSave(v12, 2000)!;
    expect(migrated).toMatchObject({ schemaVersion: SCHEMA_VERSION, meridianOverclockLevel: 0, pocketCores: [core], bazaar: state.bazaar });
    expect(migrated.caveGrid[0][0]).toMatchObject({ level: 1, farm: { progressSec: 35 } });
    expect(migrated.caveGrid[1][1]).toMatchObject({ level: 1, pocketCoreId: core.id });
    expect(new Set(migrated.caveLeylines.map(({ row, col }) => `${row}:${col}`)).size).toBe(3);
    expect(parseSave(v12, 3000)?.caveLeylines).toEqual(migrated.caveLeylines);
    migrated.caveGrid[0][0].level = 12;
    migrated.meridianOverclockLevel = 2;
    expect(parseSave(serializeSave(migrated, 4000), 4000)).toMatchObject({
      caveGrid: migrated.caveGrid, caveLeylines: migrated.caveLeylines, meridianOverclockLevel: 2,
    });
  });
});
