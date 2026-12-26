import { afterEach, describe, expect, it, vi } from 'vitest';
import { ArenaClock } from '../../../src/components/towerInk/clock';
import { InkMotion } from '../../../src/components/towerInk/motion';
import { paintArena } from '../../../src/components/towerInk/paint';
import { projection } from '../../../src/components/towerInk/view';
import { makeInkSetup } from '../../../src/engine/towerFusion';
import { createArena, queueInput, inkResult, stepArena } from '../../../src/engine/towerInk';
import { inkSynth } from '../../../src/audio/inkSynth';
import { REALMS } from '../../../src/data/realms';
import { CombatEngine, type CombatCallbacks } from '../../../src/engine/combat/CombatEngine';
import { DuelEngine } from '../../../src/engine/combat/DuelEngine';
import { resolveCombatForm } from '../../../src/engine/combat/combatForm';
import { computeDerivedStats } from '../../../src/engine/modifierEngine';
import { createInitialState, resumeCultivation, serializeSave } from '../../../src/engine/saveEngine';
import { createCombatTestEnvironment, seedCombatRandom } from '../../../src/test/combatHarness';
import {
  getPowerMode, getPowerPreference, mountPower, PaintCadence, setPowerMode, subscribePower, type PowerMode,
} from '../../../src/utils/powerProfile';

const modes = ['rich', 'eco', 'still'] as const;
const start = 1_790_000_000_000;
// Captured with these same rich probes against 4d8ecad's untouched engines.
// Compare all three settings to each other AND guard against a shared drift.
async function digest(data: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}
const dispose: (() => void)[] = [];

afterEach(() => {
  dispose.splice(0).reverse().forEach(close => close());
  setPowerMode(null);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  inkSynth.enabled = true;
});

// The project harness provides a recording-free 2D context. Only replace the
// display clock, visibility and size; all engine updates, commands, HP, loot,
// timers and saved quantities below come from the shipping implementations.
function display(mode: PowerMode = 'rich') {
  const { canvas, storage } = createCombatTestEnvironment();
  const context = canvas.getContext('2d')!;
  let draws = 0, now = 0, sequence = 0;
  const recorder = new Proxy(context, { get: (target, prop) =>
    prop === 'drawImage' ? () => draws++ : Reflect.get(target, prop) });
  const events = new EventTarget();
  Object.assign(canvas, {
    getContext: () => recorder,
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
    getBoundingClientRect: () => ({ width: 380, height: 228 }),
  });
  const site = Object.assign(new EventTarget(), {
    hidden: false, createElement: () => ({ getContext: () => context }), documentElement: { dataset: {} },
  });
  const media = Object.assign(new EventTarget(), { matches: false });
  const frames = new Map<number, FrameRequestCallback>();
  const resize = new Set<() => void>();
  vi.stubGlobal('document', site);
  vi.stubGlobal('window', Object.assign(new EventTarget(), { devicePixelRatio: 3, matchMedia: () => media }));
  vi.stubGlobal('performance', { now: () => now });
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
    frames.set(++sequence, fn);
    return sequence;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  vi.stubGlobal('ResizeObserver', class {
    constructor(readonly callback: () => void) {}
    observe() { resize.add(this.callback); }
    disconnect() { resize.delete(this.callback); }
  });
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
  seedCombatRandom(73);
  setPowerMode(mode);
  return {
    canvas, storage, site, media, frames, resize, draws: () => draws,
    hide(hidden: boolean) { site.hidden = hidden; site.dispatchEvent(new Event('visibilitychange')); },
    step(ms = 1000 / 60) {
      now += ms;
      const pending = [...frames.values()];
      frames.clear();
      pending.forEach(fn => fn(now));
    },
  };
}

function tower(canvas: HTMLCanvasElement) {
  const stats = { ...computeDerivedStats(createInitialState(start, () => .5)),
    swordCount: 4, swordDamage: 240, caveLaserDps: 1200, critChance: .25 };
  const damage = vi.fn<NonNullable<CombatCallbacks['onEnemyDamage']>>();
  const clear = vi.fn<CombatCallbacks['onWaveClear']>();
  const ended = vi.fn<CombatCallbacks['onRunEnd']>();
  const game = new CombatEngine(canvas, {
    getStats: () => stats, getToxicity: () => 0, screenShakeEnabled: () => true,
    getProfile: () => ({ realmIndex: 6, spirit: 2000, spiritStones: 1000, archetypes: ['sword'] }),
    spendEncounterStones: () => false, onHudUpdate: () => {},
    onEnemyDamage: damage, onWaveClear: clear, onRunEnd: ended,
  });
  game.setControlMode('auto_pilot');
  game.startRun();
  dispose.push(() => game.destroy());
  return { game, damage, clear, ended };
}

function duel(canvas: HTMLCanvasElement) {
  const render = vi.fn();
  const game = new DuelEngine({
    id: 'ink', name: '试剑傀儡', maxHp: 50_000, damage: 20, speed: 95, preferredRange: 220,
    patterns: ['golden_reflect', 'golden_reflect', 'golden_reflect'], openingLine: '', awakeningLine: '',
  }, {
    combatForm: resolveCombatForm(createInitialState(start, () => .5)), primarySwords: 2, toxicity: 0,
    primaryStyle: 'sword', maxHp: 2000, swordDamage: 24, swordInterval: .42, critChance: .4,
    ultimateDamage: 60, damageReduction: 0,
  }, { render, initialRage: 100 });
  game.start(canvas);
  game.setAssist(true);
  dispose.push(() => game.stop());
  return { game, render };
}

describe('画卷与道行 · 三档同算', () => {
  it('本机偏好不进存档；系统少动优先，恢复后重获手选档；受限环境仍可临时切换', () => {
    const d = display('eco');
    const notify = vi.fn();
    const remove = subscribePower(notify);
    const stop = mountPower();
    expect(d.site.documentElement.dataset).toEqual({ inkPower: 'eco' });
    d.media.matches = true;
    d.media.dispatchEvent(new Event('change'));
    expect(getPowerMode()).toBe('still');
    expect(setPowerMode('rich')).toBe(true);
    expect(getPowerPreference()).toBe('rich');
    expect(getPowerMode()).toBe('still');
    d.media.matches = false;
    d.media.dispatchEvent(new Event('change'));
    expect(getPowerMode()).toBe('rich');
    expect([...d.storage]).toEqual([['wendao:ink-power', 'rich']]);
    expect(setPowerMode(null)).toBe(true);
    expect(d.storage.size).toBe(0);
    vi.stubGlobal('localStorage', { setItem: () => { throw new Error('denied'); } });
    expect(setPowerMode('eco')).toBe(false);
    expect(getPowerMode()).toBe('eco');
    remove();
    stop();
    notify.mockClear();
    setPowerMode('rich');
    expect(notify).not.toHaveBeenCalled();
  });

  it.each([60, 90, 120, 144])('屏幕 %i 赫兹：十秒匀绘；掉帧不补画', hz => {
    for (const mode of modes) {
      setPowerMode(mode);
      const cadence = new PaintCadence();
      let paints = 0;
      for (let i = 0; i < hz * 10; i++) if (cadence.due(1000 * i / hz)) paints++;
      expect(paints).toBe(mode === 'rich' ? 600 : 300);
      expect(cadence.due(60_000)).toBe(true);
      expect(cadence.due(60_001)).toBe(false);
    }
  });

  it('锁妖幻境实战：同一串时刻与种子，逐击伤害、破层、掉落、余血与下一抽一致', async () => {
    function run(mode: PowerMode, change = false) {
      const d = display(mode);
      const { game, damage, clear, ended } = tower(d.canvas);
      const before = d.draws();
      for (let i = 0; i < 1200; i++) {
        if (change && i % 200 === 0) setPowerMode(modes[i / 200 % 3]);
        d.step();
      }
      const paints = d.draws() - before;
      const hp = game['playerHp'];
      game.stopRun();
      game.destroy();
      expect(clear.mock.calls.length).toBeGreaterThan(0);
      expect(damage.mock.calls.length).toBeGreaterThan(0);
      return { paints, state: { hp, hits: damage.mock.calls, loot: clear.mock.calls, end: ended.mock.calls, next: Math.random() } };
    }
    const ref = run('rich');
    expect(await digest(JSON.stringify(ref))).toBe('4dad8055ff0b7b1a977a8e2b25b355a23f04b7104ba64ddb63125c831621c388');
    for (const mode of ['eco', 'still'] as const) {
      const reduced = run(mode);
      expect(reduced.state).toEqual(ref.state);
      expect(reduced.paints).toBeLessThanOrEqual(ref.paints * .5 + 3);
      expect(reduced.paints).toBeGreaterThan(0);
    }
    expect(run('rich', true).state).toEqual(ref.state);
    console.info('幻境', JSON.stringify({ hits: ref.state.hits.length, damage: ref.state.hits.reduce((n, [v]) => n + v, 0),
      clears: ref.state.loot.length, hp: ref.state.hp, paints: ref.paints }));
  });

  it('论道台实战：逐步调用原 120 赫兹步进器；切档不吞伤害、计时、格挡、抽取', async () => {
    function run(mode: PowerMode, change = false) {
      const d = display(mode);
      const { game, render } = duel(d.canvas);
      const step = vi.spyOn(game, 'step');
      render.mockClear();
      const trace = [];
      for (let i = 0; i < 600; i++) {
        if (i === 40) game.castStyleSkill();
        if (i === 120) game.triggerDash();
        if (change && i % 100 === 0) setPowerMode(modes[i / 100 % 3]);
        d.step();
        if (i % 20 === 19) trace.push(game.getHud());
      }
      const { elapsed, hud } = game.getView();
      game.stop();
      expect(hud.opponentHp).toBeLessThan(hud.opponentMaxHp);
      expect(step.mock.calls.length).toBeGreaterThan(1190);
      if (!change) expect(render.mock.calls.length).toBe(mode === 'rich' ? 600 : 300);
      return { elapsed, hud, steps: step.mock.calls.length, trace, next: Math.random() };
    }
    const ref = run('rich');
    expect(await digest(JSON.stringify(ref))).toBe('014db46eeca7579470c213afddab2ead19342911054ed01d082e2487fd05ba12');
    expect(run('eco')).toEqual(ref);
    expect(run('still')).toEqual(ref);
    expect(run('rich', true)).toEqual(ref);
    console.info('论道', JSON.stringify({ steps: ref.steps, elapsed: ref.elapsed, hp: ref.hud.playerHp, enemy: ref.hud.opponentHp }));
  });

  it('离线十分钟：灵气、灵田、成丹、在炉进度和序列化全文逐字一致', async () => {
    display('rich'); // Seed before the first log entry is created.
    const base = createInitialState(start, () => .5);
    base.realmIndex = 4;
    base.discoveredCodex.unshift('codex_herb_green');
    base.unlockedSystems = [...REALMS[4].unlocksSystems];
    base.caveLeylines = [];
    base.herbs = { green_spirit_grass: 0 };
    for (const col of [0, 1]) base.caveGrid[0][col] = { row: 0, col, buildingId: 'herb_plot', level: 1,
      farm: { herbId: 'green_spirit_grass', progressSec: 30, plantedAt: start - 30_000 } };
    const rows = modes.map(mode => {
      display(mode);
      const s = resumeCultivation(structuredClone(base), start + 600_000);
      expect(s.qi).toBeGreaterThan(base.qi);
      expect(s.pendingOfflineSummary?.garden).toMatchObject({ picked: 4, used: 4 });
      expect(s.pills.qi_gathering_pill).toBe(1);
      expect(s.alchemy.batch).toBeTruthy();
      return { save: serializeSave(s, s.lastSavedAt), qi: s.qi, garden: s.pendingOfflineSummary?.garden, batch: s.alchemy.batch };
    });
    expect(await digest(rows[0].save)).toBe('075e285d3e64161f458d8ec7c87a5de02c2f4bc7706cecbcd47072768134397b');
    expect(rows[1]).toEqual(rows[0]);
    expect(rows[2]).toEqual(rows[0]);
    console.info('离线', JSON.stringify({ qi: rows[0].qi, garden: rows[0].garden }));
  });
});

describe('画卷收放 · 每次挂载只有一条可撤销的帧链', () => {
  it.each(['幻境', '论道'])('%s：隐藏期间不绘、不排队、不被换档与尺寸回调唤醒，复显不追打', kind => {
    const d = display();
    d.hide(true);
    const a = kind === '幻境' ? tower(d.canvas) : null;
    const b = a ? null : duel(d.canvas);
    const time = () => a ? a.game['formTime'] : b!.game.getView().elapsed;
    const paints = () => a ? d.draws() : b!.render.mock.calls.length;
    const pause = (value: boolean) => a ? a.game.setSuspended(value) : b!.game.setPaused(value);
    expect(d.frames.size).toBe(0);
    expect(paints()).toBe(0);
    d.hide(false);
    expect(d.frames.size).toBe(1);
    for (const [mode, pixels] of [['rich', 760], ['eco', 475], ['still', 380]] as const) {
      setPowerMode(mode);
      expect(d.canvas.width).toBe(pixels);
      expect(d.canvas.height).toBe(pixels * .6);
      for (let i = 0; i < 60; i++) d.step();
      const before = time(), count = paints();
      expect(before).toBeGreaterThan(0);
      expect(count).toBeGreaterThan(0);
      const [late] = d.frames.values();
      d.hide(true);
      expect(d.frames.size).toBe(0);
      d.resize.forEach(notify => notify());
      setPowerMode('eco');
      d.step(3600_000);
      late(performance.now());
      expect(time()).toBe(before);
      expect(paints()).toBe(count);
      expect(d.frames.size).toBe(0);
      d.hide(false);
      d.step();
      expect(paints()).toBeGreaterThan(count);
      expect(time() - before).toBeLessThan(.02);
      pause(true);
      expect(d.frames.size).toBe(0);
      d.step(1000);
      pause(false);
      expect(d.frames.size).toBe(1);
    }
    a?.game.destroy();
    b?.game.stop();
    const final = paints();
    d.hide(true);
    d.hide(false);
    setPowerMode('rich');
    expect([d.frames.size, d.resize.size, paints()]).toEqual([0, 0, final]);
  });

  it('幻境：满屏跳字与墨粒随档即时收束，切极静立刻停震', () => {
    const d = display();
    const { game } = tower(d.canvas);
    const stats = game['getEffectiveCombatStats']();
    for (let i = 0; i < 40; i++) game['spawnEnemy']('grunt', { x: 40 + i, y: 120 });
    for (const enemy of [...game['enemies'].values()]) {
      game['showDamage'](enemy, 1, false, '#fff');
      game['handleEnemyKilled'](enemy, stats, 0);
    }
    const counts = () => [game['floatingNums'].length, game['particles'].length];
    expect(counts()).toEqual([32, 96]);
    setPowerMode('eco');
    expect(counts()).toEqual([16, 48]);
    game['addShake'](5);
    expect(game['shake']).toBeGreaterThan(0);
    setPowerMode('still');
    game['addShake'](5);
    expect(game['shake']).toBe(0);
    expect(counts()).toEqual([16, 0]);
  });

  it('论道：减半跳字与墨粒不挤掉关键招式，极静消除伤闪和震屏', () => {
    const d = display();
    const { game } = duel(d.canvas);
    const fx = game['feedback'];
    const point = { x: 100, y: 150 };
    const effect = fx.effect('pojun', point, 20, .5);
    for (const [mode, numbers, motes] of [['rich', 28, 96], ['eco', 14, 48], ['still', 14, 0]] as const) {
      setPowerMode(mode);
      for (let i = 0; i < 40; i++) {
        fx.number(point, i, 'normal');
        fx.scatter(point, 'critical', 6);
      }
      expect([fx.numbers.length, fx.particles.length]).toEqual([numbers, motes]);
      expect(fx.effects[0]).toBe(effect);
    }
    fx.shake = 1;
    game['ultimateFlash'] = .4;
    game['perfectDodgeFlash'] = .2;
    expect(game.getView()).toMatchObject({ reducedMotion: true, shake: 0, ultimateFlash: 0, hud: { perfectDodgeFlash: 0 } });
  });
});

it('锁妖塔本阵：实画不改同一输入带与 120 刻计时；窄幅墨粒减半，极静留警场', () => {
  const d = display();
  vi.stubGlobal('Path2D', class {});
  const context = d.canvas.getContext('2d')!;
  const view = projection(true);
  const initial = createInitialState(start, () => .5);
  const setup = makeInkSetup(initial, { form: 'blade', stance: 'A', auto: true }, 1);
  function run(mode: PowerMode, draw: boolean) {
    setPowerMode(mode);
    const battle = createArena(setup);
    const ink = new InkMotion(battle);
    const clock = new ArenaClock();
    const cadence = new PaintCadence();
    const peak = { particles: 0, real: 0, frames: 0 };
    for (let frame = 0; frame <= 450; frame++) {
      const now = frame * 1000 / 60;
      if (frame === 80) queueInput(battle, { type: 'guard' });
      if (frame === 120) queueInput(battle, { type: 'dash' });
      const batch = clock.sample(now, 1);
      for (let n = 0; n < batch.ticks && battle.status === 'running'; n++) {
        stepArena(battle);
        ink.observe(battle);
      }
      if (!draw || !batch.draw || !cadence.due(now)) continue;
      const quiet = mode === 'still';
      const use = paintArena(view, context, battle, true, quiet, ink.frame(view, battle.tick, batch.alpha, quiet), undefined, mode);
      peak.particles = Math.max(peak.particles, use.particles);
      peak.real = Math.max(peak.real, use.effects);
      peak.frames++;
    }
    return { result: inkResult(battle), tick: battle.tick, hp: battle.player.hp, peak };
  }
  const { peak: ignored, ...unpainted } = run('rich', false);
  expect(ignored.frames).toBe(0);
  for (const mode of modes) {
    const { peak, ...drawn } = run(mode, true);
    expect(drawn).toEqual(unpainted);
    expect(peak.particles).toBeLessThanOrEqual({ rich: 32, eco: 16, still: 0 }[mode]);
    if (mode !== 'still') expect(peak.particles).toBeGreaterThan(0);
    expect(peak.real).toBeGreaterThan(0);
    expect(peak.frames).toBe(mode === 'rich' ? 451 : 226);
  }
});
