import { expect, it } from 'vitest';
import { createInitialState } from './saveEngine';
import { meditationGain, nextSecondQi, retreatQiAllowance, settleCultivation } from './progressionEngine';

it('凝露只计可兑现的补灵额度，最后半秒按剩余时间结算', () => {
  const state = { ...createInitialState(), timeWarpRemainingSec: .5 };
  expect(nextSecondQi(state, 5)).toBe(15);
  const limit = retreatQiAllowance(state);
  expect(nextSecondQi({ ...state, retreatBonusQi: limit - 1 }, 5)).toBe(6);
  expect(nextSecondQi({ ...state, retreatBonusQi: limit }, 5)).toBe(5);
});

it('脉道开启后吐纳和每秒预览都包含已有灵气的增长', () => {
  const state = createInitialState();
  state.activeSingularities = ['meridian_innate'];
  state.realmIndex = 9;
  state.qi = 1e8;
  expect(meditationGain(state, 100)).toBeGreaterThan(140);
  expect(meditationGain(state, 100)).toBeCloseTo(settleCultivation(state, 100, 1.4).qi - state.qi);
  expect(nextSecondQi(state, 100)).toBeCloseTo(settleCultivation(state, 100, 1).qi - state.qi);
});
