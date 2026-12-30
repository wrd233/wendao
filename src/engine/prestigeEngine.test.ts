import { describe, expect, it } from 'vitest';
import { DESTINIES } from '../data/destinies';
import { calculatePrestigeDaoFruits, canReincarnate, rollDestinyChoices } from './prestigeEngine';
import { createInitialState } from './saveEngine';

describe('历世道果', () => {
  it('只在元婴及以上且已择命的世代结算，修为与灵石不会取代境界门槛', () => {
    const state = { ...createInitialState(), realmIndex: 4, bestTowerWave: 50, qi: 260000 };
    expect(canReincarnate(state)).toBe(false);
    expect(calculatePrestigeDaoFruits(state)).toBe(0);
    expect(canReincarnate({ ...state, realmIndex: 5, pendingDestinyChoices: ['destiny_sword_fetus'] })).toBe(false);
    expect(canReincarnate({ ...state, realmIndex: 5 })).toBe(true);
  });

  it('按境界、塔层、本世新收录与金丹品阶取整，去重并扣除旧图鉴基线', () => {
    const state = {
      ...createInitialState(), realmIndex: 5, bestTowerWave: 20, lifeManualTowerWave: 20, goldenCoreGrade: 3,
      discoveredCodex: ['a', 'b', 'c', 'd', 'e', 'f', 'f'], lifeStartCodexCount: 4,
    };
    expect(calculatePrestigeDaoFruits(state)).toBe(Math.floor((28 + 28 * 20 / 68 + 16 * 2 / 20) * 1.09));
    expect(calculatePrestigeDaoFruits({ ...state, lifeStartCodexCount: 6 })).toBe(Math.floor((28 + 28 * 20 / 68) * 1.09));
    expect(calculatePrestigeDaoFruits({ ...state, goldenCoreGrade: 1 })).toBeGreaterThan(calculatePrestigeDaoFruits(state));
  });

  it('命格无放回抽取，最多返回实际候选数', () => {
    const ids = rollDestinyChoices(3, () => 0);
    expect(ids).toEqual(DESTINIES.slice(0, 3).map((destiny) => destiny.id));
    expect(rollDestinyChoices(20, () => .99)).toHaveLength(DESTINIES.length);
    expect(rollDestinyChoices(0)).toEqual([]);
  });
});
