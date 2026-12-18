import { describe, expect, it } from 'vitest';
import { createInitialState } from '../../saveEngine';
import { seededRandom } from '../../../utils/random';
import { ARENA_LIMIT, createArena, stepArena } from '../../towerInk';
import { makeHordeSetup } from '../../towerFusion';
import { startReplay } from '../../natalCraft/combat/replay';
import { trialBattleFacts24 } from './battleFacts';
import { compareOriginalTrial23 } from './trial';

const plan = { form: 'sword', stance: 'A', auto: true } as const;
function sample() {
  const s = createInitialState(812, seededRandom(17));
  s.unlockedSystems = ['combat'];
  return s;
}

describe('same-enemy conductors', () => {
  it('rejects malformed input even beyond the known terminal tick', () => {
    const s = sample();
    expect(compareOriginalTrial23(s, s, { floor: 1, plan,
      tape: [{ tick: ARENA_LIMIT, input: { type: 'aim', x: NaN, y: 0 } }] }))
      .toEqual({ ok: false, reason: 'invalid-tape' });
    expect(() => startReplay(s, { floor: 1, plan, tape: [{ tick: ARENA_LIMIT, input: { type: 'point', x: 42, y: 0 } }] })).toThrow();
  });
  it('separates an authentic unused suffix, HP damage, reserves and real interception', () => {
    const s = sample(), a = createArena(makeHordeSetup(s, plan, 1));
    expect(() => trialBattleFacts24(a)).toThrow('unfinished-trial');
    stepArena(a, ARENA_LIMIT);
    const res = compareOriginalTrial23(s, s, { floor: 1, plan, tape: [{ tick: ARENA_LIMIT, input: { type: 'dash' } }] });
    if (!res.ok) throw Error(res.reason);
    const f = res.after.facts;
    expect(f).toEqual(trialBattleFacts24(a));
    expect(f.hits).toBe(a.log.filter(h => h.target > 0 && h.actual > 0).length);
    expect(f.damage).toBeCloseTo(a.enemies.reduce((n,e) => n+e.maxHp-e.hp, 0), 4);
    expect(f.defeated + f.standingIds.length + f.reserveIds.length).toBe(res.encounter.roster.length);
    expect(f.intercepted).toBe(0);
    expect(res.encounter.plan).not.toBe(plan);
    expect(res.matchesSubmittedTape).toBe(false);
    expect(res.after.unusedInputs).toBe(1);
  });
});
