import { RTS_HOLY_BUILDINGS } from '../../data/sectRts';
import { armyPosition, moraleTier, type MarchWave, type RtsBattle } from '../../engine/sectRtsEngine';
import { RTS_COLORS, towerTip } from './sectRtsBuildings';
import { boardPoint, roadPoint, shotPoint, type BoardSize, type Point } from './sectRtsDiorama';
import { paintClash, paintFormation } from './sectRtsInk';
import type { BattleMotion } from './sectRtsCanvas';

type Brush = CanvasRenderingContext2D;
type Shot = Extract<RtsBattle['effects'][number], { type: 'shot' }>;
const TAU = Math.PI * 2;

export interface TowerReach extends Point { range: number }

/** Intercept risk is decided on the engine's unwarped segment. Merge adjacent
 * towers before painting so their overlap does not blink or stack opacity. */
export function exposedSpans(from: Point, to: Point, danger: readonly TowerReach[]) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const square = dx * dx + dy * dy;
  const spans: [number, number][] = [];
  if (!square) return spans;
  for (const tower of danger) {
    const x = tower.x - from.x, y = tower.y - from.y;
    const dot = x * dx + y * dy;
    const cross = x * dy - y * dx;
    const q = tower.range ** 2 * square - cross ** 2;
    if (q <= 0) continue;
    const root = Math.sqrt(q);
    const lo = Math.max(0, (dot - root) / square);
    const hi = Math.min(1, (dot + root) / square);
    if (lo < hi) spans.push([lo, hi]);
  }
  if (spans.length < 2) return spans;
  const merged: [number, number][] = [];
  for (const pair of spans.sort(([a], [b]) => a - b)) {
    const last = merged[merged.length - 1];
    if (last && pair[0] <= last[1]) last[1] = Math.max(last[1], pair[1]);
    else merged.push(pair);
  }
  return merged;
}

export function columnRanks(army: MarchWave, waves: number, eco: boolean) {
  // Never suppress a live column. Compress its entourage when orders coincide.
  return Math.max(1, Math.min(eco ? 3 : 5, Math.ceil(army.troops), Math.floor((eco ? 74 : 156) / waves)));
}

function rider(c: Brush, color: string, light: string, demon: boolean, fire: number) {
  // One tilted flying blade, a trailing silk sleeve and the rider's ivory crown.
  c.fillStyle = color + '5d';
  c.beginPath();
  c.moveTo(4, 0); c.lineTo(-13 - fire * 2, -2.8); c.lineTo(-9, 0); c.lineTo(-12, 2.5);
  c.closePath(); c.fill();
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(3, 0); c.lineTo(-6, -3); c.lineTo(-3, 0); c.lineTo(-6, 3);
  c.closePath(); c.fill();
  c.strokeStyle = light; c.lineWidth = 1.3;
  c.beginPath(); c.moveTo(-4, 0); c.lineTo(7, 0); c.stroke();
  c.beginPath(); c.arc(1, 0, 1.85, 0, TAU);
  c.fillStyle = demon ? '#fc638d' : light; c.fill();
  if (fire) {
    c.beginPath(); c.moveTo(-6, .2); c.lineTo(-11 - fire * 2, -.7); c.lineTo(-9, 1);
    c.fillStyle = fire >= 4 ? '#ffe197' : color; c.fill();
  }
}

export function drawColumns(
  c: Brush, board: BoardSize, battle: RtsBattle, motion: BattleMotion, scale: number, targeting: boolean,
) {
  // Crossing sparks are purely cosmetic. The combat engine does not deal
  // mid-road collision damage, so no loss or casualty is attributed here.
  const crossings = new Map<Point, { to: Point; side: string; front: Point }[]>();
  for (const army of battle.armies) {
    const color = army.demon ? '#b97aff' : army.spectral ? '#ffe8a3' : army.portal ? '#d6beff'
      : army.slowUntil > battle.time ? '#a1dcff' : army.surgeUntil > battle.time ? '#ffd69c' : RTS_COLORS[army.side];
    const fire = army.demon || army.spectral ? 0 : moraleTier(battle.sides[army.side].morale);
    const light = fire >= 4 ? '#ffda78' : '#fff8e7';
    const ranks = columnRanks(army, battle.armies.length, !!motion.eco);
    const position = armyPosition(army);
    const front = boardPoint(board, position);
    if (front.x < -60 || front.y < -60 || front.x > board.width + 60 || front.y > board.height + 60) continue;
    if (motion.formationWave && army.side === 'player' && !army.demon) {
      c.save(); c.translate(front.x, front.y); c.scale(scale, scale);
      paintFormation(c, (motion.now - motion.formationWave.at) / 820, 10, motion.formationWave.color, motion);
      c.restore();
    }
    // Use the engine's position within the *current* segment and the same
    // Bézier sampler as the road. Rear ranks never jump to a chord on a bend.
    const { from, to } = position;
    const span = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    const progress = Math.hypot(position.x - from.x, position.y - from.y) / span;
    for (let i = ranks - 1; i >= 0; i--) {
      const rank = Math.ceil(i / 2);
      const t = Math.max(0, progress - rank * 1.49 / span);
      const p = i === 0 ? front : roadPoint(board, from, to, t);
      const tangent = roadPoint(board, from, to, t > .99 ? t - .01 : t + .01);
      const reverse = t > .99 ? -1 : 1;
      const heading = Math.atan2((tangent.y - p.y) * reverse, (tangent.x - p.x) * reverse);
      c.save(); c.translate(p.x, p.y); c.rotate(heading); c.scale(scale, scale);
      if (i) {
        c.translate(0, (i % 2 ? -1 : 1) * (2 + rank * 1.6));
        c.scale(.68, .68);
      }
      rider(c, color, light, !!army.demon, fire);
      c.restore();
    }
    if (targeting && army.side === 'player' && !army.demon) {
      c.beginPath(); c.arc(front.x, front.y, 17 * scale, 0, TAU);
      c.strokeStyle = '#bdf8e3'; c.lineWidth = 1; c.stroke();
    }
    if (!army.portal && !army.demon && !motion.reduced) {
      const near = crossings.get(to)?.find(other => other.side !== army.side && other.to === from &&
        Math.hypot(other.front.x - front.x, other.front.y - front.y) <= 10 * scale);
      if (near) {
        c.save();
        c.translate((front.x + near.front.x) / 2, (front.y + near.front.y) / 2);
        c.scale(scale * .68, scale * .68);
        const separation = Math.hypot(near.front.x - front.x, near.front.y - front.y);
        paintClash(c, separation / (10 * scale), 4, motion);
        c.restore();
      }
      const incoming = crossings.get(from) ?? [];
      incoming.push({ to, side: army.side, front });
      crossings.set(from, incoming);
    }
  }
}

// The shot record has no victim id. Do not invent a casualty amount when
// several things happened on the same fixed step or a wraith left no loss.
export function interceptText(battle: RtsBattle, shot: Shot) {
  const strikes = battle.effects.filter(e => e.type === 'shot' && e.at === shot.at);
  const losses = battle.losses.filter(loss => loss.at === shot.at && loss.side !== shot.side);
  const ceiling = battle.nodes[shot.from].holy === 'slayer_tower' ? RTS_HOLY_BUILDINGS.slayer_tower.damage : 1;
  if (strikes.length !== 1 || losses.length !== 1 || !Number.isInteger(losses[0].troops) ||
    losses[0].troops < 1 || losses[0].troops > ceiling) return '截击';
  return '截击 −' + losses[0].troops;
}

export function drawInterception(
  c: Brush, board: BoardSize, battle: RtsBattle, effect: Shot, scale: number, motion: BattleMotion,
) {
  const age = battle.time - effect.at;
  const tower = battle.nodes[effect.from];
  const color = RTS_COLORS[effect.side];
  const impact = shotPoint(board, effect);
  if (!motion.reduced) {
    const start = boardPoint(board, tower);
    start.y += towerTip(tower) * scale;
    const dx = impact.x - start.x, dy = impact.y - start.y;
    const sample = (t: number) => ({
      x: start.x + t * dx - dy * t * (1 - t) * .42,
      y: start.y + t * dy + dx * t * (1 - t) * .42,
    });
    const t = Math.min(1, age / .16);
    const tip = sample(t);
    const hilt = sample(t - .04);
    c.save();
    c.globalAlpha = Math.min(1, Math.max(0, (.32 - age) / .16));
    c.beginPath(); c.moveTo(start.x, start.y);
    c.quadraticCurveTo(start.x + t * (dx - dy * .42) / 2, start.y + t * (dy + dx * .42) / 2, tip.x, tip.y);
    c.strokeStyle = color + '58'; c.lineWidth = scale * 7; c.stroke();
    c.strokeStyle = color; c.lineWidth = scale * 2; c.stroke();
    c.translate(tip.x, tip.y); c.rotate(Math.atan2(tip.y - hilt.y, tip.x - hilt.x)); c.scale(scale, scale);
    c.fillStyle = '#fff9c8';
    c.beginPath(); c.moveTo(6, 0); c.lineTo(-10, -2); c.lineTo(-18, 0); c.lineTo(-10, 2);
    c.closePath(); c.fill(); c.fillRect(-11, -4, 2, 8);
    c.restore();
  }
  if (age >= .12 || motion.reduced) {
    c.save();
    c.translate(impact.x, impact.y); c.scale(scale, scale);
    paintClash(c, motion.reduced ? .35 : (age - .12) / .32, 9, motion);
    c.restore();
  }
  return impact;
}
