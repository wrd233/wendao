import type { Defense, Effect, Point } from '../../../engine/caveDao/defenseTypes';
import { TICKS } from '../../../engine/caveDao/defenseField';
import type { PowerMode } from '../../../utils/powerProfile';
import { GILT, JADE, VERMILION, TAU, contour, line, oval, trigrams, wash, type Brush } from './formationInk';
import { project, type ValleyView } from './valleyView';

const colors: Record<Effect['kind'], string> = {
  sword: '#ffe9a0', cannon: '#ff7c3f', hit: '#ffefaf', chain: '#86edff', rune: '#87ddff',
  warp: '#b899fe', hex: '#ebb4fc', meteor: '#ff8644', coreFall: '#ffe59c', slash: JADE,
  death: GILT, seal: VERMILION, clone: '#94e7ff', summon: '#f2ccfb', build: GILT,
  pulse: '#d8b5ff', shock: '#ffcd79', thunder: '#d5edff', heal: '#7cffa5', freeze: '#80d9ff',
  move: JADE, leak: VERMILION, wave: '#ffb586',
};

function sparks(c: Brush, p: Point, color: string, progress: number, radius: number, n: number, seed: number) {
  for (let i = 0; i < n; i++) {
    const a = i * TAU / n + seed;
    const far = radius * (.72 + .28 * Math.cos(seed + i * 23)) * progress;
    const x = Math.cos(a), y = Math.sin(a) * .76;
    const stem = Math.max(0, far - radius * .18);
    line(c, { x: p.x + x * stem, y: p.y + y * stem }, { x: p.x + x * far, y: p.y + y * far }, color, 1.53);
  }
}

function arc(c: Brush, a: Point, b: Point, color: string, phase: number, u: number, height: number) {
  const at = (t: number) => ({
    x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * height,
  });
  const points = Array.from({ length: 13 }, (_, i) => at(Math.max(0, phase - .52 + .52 * i / 12)));
  contour(c, points, undefined, color + '42', u * 6.2);
  contour(c, points, undefined, color, u * 2.32);
  const head = points.at(-1)!;
  oval(c, head.x, head.y, u * 3.4, u * 3.4, '#fffbe2');
}

function draw(c: Brush, v: ValleyView, fx: Effect, age: number, mode: PowerMode) {
  const color = colors[fx.kind], u = v.unit;
  const p = project(v, fx.to), a = project(v, fx.from);
  const special = fx.kind === 'meteor' || fx.kind === 'coreFall';
  const flash = mode === 'still';
  const burst = fx.kind === 'hit' && fx.value > 150;
  const t = age / (special || burst ? TICKS : fx.kind === 'hit' ? 6 : 13);
  if (t >= 1) return false;
  c.save();
  c.globalAlpha = special ? .94 : flash ? .65 : 1 - t * t;
  const spread = flash ? .72 : Math.sqrt(t);
  const n = flash ? 0 : mode === 'eco' ? 5 : 10;
  const radius = u * (16 + spread * 25);
  if (special) {
    const progress = Math.min(1, age / (7 + 5 * fx.value));
    const head = { x: p.x + 74 * u * (1 - progress), y: p.y - (v.height * .48 + 26) * (1 - progress) };
    if (!flash && progress < 1) {
      const tail = { x: head.x + 30 * u, y: head.y - 105 * u };
      const streak = c.createLinearGradient(head.x, head.y, tail.x, tail.y);
      streak.addColorStop(0, color);
      streak.addColorStop(1, color + '00');
      line(c, tail, head, streak, u * 9);
      wash(c, head.x, head.y, u * 31, u * 31, color + 'ed');
      oval(c, head.x, head.y, 9 * u, 12 * u, '#ffffd9', '#ff8759', u * 1.7, .31);
    }
    const r = (38 + 31 * progress) * u;
    if (progress === 1) c.globalAlpha = Math.max(0, 1 - (age - 7 - 5 * fx.value) / 4);
    oval(c, p.x, p.y, r, r * .56, color + '1c', color + 'bc', u * 1.48);
    if (fx.kind === 'coreFall') trigrams(c, p.x, p.y, r, r * .56, color);
  } else if (fx.kind === 'pulse' || fx.kind === 'shock') {
    const reach = fx.value * spread;
    oval(c, p.x, p.y, reach * v.sx, reach * v.sy, color + '16', color, 2 * u);
    trigrams(c, p.x, p.y, reach * v.sx, reach * v.sy, color);
    if (fx.kind === 'pulse') line(c, a, p, color, u * 2);
  } else if (fx.kind === 'chain' || fx.kind === 'thunder') {
    if (fx.kind === 'thunder') { a.x = p.x; a.y = 0; }
    const bolts = Array.from({ length: 8 }, (_, i) => {
      const k = i / 7;
      const drift = i === 0 || i === 7 || flash ? 0 : u * 10 * Math.sin(172 * i + fx.id);
      return { x: a.x + (p.x - a.x) * k + drift, y: a.y + (p.y - a.y) * k - 8 * u - drift };
    });
    contour(c, bolts, undefined, '#23e2ff7e', 7 * u);
    contour(c, bolts, undefined, '#e1faff', 2.15 * u);
  } else if (fx.kind === 'freeze' || fx.kind === 'heal' || fx.kind === 'warp' || fx.kind === 'hex' || fx.kind === 'seal') {
    oval(c, p.x, p.y, radius, radius * .55, color + '47', color, 1.7 * u);
    trigrams(c, p.x, p.y, radius * .9, radius * .46, color);
    if (!flash) arc(c, a, p, color, Math.min(1, t * 2), u, u * 25);
  } else if (fx.kind === 'slash') {
    c.translate(p.x, p.y - 8 * u);
    c.rotate(flash ? 0 : t * 2);
    c.scale(u, u * .65);
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.arc(0, 0, 42 + spread * 28 + i * 5, i * 2, i * 2 + 1.83);
      c.strokeStyle = i ? JADE : GILT;
      c.lineWidth = 4.7 - i * 1.6;
      c.stroke();
    }
  } else if (fx.kind === 'sword' || fx.kind === 'cannon' || fx.kind === 'rune' || fx.kind === 'move') {
    const from = { x: a.x, y: a.y - 25 * u };
    const to = { x: p.x, y: p.y - 6 * u };
    if (!flash) arc(c, from, to, color, Math.min(1, t * 2.6), u, (fx.kind === 'cannon' ? 42 : 11) * u);
    if (fx.kind === 'cannon') {
      const zone = radius * 1.7;
      wash(c, to.x, to.y, zone, zone, '#ff813d72');
      oval(c, to.x, to.y, zone, zone * .71, undefined, '#ffd094', 1.8 * u);
      sparks(c, to, color, spread, zone * 1.31, n, fx.id);
    } else oval(c, to.x, to.y, 6 * u, 4 * u, color);
  } else if (fx.kind === 'hit' || fx.kind === 'death') {
    const to = { x: p.x, y: p.y - 8 * u };
    const r = (burst ? 85 : 19) * u;
    if (burst) {
      wash(c, p.x, p.y, r, r * .76, '#ff993681');
      oval(c, p.x, p.y, spread * r, spread * r * .73, undefined, '#ffdf89', u * 2.7);
    }
    sparks(c, to, color, spread, r, n, fx.id);
    if (flash) oval(c, to.x, to.y, u * 5, u * 5, color);
  } else {
    const rise = (flash ? 7 : 28 * (1 - t)) * u;
    oval(c, p.x, p.y, radius, radius * .49, color + '35', color, u * 1.5);
    if (!flash) {
      const g = c.createLinearGradient(p.x, p.y, p.x, p.y - rise * 3);
      g.addColorStop(0, color + 'b0');
      g.addColorStop(1, color + '00');
      c.fillStyle = g;
      c.fillRect(p.x - radius * .46, p.y - rise * 3, radius * .92, rise * 3);
    }
  }
  c.restore();
  return true;
}

export function paintEffects(c: Brush, v: ValleyView, g: Defense, mode: PowerMode, phase: number) {
  const limit = mode === 'rich' ? 36 : mode === 'eco' ? 18 : 9;
  let count = 0;
  for (let i = g.effects.length - 1; i >= 0 && count < limit; i--) {
    const effect = g.effects[i];
    if (draw(c, v, effect, g.tick - effect.tick + phase, mode)) count++;
  }
  return count;
}
