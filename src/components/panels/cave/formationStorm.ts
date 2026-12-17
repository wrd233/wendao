import type { Board, Effect, EffectKind, FormationState, Link, Piece, Preview } from '../../../engine/caveDao/types';
import { routePoint } from '../../../engine/caveDao/route';
import type { PowerMode } from '../../../utils/powerProfile';
import { cellCorners, cellPoint, roadPoint, type FormationLayout, type Point } from './formationProjection';
import { COLORS, GILT, INK, JADE, TAU, VERMILION, contour, elementGlyph, gradient, grain, line, oval, serif, trigrams, wash, type Brush } from './formationInk';
import type { FormationAtlas } from './formationRelics';

export interface FormationView {
  state: FormationState;
  preview?: Preview | null;
  selected?: number | null;
  hover?: number | null;
  guideCells?: readonly number[];
  heldSpan?: 1 | 2;
  paused?: boolean;
}

export const FORMATION_BUDGET = {
  rich: { fxLimit: 36, particleLimit: 96 },
  eco: { fxLimit: 18, particleLimit: 36 },
  still: { fxLimit: 9, particleLimit: 0 },
};

interface PaintBudget {
  fxLimit: number;
  particleLimit: number;
  fxCount: number;
  particleCount: number;
}

const threads = { grow: JADE, clash: VERMILION, charge: GILT, ring: '#ffe38d' };
const pulses: Record<EffectKind, string> = {
  ...COLORS, vine: '#a2ff8d', blaze: '#ff8942', rift: '#ffbc5e', pierce: '#fff5b9', tide: '#80e7ff',
  charge: '#ffdf98', thunder: '#72fff1', beam: '#ffda86', implosion: '#c0b3ff', bead: JADE, breach: VERMILION,
};
const strong = (kind: EffectKind) => kind === 'beam' || kind === 'implosion' || kind === 'thunder';
const mix = (a: Point, b: Point, t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const center = (l: FormationLayout, p: Piece) => cellPoint(l, p.cell, p.size);
const widthOf = (l: FormationLayout, p: Piece) =>
  Math.min(l.cellHeight * 1.26, l.cellWidth * 1.21, 126) * p.size * (1 + l.perspective * (Math.floor(p.cell / l.size) - (l.size - 1) / 2));

function trace(c: Brush, edge: Link, from: Point, to: Point, now: number, raised: boolean, live: boolean) {
  const color = threads[edge.kind];
  const loop = edge.kind === 'ring', warning = edge.kind === 'clash';
  c.save();
  c.globalAlpha = raised ? 1 : live ? .52 : warning ? .62 : .78;
  const glow = raised ? 13 : loop ? 10 : 7;
  const a = mix(from, to, .12), b = mix(from, to, .88);
  line(c, a, b, color + '35', glow);
  if (warning) c.setLineDash([3.5, 4]);
  line(c, a, b, '#0c272a', raised ? 6.5 : 4.3);
  line(c, a, b, color, raised ? 3.9 : loop ? 3.1 : 2.3);
  if (loop) {
    line(c, mix(a, b, .17), mix(a, b, .83), '#aeffe9', 1.2);
  }
  if (!warning && now > 0) {
    const phase = (now * .00135 + edge.from * .25) % 1;
    const p = mix(a, b, phase);
    oval(c, p.x, p.y, raised ? 3.8 : 2.65, raised ? 3.8 : 2.65, '#fffde0');
    line(c, mix(a, b, Math.max(0, phase - .15)), p, '#ffffffc9', 1.45);
  }
  c.restore();
}

function arrow(c: Brush, edge: Link, a: Point, b: Point, loud: boolean) {
  const m = mix(a, b, .5);
  c.save();
  c.translate(m.x, m.y);
  c.rotate(Math.atan2(b.y - a.y, b.x - a.x));
  const r = loud ? 5.5 : 4.3;
  if (edge.kind === 'clash') {
    line(c, { x: -r, y: -r }, { x: r, y: r }, VERMILION, 2);
    line(c, { x: -r, y: r }, { x: r, y: -r }, VERMILION, 2);
  } else {
    contour(c, [{ x: -r, y: -r }, { x: r * 1.15, y: 0 }, { x: -r, y: r }, { x: -r * .42, y: 0 }],
      threads[edge.kind], INK, 1.1);
  }
  c.restore();
}

function frame(c: Brush, l: FormationLayout, index: number, span: number, tint: string, raised: boolean) {
  const pts = cellCorners(l, index, span, .035);
  contour(c, pts, tint + (raised ? '32' : '15'), tint + '72', raised ? 5 : 3);
  contour(c, pts, 'transparent', tint, raised ? 2.1 : 1.1);
  for (let j = 0; j < 4; j++) {
    const p = pts[j];
    contour(c, [mix(p, pts[(j + 1) % 4], .17), p, mix(p, pts[(j + 3) % 4], .17)],
      undefined, raised ? '#fff5c2' : tint, raised ? 3 : 1.85);
  }
}

function paintRelic(c: Brush, l: FormationLayout, piece: Piece, atlas: FormationAtlas, now: number,
  held: boolean, receiving: boolean, live: boolean, reduced: boolean) {
  const { x, y } = center(l, piece);
  const color = piece.role === 'wonder' ? GILT : COLORS[piece.element];
  const side = widthOf(l, piece);
  const pulse = reduced ? 0 : Math.sin(now * .004 + piece.cell);
  const lift = held ? side * .09 : 0;
  if (receiving || held) {
    wash(c, x, y, side * .54, side * .42, color + (held ? 'b8' : '75'));
    oval(c, x, y + side * .21, side * .345, side * .125, undefined, color + 'b9', held ? 2.1 : 1.3);
  }
  c.drawImage(atlas.building(piece), x - side / 2, y - side / 2 - lift, side, side);
  if (piece.capacity > 0) {
    const radius = side * .37;
    const angle = Math.min(1, piece.charge / piece.capacity) * TAU;
    oval(c, x, y - lift, radius, radius, undefined, '#0c242fb5', 3.7);
    if (angle > 0) {
      c.beginPath();
      c.arc(x, y - lift, radius, -Math.PI / 2, angle - Math.PI / 2);
      c.strokeStyle = GILT;
      c.lineWidth = 3;
      c.stroke();
      oval(c, x + Math.sin(angle) * radius, y - lift - Math.cos(angle) * radius, 2.6, 2.6, '#fff7c9');
    }
  }
  if (!reduced && (piece.element === 'fire' || piece.element === 'water' || piece.role === 'core')) {
    const h = side * (.15 + pulse * .016);
    wash(c, x, y - lift - h, side * .23, side * .19, color + '65');
  }
  if (!live) {
    const r = Math.max(8.2, Math.min(12, side * .128));
    const mx = x + side * .22, my = y + side * .234 - lift;
    const glyph = piece.role === 'core' ? '核' : piece.role === 'wonder' ? '奇' : elementGlyph[piece.element];
    oval(c, mx, my, r, r, '#061a1eed', color, 1.15);
    c.font = '700 ' + Math.round(r * 1.37) + 'px ' + serif;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = color;
    c.fillText(glyph, mx, my + .45);
  }
}

// Outline the union, not every tile. That way a complete circuit becomes one
// luminous formation; the covered centre and the outer rim are visible even
// when close-set roofs hide the physical link between two neighbouring pieces.
function circuit(c: Brush, l: FormationLayout, ring: readonly number[], now: number, preview: boolean) {
  const cells = new Set(ring);
  c.save();
  for (const cell of ring) {
    const corners = cellCorners(l, cell);
    const sides = [cell - l.size, cell % l.size === l.size - 1 ? -1 : cell + 1,
      cell + l.size, cell % l.size === 0 ? -1 : cell - 1];
    contour(c, corners, preview ? '#e4b64732' : '#63f1b719');
    for (let i = 0; i < 4; i++) {
      if (cells.has(sides[i])) continue;
      const a = corners[i], b = corners[(i + 1) % 4];
      line(c, a, b, '#70ffcc3d', preview ? 9 : 6.6);
      line(c, a, b, '#114641', 3.1);
      line(c, a, b, preview ? '#ffdd79' : '#78e1bd', preview ? 2.35 : 1.72);
      const f = (now * .00068 + .14 * cell) % 1;
      if (now > 0) line(c, mix(a, b, Math.max(0, f - .23)), mix(a, b, f), '#fff1a7', 2.6);
      oval(c, a.x, a.y, 1.86, 1.86, '#ffefaa');
    }
  }
  c.restore();
}

function grid(c: Brush, l: FormationLayout, view: FormationView, atlas: FormationAtlas, now: number, reduced: boolean) {
  const { state, preview, selected, hover, guideCells } = view;
  const board: Board = preview?.valid ? preview : state;
  const live = state.phase !== 'arrange';
  if (board.ring.length) circuit(c, l, board.ring, now, !!preview?.valid);
  const byCell = new Map(board.pieces.map(piece => [piece.cell, piece]));
  const positions = new Map(board.pieces.map(piece => [piece.cell, center(l, piece)]));
  const fed = new Set<number>();
  for (const edge of board.links) {
    const a = positions.get(edge.from), b = positions.get(edge.to);
    if (!a || !b) continue;
    if (edge.kind !== 'clash') fed.add(edge.to);
    const active = edge.from === hover || edge.to === hover || edge.from === selected || edge.to === selected;
    trace(c, edge, a, b, now, active, live);
  }
  for (const piece of board.pieces) {
    if (piece.size === 2) frame(c, l, piece.cell, 2, GILT, false);
  }
  if (!live) {
    for (const index of guideCells ?? []) if (index >= 0) frame(c, l, index, 1, GILT, false);
    if (selected != null && selected >= 0) {
      frame(c, l, selected, state.pieces.find(p => p.cell === selected)?.size ?? 1, GILT, true);
    }
    if (hover != null && hover >= 0) {
      const piece = byCell.get(hover);
      const stamp = preview?.valid === false && selected !== hover ? VERMILION
        : board.ring.includes(hover) || piece?.capacity ? GILT : JADE;
      if (preview?.valid === false && view.heldSpan === 2 && selected !== hover) {
        // A blocked wonder can never wrap into the row below. Paint only the
        // threatened part of its footprint and leave the existing shrine in place.
        for (const offset of [0, 1, l.size, l.size + 1]) {
          if (hover % l.size + offset % l.size < l.size && hover + offset < l.size ** 2) {
            frame(c, l, hover + offset, 1, VERMILION, true);
          }
        }
      } else frame(c, l, hover, piece?.size ?? 1, stamp, !!preview);
    }
  }
  for (const item of board.pieces) {
    paintRelic(c, l, item, atlas, now, preview?.valid ? item.cell === hover : item.cell === selected,
      fed.has(item.cell), live, reduced);
  }
  for (const edge of board.links) {
    const a = positions.get(edge.from), b = positions.get(edge.to);
    if (!a || !b) continue;
    const active = edge.to === hover || edge.from === hover || !!(state.drill && !live);
    if (active || edge.kind === 'ring') {
      const tint = threads[edge.kind];
      const u = mix(a, b, .23), v = mix(a, b, .77);
      line(c, u, v, tint + (active ? '65' : '39'), active ? 8 : 6);
      line(c, u, v, tint, active ? 3 : 1.7);
      if (now > 0 && edge.kind !== 'clash') {
        const light = mix(u, v, (now * .0014 + edge.from * .37) % 1);
        oval(c, light.x, light.y, 2.6, 2.6, '#ffffd4');
      }
    }
    if (!live) arrow(c, edge, a, b, active);
  }
}

function enemies(c: Brush, l: FormationLayout, state: FormationState, atlas: FormationAtlas, fraction: number) {
  const tile = Math.max(20, Math.min(31, l.cellHeight * .46));
  for (const enemy of state.enemies) {
    const progress = enemy.progress + (enemy.stun ? 0 : fraction * enemy.speed * (enemy.slow ? .53 : 1));
    const p = roadPoint(l, routePoint(enemy.gate, progress));
    const next = roadPoint(l, routePoint(enemy.gate, progress + .001));
    const large = enemy.kind === 'general' || enemy.kind === 'demon';
    const size = tile * (large ? 1.94 : enemy.kind === 'stone' ? 1.19 : 1);
    const x = Math.max(size * .43, Math.min(l.width - size * .43, p.x)), y = p.y - size * .13;
    c.save();
    c.translate(x, y);
    if (next.x < p.x) c.scale(-1, 1);
    if (enemy.arrival) c.globalAlpha = .84;
    c.drawImage(atlas.enemy(enemy.kind), -size / 2, -size / 2, size, size);
    c.restore();
    if (enemy.poison || enemy.burn || enemy.slow) {
      const color = enemy.burn ? COLORS.fire : enemy.poison ? COLORS.wood : COLORS.water;
      oval(c, x, y + size * .22, size * .42, size * .154, color + '45', color, 1.55);
    }
    if (enemy.stun) oval(c, x, y - size * .39, size * .25, 2.7, undefined, GILT, 1.6, -.21);
    if (large || enemy.hp < enemy.maxHp) {
      const len = size * .91, top = y - size * .58;
      c.fillStyle = INK;
      c.fillRect(x - len / 2 - 1, top, len + 2, large ? 5 : 3);
      c.fillStyle = large ? '#ffe0a4' : '#fe977b';
      c.fillRect(x - len / 2, top + 1, len * enemy.hp / enemy.maxHp, large ? 3 : 1.5);
    }
  }
}

function sparks(c: Brush, budget: PaintBudget, n: number, at: Point, seed: number, spread: number, age: number, tint: string) {
  const roll = grain(seed);
  const amount = Math.min(n, budget.particleLimit - budget.particleCount);
  for (let i = 0; i < amount; i++) {
    const a = roll() * TAU, d = spread * (.2 + roll() * .87) * age;
    const dx = Math.cos(a), dy = Math.sin(a);
    const x = at.x + dx * d, y = at.y + dy * d * .67 - d * .38;
    line(c, { x, y }, { x: x + dx * 5, y: y + dy * 3.5 }, i % 3 ? tint : '#fff9cd', roll() * 1.4 + .6);
  }
  budget.particleCount += amount;
}

function bolt(c: Brush, start: Point, end: Point, id: number, unit: number, tint: string, bright: boolean) {
  const roll = grain(id);
  const points = Array.from({ length: 16 }, (_, i) => {
    const t = i / 15;
    const p = mix(start, end, t);
    const w = (roll() - .5) * 31 * Math.sin(t * Math.PI) * unit;
    return { x: p.x + w, y: p.y - w * .36 };
  });
  if (bright) contour(c, points, undefined, tint + '32', 16 * unit);
  contour(c, points, undefined, tint, 4.6 * unit);
  contour(c, points, undefined, '#fffbe4', 1.8 * unit);
  if (bright) {
    for (const i of [4, 8, 11]) {
      const p = points[i];
      const d = (i === 8 ? -1 : 1) * unit;
      contour(c, [p, { x: p.x + 23 * d, y: p.y + 10 }, { x: p.x + 17 * d, y: p.y + 23 },
        { x: p.x + 41 * d, y: p.y + 40 }], undefined, tint, 1.46);
    }
  }
}

function prismaticRay(c: Brush, l: FormationLayout, from: Point, target: Point, size: number, t: number,
  rich: boolean, id: number, budget: PaintBudget) {
  const a = Math.atan2(target.y - from.y, target.x - from.x);
  const dist = Math.hypot(target.x - from.x, target.y - from.y);
  const rayLength = Math.hypot(l.width, l.height);
  c.save();
  c.translate(from.x, from.y);
  c.rotate(a);
  // An ink core, jade corona, gold reflection. Let each one taper separately
  // behind the lens so the flash never looks like a straight-ended staff.
  const band = (x: number, end: number, w: number, color: string, opacity: string) => {
    const pigment = c.createLinearGradient(x, 0, end, 0);
    const zero = -x / (end - x);
    pigment.addColorStop(0, color + '00');
    pigment.addColorStop(zero * .72, color + opacity);
    pigment.addColorStop(zero, color + 'ff');
    pigment.addColorStop(Math.min(.9, zero + (dist / (end - x)) * .88), color + opacity);
    pigment.addColorStop(1, color + '00');
    contour(c, [{ x, y: 0 }, { x: 0, y: -w }, { x: end, y: -w * .59 },
      { x: end, y: w * .59 }, { x: 0, y: w }], pigment);
  };
  const end = Math.max(rayLength * .88, dist * 1.35);
  const start = -Math.min(rayLength * .52, Math.max(dist * .67, size * 4));
  band(start * 1.26, end, size * .91, '#153038', '42');
  band(start, end, size * .64, '#61ffd5', '49');
  band(start * .87, end, size * .39, '#ffc163', 'af');
  band(start * .81, end, size * .17, '#fffae2', 'fb');
  const roll = grain(id);
  const count = Math.min(rich ? 11 : 5, budget.particleLimit - budget.particleCount);
  for (let i = 0; i < count; i++) {
    const y = (i % 2 ? -1 : 1) * size * (.28 + roll() * .6);
    const x = ((t * 1.75 + roll()) % 1) * (dist * 1.65 - start * .72) + start * .72;
    const d = 12 + roll() * 47;
    line(c, { x: x - d, y }, { x, y: y * .89 }, i % 3 ? '#ffedb9' : '#a4ffe9', .75 + roll() * 1.4);
  }
  budget.particleCount += count;
  for (const i of [0, .34, .69]) {
    const f = (t * 1.4 + i) % 1;
    const r = size * (.6 + f * .57);
    oval(c, dist * f, 0, r * .27, r, undefined, '#fff2beb8', 1.55);
  }
  c.restore();
  wash(c, target.x, target.y, 2.4 * size, 1.88 * size, '#fff2bead');
  for (const f of [.76, 1.12]) {
    oval(c, target.x, target.y, size * f * 1.55, size * f, undefined, '#ffda77', 1.6);
  }
}

function flash(c: Brush, l: FormationLayout, state: FormationState, fx: Effect, t: number, mode: PowerMode, budget: PaintBudget) {
  const locate = (cell: number): Point => {
    if (cell < 0) return { x: l.cx, y: l.cy };
    const piece = state.pieces.find(p => p.cell === cell);
    return cellPoint(l, cell, piece?.size);
  };
  const from = locate(fx.from);
  const target = fx.to < 0 ? roadPoint(l, routePoint(fx.gate, fx.progress)) : locate(fx.to);
  const kind = fx.kind;
  const color = pulses[kind];
  const unit = Math.min(1.3, Math.max(.7, l.cellHeight / 68));
  const rich = mode === 'rich';
  c.save();
  c.globalAlpha = Math.min(1, (1 - t) * (strong(kind) ? 1.9 : 1.39));
  if (mode === 'still') {
    // Keep origin, victim and type readable without travelling particles.
    line(c, from, target, color + 'a4', strong(kind) ? 3.1 : 1.25);
    oval(c, target.x, target.y, strong(kind) ? 16 : 8, strong(kind) ? 10 : 5, undefined, color, 1.4);
    if (strong(kind)) trigrams(c, target.x, target.y, 22, 20, color);
    c.restore();
    return;
  }
  if (kind === 'thunder') {
    const sky = { x: target.x + Math.sin(fx.id) * 74, y: Math.max(0, target.y - 390 * unit) };
    bolt(c, sky, target, fx.id + Math.floor(t * 5), unit, color, rich);
    bolt(c, from, target, fx.id, unit * .72, color, false);
    wash(c, target.x, target.y, 61 * unit, 48 * unit, '#bbfff2db');
    trigrams(c, target.x, target.y, (26 + t * 34) * unit, (15 + t * 20) * unit, '#b5ffea');
    sparks(c, budget, 14, target, fx.id, 93 * unit, t, color);
  } else if (kind === 'beam' || kind === 'implosion') {
    const size = (12 + Math.sin(t * Math.PI) * 20) * unit;
    if (kind === 'beam') {
      prismaticRay(c, l, from, target, size, t, rich, fx.id, budget);
    } else {
      const spread = (1 - t) * 88 * unit + 9;
      wash(c, target.x, target.y, spread, spread, '#382045ce');
      for (const r of [spread, spread * .69]) oval(c, target.x, target.y, r, r * .67, undefined, color, 2.4);
      line(c, from, target, color + 'bc', 2);
    }
    wash(c, from.x, from.y, size * 2.2, size * 2.2, '#fff0c39c');
    oval(c, from.x, from.y, size * 1.41, size * 1.41, '#221a29b8', color, 2.3);
    trigrams(c, from.x, from.y, size * 1.32, size * 1.32, '#fff2bf');
    oval(c, from.x, from.y, size * .74, size * .74, '#0d302c', color, 2);
    c.save();
    c.translate(from.x, from.y);
    c.scale(size * .69, size * .69);
    c.rotate(t * Math.PI * 1.3);
    c.beginPath();
    c.arc(0, 0, 1, -Math.PI / 2, Math.PI / 2);
    c.arc(0, .5, .5, Math.PI / 2, -Math.PI / 2);
    c.arc(0, -.5, .5, Math.PI / 2, -Math.PI / 2, true);
    c.fillStyle = '#fff1b8';
    c.fill();
    oval(c, 0, -.5, .148, .148, '#062625');
    oval(c, 0, .5, .148, .148, '#fffaf0');
    c.restore();
    sparks(c, budget, 12, target, fx.id, 74 * unit, t, color);
  } else if (kind === 'bead' || kind === 'breach' || kind === 'charge') {
    const a = kind === 'charge' ? from : target, b = kind === 'charge' ? target : from;
    const point = mix(a, b, t ** .77);
    point.y -= Math.sin(t * Math.PI) * 32 * unit;
    const tail = mix(a, b, Math.max(0, t - .13) ** .77);
    tail.y -= Math.sin(Math.max(0, t - .13) * Math.PI) * 32 * unit;
    line(c, tail, point, color + 'c8', 2.2);
    wash(c, point.x, point.y, 14, 14, color + 'cc');
    oval(c, point.x, point.y, 3.4, 3.4, '#fbffeb', color, 1.5);
  } else {
    const progress = Math.min(1, t * 2.14);
    const point = mix(from, target, progress);
    const tail = mix(from, target, Math.max(0, progress - .32));
    const horizontal = target.x - from.x, vertical = target.y - from.y;
    const angle = Math.atan2(vertical, horizontal);
    if (progress < 1) {
      line(c, tail, point, color + '48', 7 * unit);
      line(c, tail, point, color, 1.85 * unit);
      if (kind === 'pierce' || kind === 'metal') {
        for (const k of kind === 'pierce' ? [-1, 0, 1] : [0]) {
          c.save();
          c.translate(point.x, point.y);
          c.rotate(angle);
          c.scale(unit, unit);
          c.translate(-4 * Math.abs(k), k * 7);
          contour(c, [{ x: -19, y: -1.9 }, { x: 7, y: 0 }, { x: -19, y: 1.9 }], '#fffdd7', GILT, 1);
          line(c, { x: -15, y: -4 }, { x: -15, y: 4 }, GILT, 1.55);
          c.restore();
        }
      } else {
        oval(c, point.x, point.y, 6 * unit, 3.4 * unit, '#fffee3', color, 1.7, angle);
        if (kind === 'vine' || kind === 'tide') {
          const ripple = mix(tail, point, .5);
          const arc = Math.sin(fx.id) * 11;
          for (const sign of [-1, 1]) {
            c.beginPath();
            c.moveTo(tail.x, tail.y);
            c.quadraticCurveTo(ripple.x - Math.sin(angle) * arc * sign, ripple.y + Math.cos(angle) * arc * sign, point.x, point.y);
            c.strokeStyle = color;
            c.lineWidth = 1.25;
            c.stroke();
          }
        }
      }
    } else {
      const age = (t - .46) / .54;
      const radius = (7 + age * (kind === 'blaze' || kind === 'rift' ? 47 : 19)) * unit;
      if (kind === 'blaze') {
        wash(c, target.x, target.y, radius * 1.5, radius, '#ff511ac9');
        for (let k = -2; k <= 2; k++) {
          const x = target.x + k * radius * .39, y = target.y + Math.sin(k * 2) * 4;
          contour(c, [{ x: x - radius * .27, y }, { x: x + 5, y: y - radius * (.8 + .3 * Math.cos(k * 2)) },
            { x: x + radius * .33, y: y + 6 }], '#ff7c38ba', '#ffdf7c', 1.3);
        }
      } else if (kind === 'rift') {
        const roll = grain(fx.id);
        for (let j = 0; j < 6; j++) {
          const a = TAU * j / 6;
          const end = { x: target.x + Math.cos(a) * radius, y: target.y + Math.sin(a) * radius * .75 };
          const joint = mix(target, end, .58);
          joint.x += (roll() - .5) * 21;
          contour(c, [target, joint, end], undefined, '#341a14', 5);
          contour(c, [target, joint, end], undefined, '#ff9742', 2.1);
        }
      } else if (kind === 'pierce') {
        line(c, mix(from, target, .8), mix(from, target, 1.34), color, 2.4);
      } else if (kind === 'vine') {
        oval(c, target.x, target.y, radius, radius * .36, undefined, color, 2.5, -.64);
        oval(c, target.x, target.y, radius, radius * .38, undefined, '#6fcc85', 2.3, .72);
      }
      oval(c, target.x, target.y, radius, radius * .55, color + '18', color, 1.75);
      sparks(c, budget, rich ? 5 : 2, target, fx.id, radius * 1.8, age, color);
    }
  }
  c.restore();
}

export function drawFormation(c: Brush, l: FormationLayout, view: FormationView, atlas: FormationAtlas,
  mode: PowerMode, now: number, fraction: number) {
  const budget: PaintBudget = { ...FORMATION_BUDGET[mode], fxCount: 0, particleCount: 0 };
  const stationary = mode === 'still';
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  if (!stationary) {
    const strips = mode === 'rich' ? 4 : 2;
    for (let i = 0; i < strips; i++) {
      const x = (((now / 54000) + i * .31) % 1.5 - .25) * l.width;
      const y = l.height * (.185 + i * .208);
      wash(c, x, y, l.width * .22, l.height * .026, '#cafff421');
    }
  }
  grid(c, l, view, atlas, stationary ? 0 : now, stationary);
  enemies(c, l, view.state, atlas, fraction);
  // Bright apex effects are never displaced by a spray of ordinary bolts.
  const effects = view.state.phase === 'battle' ? view.state.effects : [];
  const eligible: Effect[] = [];
  for (const apex of [true, false]) {
    for (let i = effects.length - 1; i >= 0 && eligible.length < budget.fxLimit; i--) {
      const fx = effects[i];
      if (strong(fx.kind) !== apex) continue;
      const age = view.state.tick - fx.tick;
      if (age >= 0 && age < (apex ? 16 : 10)) eligible.push(fx);
    }
  }
  budget.fxCount = eligible.length;
  for (let i = eligible.length - 1; i >= 0; i--) {
    const fx = eligible[i];
    const t = Math.min(1, (view.state.tick - fx.tick + fraction) / (strong(fx.kind) ? 16 : 10));
    flash(c, l, view.state, fx, t, mode, budget);
  }
  // A beam can leave the arena. Thin its light behind the clock and the two
  // readouts without shrinking the playable board.
  if (effects.length) {
    const veil = Math.min(l.height * .16, l.width < l.height ? 122 : 98);
    c.fillStyle = gradient(c, 0, veil, '#04121ad6', '#061a21a8', '#09161900');
    c.fillRect(0, 0, l.width, veil);
  }
  c.restore();
  return budget;
}
