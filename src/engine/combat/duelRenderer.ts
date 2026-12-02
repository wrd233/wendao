import type { DuelView } from './DuelEngine';
import { ROD_CAPTURE_RADIUS, type DuelArenaSpotKind } from './duelArena';
import { DUEL_HIT_TONE, type DuelEffect } from './duelFeedback';
import { DUEL_HEIGHT, DUEL_WIDTH, ENEMY_RADIUS, PLAYER_RADIUS, TURRET_RADIUS,
  duelAngle, type DuelHazardShape, type DuelPoint } from './duelPatterns';

const TAU = Math.PI * 2;
const INK = '#111a22';
const JADE = '#82dfc2';
const GOLD = '#f4cd7c';
const VERMILION = '#fa8872';
const VIOLET = '#d4a5f4';
const PAPER = '#fff4dc';
const CENTER = { x: DUEL_WIDTH / 2, y: DUEL_HEIGHT / 2 };

const floors = new WeakMap<CanvasRenderingContext2D, { width: number; brush: CanvasGradient }>();

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, fill: boolean) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  if (fill) ctx.fill();
  else ctx.stroke();
}

function line(ctx: CanvasRenderingContext2D, from: DuelPoint, to: DuelPoint) {
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
}

function arenaFloor(ctx: CanvasRenderingContext2D, phase: DuelView['hud']['phase']) {
  let floor = floors.get(ctx);
  if (floor?.width !== ctx.canvas.width) {
    const brush = ctx.createRadialGradient(CENTER.x, CENTER.y, 20, CENTER.x, CENTER.y, 480);
    brush.addColorStop(0, '#202c35');
    brush.addColorStop(.58, '#152029');
    brush.addColorStop(1, '#090f17');
    floor = { width: ctx.canvas.width, brush };
    floors.set(ctx, floor);
  }
  ctx.fillStyle = floor.brush;
  ctx.fillRect(0, 0, DUEL_WIDTH, DUEL_HEIGHT);
  ctx.strokeStyle = phase === 2 ? '#813e3a' : '#5d5341';
  ctx.lineWidth = 1;
  ctx.strokeRect(6, 6, DUEL_WIDTH - 12, DUEL_HEIGHT - 12);
}

function arenaCompass(ctx: CanvasRenderingContext2D, elapsed: number) {
  ctx.strokeStyle = '#7a6b4b40';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(CENTER.x, CENTER.y, 345, 208, 0, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = '#82bcac30';
  ctx.setLineDash([7, 9]);
  ctx.beginPath();
  ctx.ellipse(CENTER.x, CENTER.y, 224, 134, 0, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  sigil(ctx, CENTER, 43, elapsed * .06, '#9c87604d');
}

function sigil(ctx: CanvasRenderingContext2D, point: DuelPoint, radius: number, angle: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  circle(ctx, point.x, point.y, radius, false);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const aim = angle + i * TAU / 8;
    const x = Math.cos(aim);
    const y = Math.sin(aim);
    ctx.moveTo(point.x + x * radius * 1.15, point.y + y * radius * 1.15);
    ctx.lineTo(point.x + x * radius * 1.42, point.y + y * radius * 1.42);
  }
  ctx.stroke();
}

function drawHazard(ctx: CanvasRenderingContext2D, shape: DuelHazardShape, warning: boolean, pulse: number) {
  ctx.save();
  if (warning) ctx.setLineDash([8, 6]);
  if (shape.kind === 'zone') {
    const poison = shape.color === 'poison';
    const { x, y } = shape.center;
    ctx.fillStyle = poison ? '#8238ad' : '#ab432c';
    ctx.globalAlpha = warning ? .18 : .34;
    circle(ctx, x, y, shape.radius, true);
    ctx.globalAlpha = warning ? .55 + pulse * .35 : .88;
    ctx.strokeStyle = poison ? VIOLET : VERMILION;
    ctx.lineWidth = warning ? 2 : 3;
    circle(ctx, x, y, shape.radius, false);
    if (!warning) sigil(ctx, shape.center, shape.radius * .52, pulse, ctx.strokeStyle);
  } else {
    ctx.lineCap = 'round';
    ctx.strokeStyle = warning ? '#ee56444d' : '#f65848bb';
    ctx.lineWidth = shape.radius * 2;
    ctx.setLineDash([]);
    line(ctx, shape.from, shape.to);
    ctx.strokeStyle = warning ? VERMILION : PAPER;
    ctx.globalAlpha = warning ? .60 + pulse * .40 : 1;
    ctx.lineWidth = warning ? 2.4 : Math.max(3, shape.radius * .55);
    if (warning) ctx.setLineDash([12, 7]);
    line(ctx, shape.from, shape.to);
  }
  ctx.restore();
}

function drawWard(ctx: CanvasRenderingContext2D, point: DuelPoint, radius: number, art: 'lotus' | 'shell', time: number) {
  const { x, y } = point;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * (art === 'shell' ? .55 : -.45));
  ctx.fillStyle = art === 'shell' ? '#4ca8853a' : '#ae7e353a';
  ctx.strokeStyle = art === 'shell' ? JADE : GOLD;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  if (art === 'shell') {
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6;
      const px = Math.cos(a) * radius;
      const py = Math.sin(a) * radius;
      ctx.lineTo(px, py);
    }
  } else {
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6;
      const tip = a + TAU / 12;
      ctx.quadraticCurveTo(Math.cos(tip) * radius * 1.45, Math.sin(tip) * radius * 1.45,
        Math.cos(a + TAU / 6) * radius * .7, Math.sin(a + TAU / 6) * radius * .7);
    }
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  circle(ctx, 0, 0, radius * .64, false);
  ctx.restore();
}

function drawEffect(ctx: CanvasRenderingContext2D, effect: DuelEffect) {
  const { x, y, radius, target, relay } = effect;
  const t = 1 - effect.life / effect.duration;
  ctx.save();
  ctx.globalAlpha = Math.min(1, (1 - t) * 1.75);
  ctx.lineCap = 'round';
  switch (effect.kind) {
    case 'thunder':
      ctx.strokeStyle = '#a586fd9c';
      ctx.lineWidth = 9 * (1 - t) + 4;
      ctx.beginPath();
      ctx.moveTo(x - 36, -10);
      for (let i = 1; i < 5; i++) ctx.lineTo(x + Math.sin(i * 4.2 + t) * (18 + radius * .19), y * i / 5);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.strokeStyle = '#fff4ff';
      ctx.lineWidth = 2.8;
      ctx.stroke();
      sigil(ctx, effect, 12 + radius * t, t * 2, VIOLET);
      break;
    case 'pojun': {
      const drop = Math.max(0, 1 - t * 3) * 190;
      ctx.strokeStyle = GOLD;
      ctx.fillStyle = '#7f5023c9';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y - drop);
      ctx.lineTo(x - 15, y - drop - 34);
      ctx.lineTo(x - 13, y - drop - 109);
      ctx.lineTo(x + 13, y - drop - 109);
      ctx.lineTo(x + 15, y - drop - 34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      line(ctx, { x: x - 25, y: y - drop - 89 }, { x: x + 25, y: y - drop - 89 });
      sigil(ctx, effect, 16 + radius * t, 0, GOLD);
      break;
    }
    case 'poison':
      sigil(ctx, effect, radius * (.36 + t * .64), t, VIOLET);
      ctx.fillStyle = '#9c52c53b';
      for (let i = 0; i < 7; i++) {
        const a = i * 2.39996 + t;
        const r = radius * (.20 + t * .36);
        circle(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r * .58 - t * 15, 13 + 15 * t, true);
      }
      break;
    case 'chain':
      if (target) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        if (relay) ctx.lineTo(relay.x, relay.y);
        ctx.lineTo(target.x, target.y);
        ctx.strokeStyle = '#54c6ad8f';
        ctx.lineWidth = 9;
        ctx.stroke();
        ctx.strokeStyle = '#e7fff4';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = GOLD;
        if (relay) circle(ctx, relay.x, relay.y, 4 + 4 * (1 - t), true);
        circle(ctx, target.x, target.y, 3.5, true);
      }
      break;
    case 'lotus':
    case 'shell':
      drawWard(ctx, effect, radius * (.64 + t * .5), effect.kind, t);
      break;
    case 'glide':
      if (target) {
        ctx.strokeStyle = '#ef997c4d';
        ctx.lineWidth = radius;
        line(ctx, effect, target);
        ctx.strokeStyle = VERMILION;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([8, 10]);
        line(ctx, effect, target);
        ctx.setLineDash([]);
        sigil(ctx, effect, 18 + radius * t * .55, 0, VERMILION);
      }
      break;
    case 'ripple':
      sigil(ctx, effect, 16 + radius * t, t, GOLD);
      ctx.strokeStyle = JADE;
      circle(ctx, x, y, 11 + radius * t * .78, false);
      break;
    case 'parry':
      ctx.strokeStyle = JADE;
      ctx.lineWidth = 4 * (1 - t) + 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 18 + radius * t * .65, -Math.PI * .82, Math.PI * .42);
      ctx.stroke();
      circle(ctx, x, y, 15 + radius * t, false);
      break;
    case 'break':
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 2.5;
      sigil(ctx, effect, 21 + radius * t * .55, t * .8, GOLD);
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = TAU * i / 10 + .1;
        const growth = 20 + t * radius * .70;
        ctx.moveTo(x + Math.cos(a) * growth * .6, y + Math.sin(a) * growth * .6);
        ctx.lineTo(x + Math.cos(a + .13) * growth * .81, y + Math.sin(a + .13) * growth * .81);
        ctx.lineTo(x + Math.cos(a - .07) * growth, y + Math.sin(a - .07) * growth);
      }
      ctx.stroke();
      break;
  }
  ctx.restore();
}

function drawFighter(ctx: CanvasRenderingContext2D, point: DuelPoint, radius: number, color: string, tilt: number) {
  ctx.save();
  ctx.translate(point.x, point.y);
  ctx.fillStyle = '#050a0e8a';
  ctx.beginPath();
  ctx.ellipse(0, radius * .80, radius * 1.1, radius * .38, 0, 0, TAU);
  ctx.fill();
  ctx.rotate(tilt);
  ctx.fillStyle = color;
  ctx.strokeStyle = '#e2f5e7c9';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -radius * .40);
  ctx.quadraticCurveTo(-radius * .74, -radius * .15, -radius * .91, radius * .64);
  ctx.quadraticCurveTo(-radius * .2, radius * .85, 0, radius * .5);
  ctx.quadraticCurveTo(radius * .44, radius * .74, radius * .83, radius * .52);
  ctx.quadraticCurveTo(radius * .67, -radius * .18, 0, -radius * .40);
  ctx.fill();
  ctx.stroke();
  circle(ctx, 0, -radius * .55, radius * .31, true);
  ctx.restore();
}

function drawShot(ctx: CanvasRenderingContext2D, shot: DuelView['shots'][number], bossAwake: boolean) {
  ctx.save();
  ctx.translate(shot.x, shot.y);
  if (shot.kind === 'parry') {
    ctx.rotate(Math.atan2(shot.vy, shot.vx));
    ctx.strokeStyle = JADE;
    ctx.lineWidth = 3;
    line(ctx, { x: -40, y: 0 }, { x: 0, y: 0 });
    ctx.fillStyle = JADE;
    circle(ctx, 0, 0, shot.radius, true);
    ctx.strokeStyle = GOLD;
    circle(ctx, 0, 0, shot.radius + 2, false);
    ctx.fillStyle = PAPER;
    circle(ctx, 0, 0, shot.radius * .52, true);
  } else if (shot.kind !== 'enemy' && shot.kind !== 'reflection') {
    const color = shot.tone === 'critical' ? GOLD : shot.tone === 'red' ? VERMILION : JADE;
    const size = shot.radius;
    ctx.rotate(Math.atan2(shot.vy, shot.vx));
    ctx.fillStyle = color;
    ctx.globalAlpha = .36;
    ctx.beginPath();
    ctx.moveTo(size * 2, 0);
    ctx.quadraticCurveTo(-size * 2, -size * 1.55, -size * (shot.dragon ? 8 : 4), size * .36);
    ctx.quadraticCurveTo(-size, size * 1.32, size * 2, 0);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = PAPER;
    ctx.beginPath();
    ctx.moveTo(size * 1.75 + 4, 0);
    ctx.lineTo(-.6 * size, -size * .55);
    ctx.lineTo(-size * 1.56, 0);
    ctx.lineTo(-.6 * size, size * .55);
    ctx.closePath();
    ctx.fill();
    if (shot.dragon) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-3, 0);
      ctx.bezierCurveTo(-size * 2, -size * 2, -size * 5, size * 2, -size * 8, size * .44);
      ctx.stroke();
      ctx.fillStyle = GOLD;
      circle(ctx, size, -size * .29, 2.3, true);
    }
  } else {
    ctx.fillStyle = shot.kind === 'reflection' || bossAwake ? VERMILION : VIOLET;
    ctx.globalAlpha = .26;
    circle(ctx, 0, 0, shot.radius + 4, true);
    ctx.globalAlpha = .92;
    circle(ctx, 0, 0, shot.radius + .6, true);
    ctx.fillStyle = PAPER;
    circle(ctx, 0, 0, shot.radius * .53, true);
  }
  ctx.restore();
}

function drawTurret(ctx: CanvasRenderingContext2D, turret: DuelView['turrets'][number], elapsed: number) {
  const { x, y } = turret;
  sigil(ctx, turret, TURRET_RADIUS, elapsed * .9, VIOLET);
  ctx.fillStyle = '#35223e';
  circle(ctx, x, y, TURRET_RADIUS - 2, true);
  ctx.fillStyle = VIOLET;
  circle(ctx, x, y, 4.2, true);
  ctx.fillStyle = INK;
  ctx.fillRect(x - 17, y - 25, 34, 4);
  ctx.fillStyle = VIOLET;
  ctx.fillRect(x - 17, y - 25, 34 * turret.hp / turret.maxHp, 4);
}

const SPOT_ART: Record<DuelArenaSpotKind, { label: string; color: string }> = {
  sword_eye: { label: '剑意灵眼', color: GOLD },
  healing_crystal: { label: '回元灵晶', color: JADE },
  ancient_sword: { label: '无主古剑', color: GOLD },
  cleansing_lotus: { label: '清毒青莲', color: JADE },
  element_node: { label: '五行阵位', color: '#f3e49d' },
  astral_eye: { label: '太初星眼', color: VIOLET },
};

function drawArenaSpot(ctx: CanvasRenderingContext2D, spot: NonNullable<DuelView['arenaSpot']>, elapsed: number) {
  const { x, y, kind, radius, timeLeft } = spot;
  const { color, label } = SPOT_ART[kind];
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = .17;
  circle(ctx, x, y, radius, true);
  ctx.globalAlpha = Math.min(1, .48 + timeLeft);
  sigil(ctx, spot, radius, elapsed * .40, color);
  if (kind === 'cleansing_lotus') drawWard(ctx, spot, 14, 'lotus', elapsed);
  else {
    ctx.beginPath();
    ctx.moveTo(x, y - 16);
    ctx.lineTo(x + 7, y);
    ctx.lineTo(x, y + 10);
    ctx.lineTo(x - 7, y);
    ctx.closePath();
    ctx.fill();
    if (kind === 'ancient_sword') line(ctx, { x: x - 10, y: y + 3 }, { x: x + 10, y: y + 3 });
  }
  ctx.font = '700 13px "Songti SC", serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + radius + 21);
  ctx.restore();
}

function drawArenaRod(ctx: CanvasRenderingContext2D, rod: DuelPoint) {
  const { x, y } = rod;
  sigil(ctx, rod, ROD_CAPTURE_RADIUS, 0, '#ad95f788');
  ctx.fillStyle = '#39315f';
  ctx.strokeStyle = VIOLET;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x - 8, y + 6);
  ctx.lineTo(x - 5, y - 22);
  ctx.lineTo(x, y - 34);
  ctx.lineTo(x + 8, y - 18);
  ctx.lineTo(x + 8, y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawField(ctx: CanvasRenderingContext2D, field: NonNullable<DuelView['field']>, elapsed: number) {
  ctx.save();
  const poison = field.kind === 'poison';
  ctx.fillStyle = poison ? '#824dad4d' : '#56a59040';
  circle(ctx, field.x, field.y, field.radius, true);
  sigil(ctx, field, field.radius, elapsed * .6, poison ? VIOLET : JADE);
  ctx.restore();
}

function drawDamage(ctx: CanvasRenderingContext2D, view: DuelView) {
  ctx.save();
  for (const { x, y, color, radius, life, duration } of view.feedback.particles) {
    ctx.globalAlpha = life / duration * (view.reducedMotion ? .35 : .68);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, radius * 1.6, radius);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const number of view.feedback.numbers) {
    const { x, y, tone, life, duration, text } = number;
    const red = tone === 'red';
    const size = red ? 24 : tone === 'critical' ? 21 : 15;
    const lift = 1 - life / duration;
    const px = Math.max(38, Math.min(DUEL_WIDTH - 38, x));
    const py = Math.max(21, y - 25 - (view.reducedMotion ? 0 : lift * 33));
    ctx.globalAlpha = Math.min(1, life * 5);
    ctx.font = `700 ${size}px "Songti SC", "Noto Serif SC", serif`;
    ctx.fillStyle = DUEL_HIT_TONE[tone];
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.strokeText(text, px, py);
    ctx.fillText(text, px, py);
    if (red) {
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 1.4;
      const width = ctx.measureText(text).width + 12;
      ctx.strokeRect(px - width / 2, py - size * .64, width, size * 1.28);
    }
  }
  ctx.restore();
}

export function renderDuel(ctx: CanvasRenderingContext2D, view: DuelView) {
  const { hud, player, opponent, elapsed, reducedMotion } = view;
  const ambient = reducedMotion ? 0 : elapsed;
  const pulse = .5 + .5 * Math.sin(ambient * 18);
  arenaFloor(ctx, hud.phase);
  ctx.save();
  if (view.shake > 0) {
    const amplitude = view.shake / .09 * 2.2;
    ctx.translate(Math.sin(elapsed * 195) * amplitude, Math.cos(elapsed * 161) * amplitude * .68);
  }
  arenaCompass(ctx, ambient);
  for (const { shape, warning } of view.hazards) drawHazard(ctx, shape, warning, pulse);
  for (const rod of view.arenaRods) drawArenaRod(ctx, rod);
  if (view.arenaSpot) drawArenaSpot(ctx, view.arenaSpot, ambient);
  if (view.field) drawField(ctx, view.field, ambient);
  for (const turret of view.turrets) drawTurret(ctx, turret, ambient);
  for (const effect of view.feedback.effects) drawEffect(ctx, effect);
  if (!reducedMotion) {
    ctx.save();
    const trail = view.dashTrail;
    for (let i = 0; i < trail.length; i++) {
      ctx.globalAlpha = view.dashTrailTimeLeft / .23 * (i + 1) / trail.length * .5;
      drawFighter(ctx, trail[i], PLAYER_RADIUS, JADE, .25);
    }
    for (const actor of [player, opponent]) {
      const pace = Math.hypot(actor.vx, actor.vy);
      ctx.globalAlpha = Math.min(.36, pace / 850);
      const lag = Math.min(.085, 23 / pace);
      drawFighter(ctx, { x: actor.x - actor.vx * lag, y: actor.y - actor.vy * lag },
        actor === player ? PLAYER_RADIUS : ENEMY_RADIUS, actor === player ? JADE : VERMILION, actor.vx * .001);
    }
    ctx.restore();
  }
  if (view.chief) {
    ctx.save();
    ctx.globalAlpha = view.chiefCast > 0 ? .85 : .47;
    drawFighter(ctx, view.chiefPoint, 10, view.chief.style === 'thunder' ? GOLD : JADE, -.15);
    ctx.strokeStyle = view.chief.style === 'thunder' ? GOLD : JADE;
    ctx.lineWidth = view.chiefCast > 0 ? 2.5 : 1.2;
    const angle = duelAngle(view.chiefPoint, opponent) - .32;
    line(ctx, view.chiefPoint, { x: view.chiefPoint.x + Math.cos(angle) * 19, y: view.chiefPoint.y + Math.sin(angle) * 19 });
    ctx.restore();
  }
  if (view.ultimateFlash > 0) sigil(ctx, player, 25 + (1 - view.ultimateFlash / .42) * 108, ambient, GOLD);
  for (const shot of view.shots) drawShot(ctx, shot, hud.phase === 2);
  if (hud.charging || hud.reflectTimeLeft > 0 || hud.stunTimeLeft > 0 || hud.staggerTimeLeft > 0 || hud.phase === 2) {
    const color = hud.staggerTimeLeft > 0 || hud.stunTimeLeft > 0 ? JADE : hud.charging || hud.reflectTimeLeft > 0 ? GOLD : VERMILION;
    sigil(ctx, opponent, ENEMY_RADIUS + 9 + pulse * 3, ambient, color);
  }
  if (hud.reflectTimeLeft > 0) drawWard(ctx, opponent, 38, 'lotus', ambient);
  drawFighter(ctx, opponent, ENEMY_RADIUS, opponent.flash > 0 ? PAPER : hud.phase === 2 ? '#df6950' : '#b8665e',
    Math.max(-.35, Math.min(.35, opponent.vx * .0015)));
  if (view.playerShield) drawWard(ctx, player, 27, view.playerShield, ambient);
  if (view.bodyWardLeft > 0) drawWard(ctx, player, 40, 'lotus', ambient);
  if (hud.counterTimeLeft > 0) sigil(ctx, player, PLAYER_RADIUS + 8, ambient, GOLD);
  drawFighter(ctx, player, PLAYER_RADIUS, player.flash > 0 ? '#ffffff' : '#80cfb9',
    Math.max(-.36, Math.min(.36, player.vx * .0018)));
  if (view.parryTimeLeft > 0) {
    const angle = duelAngle(player, opponent);
    ctx.strokeStyle = JADE;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS + 11, angle - 1.3, angle + 1.3);
    ctx.stroke();
  }
  drawDamage(ctx, view);
  ctx.restore();

  if (view.slowTimeLeft > 0) {
    ctx.save();
    ctx.globalAlpha = .40 + pulse * .19;
    ctx.lineWidth = 3 + pulse * 3;
    ctx.strokeStyle = GOLD;
    ctx.strokeRect(4, 4, DUEL_WIDTH - 8, DUEL_HEIGHT - 8);
    ctx.lineWidth = 1;
    ctx.strokeStyle = JADE;
    ctx.strokeRect(11, 11, DUEL_WIDTH - 22, DUEL_HEIGHT - 22);
    ctx.restore();
  }
}
