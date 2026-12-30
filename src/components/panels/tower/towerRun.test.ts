import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { inkSynth } from '../../../audio/inkSynth';
import { isBattleActive, isTowerPaused } from '../../../engine/combat/battleActivity';
import { SAVE_KEY, createInitialState, parseSave } from '../../../engine/saveEngine';
import { type TowerPlan } from '../../../engine/towerFusion';
import { runInkDuel } from '../../../engine/towerInk';
import { useGameStore } from '../../../store/useGameStore';
import { createCombatTestEnvironment } from '../../../test/combatHarness';
import { PASS_MS, PassageClock, TowerRun, type TowerStep } from './towerRun';
import { encounterNote } from './approach';

const read = useGameStore.getState;
const update = useGameStore.setState;
const plan: TowerPlan = { form: 'sword', stance: 'A', auto: true };
const saved = () => parseSave(localStorage.getItem(SAVE_KEY)!)!;
let run: TowerRun;
let epoch = 0;
beforeEach(() => {
  createCombatTestEnvironment();
  const state = createInitialState();
  update({ ...state, unlockedSystems: [...state.unlockedSystems, 'combat'], saveEpoch: ++epoch });
  run = new TowerRun(read);
});
afterEach(() => {
  run.leave();
  useGameStore.setState(useGameStore.getInitialState(), true);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  inkSynth.enabled = true;
});

function ready(step: TowerStep | null) {
  if (step?.phase !== 'running') throw new Error('没有遇敌');
  return step;
}

function fight(step: TowerStep | null) {
  const wave = ready(step);
  expect(run.launch(wave)).toBe(true);
  expect(run.launch(wave)).toBe(false);
  const result = runInkDuel(wave.setup);
  const stop = run.settle(wave, result, { auto: wave.auto, hold: false });
  if (!stop || stop.phase === 'blocked') throw new Error('结局不符');
  expect(run.settle(wave, result, { auto: true, hold: false })).toBeNull();
  return stop;
}

describe('五层一程 · 真战先存，过场不冒领', () => {
  it('逐层落档、未出手不得跳层；只在第五层止步，合计不混入路外所得', () => {
    update({ realmIndex: 4, towerStartWave: 1 });
    let wave = ready(run.enter(plan, 1));
    let paid = 0;
    for (let floor = 1; floor <= 5; floor++) {
      expect(wave.setup.floor).toBe(floor);
      expect(run.enter(plan, floor)).toBeNull();
      expect(isBattleActive()).toBe(true);
      const before = read().spiritStones;
      const end = fight(wave);
      paid += read().spiritStones - before;
      expect(end.leg.loot?.amounts['灵石']).toBe(paid);
      expect(end.leg.receipt?.bouts).toHaveLength(floor);
      expect(end.leg.receipt?.totals.find(v => v.id === 'spiritStones')?.delta).toBe(paid);
      if (floor === 5) expect(end.leg.receipt?.newRelicIds).toEqual(['relic_silk_sword','relic_iron_cleaver']);
      expect(saved()).toMatchObject({ bestTowerWave: floor, towerStartWave: null,
        towerInk: { bouts: floor, conquered: Array.from({ length: floor }, (_, i) => i + 1) } });
      expect(isBattleActive()).toBe(false);
      expect(isTowerPaused()).toBe(true);
      update({ spiritStones: read().spiritStones + 7200 });
      if (floor < 5) {
        expect(end.phase).toBe('passing');
        expect(run.advance(end, 'next')).toBeNull();
        wave = ready(run.advance(end, 'pass'));
        expect(run.advance(end, 'pass')).toBeNull();
        expect(run.leave(end)).toBe(false);
      } else {
        expect(end.phase).toBe('boss');
        expect(end.reward.milestone).toBeUndefined();
        expect(run.advance(end, 'pass')).toBeNull();
        expect(read().setSuppression(5)).toBe(true);
        read().tick(26);
        expect(read().bestTowerWave).toBe(5);
        expect(read().towerInk.suppressionSeconds).toBe(26);
        expect(ready(run.advance(end, 'next'))).toMatchObject({
          setup: { floor: 6 }, leg: { first: 6, ticks: 0, doses: 0 },
        });
        expect(run.leave()).toBe(true);
        expect(isTowerPaused()).toBe(false);
      }
    }
  });

  it('第三层中断从头遇敌，前两层的钱物和战绩不丢、不重给', () => {
    const one = fight(run.enter(plan, 1));
    const two = fight(run.advance(one, 'pass'));
    const third = ready(run.advance(two, 'pass'));
    expect(run.launch(third)).toBe(true);
    const old = saved();
    expect(old).toMatchObject({ bestTowerWave: 2, towerInk: { bouts: 3, seen: [1, 2], conquered: [1, 2] } });
    run.leave();
    update({ ...old, saveEpoch: ++epoch });
    expect(run.settle(third, runInkDuel(third.setup), third)).toBeNull();
    run = new TowerRun(read);
    const replay = fight(run.enter(plan, 2));
    expect(replay.reward.gains).toEqual([]);
    expect(saved()).toMatchObject({ spiritStones: old.spiritStones, herbs: old.herbs, bestTowerWave: 2 });
    expect(ready(run.advance(replay, 'pass')).setup.floor).toBe(3);
  });

  it('未起手不付丹；自动进下一层不再动用任何战备丹，也不借用上一层丹力', () => {
    update({ realmIndex: 4, daoTiers: { alchemy_sage: 2 },
      battlePillSlots: ['battle_focus', 'battle_life'], pills: { battle_focus: 4, battle_life: 4 } });
    const first = ready(run.enter(plan, 1));
    expect(first.setup).toMatchObject({ focus: true, revive: .45 });
    expect(read().pills.battle_focus).toEqual(4);
    const end = fight(first);
    const next = ready(run.advance(end, 'pass'));
    expect(next.setup).toMatchObject({ pills: [], focus: false, revive: 0 });
    expect(fight(next).leg.doses).toBe(2);
    expect(saved()).toMatchObject({ battlePillSlots: ['battle_focus', 'battle_life'],
      pills: { battle_focus: 3, battle_life: 3 } });
  });

  it('输在第五层仍是同一敌人；换式只换甲乙，整装后再战读新兵形', () => {
    update({ bestTowerWave: 4, towerPeakWave: 4 });
    const loss = fight(run.enter({ ...plan, auto: false }, 5));
    expect(loss.phase).toBe('defeat');
    expect(run.advance(loss, 'pass')).toBeNull();
    expect(run.advance(loss, 'next')).toBeNull();
    const again = ready(run.advance(loss, 'adapt'));
    expect(again.setup).toMatchObject({ stance: 'B', form: 'sword', floor: 5, auto: false, enemy: loss.setup.enemy });
    expect(run.advance(loss, 'adapt')).toBeNull();
    const second = fight(again);
    expect(second.phase).toBe('defeat');
    expect(second.leg.bouts).toBe(2);
    expect(second.leg.ticks).toBe(loss.result.ticks + second.result.ticks);
    read().setPlan({ ...plan, form: 'thunder' });
    const prepared = ready(run.advance(second, 'prepared'));
    expect(prepared.setup).toMatchObject({ floor: 5, auto: true, form: 'thunder', enemy: loss.setup.enemy });
    expect(saved()).toMatchObject({ bestTowerWave: 4, towerInk: { requested: 5, conquered: [], bouts: 2 } });
  });

  it('过场延续刚接手的操御与留招；切档后不能接续、退走不能被迟到回调拉回', () => {
    update({ realmIndex: 4 });
    const wave = ready(run.enter(plan, 1));
    run.launch(wave);
    const end = run.settle(wave, runInkDuel(wave.setup, [
      { tick: 1, input: { type: 'mode', mode: 'manual' } }, { tick: 1, input: { type: 'hold', hold: true } },
    ]), { auto: false, hold: true });
    if (end?.phase !== 'passing') throw new Error('未破首层');
    const next = ready(run.advance(end, 'pass'));
    expect(next).toMatchObject({ hold: true, setup: { auto: false, floor: 2 } });
    expect(run.launch(next)).toBe(true);
    expect(saved().towerInk.auto).toBe(true);
    const handback = run.settle(next, runInkDuel(next.setup, [
      { tick: 1, input: { type: 'hold', hold: true } }, { tick: 2, input: { type: 'mode', mode: 'auto' } },
    ]), { auto: true, hold: true });
    if (handback?.phase !== 'passing') throw new Error('未破第二层');
    const third = ready(run.advance(handback, 'pass'));
    expect(third.setup.auto).toBe(true);
    expect(saved().towerInk.auto).toBe(true);
    update({ saveEpoch: ++epoch });
    expect(run.launch(third)).toBe(false);
    expect(run.leave(third)).toBe(true);
    expect(run.advance(end, 'pass')).toBeNull();
    expect(isTowerPaused()).toBe(false);
  });

  it('异页先写则首刻不能付药，也不能再开战', () => {
    update({ realmIndex: 4, daoTiers: { alchemy_sage: 2 }, battlePillSlots: ['battle_focus', null],
      pills: { battle_focus: 1 } });
    const first = ready(run.enter(plan, 1));
    localStorage.setItem(SAVE_KEY, '另一页已写');
    expect(run.launch(first)).toBe(false);
    expect(read()).toMatchObject({ saveStatus: 'stale', towerInk: { bouts: 0 }, pills: { battle_focus: 1 } });
    expect(localStorage.getItem(SAVE_KEY)).toBe('另一页已写');
    run.leave();
    expect(run.enter(plan, 1)).toBeNull();
  });

  it('虽赢未存不报捷：不覆写新档、不再推进', () => {
    const first = ready(run.enter(plan, 1));
    run.launch(first);
    localStorage.setItem(SAVE_KEY, '别处新档');
    const stop = run.settle(first, runInkDuel(first.setup), first);
    expect(stop).toMatchObject({ phase: 'blocked' });
    expect(localStorage.getItem(SAVE_KEY)).toBe('别处新档');
    expect(run.enter(plan, 2)).toBeNull();
    expect(read().towerInk.bouts).toBe(1);
  });

  it('接手后即便还没出招，落败提示也跟随终局操御，不误指向开场神识', () => {
    update({ bestTowerWave: 4, towerPeakWave: 4 });
    const wave = ready(run.enter(plan, 5));
    expect(run.launch(wave)).toBe(true);
    const defeat = run.settle(wave, runInkDuel(wave.setup, [
      { tick: 1, input: { type: 'mode', mode: 'manual' } },
    ]), { auto: false, hold: false });
    if (defeat?.phase !== 'defeat') throw new Error('应当败退');
    const { setup, auto, result } = defeat;
    expect(setup.auto).toBe(true);
    expect(result.manual).toBe(false);
    expect(encounterNote(result, setup.enemy.hp, setup, auto)).toContain('白尖');
    expect(encounterNote(result, setup.enemy.hp, setup, true)).toContain('乙式');
  });

  it('首指留在摇杆，副指按住收招；旁指抬起不抢，取消和重复松手不重算', () => {
    const clock = new PassageClock();
    clock.frame(0);
    clock.frame(310);
    expect(clock.press(2)).toBe(true);
    expect(clock.press(3)).toBe(false);
    expect(clock.release(1)).toBe(false);
    expect(clock.frame(1900)).toBe(false);
    expect(clock.elapsed).toBe(310);
    expect(clock.release(2)).toBe(true);
    expect(clock.release(2)).toBe(false);
    expect(clock.press('space')).toBe(true);
    expect(clock.release(2)).toBe(false);
    expect(clock.release()).toBe(true);
    expect(clock.frame(5000)).toBe(false);
    expect(clock.frame(5610)).toBe(true);
  });

  it('前台慢帧按真实时间推进，挂起与切回时间不计入 920 毫秒', () => {
    const clock = new PassageClock();
    expect(clock.frame(100)).toBe(false);
    expect(clock.frame(120)).toBe(false);
    clock.freeze();
    expect(clock.frame(87000)).toBe(false);
    expect(clock.elapsed).toBe(20);
    expect(clock.frame(87470)).toBe(false);
    expect(clock.elapsed).toBe(490);
    expect(clock.frame(87899)).toBe(false);
    expect(clock.frame(87900)).toBe(true);
    expect(clock.elapsed).toBe(PASS_MS);
    expect(clock.frame(95000)).toBe(true);
    expect(clock.elapsed).toBe(PASS_MS);
  });
});
