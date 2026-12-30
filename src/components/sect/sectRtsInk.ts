import type { RtsPoint } from '../../data/sectRts';
import type { RtsNode } from '../../engine/sectRtsEngine';

type Brush = CanvasRenderingContext2D;
type Quality = { reduced: boolean; eco?: boolean };
const TAU = Math.PI * 2;
const JADE = '#8cf8d5';
const GOLD = '#ffdc93';

export interface NodeMotion {
  launch: number;
  capture: number;
  hit: number;
  launchAt: number;
  captureAt: number;
  hitAt: number;
  sampledAt: number;
  troops: number;
  loss: number;
  front: number;
  trail: number;
}

// This is a view cache keyed by the actual node object, never a second simulation.
// In particular an order, an upgrade or a change of ruler is not a casualty.
export function sampleNodeInk(
  motion: Quality & { nodes: WeakMap<RtsNode, NodeMotion>; now: number },
  node: RtsNode, capacity: number, troops: number,
) {
  const at = motion.now;
  const fill = Math.min(1, Math.max(0, node.troops / capacity));
  let m = motion.nodes.get(node);
  if (!m) {
    m = {
      launch: node.lastLaunchAt, capture: node.lastCaptureTime, hit: node.lastHitAt,
      launchAt: -Infinity, captureAt: -Infinity, hitAt: -Infinity,
      sampledAt: at, troops, loss: 0, front: fill, trail: fill,
    };
    motion.nodes.set(node, m);
    return m;
  }
  const launched = m.launch !== node.lastLaunchAt;
  const captured = m.capture !== node.lastCaptureTime;
  if (launched) {
    m.launch = node.lastLaunchAt;
    m.launchAt = at;
  }
  if (captured) {
    m.capture = node.lastCaptureTime;
    m.captureAt = at;
    m.loss = 0;
    m.front = 0; // The new owner's ring rises over the departing garrison's trace.
  }
  if (m.hit !== node.lastHitAt) {
    // Only show the actual net change in the number on the peak, not predicted damage.
    const lost = m.troops - troops;
    if (!launched && !captured && lost > 0 && node.lastUpgradeAt < node.lastHitAt) {
      m.loss = lost + (at - m.hitAt < 320 ? m.loss : 0);
    } else m.loss = 0;
    m.hit = node.lastHitAt;
    m.hitAt = at;
  }
  const elapsed = Math.max(0, at - m.sampledAt);
  const chase = (value: number, decay: number) => {
    if (motion.reduced || Math.abs(fill - value) < .0005 || elapsed > 800) return fill;
    return fill + (value - fill) * Math.exp(-elapsed / decay);
  };
  m.front = chase(m.front, 54);
  m.trail = chase(m.trail, 204);
  m.sampledAt = at;
  m.troops = troops;
  return m;
}

function ring(ctx: Brush, r: number, color: string, width: number, start = 0, span = TAU) {
  ctx.beginPath();
  ctx.arc(0, 0, r, start, start + span);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

// A dry-brush swash with a tapered nib; no random draws or particle pool.
function stroke(ctx: Brush, length: number, thickness: number, color: string) {
  ctx.beginPath();
  ctx.moveTo(-length, thickness);
  ctx.quadraticCurveTo(0, -thickness * 1.65, length, -thickness * .68);
  ctx.quadraticCurveTo(length * .15, thickness, -length, thickness);
  ctx.fillStyle = color;
  ctx.fill();
}

export function paintClash(ctx: Brush, age: number, radius: number, quality: Quality) {
  if (age < 0 || age > 1) return;
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - age * age);
  if (quality.reduced) {
    ring(ctx, radius + 2, '#ffdba4', 1.8, -2.48, 1.68);
  } else {
    // Leave the garrison count in the lower half readable, even during a flurry.
    ctx.translate(0, -radius * .84);
    ctx.rotate(-.48 + age * .18);
    const length = 12 + radius * .38 + 18 * age;
    stroke(ctx, length, 4.7 * (1 - age), '#dc7c3d88');
    stroke(ctx, length, 1.95 * (1 - age), '#fff0bf');
    ctx.rotate(1.4);
    stroke(ctx, length * .66, 2.1 * (1 - age), '#ffd582');
    if (!quality.eco) {
      for (let i = 0; i < 8; i++) {
        const angle = i * 2.4;
        const d = (5 + (i * 7 % 11)) + age * (17 + 12 * Math.sin(i * 2));
        ctx.fillStyle = i % 2 ? '#ffb366' : '#fff4c6';
        ctx.beginPath();
        ctx.arc(Math.cos(angle) * d, Math.sin(angle) * d, (i % 3 ? 1.3 : 2) * (1 - age), 0, TAU);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

export function paintCommand(ctx: Brush, age: number, radius: number, quality: Quality) {
  if (age < 0 || age > 1) return;
  ctx.save();
  const spread = quality.reduced ? 0 : age * (2 - age);
  ctx.globalAlpha = .95 * (1 - age * age);
  ring(ctx, radius + 6 + spread * 28, JADE, 1.9 - age);
  if (!quality.reduced) {
    ring(ctx, radius + 4 + spread * 16, '#c5ffe7b0', 1.3);
    if (!quality.eco) {
      for (let i = 0; i < 5; i++) ring(ctx, radius + 7 + spread * 26, '#5ecf9980', 4, i * TAU / 5 + spread, .58);
    }
  }
  ctx.restore();
}

export function paintCapture(ctx: Brush, age: number, radius: number, color: string, quality: Quality) {
  if (age < 0 || age > 1) return;
  ctx.save();
  const t = quality.reduced ? 0 : 1 - (1 - age) ** 3;
  ctx.globalAlpha = 1 - age ** 2;
  if (!quality.reduced) {
    const outer = radius + 22 + t * 46;
    const wash = ctx.createRadialGradient(0, 0, radius, 0, 0, outer);
    wash.addColorStop(0, color + 'ac');
    wash.addColorStop(.51, color + '42');
    wash.addColorStop(.84, color + '81');
    wash.addColorStop(1, color + '00');
    ctx.fillStyle = wash;
    ctx.fillRect(-outer, -outer, 2 * outer, 2 * outer);
    ring(ctx, outer - 8, color + 'b9', 1.7 - age);
    // Uneven overlapping dabs make the rim bloom rather than look like a radar pulse.
    const petals = quality.eco ? 6 : 13;
    for (let i = 0; i < petals; i++) {
      ctx.rotate(TAU / petals);
      const r = outer - 10 + 5 * Math.sin(i * 13);
      const size = 4 + 5 * Math.abs(Math.cos(i * 2.4));
      ctx.beginPath();
      ctx.ellipse(r, 0, size, size * 1.9, .3, 0, TAU);
      ctx.fillStyle = color + '40';
      ctx.fill();
      if (!quality.eco) {
        ctx.beginPath();
        ctx.arc(r + 6 + size, 6, 1 + size * .14, 0, TAU);
        ctx.fillStyle = color;
        ctx.fill();
      }
    }
  }
  ring(ctx, radius + 4, GOLD, 2.6 - age);
  for (let i = 0; i < 4; i++) ring(ctx, radius + 8, '#fff2ca', 1.6, TAU * i / 4 + t * .7, .56);
  ctx.restore();
}

export function paintFormation(ctx: Brush, age: number, radius: number, color: string, quality: Quality) {
  if (age < 0 || age > 1) return;
  ctx.save();
  const glow = quality.reduced ? 0 : Math.sin(age * Math.PI);
  ctx.globalAlpha = 1 - age * age;
  ring(ctx, radius + 4 + 4 * glow, color, 1.9);
  ctx.globalAlpha *= .26;
  ring(ctx, radius + 5 + 5 * glow, color, 7 + 5 * glow);
  ctx.restore();
}

// Aligned to the final visible segment, not tucked under the target medallion.
export function paintArrow(
  ctx: Brush, start: RtsPoint, end: RtsPoint, inset: number, scale: number, phase: number,
) {
  const span = Math.hypot(end.x - start.x, end.y - start.y);
  if (span < inset + 5) return;
  ctx.save();
  ctx.translate(end.x, end.y);
  ctx.rotate(Math.atan2(end.y - start.y, end.x - start.x));
  ctx.translate(-inset, 0);
  ctx.scale(scale, scale);
  const len = Math.min(50, (span - inset) / scale);
  const aura = ctx.createLinearGradient(-len, 0, 0, 0);
  aura.addColorStop(0, '#88f2de00');
  aura.addColorStop(1, '#93ffdec2');
  ctx.fillStyle = aura;
  ctx.fillRect(-len, -3, len, 6);
  ctx.beginPath();
  ctx.moveTo(2, 0);
  ctx.lineTo(-14, -7);
  ctx.lineTo(-9, 0);
  ctx.lineTo(-14, 7);
  ctx.closePath();
  ctx.strokeStyle = '#082e25';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#caffea';
  ctx.fill();
  if (len > 29) {
    ctx.translate(-20 - phase * 8, 0);
    ctx.beginPath();
    ctx.moveTo(-6, -5);
    ctx.lineTo(0, 0);
    ctx.lineTo(-6, 5);
    ctx.strokeStyle = JADE;
    ctx.globalAlpha = 1 - phase * .75;
    ctx.stroke();
  }
  ctx.restore();
}

// A falling gilded seal, eight broken brush strokes and two pressure waves.
// Paint beneath buildings: the target's troop number remains live throughout.
export function paintAvatar(
  ctx: Brush, point: RtsPoint, age: number, scale: number, quality: Quality, seal: RtsPoint,
) {
  if (age < 0 || age > 1) return;
  ctx.save();
  ctx.translate(point.x, point.y);
  ctx.scale(scale, scale);
  const strike = quality.reduced ? 1 : Math.min(1, age / .17);
  const spread = quality.reduced ? .24 : Math.max(0, (age - .12) / .88);
  const r = 38 + 140 * spread * (2 - spread);
  ctx.globalAlpha = 1 - age ** 2;
  if (strike >= .68) {
    if (!quality.reduced) {
      const wash = ctx.createRadialGradient(0, 0, 20, 0, 0, r + 13);
      wash.addColorStop(0, '#e6a14955');
      wash.addColorStop(.66, '#bd782422');
      wash.addColorStop(.89, '#f0ba5b70');
      wash.addColorStop(1, '#e2ad5a00');
      ctx.fillStyle = wash;
      ctx.fillRect(-r - 13, -r - 13, r * 2 + 26, r * 2 + 26);
    }
    ring(ctx, r, '#f9c778b3', 2.3 - spread);
    ring(ctx, r * .77, '#ffdfa888', 1.25);
    ctx.save();
    ctx.rotate(quality.reduced ? 0 : spread * .68);
    for (let i = 0; i < 8; i++) {
      ctx.rotate(TAU / 8);
      ring(ctx, 44, GOLD, 2, -.26, .52);
      ctx.fillStyle = '#f6cf87';
      ctx.fillRect(-7, -51, 14, 1.8);
      ctx.fillRect(-7, -55, i % 2 ? 6 : 14, 1.5);
      if (i % 2) ctx.fillRect(1, -55, 6, 1.5);
      if (!quality.eco && !quality.reduced) {
        ctx.save();
        ctx.translate(0, -r);
        stroke(ctx, 10 + i % 3 * 5, 2.4, '#fff2bee0');
        ctx.restore();
      }
    }
    ctx.restore();
  }
  ctx.translate(seal.x, seal.y - 58 * (1 - strike ** 2));
  ctx.rotate(Math.PI / 4);
  ctx.beginPath();
  ctx.roundRect(-17, -17, 34, 34, 3);
  ctx.fillStyle = '#3d260ff5';
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.strokeRect(-14.5, -14.5, 29, 29);
  ctx.rotate(-Math.PI / 4);
  ctx.fillStyle = '#fff0bf';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 19px "Songti SC", "Noto Serif SC", serif';
  ctx.fillText('相', 0, 0);
  ctx.restore();
}
