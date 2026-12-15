import { afterEach, describe, expect, it } from 'vitest';
import { createInitialState, parseSave, serializeSave } from '../../../src/engine/saveEngine';
import { useGameStore } from '../../../src/store/useGameStore';

const now = 1790000000000;
afterEach(() => {
  useGameStore.setState(useGameStore.getInitialState(), true);
});

describe('03B store and persistence boundaries', () => {
  it('protects a marked plant at public write entry points and moves it free', () => {
    const seed = createInitialState(now, () => .5);
    seed.unlockedSystems = [...new Set([...seed.unlockedSystems, 'cave' as const])];
    seed.caveGrid[1][1] = { row: 1, col: 1, buildingId: 'herb_plot',
      farm: { herbId: 'green_spirit_grass', plantedAt: now, progressSec: 17, keptSec: 0 } };
    seed.caveGrid[1][2] = { row: 1, col: 2, buildingId: 'spirit_spring' };
    seed.spiritStones = 5000;
    seed.selectedSeedId = 'corrosive_vine';
    useGameStore.setState(seed);
    const { clickCaveCell, infuseQiIntoFarm, demolishCaveCell, moveOrSwapCaveCell } = useGameStore.getState();
    clickCaveCell(1, 1);
    infuseQiIntoFarm(1, 1);
    expect(demolishCaveCell(1, 1)).toBe(false);
    expect(useGameStore.getState().qi).toBe(seed.qi);
    expect(useGameStore.getState().caveGrid[1][1].farm).toEqual(seed.caveGrid[1][1].farm);
    expect(moveOrSwapCaveCell(1, 1, 1, 2)).toBe(true);
    expect(useGameStore.getState().caveGrid[1][2].farm).toEqual(seed.caveGrid[1][1].farm);
    expect(useGameStore.getState().spiritStones).toBe(5000);
    expect(moveOrSwapCaveCell(1, 2, 1, 1)).toBe(true);
    expect(useGameStore.getState().caveGrid[1][1].farm).toEqual(seed.caveGrid[1][1].farm);
  });

  it('distinguishes absent legacy state from invalid new clock and care fields', () => {
    const untouched = JSON.parse(serializeSave(createInitialState(now), now));
    expect(Object.hasOwn(untouched, 'idleClock')).toBe(false);
    expect(Object.hasOwn(untouched, 'caveCare')).toBe(false);
    expect(parseSave(JSON.stringify(untouched), now)).not.toBeNull();
    const clock = { seed: 42, farms: 3, furnace: 9, bountySec: .25, sweepRuns: 6, dropSec: 9.5, drops: 1 };
    const caveCare = { autoGather: false, decor: ['tea'], gentleSealUsed: true };
    const valid = { ...untouched, idleClock: clock, caveCare };
    const read = parseSave(JSON.stringify(valid), now);
    expect(read).toMatchObject({ idleClock: clock, caveCare });
    expect(parseSave(JSON.stringify({ ...valid, idleClock: { ...clock, farms: -1 } }), now)).toBeNull();
    expect(parseSave(JSON.stringify({ ...valid, caveCare: { ...caveCare, decor: ['tea', 'tea'] } }), now)).toBeNull();
  });
});
