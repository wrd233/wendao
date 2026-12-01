import { describe, expect, it } from 'vitest';
import { REALMS } from '../data/realms';
import { createInitialState } from './saveEngine';
import { createEmptyCaveGrid } from './caveGrid';
import { advanceTribulation, gradeGoldenCore, meetsBreakthroughRequirements, startTribulation } from './tribulationEngine';

describe('九霄渡劫', () => {
  it('四次大境界破关等待九道天雷，合规的新手可以无护持筑基', () => {
    const initial = createInitialState();
    for (const index of [2, 4, 5, 6]) {
      let trial = startTribulation({ ...initial, realmIndex: index - 1 });
      const lightning = REALMS[index].tribulation!.lightning;
      expect(lightning).toHaveLength(9);
      for (let strike = 0; strike < 9; strike++) {
        if (index > 2) trial = { ...trial, guard: 'spirit' };
        const result = advanceTribulation(trial, trial.strikeTimeLeft, 0);
        expect(result.outcome).toBe(strike === 8 ? 'success' : 'struck');
        trial = result.trial;
      }
      expect(trial.hp).toBeGreaterThan(0);
    }
  });

  it('闸门缺一不可，护法在落雷时才折抵伤害并提升金丹品阶', () => {
    const initial = createInitialState();
    const caveGrid = createEmptyCaveGrid();
    for (const col of [0, 1, 2, 3, 4]) caveGrid[0][col].buildingId = 'spirit_spring';
    const state = { ...initial, realmIndex: 3, realmSubStage: 2 as const, qi: REALMS[3].breakthroughReq.qi, spirit: 220, bestTowerWave: 10, spiritStones: 500, caveGrid };
    expect(meetsBreakthroughRequirements({ ...state, bestTowerWave: 0 })).toBe(false);
    expect(meetsBreakthroughRequirements({ ...state, caveGrid: initial.caveGrid })).toBe(false);
    expect(meetsBreakthroughRequirements({ ...state, qi: 15000 })).toBe(false);
    expect(meetsBreakthroughRequirements({ ...state, spirit: 180 })).toBe(false);
    expect(meetsBreakthroughRequirements(state)).toBe(true);
    const trial = { ...startTribulation(state), guard: 'relic' as const };
    expect(advanceTribulation(trial, 0.1, 0).outcome).toBe('waiting');
    const { trial: after } = advanceTribulation(trial, trial.strikeTimeLeft, 0);
    expect(after).toMatchObject({ hp: 100, guard: null, insight: 3 });
    expect(gradeGoldenCore(state, true, 12)).toBeLessThan(gradeGoldenCore(state, true, 0));
  });
});
