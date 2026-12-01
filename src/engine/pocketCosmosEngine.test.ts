import { describe, expect, it } from 'vitest';
import { REALMS } from '../data/realms';
import { CAVE_LOOP } from '../test/lifeSimulation';
import type { GameState } from '../types/game';
import { buildCaveCell, captureCaveBlueprint, restoreCaveBlueprint } from './caveBlueprint';
import { evaluateGameCave } from './caveGrid';
import { computeDerivedStats } from './modifierEngine';
import { calculateOfflineProgress } from './offlineEngine';
import { inspectPocketSeal, placePocketCore, sealPocketCosmos, stowPocketCore } from './pocketCosmosEngine';
import { createInitialState, parseSave, serializeSave } from './saveEngine';

function arrangedCave(state: GameState = { ...createInitialState(1000), realmIndex: 8, unlockedSystems: REALMS[8].unlocksSystems }): GameState {
  const caveGrid = state.caveGrid.map((row) => [...row]);
  for (const [row, col, building] of CAVE_LOOP) caveGrid[row][col] = buildCaveCell(row, col, building, 1000);
  return { ...state, caveGrid };
}

describe('掌中洞天', () => {
  it('封住一座五行闭环后清空阵盘，洞天核落位后产出灵气、神识和灵性', () => {
    const state = arrangedCave();
    const before = evaluateGameCave(state);
    const draft = inspectPocketSeal(state, before);
    expect(draft.reason).toBeNull();
    const sealed = sealPocketCosmos(state)!;
    expect(sealed.caveGrid.flat().every(({ buildingId }) => buildingId === null)).toBe(true);
    const [core] = sealed.pocketCores;
    expect(core.generation).toBe(1);
    expect(core.qiPerSec).toBeGreaterThan(before.totalQiPerSec * .7);
    expect(core.qiPerSec).toBeLessThanOrEqual(before.totalQiPerSec);
    const next = { ...state, ...sealed };
    const placed = placePocketCore(next, core.id, 4, 4)!;
    expect(placePocketCore({ ...next, caveGrid: placed }, core.id, 2, 2)).toBeNull();
    const after = evaluateGameCave({ ...next, caveGrid: placed });
    expect(after.totalQiPerSec).toBe(core.qiPerSec);
    expect(after.totalSpiritPerSec).toBeGreaterThan(0);
    expect(after.relicExpPerSec).toBeGreaterThan(0);
  });

  it('需炼虚与五行闭环，三槽全满时可升炼阵中的旧核', () => {
    let state = arrangedCave();
    expect(inspectPocketSeal({ ...state, realmIndex: 7 }).reason).toBe('realm');
    expect(sealPocketCosmos({ ...state, caveGrid: createInitialState().caveGrid })).toBeNull();
    for (const id of [1, 2, 3]) {
      const sealed = sealPocketCosmos(state, id)!;
      expect(sealed.core.id).toBe(id);
      state = arrangedCave({ ...state, ...sealed });
    }
    expect(inspectPocketSeal(state).reason).toBe('capacity');
    const initialQi = evaluateGameCave(state).totalQiPerSec;
    const id = 2;
    expect(placePocketCore(state, id, 0, 0)).toBeNull();
    const caveGrid = placePocketCore(state, id, 1, 1)!;
    const nested = { ...state, caveGrid };
    const cave = evaluateGameCave(nested);
    expect(cave.hasFiveElementCycle).toBe(true);
    expect(cave.cells[1][1].generatesBonusCount).toBe(3);
    expect(cave.relations.filter(({ from, kind }) => from.row === 1 && from.col === 1 && kind === 'generate')).toHaveLength(3);
    expect(cave.totalQiPerSec).toBeGreaterThan(initialQi * 2);
    const result = sealPocketCosmos(nested)!;
    expect(result.core).toMatchObject({ id, generation: 2 });
    expect(result.pocketCores.map((core) => core.generation)).toEqual([1, 2, 1]);
    expect(sealPocketCosmos(nested, 1)).toBeNull();
  });

  it('存档、阵图与闭关都使用实际落位的核心', () => {
    const original = arrangedCave();
    const sealed = sealPocketCosmos(original)!;
    const empty = { ...original, ...sealed, spiritStones: 2000, daoUpgrades: { dao_cave_blueprint: 1 } };
    const positioned = { ...empty, caveGrid: placePocketCore(empty, sealed.core.id, 1, 1)! };
    const stowed = stowPocketCore(positioned, 1, 1)!;
    expect(evaluateGameCave({ ...positioned, caveGrid: stowed }).totalQiPerSec).toBe(0);
    expect(computeDerivedStats(positioned).qiPerSec).toBeGreaterThan(computeDerivedStats(empty).qiPerSec);
    const overnight = calculateOfflineProgress(positioned, 8 * 3600, () => .9);
    expect(overnight.summary.qiGained).toBeGreaterThan(10_000_000);
    expect(overnight.nextState.relicSpiritExp?.relic_wooden_sword).toBeGreaterThan(100);
    expect(overnight.nextState.spirit).toBeGreaterThan(100);

    const built = arrangedCave(positioned);
    const blueprint = captureCaveBlueprint(built)!;
    expect(blueprint[1][1]).toBeNull();
    expect(restoreCaveBlueprint({ ...empty, caveBlueprint: blueprint }, 1000)?.restored).toBe(10);
    const restored = parseSave(serializeSave(built, 1000), 1000)!;
    expect(restored.pocketCores).toEqual(sealed.pocketCores);
    expect(restored.caveGrid[1][1]).toMatchObject({ buildingId: 'pocket_core', pocketCoreId: sealed.core.id });
    const duplicate = { ...built.caveGrid[1][1], row: 4, col: 4 };
    built.caveGrid[4][4] = duplicate;
    expect(parseSave(serializeSave(built, 1000), 1000)?.caveGrid[4][4].buildingId).toBeNull();
  });
});
