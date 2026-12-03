import { drawFormInk, drawOrbitArray } from './InkRenderer';
import { canvasTextPoint, drawWanderer, ROBE_INK } from './InkRenderer';
import type { DuelView } from './DuelEngine';
import { ROD_CAPTURE_RADIUS, type DuelArenaSpotKind } from './duelArena';
import { DUEL_HIT_TONE, POJUN_FALL_TIME, type DuelEffect } from './duelFeedback';
import { DUEL_CENTER as CENTER, DUEL_HEIGHT, DUEL_WIDTH, ENEMY_RADIUS, PLAYER_RADIUS, TURRET_RADIUS,
  duelAlong, duelAngle, duelTideBounds, starBeamLine, type DuelArenaTheme, type DuelHazardShape, type DuelPoint } from './duelPatterns';

const TAU = Math.PI * 2;
const INK = '#111a22';
const JADE = '#82dfc2';
const GOLD = '#f4cd7c';
const VERMILION = '#fa8872';
const VIOLET = '#d4a5f4';
const PAPER = '#fff4dc';
const PALETTES = {
  ink:           ['#202c35', '#152029', '#090f17', '#9c87604d'],
  sword:         ['#243739', '#172629', '#091418', '#88b5a56d'],
  venom:         ['#30243b', '#23192e', '#110c1a', '#c08be864'],
  five_elements: ['#2d3433', '#202a2c', '#11191c', '#d2b67f69'],
  thunder:       ['#2d2c48', '#1a1d33', '#101019', '#aaa1e878'],
  astral:        ['#202e48', '#171d32', '#0b1023', '#b3bcfb70'],
  stone:         ['#3c3129', '#282323', '#141218', '#d4a87976'],
  void:          ['#27283d', '#171a2a', '#0c0d17', '#9a95c475'],
  ember:         ['#3c2527', '#2b1b24', '#170f18', '#da987c75'],
} as const satisfies Record<DuelArenaTheme, readonly [string, string, string, string]>;

const floors = new WeakMap<CanvasRenderingContext2D, { width: number; theme: DuelArenaTheme; brush: CanvasGradient }>();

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

function arenaFloor(ctx: CanvasRenderingContext2D, phase: DuelView['hud']['phase'], theme: DuelArenaTheme) {
  let floor = floors.get(ctx);
  if (floor?.width !== ctx.canvas.width || floor.theme !== theme) {
    const brush = ctx.createRadialGradient(CENTER.x, CENTER.y, 20, CENTER.x, CENTER.y, 480);
    const [inner, middle, outer] = PALETTES[theme];
    brush.addColorStop(0, inner);
    brush.addColorStop(.58, middle);
    brush.addColorStop(1, outer);
    floor = { width: ctx.canvas.width, theme, brush };
    floors.set(ctx, floor);
  }
  ctx.fillStyle = floor.brush;
  ctx.fillRect(0, 0, DUEL_WIDTH, DUEL_HEIGHT);
  ctx.strokeStyle = phase === 2 ? '#813e3a' : '#5d5341';
  ctx.lineWidth = 1;
  ctx.strokeRect(6, 6, DUEL_WIDTH - 12, DUEL_HEIGHT - 12);
}

function arenaCompass(ctx: CanvasRenderingContext2D, elapsed: number, theme: DuelArenaTheme) {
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
  sigil(ctx, CENTER, 43, 0, PALETTES[theme][3]);
  ctx.save();
  ctx.translate(CENTER.x, CENTER.y);
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETTES[theme][3];
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate(i * TAU / 8);
    for (let bar = 0; bar < 3; bar++) {
      const y = -58 - bar * 6;
      if (i & (1 << bar)) {
        line(ctx, { x: -12, y }, { x: -3, y });
        line(ctx, { x: 3, y }, { x: 12, y });
      } else line(ctx, { x: -12, y }, { x: 12, y });
    }
    ctx.restore();
  }
  ctx.restore();
  ctx.fillStyle = PALETTES[theme][3];
  for (let i = 0; i < 27; i++) {
    const x = (i * 167 + elapsed * (4 + i % 4)) % DUEL_WIDTH;
    const y = (i * 89 + elapsed * 3) % DUEL_HEIGHT;
    ctx.fillRect(x, y, 2 + i % 4, 1);
  }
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

function drawThreatLine(ctx: CanvasRenderingContext2D, from: DuelPoint, to: DuelPoint, radius: number,
  color: string, warning: boolean, pulse: number) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  ctx.globalAlpha = warning ? .23 : .56;
  ctx.lineWidth = radius * 2;
  line(ctx, from, to);
  ctx.strokeStyle = warning ? color : PAPER;
  ctx.globalAlpha = warning ? .60 + pulse * .40 : 1;
  ctx.lineWidth = warning ? 2.4 : Math.max(3, radius * .55);
  if (warning) ctx.setLineDash([12, 7]);
  line(ctx, from, to);
}

function drawHazard(ctx: CanvasRenderingContext2D, shape: DuelHazardShape, warning: boolean, pulse: number, elapsed: number) {
  ctx.save();
  switch (shape.kind) {
    case 'line':
      drawThreatLine(ctx, shape.from, shape.to, shape.radius, shape.ink === 'thunder' ? '#beadfa'
        : shape.ink === 'sword' ? '#f4ad80' : VERMILION, warning, pulse);
      break;
    case 'star_beam': {
      const { from, to, radius } = starBeamLine(shape);
      drawThreatLine(ctx, from, to, radius, '#c4b2ff', warning, pulse);
      if (!warning) sigil(ctx, shape.center, 22, shape.angle, VIOLET);
      break;
    }
    case 'zone': {
      const { color, center: { x, y }, radius } = shape;
      const tone = color === 'poison' ? VIOLET : color === 'thunder' ? '#c5b1ff' : color === 'quake' ? GOLD : VERMILION;
      ctx.fillStyle = tone;
      ctx.globalAlpha = warning ? .13 : .27;
      circle(ctx, x, y, radius, true);
      ctx.globalAlpha = warning ? .55 + pulse * .35 : .88;
      ctx.strokeStyle = tone;
      ctx.lineWidth = warning ? 2 : 3;
      if (warning) ctx.setLineDash([8, 6]);
      circle(ctx, x, y, radius, false);
      if (!warning) sigil(ctx, shape.center, radius * .52, pulse, tone);
      break;
    }
    case 'safe_eye': {
      const { center, radius } = shape;
      ctx.fillStyle = warning ? '#d04d344c' : '#f18b547d';
      ctx.beginPath();
      ctx.rect(0, 0, DUEL_WIDTH, DUEL_HEIGHT);
      ctx.moveTo(center.x + radius, center.y);
      ctx.arc(center.x, center.y, radius, 0, TAU);
      ctx.fill('evenodd');
      sigil(ctx, center, radius, elapsed * .6, JADE);
      ctx.fillStyle = '#bdffe1';
      ctx.font = '700 17px "Songti SC", serif';
      ctx.textAlign = 'center';
      ctx.fillText('生门', center.x, center.y + 6);
      break;
    }
    case 'ring': {
      const { center: { x, y }, radius, gap, gapWidth, width } = shape;
      const start = gap + gapWidth / 2;
      const end = gap + TAU - gapWidth / 2;
      ctx.strokeStyle = warning ? '#fabc7180' : '#f8d184b6';
      ctx.lineWidth = warning ? 3 : width * 2;
      if (warning) ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(x, y, radius, start, end);
      ctx.stroke();
      ctx.strokeStyle = PAPER;
      ctx.lineWidth = 2;
      ctx.stroke();
      if (gapWidth > 0) {
        ctx.setLineDash([]);
        ctx.strokeStyle = JADE;
        ctx.beginPath();
        ctx.arc(x, y, radius, gap - gapWidth / 2, gap + gapWidth / 2);
        ctx.stroke();
      }
      break;
    }
    case 'vortex': {
      const { center, radius } = shape;
      ctx.fillStyle = warning ? '#a070d52e' : '#44326893';
      circle(ctx, center.x, center.y, radius, true);
      sigil(ctx, center, radius, elapsed * -.9, VIOLET);
      ctx.strokeStyle = VIOLET;
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 5; i++) {
        const angle = i * TAU / 5 - elapsed * 2.2;
        const tip = duelAlong(center, angle, radius * .94);
        const curve = duelAlong(center, angle - 1.42, radius * .68);
        const end = duelAlong(center, angle - 1.9, radius * .34);
        ctx.beginPath();
        ctx.moveTo(tip.x, tip.y);
        ctx.quadraticCurveTo(curve.x, curve.y, end.x, end.y);
        ctx.stroke();
      }
      ctx.fillStyle = '#110923';
      circle(ctx, center.x, center.y, radius * .31, true);
      break;
    }
    case 'tide': {
      const { x, y, width, height } = duelTideBounds(shape.inset);
      ctx.fillStyle = warning ? '#9e57bd50' : '#7d359c93';
      ctx.beginPath();
      ctx.rect(0, 0, DUEL_WIDTH, DUEL_HEIGHT);
      ctx.rect(x, y, width, height);
      ctx.fill('evenodd');
      ctx.strokeStyle = VIOLET;
      ctx.lineWidth = warning ? 1.8 : 3.6;
      if (warning) ctx.setLineDash([8, 6]);
      ctx.strokeRect(x, y, width, height);
      break;
    }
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
  if (effect.kind === 'parry' || effect.kind === 'break') {
    const slash = radius * (1 + t * .36);
    ctx.fillStyle = effect.kind === 'parry' ? JADE : GOLD;
    ctx.beginPath();
    ctx.moveTo(x - slash, y + slash * .46);
    ctx.quadraticCurveTo(x - slash * .13, y - slash * .19, x + slash, y - slash * .6);
    ctx.quadraticCurveTo(x + slash * .13, y - slash * .01, x - slash, y + slash * .46);
    ctx.fill();
  }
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
      const drop = Math.max(0, 1 - (effect.duration - effect.life) / POJUN_FALL_TIME) * 190;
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

function drawShot(ctx: CanvasRenderingContext2D, shot: DuelView['shots'][number], bossAwake: boolean, elapsed: number) {
  if (shot.crescent) {
    drawFormInk(ctx, { ...shot, art: 'crescent', radius: 32, color: shot.crescent,
      angle: Math.atan2(shot.vy, shot.vx), arc: 2.3 }, 1);
    return;
  }
  ctx.save();
  ctx.translate(shot.x, shot.y);
  if (shot.kind === 'orbit_blade') {
    const radius = shot.radius;
    ctx.rotate(elapsed * 18);
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = GOLD;
    circle(ctx, 0, 0, radius + 3, false);
    ctx.fillStyle = VERMILION;
    ctx.beginPath();
    ctx.moveTo(0, -radius * 1.6);
    ctx.lineTo(radius * .62, -radius * .65);
    ctx.lineTo(radius * 1.6, 0);
    ctx.lineTo(radius * .62, radius * .65);
    ctx.lineTo(0, radius * 1.6);
    ctx.lineTo(-radius * .62, radius * .65);
    ctx.lineTo(-radius * 1.6, 0);
    ctx.lineTo(-radius * .62, -radius * .65);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PAPER;
    circle(ctx, 0, 0, radius * .33, true);
  } else if (shot.art === 'rain') {
    ctx.rotate(Math.atan2(shot.vy, shot.vx));
    ctx.fillStyle = '#f888625e';
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-20, -5);
    ctx.lineTo(-47, 0);
    ctx.lineTo(-20, 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffdba4';
    ctx.lineWidth = 2.6;
    line(ctx, { x: -14, y: 0 }, { x: 14, y: 0 });
  } else if (shot.kind === 'parry') {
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
    ctx.fillStyle = shot.art === 'void' ? '#ad8def' : shot.kind === 'reflection' || bossAwake ? VERMILION : VIOLET;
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
  if (turret.kind === 'twin') {
    drawWanderer(ctx, turret, Math.PI, 1, false, 'sword', .45, elapsed, 1.05, GOLD);
  } else if (turret.kind === 'clone') {
    sigil(ctx, turret, TURRET_RADIUS + 6, elapsed * -.6, '#c092e8a6');
    ctx.save();
    ctx.globalAlpha = .68;
    drawWanderer(ctx, turret, -Math.PI, .68, false, 'poison');
    ctx.restore();
  } else {
    sigil(ctx, turret, TURRET_RADIUS, elapsed * .9, VIOLET);
    ctx.fillStyle = '#35223e';
    circle(ctx, x, y, TURRET_RADIUS - 2, true);
    ctx.fillStyle = VIOLET;
    circle(ctx, x, y, 4.2, true);
  }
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
  const labelPoint = canvasTextPoint(ctx, label, x, y + radius + 21, DUEL_WIDTH, DUEL_HEIGHT);
  ctx.fillText(label, labelPoint.x, labelPoint.y);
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
    ctx.globalAlpha = Math.min(1, life * 5);
    ctx.font = `700 ${size}px "Songti SC", "Noto Serif SC", serif`;
    const { x: px, y: py } = canvasTextPoint(ctx, text, x, y - 25 - (view.reducedMotion ? 0 : lift * 33),
      DUEL_WIDTH, DUEL_HEIGHT, size * .7, size * .7, red ? 7 : 2);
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
  const { hud, player, opponent, elapsed, reducedMotion, arenaTheme } = view;
  const ambient = reducedMotion ? 0 : elapsed;
  const pulse = .5 + .5 * Math.sin(ambient * 18);
  arenaFloor(ctx, hud.phase, arenaTheme);
  ctx.save();
  if (view.shake > 0) {
    const amplitude = view.shake / .09 * 2.2;
    ctx.translate(Math.sin(elapsed * 195) * amplitude, Math.cos(elapsed * 161) * amplitude * .68);
  }
  arenaCompass(ctx, ambient, arenaTheme);
  for (const { shape, warning } of view.hazards) drawHazard(ctx, shape, warning, pulse, ambient);
  for (const rod of view.arenaRods) drawArenaRod(ctx, rod);
  if (view.arenaSpot) drawArenaSpot(ctx, view.arenaSpot, ambient);
  if (view.field) drawField(ctx, view.field, ambient);
  for (const turret of view.turrets) drawTurret(ctx, turret, ambient);
  for (const effect of view.feedback.effects) drawEffect(ctx, effect);
  for (const { ink, left, life } of view.formEffects) drawFormInk(ctx, ink, left / life);
  if (view.formNodes.length) drawOrbitArray(ctx, player, view.formNodes, view.arrayFocused, view.natalHub);
  if (!reducedMotion) {
    ctx.save();
    if (view.dashTrailTimeLeft > 0) {
      const trail = view.dashTrail;
      for (let i = 0; i < trail.length; i++) {
        drawWanderer(ctx, trail[i], 0, view.dashTrailTimeLeft / .23 * (i + 1) / trail.length * .36, false, view.playerStyle, 1, ambient);
      }
    }
    for (const actor of [player, opponent]) {
      if (!actor.hp) continue;
      const pace = Math.hypot(actor.vx, actor.vy);
      if (pace < 5) continue;
      const alpha = Math.min(.27, pace / 850);
      const lag = Math.min(.085, 23 / pace);
      const style = actor === player ? view.playerStyle : view.opponentStyle;
      drawWanderer(ctx, { x: actor.x - actor.vx * lag, y: actor.y - actor.vy * lag },
        Math.atan2(actor.vy, actor.vx), alpha, false, style, .8, ambient);
    }
    ctx.restore();
  }
  if (view.spiritPoint) {
    drawWanderer(ctx, view.spiritPoint, duelAngle(view.spiritPoint, opponent), .66, false, 'spirit', 0, ambient, .85);
  }
  if (view.chief) {
    ctx.save();
    ctx.globalAlpha = view.chiefCast > 0 ? .85 : .47;
    drawWanderer(ctx, view.chiefPoint, duelAngle(view.chiefPoint, opponent), ctx.globalAlpha, false, view.chief.style === 'thunder' ? 'thunder' : 'sword', .35, ambient, .85);
    ctx.strokeStyle = view.chief.style === 'thunder' ? GOLD : JADE;
    ctx.lineWidth = view.chiefCast > 0 ? 2.5 : 1.2;
    const angle = duelAngle(view.chiefPoint, opponent) - .32;
    line(ctx, view.chiefPoint, { x: view.chiefPoint.x + Math.cos(angle) * 19, y: view.chiefPoint.y + Math.sin(angle) * 19 });
    ctx.restore();
  }
  if (view.ultimateFlash > 0) sigil(ctx, player, 25 + (1 - view.ultimateFlash / .42) * 108, ambient, GOLD);
  for (const shot of view.shots) drawShot(ctx, shot, hud.phase === 2, ambient);
  if (hud.charging || hud.reflectTimeLeft > 0 || hud.stunTimeLeft > 0 || hud.staggerTimeLeft > 0 || hud.phase === 2) {
    const color = hud.staggerTimeLeft > 0 || hud.stunTimeLeft > 0 ? JADE : hud.charging || hud.reflectTimeLeft > 0 ? GOLD : VERMILION;
    sigil(ctx, opponent, ENEMY_RADIUS + 9 + pulse * 3, ambient, color);
  }
  if (hud.reflectTimeLeft > 0) drawWard(ctx, opponent, 38, 'lotus', ambient);
  if (opponent.hp > 0) drawWanderer(ctx, opponent, duelAngle(opponent, player), 1, opponent.flash > 0, view.opponentStyle,
    reducedMotion ? 0 : Math.min(1, Math.hypot(opponent.vx, opponent.vy) / 200), ambient, 1.18,
    hud.phase === 2 ? VERMILION : ROBE_INK[view.opponentStyle]);
  if (hud.grandmasterSeal && !hud.grandmasterSeal.shattering) {
    sigil(ctx, opponent, 36 + pulse * 2, ambient, GOLD);
    ctx.save();
    ctx.translate(opponent.x, opponent.y - 54);
    ctx.fillStyle = '#251b16';
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 1.5;
    ctx.fillRect(-21, -10, 42, 20);
    ctx.strokeRect(-21, -10, 42, 20);
    ctx.fillStyle = GOLD;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 12px serif';
    ctx.fillText('真意印', 0, 0);
    ctx.restore();
  }
  if (view.playerShield) drawWard(ctx, player, 27, view.playerShield, ambient);
  if (view.bodyWardLeft > 0) drawWard(ctx, player, 40, 'lotus', ambient);
  if (view.poisoned) sigil(ctx, player, PLAYER_RADIUS + 10, ambient, VIOLET);
  if (hud.counterTimeLeft > 0) sigil(ctx, player, PLAYER_RADIUS + 8, ambient, GOLD);
  drawWanderer(ctx, player, duelAngle(player, opponent), 1, player.flash > 0, view.playerStyle,
    reducedMotion ? 0 : Math.min(1, Math.hypot(player.vx, player.vy) / 225), ambient);
  if (view.parryTimeLeft > 0) {
    const angle = duelAngle(player, opponent);
    ctx.strokeStyle = JADE;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS + 11, angle - 1.3, angle + 1.3);
    ctx.stroke();
  }
  ctx.restore();
  drawDamage(ctx, view);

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
