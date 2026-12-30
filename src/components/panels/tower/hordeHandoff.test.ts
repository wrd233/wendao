import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { inkSynth } from '../../../audio/inkSynth';
import { createInitialState, parseSave, SAVE_KEY } from '../../../engine/saveEngine';
import { autoSetup, makeHordeSetup, makeInkSetup, type TowerPlan } from '../../../engine/towerFusion';
import { runInkDuel } from '../../../engine/towerInk';
import { useGameStore } from '../../../store/useGameStore';
import { createCombatTestEnvironment } from '../../../test/combatHarness';

const get = useGameStore.getState;
const plan: TowerPlan = { form: 'sword', stance: 'A', auto: true };
let epoch = 100;

beforeEach(() => {
  createCombatTestEnvironment();
  const state = createInitialState(803);
  useGameStore.setState({ ...state, realmIndex: 3,
    unlockedSystems: [...state.unlockedSystems, 'combat'], saveEpoch: ++epoch });
});
afterEach(() => {
  useGameStore.setState(useGameStore.getInitialState(), true);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  inkSynth.enabled = true;
});

function clear(floor: number) {
  const setup = get().beginInk(plan, floor);
  expect(setup).not.toBeNull();
  expect(get().launchInk(setup!)).toBe(true);
  const result = runInkDuel(setup!);
  expect(result.won).toBe(true);
  expect(get().settleInk(setup!, result)).toBe(true);
  return { setup: setup!, result };
}

describe('妖潮的相邻层只接存妥的真实剑势', () => {
  it('验真后接势；凭空、跳关、越权与重复都不能造神通', () => {
    expect(get().beginInk(plan, 1, 'flow')).toBeNull();
    const first = clear(1);
    expect(first.result.carryMomentum).toBeGreaterThan(0);
    expect(first.result.carryCharge).toBeGreaterThanOrEqual(0);
    expect(parseSave(localStorage.getItem(SAVE_KEY)!)?.bestTowerWave).toBe(1);
    expect(get().beginInk(plan, 3, 'flow')).toBeNull();
    expect(get().beginInk({ ...plan, stance: 'B' }, 2, 'flow')).toBeNull();

    const second = get().beginInk(plan, 2, 'flow')!;
    expect(second).toMatchObject({ floor: 2, carryMomentum: first.result.carryMomentum, carryCharge: first.result.carryCharge });
    expect(second.fingerprint).not.toBe(makeHordeSetup(get(), plan, 2).fingerprint);
    expect(get().launchInk(second)).toBe(true);
    const result = runInkDuel(second);
    expect(get().settleInk(second, { ...result, carryCharge: (result.carryCharge ?? 0) + 1 })).toBe(false);
    expect(get().settleInk(second, result)).toBe(true);
    expect(get().settleInk(second, result)).toBe(false);
    expect(get().towerInk.proofs[2]).toBeUndefined();
  });

  it('收招与更换存档断开相传；段首不能消费上一段的势', () => {
    const first = clear(1);
    get().leaveInk(first.setup);
    expect(get().beginInk(plan, 2, 'flow')).toBeNull();
    const fresh = get().beginInk(plan, 2)!;
    expect(fresh.carryMomentum).toBeUndefined();
    expect(fresh.carryCharge).toBeUndefined();
    get().leaveInk(fresh);
    clear(2);
    useGameStore.setState({ saveEpoch: ++epoch });
    expect(get().beginInk(plan, 3, 'flow')).toBeNull();
    expect(makeHordeSetup(get(), plan, 6, undefined, { carryMomentum: 99, carryCharge: 3 }))
      .toEqual(makeHordeSetup(get(), plan, 6));
  });

  it('独立开战用新谱；旧战录和闭关快照不读战印或相传字段', () => {
    const fingerprint = autoSetup(get(), plan, 1).fingerprint;
    useGameStore.setState({ towerInk: { ...get().towerInk, proofs: { 1: fingerprint } } });
    const state = get();
    const live = makeHordeSetup(state, plan, 1);
    expect(live.mechanisms).toBeDefined();
    expect(live.fingerprint).not.toBe(makeInkSetup(state, plan, 1).fingerprint);
    expect(autoSetup(state, plan, 1)).not.toHaveProperty('mechanisms');
    expect(autoSetup(state, plan, 1)).not.toHaveProperty('carryMomentum');
    clear(1);
    expect(get().towerInk.proofs[1]).toBe(fingerprint);
  });
});
