import type { Vec2 } from '../../types/combat';
import { BOSS_SKILLS, CONE_HALF_ANGLE, LIGHTNING_LOCK, RING_HALF_WIDTH, ringRadius } from './bossHazards';
import type { BossHazard } from './bossHazards';

const TAU = Math.PI * 2;

export function paintArena(width: number, height: number): HTMLCanvasElement {
  const layer = document.createElement('canvas');
  layer.width = width;
  layer.height = height;
  const ctx = layer.getContext('2d')!;
  const paper = ctx.createRadialGradient(width / 2, height * 0.45, 30, width / 2, height * 0.45, width * 0.66);
  paper.addColorStop(0, '#232b30');
  paper.addColorStop(.55, '#192127');
  paper.addColorStop(1, '#0b1018');
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, width, height);

  let grain = 183;
  function noise() {
    grain = (grain * 1664525 + 1013904223) >>> 0;
    return grain / 4294967296;
  }
  for (let i = 0; i < 5200; i++) {
    ctx.fillStyle = i % 3 ? '#eae3d207' : '#00000012';
    ctx.fillRect(noise() * width, noise() * height, 1 + noise() * 4, 1);
  }

  for (let i = 0; i < 16; i++) {
    const side = i % 2 ? 1 : -1;
    ctx.save();
    ctx.translate(side < 0 ? width : 0, height * (.12 + noise() * .76));
    ctx.scale(side, 1);
    const sweep = 75 + noise() * 170;
    ctx.fillStyle = i % 4 ? '#090c1480' : '#79908c14';
    ctx.beginPath();
    ctx.moveTo(-5, -32);
    ctx.bezierCurveTo(sweep * .34, -36, sweep * .7, -5, sweep, 5);
    ctx.bezierCurveTo(sweep * .54, 26, sweep * .39, 3, -5, 48);
    ctx.fill();
    ctx.restore();
  }

  ctx.translate(width / 2, height / 2);
  ctx.strokeStyle = '#d8b77a29';
  for (const radius of [74, 148, 158, 205]) {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, TAU);
    ctx.stroke();
  }
  for (let i = 0; i < 32; i++) {
    ctx.save();
    ctx.rotate(i * TAU / 32);
    ctx.beginPath();
    ctx.moveTo(155, 0);
    ctx.lineTo(i % 4 ? 165 : 182, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.strokeRect(-width * .47, -height * .45, width * .94, height * .9);
  return layer;
}

export function drawSword(ctx: CanvasRenderingContext2D, sword: Vec2 & {
  vx: number; vy: number; trail: Vec2[]; isCrit: boolean;
}) {
  const ink = sword.isCrit ? '#e3a74c' : '#60d7c0';
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 1; i < sword.trail.length; i++) {
    const tail = sword.trail[i - 1];
    const head = sword.trail[i];
    const ramp = i / sword.trail.length;
    ctx.globalAlpha = ramp * .4;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1 + ramp * 6;
    ctx.beginPath();
    ctx.moveTo(tail.x, tail.y);
    ctx.lineTo(head.x, head.y);
    ctx.stroke();
    ctx.globalAlpha = ramp * .56;
    ctx.strokeStyle = '#e9fff2';
    ctx.lineWidth = ramp * 1.65;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.translate(sword.x, sword.y);
  ctx.rotate(Math.atan2(sword.vy, sword.vx));
  if (sword.isCrit) ctx.scale(1.2, 1.2);
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.moveTo(17, 0);
  ctx.lineTo(8, -3);
  ctx.lineTo(-7, -2.6);
  ctx.lineTo(-7, 2.6);
  ctx.lineTo(8, 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#edf7e5';
  ctx.beginPath();
  ctx.moveTo(17, 0);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-7, -1.8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#40301e';
  ctx.fillRect(-13, -1.55, 7, 3.1);
  ctx.fillStyle = '#ebc989';
  ctx.fillRect(-8.5, -4.4, 2.2, 8.8);
  ctx.restore();
}

export function drawWanderer(ctx: CanvasRenderingContext2D, player: Vec2, facing: number, alpha: number, wounded = false) {
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(facing);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = wounded ? '#f5a68f' : '#121b24';
  ctx.strokeStyle = alpha < 1 ? '#4fd1c5' : '#dbc798';
  ctx.lineWidth = alpha < 1 ? 1 : 1.7;
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.quadraticCurveTo(5, 12, -11, 11);
  ctx.quadraticCurveTo(-8, 4, -23, 3);
  ctx.quadraticCurveTo(-13, -1, -23, -9);
  ctx.quadraticCurveTo(-5, -13, 12, 0);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = alpha < 1 ? '#68bead' : '#d6bd84';
  ctx.beginPath();
  ctx.ellipse(4, 0, 7, 6, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#f5e6ba';
  ctx.beginPath();
  ctx.moveTo(4, -5);
  ctx.lineTo(5, 5);
  ctx.stroke();
  ctx.restore();
}

export interface InkParticle extends Vec2 {
  vx: number;
  vy: number;
  radius: number;
  growth: number;
  life: number;
  maxLife: number;
  tone: string;
}

export function drawInkParticle(ctx: CanvasRenderingContext2D, particle: InkParticle) {
  const age = 1 - particle.life / particle.maxLife;
  ctx.globalAlpha = (1 - age) ** 2 * .68;
  ctx.fillStyle = particle.tone;
  ctx.beginPath();
  ctx.ellipse(particle.x, particle.y, particle.radius + age * particle.growth, particle.radius * .65 + age * particle.growth, Math.atan2(particle.vy, particle.vx), 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
}

export function drawHazard(ctx: CanvasRenderingContext2D, hazard: BossHazard) {
  const { kind, angle, radius, origin, timer, windup } = hazard;
  const progress = Math.min(1, timer / windup);
  ctx.save();
  ctx.translate(origin.x, origin.y);
  ctx.strokeStyle = '#ef806a';
  ctx.lineWidth = 1.8;
  ctx.fillStyle = `rgba(229,83,75,${0.11 + progress * .23})`;
  ctx.beginPath();
  if (kind === 'cone') {
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius, angle - CONE_HALF_ANGLE, angle + CONE_HALF_ANGLE);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * progress, angle - CONE_HALF_ANGLE, angle + CONE_HALF_ANGLE);
    ctx.stroke();
  } else if (kind === 'ring') {
    ctx.setLineDash([5, 7]);
    ctx.arc(0, 0, radius, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.strokeStyle = timer >= windup ? '#ff997c' : '#dd735780';
    ctx.lineWidth = timer >= windup ? RING_HALF_WIDTH * 2 : 4;
    ctx.arc(0, 0, ringRadius(hazard), 0, TAU);
    ctx.stroke();
  } else {
    if (progress < LIGHTNING_LOCK) ctx.setLineDash([6, 5]);
    ctx.arc(0, 0, radius, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(10, 0);
    ctx.moveTo(0, -10);
    ctx.lineTo(0, 10);
    ctx.stroke();
  }
  if (timer < windup) {
    ctx.font = '600 13px serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffcfbc';
    ctx.fillText(BOSS_SKILLS[kind].title, 0, -13);
    ctx.font = '11px serif';
    ctx.fillStyle = '#f4bcac';
    ctx.fillText(BOSS_SKILLS[kind].hint, 0, 18);
  }
  ctx.restore();
}
