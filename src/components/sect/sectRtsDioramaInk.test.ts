import { afterEach, describe, expect, it, vi } from 'vitest';
import { RTS_MAP_IDS } from '../../data/sectRts';
import {
  createSectRts, dispatchTroops, RTS_STEP, stepSectRts, type RtsBattle,
} from '../../engine/sectRtsEngine';
import { boardPoint, dioramaBoard, drawSectRts, type BattleMotion, type DragLine } from './sectRtsCanvas';
import { drawBuilding, reliefAt, siteKey, towerTip } from './sectRtsBuildings';
import { columnRanks, exposedSpans, interceptText } from './sectRtsColumns';

// A recording brush, not a battle mock. Run the actual view against live engine
// objects; invalid path coordinates, unbalanced transforms and cache misses count.
function inkTrace() {
  const trace = { text: [] as string[], sheets: new Set<HTMLCanvasElement>(), panels: 0, layers: 0, depth: 0, glints: 0, angles: [] as number[] };
  const gradient = { addColorStop() {} };
  const noop = (...args: unknown[]) => {
    if (args.some(n => typeof n === 'number' && !Number.isFinite(n))) throw new Error('坐标越界');
  };
  const brush = new Proxy({
    globalAlpha: 1,
    createLinearGradient: () => gradient,
    createRadialGradient: () => { trace.glints++; return gradient; },
    measureText: (s: string) => ({ width: Array.from(s).length * 9 }),
    fillText: (s: string) => trace.text.push(s),
    drawImage: (sheet: HTMLCanvasElement) => { trace.panels++; trace.sheets.add(sheet); },
    save: () => { trace.depth++; },
    restore() { if (--trace.depth < 0) throw new Error('画笔未配对'); },
    rotate: (angle: number) => trace.angles.push(angle),
  }, { get: (obj, id) => Reflect.get(obj, id) ?? noop }) as unknown as CanvasRenderingContext2D;
  vi.stubGlobal('Path2D', class {});
  vi.stubGlobal('document', {
    createElement() { trace.layers++; return { getContext: () => brush }; },
  });
  return { trace, brush };
}

function air(reduced = false, eco = false): BattleMotion {
  return { now: 0, ripples: new Map(), nodes: new WeakMap(), impact: null, sealWave: null,
    sovereignWave: null, reduced, eco };
}

function clash() {
  const r = createSectRts('jade_spring', 'metal');
  for (const id of ['west', 'ford', 'shrine']) {
    r.nodes[id].owner = 'player';
    r.nodes[id].troops = 22;
  }
  r.nodes.tower.owner = 'enemy';
  return r;
}

const board = dioramaBoard(390, 844, 'jade_spring');
function frame(ctx: CanvasRenderingContext2D, r: RtsBattle, motion: BattleMotion, drag: DragLine | null = null) {
  drawSectRts(ctx, board, r, null, drag, .5, null, null, null, null, motion);
}

afterEach(() => vi.unstubAllGlobals());

describe('夺脉 · 山台与飞剑只读实战', () => {
  it('同阶形制只制一版；涨兵不重刻，改建、易主或成圣才换版', () => {
    const { brush, trace } = inkTrace();
    const n = clash().nodes.west;
    const time = air();
    const stamp = () => drawBuilding(brush, n, time, 2, 1, true);
    const versions = new Set([siteKey(n)]);
    stamp();
    const initial = trace.layers;
    n.troops++;
    stamp();
    expect(trace.layers).toBe(initial);
    n.level = 2;
    versions.add(siteKey(n)); stamp();
    n.kind = 'tower';
    versions.add(siteKey(n)); stamp();
    const tip = towerTip(n);
    n.holy = 'slayer_tower';
    versions.add(siteKey(n)); stamp();
    expect(towerTip(n)).toBeLessThan(tip);
    n.owner = 'rival';
    versions.add(siteKey(n)); stamp();
    expect(versions.size).toBe(5);
    const reprints = trace.layers;
    for (let i = 0; i < 20; i++) { time.now += 25; stamp(); }
    expect(trace.layers).toBe(reprints);
    expect(trace.panels).toBe(26);
    expect(trace.sheets.size).toBe(5);
    expect(trace.depth).toBe(0);
  });

  it('升阶仅一次拔高；极静不弹跳，旌旗与悬剑不随画帧晃动', () => {
    const n = clash().nodes.tower;
    const a = air();
    expect(reliefAt(n, 4, a).age).toBe(1);
    n.level = 2;
    expect(reliefAt(n, 2, a).age).toBe(0);
    a.now = 80;
    const m = reliefAt(n, 2, a);
    expect(m.age).toBeGreaterThan(0);
    expect(m.hop).toBeLessThan(0);
    a.reduced = true;
    expect(reliefAt(n, 2, a).age).toBe(1);
    expect(Math.abs(reliefAt(n, 2, a).hop)).toBeLessThan(1e-9);
    const { brush, trace } = inkTrace();
    // Prime the cache so only dynamic transforms are compared.
    drawBuilding(brush, n, a, 5, 1, true);
    trace.angles.length = 0;
    drawBuilding(brush, n, a, 5, 1, true);
    const before = trace.angles.splice(0);
    a.now += 575;
    drawBuilding(brush, n, a, 5, 1, true);
    expect(trace.angles).toEqual(before);
  });

  it('弯路警示在真实射程启止，重合塔域只染一次，切点与路外不涂红', () => {
    const a = { x: 0, y: 0 }, b = { x: 20, y: 0 };
    const towers = [{ x: 10, y: 3, range: 5 }, { x: 15, y: 0, range: 2 }];
    expect(exposedSpans(a, b, towers)).toEqual([[.3, .85]]);
    expect(exposedSpans(b, a, towers)).toEqual([[.15, .7]]);
    expect(exposedSpans(a, b, [{ x: 2, y: 0, range: 3 }])).toEqual([[0, .25]]);
    expect(exposedSpans(a, b, [{ x: 1, y: 5, range: 5 }, { x: 40, y: 0, range: 3 }])).toEqual([]);
  });

  it('全图横卷、竖卷每峰恰绘一座，每座恰题一枚兵印', () => {
    const { brush, trace } = inkTrace();
    for (const id of RTS_MAP_IDS) {
      const r = createSectRts(id, 'metal');
      const total = Object.keys(r.nodes).length;
      for (const [w, h] of [[1280, 800], [390, 844]]) {
        trace.text.length = 0;
        trace.panels = 0;
        drawSectRts(brush, dioramaBoard(w, h, id), r, null, null, .5, null, null, null, null, air());
        expect(trace.panels, id).toBe(total);
        expect(trace.text.filter(text => /^\d+$/.test(text)), id).toHaveLength(total);
        expect(trace.depth, id).toBe(0);
      }
    }
  });

  it('三档云气渐收，极静不画游雾而山台仍在', () => {
    const { brush, trace } = inkTrace();
    const r = createSectRts('jade_spring', 'metal');
    frame(brush, r, air());
    const counts = [air(), air(false, true), air(true, true)].map(mode => {
      trace.panels = trace.glints = 0;
      frame(brush, r, mode);
      expect(trace.panels).toBe(Object.keys(r.nodes).length);
      return trace.glints;
    });
    expect(counts).toEqual([5, 2, 0]);
  });

  it('多峰牵光显示实际合兵数，军令未发不改兵力', () => {
    const { trace, brush } = inkTrace();
    const r = clash();
    const before = JSON.stringify(r);
    frame(brush, r, air(), { sources: new Set(['home', 'west', 'ford', 'shrine']),
      target: 'tower', lockedAt: 0, point: boardPoint(board, r.nodes.tower) });
    expect(trace.text).toContain('→ 49');
    expect(JSON.stringify(r)).toBe(before);
    expect(trace.panels).toBe(Object.keys(r.nodes).length);
    expect(trace.depth).toBe(0);
  });

  it('真正开火才报减员；同拍多击不猜数，波次极密仍逐队可见', () => {
    const r = clash();
    dispatchTroops(r, 'shrine', 'tower', 1);
    for (let i = 0; i < 500 && !r.effects.some(e => e.type === 'shot'); i++) stepSectRts(r, RTS_STEP);
    const shot = r.effects.find(e => e.type === 'shot');
    if (!shot) throw new Error('未发生拦截');
    expect(interceptText(r, shot)).toBe('截击 −1');
    const wave = r.armies[0];
    expect(columnRanks(wave, 400, false)).toBe(1);
    expect(columnRanks(wave, 1, true)).toBeLessThanOrEqual(3);
    r.effects.push({ ...shot });
    expect(interceptText(r, shot)).toBe('截击');
  });

  it('同一场十秒混战，三档调用绘制与不绘制的引擎状态逐项相同', { timeout: 20_000 }, () => {
    const { trace, brush } = inkTrace();
    function replay(motion: BattleMotion | null) {
      const r = clash();
      for (const id of ['home', 'west', 'shrine', 'ford']) dispatchTroops(r, id, 'tower', .75);
      dispatchTroops(r, 'enemy', 'shrine', .75, 'enemy');
      for (let i = 1; i <= 500; i++) {
        stepSectRts(r, RTS_STEP);
        if (motion && i % (motion.eco ? 2 : 1) === 0) {
          motion.now = i * 20;
          frame(brush, r, motion);
        }
      }
      return JSON.stringify(r);
    }
    const control = replay(null);
    for (const motion of [air(), air(false, true), air(true, true)]) {
      trace.text.length = 0;
      expect(replay(motion)).toBe(control);
      expect(trace.text.some(t => t.startsWith('截击'))).toBe(true);
      expect(trace.depth).toBe(0);
    }
  });
});
