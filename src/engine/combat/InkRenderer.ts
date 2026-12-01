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
  vx: number; vy: number; tailX: number; tailY: number; bendX: number; bendY: number;
  critCount: number; count: number;
}) {
  const critical = sword.critCount > 0;
  const width = Math.min(2.2, 1 + .16 * (sword.count - 1));
  const { x, y, vx, vy } = sword;
  ctx.strokeStyle = critical ? '#e3a74c6b' : '#60d7c066';
  ctx.lineWidth = 5 * width;
  ctx.beginPath();
  ctx.moveTo(sword.tailX, sword.tailY);
  ctx.quadraticCurveTo(sword.bendX, sword.bendY, x, y);
  ctx.stroke();
  ctx.lineWidth = 1.3 * width;
  ctx.strokeStyle = '#e9fff298';
  ctx.stroke();

  const speed = Math.sqrt(vx * vx + vy * vy) || 1;
  const ux = vx / speed;
  const uy = vy / speed;
  const tip = critical ? 20 : 17;
  const edge = (critical ? 4 : 3) * width;
  ctx.fillStyle = critical ? '#e3a74c' : '#60d7c0';
  ctx.beginPath();
  ctx.moveTo(x + tip * ux, y + tip * uy);
  ctx.lineTo(x + 6 * ux - edge * uy, y + 6 * uy + edge * ux);
  ctx.lineTo(x - 8 * ux - edge * uy, y - 8 * uy + edge * ux);
  ctx.lineTo(x - 8 * ux + edge * uy, y - 8 * uy - edge * ux);
  ctx.lineTo(x + 6 * ux + edge * uy, y + 6 * uy - edge * ux);
  ctx.fill();
  ctx.strokeStyle = '#eafbdf';
  ctx.beginPath();
  ctx.moveTo(x + tip * ux, y + tip * uy);
  ctx.lineTo(x - 7 * ux, y - 7 * uy);
  ctx.stroke();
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
  tone: 'ink' | 'ember' | 'ash';
}

const PARTICLE_COLORS = { ink: '#0a0e17', ember: '#e08565', ash: '#9e93a5' } as const;
const PARTICLE_TONES = ['ink', 'ember', 'ash'] as const;
const PARTICLE_OPACITIES = [.09, .32, .57];

export function drawInkParticles(ctx: CanvasRenderingContext2D, particles: readonly InkParticle[]) {
  if (!particles.length) return;
  for (const tone of PARTICLE_TONES) {
    ctx.fillStyle = PARTICLE_COLORS[tone];
    for (let band = 0; band < PARTICLE_OPACITIES.length; band++) {
      let hasPath = false;
      for (const particle of particles) {
        if (particle.tone !== tone) continue;
        const remaining = particle.life / particle.maxLife;
        if (Math.min(2, Math.floor(remaining * 3)) !== band) continue;
        if (!hasPath) ctx.beginPath();
        const radius = particle.radius + (1 - remaining) * particle.growth;
        ctx.moveTo(particle.x + radius, particle.y);
        ctx.ellipse(particle.x, particle.y, radius, radius * .74, 0, 0, TAU);
        hasPath = true;
      }
      if (hasPath) {
        ctx.globalAlpha = PARTICLE_OPACITIES[band];
        ctx.fill();
      }
    }
  }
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
