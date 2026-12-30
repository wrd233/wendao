import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSectRts, dispatchCount, dispatchTroops, stepSectRts, RTS_STEP } from '../../engine/sectRtsEngine';
import { paintDpr, setPowerMode, type PowerMode } from '../../utils/powerProfile';
import { FORMATIONS, orderPreview } from './sectRtsOrders';
import { SectRtsStageClock, type SectRtsSpeed } from './sectRtsStageClock';
import { SectRtsFrames } from './sectRtsPresentation';

afterEach(() => {
  setPowerMode(null);
  vi.unstubAllGlobals();
});

function frameHost() {
  let id = 0;
  const requests = new Map<number, FrameRequestCallback>();
  return {
    requests,
    requestAnimationFrame(callback: FrameRequestCallback) {
      requests.set(++id, callback);
      return id;
    },
    cancelAnimationFrame(handle: number) { requests.delete(handle); },
    fire(now: number) {
      const queue = [...requests.values()];
      requests.clear();
      for (const frame of queue) frame(now);
    },
  };
}

function launch() {
  const battle = createSectRts('jade_spring', 'water');
  expect(dispatchTroops(battle, 'home', 'west', .75)).toBe(true);
  return battle;
}

function simulate(mode: PowerMode, speed: SectRtsSpeed, duration: number) {
  vi.stubGlobal('window', { devicePixelRatio: 3 });
  setPowerMode(mode);
  const host = frameHost();
  const battle = launch();
  const clock = new SectRtsStageClock();
  let paints = 0;
  const loop = new SectRtsFrames(host, {
    covered: () => false,
    wake: () => clock.reset(0, speed),
    frame: (now, paint) => {
      clock.advance(battle, now);
      if (paint) paints++;
    },
  });
  loop.sync();
  const frames = duration * 120 / 1000;
  for (let n = 0; n <= frames; n++) host.fire(n * duration / frames);
  loop.stop();
  expect(host.requests.size).toBe(0);
  return { state: JSON.stringify(battle), paints, dpr: paintDpr() };
}

describe('夺脉 · 同一场战局，调节的是演出和流速', () => {
  it.each([
    ['rich', 2, 60], ['eco', 1.25, 30], ['still', 1, 30],
  ] as const)('%s 档在高像素屏限绘，常速、疾行、缓行逐帧还原同一实战', (mode, dpr, fps) => {
    const expected = launch();
    for (let i = 0; i < 600; i++) stepSectRts(expected, RTS_STEP);
    for (const [speed, duration] of [[1, 12000], [1.5, 8000], [.75, 16000]] as const) {
      const actual = simulate(mode, speed, duration);
      expect(actual.paints).toBe(fps * duration / 1000 + 1);
      expect(actual.dpr).toBe(dpr);
      expect(actual.state).toBe(JSON.stringify(expected));
    }
  });

  it('暂歇仍可布阵发兵，保留未满一拍的余量；迟到的旧时间戳不重复推进', () => {
    const battle = createSectRts('jade_spring', 'water');
    const clock = new SectRtsStageClock();
    clock.reset(0, 1);
    clock.advance(battle, 14, 0);
    expect(dispatchTroops(battle, 'home', 'west', .75)).toBe(true);
    const issued = JSON.stringify(battle);
    clock.advance(battle, 3000);
    clock.advance(battle, 4100, 1.5);
    clock.advance(battle, 4090);
    clock.advance(battle, 4103);
    expect(JSON.stringify(battle)).toBe(issued);
    clock.advance(battle, 4104);
    expect(battle.time).toBe(RTS_STEP);
    expect(battle.armies[0].progress).toBeGreaterThan(0);
  });

  it('后台与重温交叠不串拍：不绘制、不预约、不偷走原来的暂停或重复发兵', () => {
    const battle = launch();
    const host = frameHost();
    const clock = new SectRtsStageClock();
    let now = 0;
    let hidden = false;
    let rehearse = false;
    const draw = vi.fn();
    clock.reset(now, 1);
    const loop = new SectRtsFrames(host, {
      covered: () => hidden || rehearse,
      wake: () => clock.rebase(now),
      frame: (time, paint) => {
        clock.advance(battle, time);
        if (paint) draw();
      },
    });
    loop.sync();
    loop.sync();
    expect(host.requests.size).toBe(1);
    host.fire(now = 39);
    const staged = JSON.stringify(battle);
    const stale = [...host.requests.values()][0];
    hidden = true;
    loop.sync();
    rehearse = true;
    loop.sync();
    hidden = false;
    loop.sync();
    expect(host.requests.size).toBe(0);
    now = 34000;
    rehearse = false;
    loop.sync();
    stale(34001);
    expect(draw).toHaveBeenCalledTimes(1);
    expect(host.requests.size).toBe(1);
    expect(JSON.stringify(battle)).toBe(staged);
    host.fire(now += 1);
    expect(battle.time).toBe(2 * RTS_STEP);
    clock.advance(battle, now, 0);
    rehearse = true;
    loop.sync();
    now += 90000;
    rehearse = false;
    loop.sync();
    host.fire(now += 2000);
    expect(battle.time).toBe(2 * RTS_STEP);
    expect(battle.armies).toHaveLength(1);
    hidden = true;
    host.fire(now += 1500); // A frame delivered before visibilitychange must stop too.
    expect(host.requests.size).toBe(0);
    expect(draw).toHaveBeenCalledTimes(3);
    loop.stop();
  });

  it('点选只给建议，没有指令副作用；阵势只改变引擎原有出兵比例', () => {
    const battle = createSectRts('jade_spring', 'fire');
    const original = JSON.stringify(battle);
    const board = { width: 1280, height: 800, scale: 1.2 };
    const preview = orderPreview(battle, board, battle.nodes.home, 200);
    expect(preview?.target).toBe('west');
    expect(orderPreview(battle, board, battle.nodes.home, 220, battle.nodes.home)).toBeNull();
    expect(JSON.stringify(battle)).toBe(original);
    for (const ratio of [1, .75, .5, .25] as const) {
      const run = createSectRts('jade_spring', 'fire');
      const expected = dispatchCount(run.nodes.home, ratio);
      expect(FORMATIONS[ratio].name).toBeTruthy();
      expect(dispatchTroops(run, 'home', 'west', ratio)).toBe(true);
      const sent = run.armies.reduce((n, wave) => n + wave.troops, 0);
      const pending = run.orders.reduce((n, order) => n + order.remaining, 0);
      expect(pending + sent).toBe(expected);
    }
  });
});
