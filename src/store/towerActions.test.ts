import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { inkSynth } from '../audio/inkSynth';
import { parseSave, SAVE_KEY, createInitialState } from '../engine/saveEngine';
import { readTowerSettlement } from '../engine/lootReceipt';
import { autoSetup, canSprint, type TowerPlan } from '../engine/towerFusion';
import { runInkDuel } from '../engine/towerInk';
import { createCombatTestEnvironment } from '../test/combatHarness';
import { towerActions, type TowerActions } from './towerActions';
import { useGameStore } from './useGameStore';

const get = useGameStore.getState;
const sword: TowerPlan = { form: 'sword', stance: 'A', auto: true };
let epoch = 0;
beforeEach(() => {
  createCombatTestEnvironment();
  const state = createInitialState();
  useGameStore.setState({ ...state, unlockedSystems: [...state.unlockedSystems, 'combat'], saveEpoch: ++epoch });
});
afterEach(() => {
  useGameStore.setState(useGameStore.getInitialState(), true);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  inkSynth.enabled = true;
});
const saved = () => parseSave(localStorage.getItem(SAVE_KEY)!)!;
const start = (plan: TowerPlan, floor: number) => {
  const setup = get().beginInk(plan, floor)!;
  expect(setup?.floor).toBe(floor);
  expect(get().launchInk(setup)).toBe(true);
  return setup;
};

describe('第一版的锁妖塔 · 同一份修为、背囊和存档', () => {
  it('越层不发战书；只认本局原件和逐刻能复算的结局，不许重领或改写', () => {
    expect(get().beginInk(sword, 2)).toBeNull();
    expect(get().beginInk(sword, .1)).toBeNull();
    const first = start(sword, 1);
    expect(get().beginInk(sword, 1)).toBeNull();
    const original = runInkDuel(first);
    expect(original.won).toBe(true);
    const before = get().spiritStones;
    expect(get().settleInk({ ...first }, original)).toBe(false);
    expect(get().settleInk(first, { ...original, hp: 1 + original.hp })).toBe(false);
    expect(get().settleInk(first, { ...original, tape: [{ tick: original.ticks + 1, input: { type: 'q' } }] })).toBe(false);
    expect(get().bestTowerWave).toBe(0);
    expect(get().spiritStones).toBe(before);
    expect(get().settleInk(first, original)).toBe(true);
    expect(saved().bestTowerWave).toBe(1);
    expect(saved().towerInk).toMatchObject({ started: true, seen: [1], conquered: [1], bouts: 1 });
    const paid = get().spiritStones;
    expect(paid).toBeGreaterThan(before);
    expect(get().settleInk(first, original)).toBe(false);
    expect(get().spiritStones).toBe(paid);
  });

  it('既有四参装配与可选第五个存储接口仍可直接供正式塔场景调用', () => {
    const oldConstructor: TowerActions = towerActions(get, () => {}, () => ({}), () => undefined);
    const durableConstructor: TowerActions = towerActions(get, () => {}, () => ({}), () => undefined, () => true);
    expect(typeof oldConstructor.settleInk).toBe('function');
    expect(typeof durableConstructor.settleInk).toBe('function');
  });

  it('结算只写一次：物权和战法见证一同入盘，可从同一个真回执读到，拒绝第二次写也不误报失败', () => {
    const setup = start(sword, 1), result = runInkDuel(setup), before = get();
    expect(result.won).toBe(true);
    expect(result.lastHit).toBeTruthy();
    let primaryWrites = 0;
    const write = localStorage.setItem.bind(localStorage);
    vi.spyOn(localStorage, 'setItem').mockImplementation((key, bytes) => {
      if (key === SAVE_KEY && ++primaryWrites > 1) throw Error('second primary write refused');
      write(key, bytes);
    });
    expect(get().settleInk(setup, result)).toBe(true);
    expect(primaryWrites).toBe(1);
    expect(get().saveStatus).toBe('ready');
    expect(saved().daoEvidence.weaponForms).toContain('flying_sword');
    expect(readTowerSettlement(before, get(), { floor: 1, won: true })?.leg).toBeTruthy();
  });

  it('结算发布时重开一世：旧档已经实付，新档不承接旧战的见证、回执或重复保存', () => {
    const setup = start(sword, 1), result = runInkDuel(setup), before = get();
    let oldBytes: string | null = null, newBytes: string | null = null;
    const off = useGameStore.subscribe(s => {
      if (oldBytes || !s.towerInk.conquered.includes(1)) return;
      oldBytes = localStorage.getItem(SAVE_KEY);
      get().hardReset();
      newBytes = localStorage.getItem(SAVE_KEY);
    });
    try {
      expect(get().settleInk(setup, result)).toBe(false);
      expect(parseSave(oldBytes!)?.daoEvidence.weaponForms).toContain('flying_sword');
      expect(newBytes).toBe(localStorage.getItem(SAVE_KEY));
      expect(get().daoEvidence).toEqual(parseSave(newBytes!)?.daoEvidence);
      expect(get().daoEvidence.weaponForms ?? []).toEqual([]);
      expect(readTowerSettlement(before, get(), { floor: 1, won: true })).toBeNull();
    } finally { off(); }
  });

  it('翻看、退回和切换存档不算开战；首刻两枚丹仅扣一次，离场不退也不记胜', () => {
    useGameStore.setState({ realmIndex: 4, daoTiers: { alchemy_sage: 2 },
      battlePillSlots: ['battle_focus', 'battle_life'], pills: { battle_focus: 1, battle_life: 2 } });
    const preview = get().beginInk(sword, 1)!;
    expect(preview).toMatchObject({ focus: true, revive: .45 });
    expect(preview.pills).toHaveLength(2);
    get().leaveInk(preview);
    expect(get().launchInk(preview)).toBe(false);
    expect(get().pills).toEqual({ battle_focus: 1, battle_life: 2 });
    const first = start(sword, 1);
    expect(get().launchInk(first)).toBe(false);
    expect(saved().pills).toEqual({ battle_focus: 0, battle_life: 1 });
    expect(saved().towerInk.seen).toEqual([]);
    get().leaveInk(first);
    expect(get().settleInk(first, runInkDuel(first))).toBe(false);
    const next = start(sword, 1);
    expect(next.pills).toHaveLength(1);
    useGameStore.setState({ saveEpoch: ++epoch });
    expect(get().settleInk(next, runInkDuel(next))).toBe(false);
    expect(saved().bestTowerWave).toBe(0);
    expect(saved().pills.battle_life).toBe(0);
  });

  it('借用战前丹药或篡改敌方数值不能结算，余一枚不可供两个丹位', () => {
    useGameStore.setState({ realmIndex: 4, daoTiers: { alchemy_sage: 2 },
      battlePillSlots: ['battle_life', 'battle_life'], pills: { battle_life: 1 } });
    const setup = get().beginInk(sword, 1)!;
    expect(setup.pills).toHaveLength(1);
    useGameStore.setState({ pills: {} });
    expect(get().launchInk(setup)).toBe(false);
    get().leaveInk(setup);
    const changed = start(sword, 1);
    changed.enemy.hp = 1;
    expect(get().settleInk(changed, runInkDuel(changed))).toBe(false);
    get().leaveInk(changed);
    expect(saved().bestTowerWave).toBe(0);
  });

  it('首见败局停在门前，必须明示方肯托管；托管可收回，不吃丹、不借手战之功', () => {
    useGameStore.setState({ bestTowerWave: 4, towerPeakWave: 4 });
    expect(get().setTrust(5, true)).toBe(false);
    const losing = start({ ...sword, auto: false }, 5);
    const result = runInkDuel(losing);
    expect(result.won).toBe(false);
    expect(get().settleInk(losing, result)).toBe(true);
    expect(saved().towerInk).toMatchObject({ seen: [5], conquered: [], trusted: null, requested: 5 });
    expect(get().setTrust(4, true)).toBe(false);
    expect(get().setTrust(5, true)).toBe(true);
    expect(saved().towerInk.trusted).toBe(5);
    expect(get().setTrust(5, false)).toBe(true);
    expect(saved().towerInk.trusted).toBeNull();
    expect(get().sprintInk(sword, 5)).toBe(false);
    useGameStore.setState({ realmIndex: 4, daoTiers: { alchemy_sage: 2 },
      battlePillSlots: ['battle_life', null], pills: { battle_life: 1 } });
    expect(get().setTrust(5, true)).toBe(true);
    get().tick(2);
    expect(get().bestTowerWave).toBe(5);
    expect(get().towerInk).toMatchObject({ conquered: [5], requested: null, trusted: null });
    expect(get().towerManualFirstClears).not.toContain(5);
    expect(get().pills.battle_life).toBe(1);
  });

  it('神识先过，亲手回头破敌仍可取玄铁重刀；旧战不能反复领取掉落或寻仙令', () => {
    useGameStore.setState({ bestTowerWave: 4, towerPeakWave: 4 });
    const setup = start(sword, 5);
    expect(get().settleInk(setup, runInkDuel(setup))).toBe(true);
    expect(get().bestTowerWave).toBe(5);
    expect(get().towerManualFirstClears).not.toContain(5);
    const duel = start(sword, 5);
    const manual = runInkDuel(duel, [{ tick: 1, input: { type: 'q' } }, { tick: 2, input: { type: 'mode', mode: 'auto' } }]);
    expect(manual).toMatchObject({ won: true, manual: true });
    expect(get().settleInk(duel, manual)).toBe(true);
    expect(saved().ownedRelics).toContain('relic_iron_cleaver');
    expect(saved().towerManualFirstClears).toEqual([5]);
    const { spiritStones, immortalSeekTokens, herbs, daoEssence } = get();
    const retry = start(sword, 5);
    expect(get().settleInk(retry, runInkDuel(retry, manual.tape))).toBe(true);
    expect(saved()).toMatchObject({ spiritStones, immortalSeekTokens, herbs, daoEssence, towerManualFirstClears: [5] });
  });

  it('十层宝物与首次通关同存，复战和熟路只认当下能胜的无丹实力', () => {
    useGameStore.setState({ bestTowerWave: 9, towerPeakWave: 9, realmIndex: 4 });
    const setup = start(sword, 10);
    const result = runInkDuel(setup);
    expect(result.won).toBe(true);
    expect(get().settleInk(setup, result)).toBe(true);
    expect(saved()).toMatchObject({ bestTowerWave: 10, towerRewardWave: 10 });
    const { spiritStones, immortalSeekTokens, herbs, daoEssence } = get();
    expect(canSprint(get(), sword, 10)).toBe(true);
    expect(get().sprintInk(sword, 10)).toBe(true);
    expect(saved()).toMatchObject({ spiritStones, immortalSeekTokens, herbs, daoEssence });
    useGameStore.setState({ realmIndex: 0, battlePillSlots: ['battle_life', null], pills: { battle_life: 2 } });
    const weak = { ...sword, form: 'blade' as const };
    expect(runInkDuel(autoSetup(get(), weak, 10)).won).toBe(false);
    expect(canSprint(get(), weak, 10)).toBe(false);
    expect(get().sprintInk(weak, 10)).toBe(false);
    expect(get().pills.battle_life).toBe(2);
  });
});
