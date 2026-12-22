import { expect, it } from 'vitest';
import { DAO_IDS, DAO_LADDER } from '../data/daoLadder';
import { MAHAYANA_REALM_INDEX } from '../data/realms';
import { SINGULARITIES } from '../data/singularities';
import type { GameState, SingularityId } from '../types/game';
import { createInitialState } from './saveEngine';
import { shallowDaoBonus, singularityMultiplier } from './singularityEngine';

function sample(daoTiers: GameState['daoTiers'], lifeDoctrine: GameState['lifeDoctrine'] = 'sword'): GameState {
  const active = (Object.keys(daoTiers) as SingularityId[]).filter(id => daoTiers[id]! >= 4);
  return { ...createInitialState(1), realmIndex: MAHAYANA_REALM_INDEX, lifeDoctrine, daoTiers,
    awakenedSingularities: active, activeSingularities: active };
}

const shallow = Object.fromEntries(DAO_IDS.map(id => [id, 2]));
const sword = (tier: number) => singularityMultiplier(sample({ gear_soul: tier }));

it('入门和精通各加 1.5%，三阶不提前激活主印，全道共用 10% 上限', () => {
  expect([0, 1, 2, 3].map(sword)).toEqual([1, 1.015, 1.03, 1.03]);
  for (let count = 1; count <= 7; count++) {
    const state = sample(Object.fromEntries(DAO_IDS.slice(0, count).map(id => [id, 2])));
    expect(shallowDaoBonus(state)).toBeCloseTo(Math.min(.10, count * .03));
  }
  expect(singularityMultiplier(sample(shallow))).toBe(1.1);
  expect(singularityMultiplier({ ...sample({ gear_soul: 7 }), activeSingularities: [] })).toBe(1.03);
});

it('大乘同道首席逐阶增长，剑宗末阶提升 10% 至 18%，七道满阶同档', () => {
  for (const id of DAO_IDS) {
    const value = (tier: number) => singularityMultiplier(sample({ [id]: tier }, SINGULARITIES[id].doctrine));
    expect(value(DAO_LADDER[id].maxTier)).toBeCloseTo(sword(7));
    if (DAO_LADDER[id].maxTier === 7) {
      for (const tier of [4, 5, 6]) expect(value(tier + 1)).toBeGreaterThan(value(tier));
      expect(value(7) / value(6)).toBeGreaterThanOrEqual(1.10);
      expect(value(7) / value(6)).toBeLessThanOrEqual(1.18);
    }
  }
});

it('满剑胜全浅及剑宗双觉醒，副印、通才共鸣和轮回增席仍有收益', () => {
  const dual = { gear_soul: 4, sect_court: 4 };
  expect(sword(7)).toBeGreaterThan(singularityMultiplier(sample(shallow)));
  expect(sword(7)).toBeGreaterThan(singularityMultiplier(sample(dual)));
  expect(singularityMultiplier(sample({ ...dual, gear_soul: 7 }))).toBeGreaterThan(sword(7));
  expect(singularityMultiplier(sample(dual, 'polymath'))).toBeGreaterThan(singularityMultiplier(sample(dual, 'free')));
  const four = sample({ ...dual, cave_world: 4, alchemy_sage: 4 }, 'polymath');
  expect(singularityMultiplier({ ...four, reincarnationCount: 1 })).toBeGreaterThan(singularityMultiplier(four));
});
