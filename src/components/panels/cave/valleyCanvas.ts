import type { Ally, Defense, Enemy, Point, Valley } from '../../../engine/caveDao/defenseTypes';
import { MONSTERS } from '../../../data/caveDao/defenseData';
import { TICKS } from '../../../engine/caveDao/defenseField';
import { getPowerMode, paintDpr, type PowerMode } from '../../../utils/powerProfile';
import { GILT, INK, JADE, VERMILION, line, oval, shape, trigrams, wash, serif, TAU, type Brush } from './formationInk';
import { landscape } from './valleyLandscape';
import { ValleyAtlas, allyStamp } from './valleyMiniatures';
import { project, type ValleyView } from './valleyView';
import { paintEffects } from './valleyEffects';

interface PaintOptions {
  selected?: number | null;
  rally?: number | null;
  target?: Point | null;
  range?: number;
  phase?: number;
  now?: number;
}

interface Terrain {
  width: number;
  height: number;
  dpr: number;
  map: Valley;
  canvas: HTMLCanvasElement;
  atlas: ValleyAtlas;
  tick: number;
  poses: Map<number, Point>;
  previous: Map<number, Point>;
}
const layers = new WeakMap<HTMLCanvasElement, Terrain>();

function prepare(canvas: HTMLCanvasElement, v: ValleyView, map: Valley) {
  const dpr = paintDpr();
  const old = layers.get(canvas);
  if (old && old.map === map && old.width === v.width && old.height === v.height && old.dpr === dpr) return old;
  const image = document.createElement('canvas');
  image.width = canvas.width = Math.max(1, Math.round(v.width * dpr));
  image.height = canvas.height = Math.max(1, Math.round(v.height * dpr));
  const c = image.getContext('2d');
  if (!c) return;
  c.setTransform(image.width / v.width, 0, 0, image.height / v.height, 0, 0);
  landscape(c, v, map);
  const cache: Terrain = {
    width: v.width, height: v.height, dpr, map, canvas: image, atlas: old?.atlas ?? new ValleyAtlas(),
    tick: -1, poses: new Map(), previous: new Map(),
  };
  layers.set(canvas, cache);
  canvas.dataset.terrainBuilds = String(Number(canvas.dataset.terrainBuilds ?? 0) + 1);
  canvas.dataset.dpr = String(dpr);
  return cache;
}

function floor(c: Brush, v: ValleyView, g: Defense, now: number, mode: PowerMode, options: PaintOptions) {
  const u = v.unit;
  const pulse = mode === 'still' ? 0 : Math.sin(now / 535);
  if (mode === 'rich') {
    for (let i = 0; i < 3; i++) {
      const f = (now / 43000 + .39 * i) % 1;
      wash(c, f * v.width, v.height * (.13 + .27 * i), .28 * v.width, 18 * u, '#efffe719');
    }
  }
  const land = g.map.terrain;
  function mark(at: Point, text: string, color: string, reach = 0) {
    const p = project(v, at);
    if (reach) oval(c, p.x, p.y, reach * v.sx, reach * v.sy, color + '28', color + 'aa', 1.2);
    const y = p.y + (reach ? 0 : 19 * u);
    const radius = Math.max(10, u * 12);
    wash(c, p.x, y, radius * 2, radius * 2, color + '79');
    oval(c, p.x, y, radius, radius, '#0c1929dc', color, 1.2);
    c.fillStyle = color;
    c.font = 'bold ' + Math.max(12, 13 * u) + 'px ' + serif;
    c.fillText(text, p.x, y);
  }
  if (land.kind === 'bamboo') {
    for (const i of land.pads) mark(g.map.pads[i], '雾', JADE);
  } else if (land.kind === 'marsh') {
    c.setLineDash([4, 7]);
    line(c, project(v, land.entrance), project(v, land.exit), '#e5a9ff9c', 2);
    c.setLineDash([]);
    mark(land.entrance, '入', '#efbaff', 30);
    mark(land.exit, '出', '#b5ffae', 30);
  } else if (land.kind === 'dragon') mark(land.eye, '雷', g.thunderCd ? '#94a3be' : GILT, 32);
  else for (const site of land.sites) {
    const fire = land.kind === 'caldera';
    const period = fire ? 18 : 22;
    const left = period - Math.floor(g.tick / TICKS) % period;
    mark(site, left <= 5 ? String(left) : fire ? '火' : '冰', fire ? '#ff9964' : '#92efff', 112);
  }
  for (const l of g.links) {
    const a = project(v, g.map.pads[l.a]), b = project(v, g.map.pads[l.b]);
    const color = l.kind === 'blaze' || l.kind === 'blade' ? GILT : JADE;
    line(c, a, b, '#04242bd0', u * 6.1);
    line(c, a, b, JADE + '77', u * (5.2 + .56 * pulse));
    line(c, a, b, color, 1.48 * u);
    const t = mode === 'still' ? .5 : .12 + .76 * ((now / 1600 + l.b * .39) % 1);
    const x = a.x + t * (b.x - a.x), y = a.y + t * (b.y - a.y);
    wash(c, x, y, 17 * u, 17 * u, color + 'ca');
    oval(c, x, y, 3.3 * u, 3.3 * u, '#fff5cd');
  }
  for (let i = 0; i < g.map.pads.length; i++) {
    if (g.towers.some(t => t.pad === i)) continue;
    const p = project(v, g.map.pads[i]);
    wash(c, p.x, p.y - u, 26 * u, 18 * u, '#97e5ad63');
    c.save();
    c.translate(p.x, p.y - 1.8 * u);
    c.scale(u, u);
    shape(c, 'M-8 0H8M0 -7V7', undefined, '#073727', 5);
    shape(c, 'M-8 0H8M0 -7V7', undefined, '#def5bf', 2.95);
    c.restore();
  }
  for (const f of g.fires) {
    const p = project(v, f);
    const rx = f.radius * v.sx, ry = f.radius * v.sy;
    if (f.hazard === 'venom') {
      oval(c, p.x, p.y, rx, ry, '#8aff5547', '#c2ff8b', 1.2);
      trigrams(c, p.x, p.y, rx, ry, '#bcff92');
      continue;
    }
    const glow = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, Math.max(rx, ry));
    glow.addColorStop(0, '#6719231a');
    glow.addColorStop(.72, '#d447224d');
    glow.addColorStop(1, '#fb631c63');
    oval(c, p.x, p.y, rx, ry, glow, '#ffb651da', u * 1.2);
    const n = mode === 'rich' ? 16 : 6;
    for (let i = 0; i < n; i++) {
      const a = TAU * i / n;
      const x = p.x + rx * .8 * Math.cos(a), y = p.y + ry * .82 * Math.sin(a);
      const height = mode === 'still' ? 4 : 7 + 5 * Math.sin(12 * a + now / 183);
      line(c, { x, y }, { x: x + 2, y: y - height * u }, '#ffd572c0', u * 2.1);
    }
  }
  const selection = options.rally ?? options.selected;
  if (selection != null && g.map.pads[selection]) {
    const p = project(v, g.map.pads[selection]);
    if (options.range) {
      const rx = v.sx * options.range, ry = v.sy * options.range;
      oval(c, p.x, p.y, rx, ry, '#90ffcf14', JADE + 'dd', 1.6);
      c.setLineDash([4, 5]);
      oval(c, p.x, p.y, rx * .97, ry * .97, undefined, '#ffffc69a', 1);
      c.setLineDash([]);
    }
    oval(c, p.x, p.y, 36 * u, 20 * u, undefined, GILT, 2 * u);
  }
}

function towers(c: Brush, v: ValleyView, g: Defense, atlas: ValleyAtlas) {
  for (const t of g.towers) {
    const p = project(v, t), u = v.unit;
    c.globalAlpha = t.sealed ? .49 : 1;
    atlas.structure(c, t, p.x, p.y, u);
    c.globalAlpha = 1;
    if (t.boost) trigrams(c, p.x, p.y, 32 * u, 18 * u, JADE);
    if (t.sealed) {
      const radius = Math.max(11, 15 * u);
      oval(c, p.x, p.y - 21 * u, radius, radius, '#371229', VERMILION, 1.67);
      c.font = 'bold ' + Math.max(12, 14 * u) + 'px ' + serif;
      c.fillStyle = '#ffdcc0';
      c.fillText((t.frozen ? '冻' : '封') + Math.ceil(t.sealed / TICKS), p.x, p.y - 20 * u);
    }
    if (t.kind !== 'camp') continue;
    const flag = project(v, t.rally);
    c.setLineDash([3 * u, 6 * u]);
    line(c, { x: p.x, y: p.y }, flag, JADE + '89', 1.7 * u);
    c.setLineDash([]);
    oval(c, flag.x, flag.y, 16 * u, 7 * u, '#14634a64', JADE, 1.37 * u);
  }
}

function pennants(c: Brush, v: ValleyView, g: Defense) {
  for (const t of g.towers) {
    if (t.kind !== 'camp') continue;
    const p = project(v, t.rally);
    c.save();
    c.translate(p.x, p.y);
    const u = Math.max(.84, v.unit);
    c.scale(u, u);
    shape(c, 'M0 2V-38', undefined, INK, 3.4);
    shape(c, 'M0 2V-38', undefined, '#ffe6af', 1.2);
    c.translate(0, -8);
    shape(c, 'M0 -29Q6 -32 17 -27L12 -23L17 -18Q8 -21 0 -18Z', '#007966', '#fff2bf', 1.35);
    oval(c, 0, -31, 1.77, 1.77, GILT);
    c.restore();
  }
}

// A unit may advance by more than a tick at double speed. Only interpolate
// adjacent samples: snapping a teleport is preferable to drawing a false path.
function location(cache: Terrain, actor: Enemy | Ally, phase: number) {
  const a = cache.previous.get(actor.id);
  if (!a || (a.x - actor.x) ** 2 + (a.y - actor.y) ** 2 > 144) return actor;
  return { x: a.x + (actor.x - a.x) * phase, y: a.y + (actor.y - a.y) * phase };
}

interface Badge extends Point {
  width: number;
  color: string;
  pct: number;
  boss: string;
}

function actors(c: Brush, v: ValleyView, g: Defense, cache: Terrain, now: number, phase: number) {
  if (g.tick !== cache.tick) {
    cache.previous = g.tick === cache.tick + 1 ? cache.poses : new Map();
    cache.poses = new Map();
    cache.tick = g.tick;
    for (const a of [...g.allies, ...g.enemies]) cache.poses.set(a.id, { x: a.x, y: a.y });
  }
  const u = v.unit;
  const bars: Badge[] = [];
  const wings: Point[] = [];
  const units = [...g.allies, ...g.enemies].map(a => {
    const p = project(v, location(cache, a, phase));
    const flight = a.kind === 'crow' || a.kind === 'thunder_hawk' ? 26 * u + (now ? 2.6 * Math.sin(now / 160 + a.id) : 0) : 0;
    return { a, p, flight };
  });
  units.sort((a, b) => Number(!!a.flight) - Number(!!b.flight) || a.p.y - b.p.y);
  for (const { a, p, flight } of units) {
    const hero = a.kind === 'hero', boss = 'progress' in a && (a.kind === 'lord' || a.kind.startsWith('boss_')) ? MONSTERS[a.kind].name : '', large = a.kind === 'chief' || boss;
    if ('respawn' in a && a.respawn) {
      const radius = Math.max(9, 10.2 * u);
      oval(c, p.x, p.y - 4, radius, radius, '#10292bea', JADE, 1.4);
      c.fillStyle = JADE; c.font = 'bold 12px ' + serif;
      c.fillText(String(Math.ceil(a.respawn / TICKS)), p.x, p.y - 4);
      continue;
    }
    const enemy = 'progress' in a;
    const scale = Math.max(.45, u * (boss ? 1.71 : large ? 1.12 : hero ? .96 : !enemy ? .61 : a.kind === 'golem' ? .81 : .704));
    const x = p.x, y = p.y - flight;
    oval(c, x, p.y + 2 * u, 13 * scale, 5 * scale, flight ? '#230b1c52' : '#0a0e16af');
    if (hero) {
      oval(c, x, p.y, 15 * u, 6.5 * u, '#12665d94', GILT, 1.6 * u);
      wash(c, x, y - 12 * u, 18 * u, 24 * u, '#fdeb7299');
    } else if (enemy && (a.blockedBy !== null || a.slow || a.poison || a.burn)) {
      const color = a.burn ? '#ff6738' : a.poison ? '#a0f869' : a.slow ? '#7ad7ff' : GILT;
      oval(c, x, y, 14 * scale, 5 * scale, color + '4a', color, 1.42);
    } else if (!enemy && a.shield) {
      oval(c, x, y - 11 * scale, 17 * scale, 21 * scale, '#80d4eb49', '#cbf9fa', 1.4);
    }
    if (enemy && (a.shield || a.mirror || a.stun || a.root || a.haste || a.banner)) {
      const color = a.stun || a.root ? GILT : a.mirror ? '#da98ff' : a.shield ? '#80d4eb' : '#ff6245';
      oval(c, x, y - 11 * scale, 17 * scale, 21 * scale, color + '35', color, 1.6);
    }
    if (enemy && a.hidden) c.globalAlpha = .44;
    const kind = enemy ? a.hex ? 'hare' : a.kind : hero && g.options.hero !== 'sword_master' ? g.options.hero : allyStamp(a);
    cache.atlas.actor(c, kind, x, y, scale);
    c.globalAlpha = 1;
    if (enemy && flight) {
      wings.push({ x, y: y - 13 * scale });
      line(c, { x, y: y + 4 }, { x, y: p.y }, '#c9f8ffa6', 1);
    }
    if (boss || hero || large || a.hp < a.maxHp) {
      const height = large || hero ? 40 : 32;
      const width = Math.max(12, (large ? 47 : hero ? 36 : 23) * scale);
      bars.push({ x, y: y - scale * height - 3, width, color: enemy ? '#ff7958' : JADE, pct: a.hp / a.maxHp, boss });
    }
  }
  return { bars, wings };
}

// Place the nameplate in a free pocket if a crow is crossing the boss.
// Work entirely in CSS pixels, after missiles and before the targeting circle.
function badges(c: Brush, v: ValleyView, bars: Badge[], wings: Point[]) {
  const u = v.unit;
  bars.sort((a, b) => b.y - a.y);
  for (const [i, b] of bars.entries()) {
    for (let j = 0; j < i; j++) {
      const other = bars[j];
      if (Math.abs(other.y - b.y) < 5 && Math.abs(other.x - b.x) < (b.width + other.width) / 2) b.y = other.y - (b.boss ? 8 : 5);
    }
    const y = Math.max(18, b.y);
    const left = b.x - b.width / 2;
    c.fillStyle = '#07141b';
    c.fillRect(left - 1, y - 1, b.width + 2, b.boss ? 7 : 4.5);
    c.fillStyle = b.color;
    c.fillRect(left, y, b.width * b.pct, b.boss ? 5 : 2.5);
  }
  for (const b of bars) {
    if (!b.boss) continue;
    const font = Math.max(12, 14 * u), half = font * 2 + 5;
    const close = (x: number, y: number) => wings.some(w => Math.abs(x - w.x) < half + 18 * u && Math.abs(y - w.y) < font + 9 * u);
    const top = Math.max(77, b.y - font * .9);
    let x = b.x;
    if (close(x, top)) {
      for (const side of [b.x > v.width / 2 ? -1 : 1, b.x > v.width / 2 ? 1 : -1]) {
        const next = b.x + side * (2 * half + 5);
        if (next - half > 0 && next + half < v.width && !close(next, top)) { x = next; break; }
      }
    }
    if (x !== b.x) line(c, { x, y: top }, { x: b.x, y: b.y + 2 }, '#edbf81', 1);
    c.fillStyle = '#250e1bf2';
    c.fillRect(x - half, top - font * .7, half * 2, font * 1.4);
    c.fillStyle = '#fee6ad'; c.font = 'bold ' + font + 'px ' + serif;
    c.fillText(b.boss, x, top);
  }
}

export function paintValley(canvas: HTMLCanvasElement, view: ValleyView, map: Valley, g: Defense, options: PaintOptions = {}) {
  if (document.hidden) return;
  const cache = prepare(canvas, view, map);
  const c = canvas.getContext('2d');
  if (!c || !cache) return;
  const mode = getPowerMode();
  const now = mode === 'still' ? 0 : options.now ?? 0;
  const phase = options.phase ?? 1;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(cache.canvas, 0, 0);
  c.setTransform(canvas.width / view.width, 0, 0, canvas.height / view.height, 0, 0);
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  floor(c, view, g, now, mode, options);
  towers(c, view, g, cache.atlas);
  pennants(c, view, g);
  const { bars, wings } = actors(c, view, g, cache, now, phase);
  const count = paintEffects(c, view, g, mode, phase);
  badges(c, view, bars, wings);
  if (options.target) {
    const p = project(view, options.target);
    const selected = options.rally === null || options.rally === undefined ? null : map.pads[options.rally];
    const outside = selected && options.range && Math.hypot(selected.x - options.target.x, selected.y - options.target.y) > options.range;
    const tone = outside ? VERMILION : JADE;
    const r = Math.max(18, 23 * view.unit);
    oval(c, p.x, p.y, r, r, tone + '39', tone, 2.1);
    trigrams(c, p.x, p.y, r * .94, r * .94, '#fff3cc');
    oval(c, p.x, p.y, 3, 3, '#fff3cc');
  }
  const d = canvas.dataset;
  d.paintedFrames = String(Number(d.paintedFrames ?? 0) + 1);
  if (d.power !== mode) d.power = mode;
  if (d.fxCount !== String(count)) d.fxCount = String(count);
  if (d.foes !== String(g.enemies.length)) d.foes = String(g.enemies.length);
  if (d.links !== String(g.links.length)) d.links = String(g.links.length);
}
