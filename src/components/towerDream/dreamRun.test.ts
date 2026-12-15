import { afterEach, describe, expect, it, vi } from 'vitest';
import { inkSynth } from '../../audio/inkSynth';
import { ROGUELIKE_BOONS } from '../../data/roguelike';
import { COMBAT_FORMS, type CombatFormId } from '../../engine/combat/combatForm';
import { isBattleActive } from '../../engine/combat/battleActivity';
import { rollBoonChoices } from '../../engine/combat/runRules';
import { createInitialState } from '../../engine/saveEngine';
import { createCombatTestEnvironment, seedCombatRandom } from '../../test/combatHarness';
import { dreamCallbacks, dreamFinds, dreamRun, type DreamVision } from './dreamRun';

const games = new Set<ReturnType<typeof dreamRun>>();

function enter(best = 0) {
  const { canvas, storage, frame } = createCombatTestEnvironment();
  seedCombatRandom(171);
  const state = createInitialState();
  state.bestTowerWave = state.towerPeakWave = best;
  state.realmIndex = 5;
  state.battlePillSlots = ['battle_focus', 'battle_wind'];
  state.pills = { battle_focus: 1, battle_wind: 2 };
  state.bossBreakStacks = 3;
  const before = structuredClone(state);
  const bytes = [...storage];
  let seen: DreamVision;
  const finish = vi.fn();
  const game = dreamRun(canvas, state, next => { seen = next; }, finish);
  games.add(game);
  return {
    game, state, before, finish,
    vision: () => seen,
    saved: () => expect([...storage]).toEqual(bytes),
    advance: (frames: number) => { for (let i = 0; i < frames; i++) frame(); },
  };
}

afterEach(() => {
  for (const game of games) game.engine.destroy();
  games.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  inkSynth.enabled = true;
});

describe('幻境 · 签入一梦，不越塔门', () => {
  it.each([
    { width: 800, height: 480, right: { x: 1400, y: 240 }, down: { x: 400, y: 1240 } },
    { width: 360, height: 600, right: { x: 400, y: -760 }, down: { x: 1400, y: 240 } },
  ])('横竖屏方向键随画面转向，松手停步（$width × $height）', ({ width, height, right, down }) => {
    const { canvas } = createCombatTestEnvironment();
    Object.assign(canvas, { getBoundingClientRect: () => ({ width, height }) });
    const game = dreamRun(canvas, createInitialState(), () => {}, () => {});
    games.add(game);
    game.start(1);
    const target = vi.spyOn(game.engine, 'setCursorTarget');
    game.engine.steerFromView(1, 0);
    expect(target).toHaveBeenLastCalledWith(right);
    game.engine.steerFromView(0, 1);
    expect(target).toHaveBeenLastCalledWith(down);
    game.engine.steerFromView(0, 0);
    expect(target).toHaveBeenLastCalledWith(null);
  });

  it('三十四通签与每形两枚专属签，逐枚可从原签池中抽到', () => {
    const { callbacks } = dreamCallbacks(createInitialState(), () => {}, () => {});
    expect(ROGUELIKE_BOONS.filter(b => !b.form)).toHaveLength(34);
    const reached = new Set<string>();
    for (const form of Object.keys(COMBAT_FORMS) as CombatFormId[]) {
      expect(ROGUELIKE_BOONS.filter(b => b.form === form)).toHaveLength(2);
      for (let i = 0; i < 512; i++) {
        const pool = rollBoonChoices(25, { ...callbacks.getProfile(), combatForm: form }, [], () => (i + .5) / 512);
        reached.add(pool[0].id);
      }
    }
    expect([...reached].sort()).toEqual(ROGUELIKE_BOONS.map(b => b.id).sort());
  });

  it('首境三择一，换签一次且不能用旧签，入梦不耗战备丹，醒后归零', () => {
    const { game, state, before, finish, vision, saved, advance } = enter();
    const { engine } = game;
    game.start(6);
    expect(isBattleActive()).toBe(false);
    game.start(1);
    const old = vision().hud.pendingBoonChoices;
    expect(old).toHaveLength(3);
    expect(vision().hud).toMatchObject({ pausedForBoon: true, openingPicksLeft: 1, ultimateCharge: 50, boonRerollsLeft: 1 });
    game.start(1);
    expect(vision().hud.pendingBoonChoices).toEqual(old);
    engine.rerollBoons();
    const fresh = vision().hud.pendingBoonChoices;
    expect(fresh.every(b => !old.includes(b))).toBe(true);
    engine.rerollBoons();
    engine.pickBoon(old[0].id);
    expect(vision().hud.pendingBoonChoices).toEqual(fresh);
    engine.pickBoon(fresh[0].id);
    expect(engine.isFighting()).toBe(true);
    expect(vision().hud.activeBoons).toEqual([fresh[0]]);
    engine.setControlMode('auto_pilot');
    advance(540);
    expect(vision().hud.maxWaveReachedInRun).toBeGreaterThan(0);
    expect(vision().finds.stones).toBeGreaterThan(0);
    engine.stopRun();
    expect(finish).toHaveBeenCalledOnce();
    expect(isBattleActive()).toBe(false);
    game.start(1);
    expect(vision().hud.activeBoons).toHaveLength(0);
    expect(vision().hud.boonRerollsLeft).toBe(1);
    expect(vision().finds.stones).toBe(0);
    expect(state).toEqual(before);
    saved();
  });

  it.each([[23, 21, 2], [90, 91, 3], [125, 96, 3]])('旧绩 %i，段首 %i 补 %i 次而不叠新签', (best, floor, count) => {
    const { game, vision, advance } = enter(best);
    expect(game.latest).toBe(floor);
    game.start(floor);
    expect(vision().hud.openingPicksLeft).toBe(count);
    expect(vision().hud.boonRerollsLeft).toBe(2);
    game.engine.setControlMode('auto_pilot');
    game.engine.setSuspended(true);
    advance(180);
    expect(vision().hud.pendingBoonChoices).toHaveLength(3);
    expect(vision().hud.openingPicksLeft).toBe(count);
    game.engine.setSuspended(false);
    advance(135);
    expect(vision().hud.openingPicksLeft).toBeLessThan(count);
  });

  it('原局实战先遇奇缘再破五层，暂停与迟点不重领，续签叠加而真塔不动', () => {
    const { game, state, before, saved, advance, vision } = enter();
    const { engine } = game;
    game.start(1);
    const initial = vision().hud.pendingBoonChoices[0];
    engine.pickBoon(initial.id);
    engine.setControlMode('auto_pilot');
    for (let i = 0; i < 1800 && !vision().hud.towerEvent; i++) advance(1);
    const visit = vision().hud.towerEvent;
    if (!visit) throw new Error('未遇到第四层奇遇');
    expect(visit.wave).toBe(4);
    engine.setSuspended(true);
    engine.pickTowerEvent(visit.wave, 1);
    advance(600);
    expect(vision().hud.towerEvent).toEqual(visit);
    engine.setSuspended(false);
    engine.pickTowerEvent(visit.wave + 1, 1);
    expect(vision().hud.towerEvent).toEqual(visit);
    engine.pickTowerEvent(visit.wave, 1);
    const taken = vision();
    expect(taken.hud.towerEvent).toBeNull();
    expect(taken.hud.encounterOutcome).toContain(visit.event.choices[1].result);
    engine.pickTowerEvent(visit.wave, 0);
    expect(vision()).toEqual(taken);
    for (let i = 0; i < 1800 && !vision().hud.pausedForBoon; i++) advance(1);
    expect(vision().hud).toMatchObject({ maxWaveReachedInRun: 5, pausedForBoon: true, openingPicksLeft: 0 });
    const options = vision().hud.pendingBoonChoices;
    expect(options).toHaveLength(3);
    expect(options.every(b => b.id !== initial.id)).toBe(true);
    engine.pickBoon(options[1].id);
    expect(vision().hud.activeBoons).toEqual([initial, options[1]]);
    engine.stopRun();
    expect(state).toEqual(before);
    saved();
  });

  it('签谱显示本层刚拾到的灵石；收招入囊后不变成两份，重开归零', () => {
    const { game, vision, advance } = enter();
    const { engine } = game;
    game.start(1);
    expect(dreamFinds(vision())).toBe('');
    engine.pickBoon(vision().hud.pendingBoonChoices[0].id);
    engine.setControlMode('auto_pilot');
    for (let i = 0; i < 540 && !vision().hud.runLoot.spiritStones; i++) advance(1);
    const { hud: { runLoot }, profile } = vision();
    expect(runLoot.spiritStones).toBeGreaterThan(0);
    const total = profile.spiritStones + runLoot.spiritStones;
    expect(dreamFinds(vision())).toContain(`灵石 ${total}`);
    engine.stopRun();
    expect(vision().profile.spiritStones).toBe(total);
    expect(vision().hud.runLoot.spiritStones).toBe(0);
    expect(dreamFinds(vision())).toContain(`灵石 ${total}`);
    game.start(1);
    expect(dreamFinds(vision())).toBe('');
  });

  it('梦中奇遇只花梦中拾得，塔碑、真物与本人神识原样保留', () => {
    const state = createInitialState();
    state.spiritStones = 5000;
    const original = structuredClone(state);
    const { callbacks, clear } = dreamCallbacks(state, () => {}, () => {});
    expect(callbacks.spendEncounterStones(10)).toBe(false);
    callbacks.onWaveClear(10, { spiritStones: 100, herbs: { lotus: 2 }, newCodexIds: ['codex_event_remains'] }, true);
    callbacks.onTowerEventReward?.({ stones: 40, herb: ['lotus', 1] }, '梦中所得', 'dream');
    expect(callbacks.getProfile().spiritStones).toBe(140);
    expect(callbacks.spendEncounterStones(135)).toBe(true);
    expect(callbacks.spendEncounterStones(135)).toBe(false);
    expect(callbacks.spendEncounterStones(-1)).toBe(false);
    expect(callbacks.getProfile().spiritStones).toBe(5);
    clear();
    expect(callbacks.getProfile().spiritStones).toBe(0);
    expect(state).toEqual(original);
  });
});
