import { expect, it } from 'vitest';
import { createInitialState } from '../../engine/saveEngine';
import { useGameStore as game } from '../useGameStore';

it('charges only whole nonnegative stones at the real encounter wallet boundary', () => {
  const saved = game.getState();
  try {
    game.setState({ ...createInitialState(), spiritStones: 140 });
    const pay = game.getState().spendEncounterStones;
    const before = game.getState();
    for (const bad of [-1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, 141]) {
      expect(pay(bad)).toBe(false);
      expect(game.getState()).toBe(before);
    }
    expect(pay(0)).toBe(true);
    expect(game.getState()).toBe(before);
    expect(pay(135)).toBe(true); // existing 雷火 decision
    expect(pay(65)).toBe(false); // existing 开玉, funds exhausted
    expect(game.getState().spiritStones).toBe(5);
  } finally { game.setState(saved, true); }
});
