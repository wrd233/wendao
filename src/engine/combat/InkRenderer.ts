import { TOWER_BEASTS, TOWER_BIOMES } from '../../data/towerBestiary';
import type { TowerBeast, TowerBiome } from '../../data/towerBestiary';
import type { Vec2 } from '../../types/combat';
import { BOSS_SKILLS, CHARGE_HALF_WIDTH, CONE_HALF_ANGLE, LIGHTNING_LOCK, RING_HALF_WIDTH, chargeDistance, ringRadius } from './bossHazards';
import type { BossHazard } from './bossHazards';

const TAU = Math.PI * 2;

export function paintArena(width: number, height: number, biome: TowerBiome): HTMLCanvasElement {
  const layer = document.createElement('canvas');
  layer.width = width;
  layer.height = height;
  const ctx = layer.getContext('2d')!;
  const palette = TOWER_BIOMES[biome];
  const paper = ctx.createRadialGradient(width / 2, height * 0.45, 30, width / 2, height * 0.45, width * 0.66);
  paper.addColorStop(0, palette.center);
  paper.addColorStop(.55, palette.mid);
  paper.addColorStop(1, palette.edge);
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
    ctx.fillStyle = i % 4 ? palette.ink + '99' : palette.accent + '15';
    ctx.beginPath();
    ctx.moveTo(-5, -32);
    ctx.bezierCurveTo(sweep * .34, -36, sweep * .7, -5, sweep, 5);
    ctx.bezierCurveTo(sweep * .54, 26, sweep * .39, 3, -5, 48);
    ctx.fill();
    ctx.restore();
  }

  ctx.translate(width / 2, height / 2);
  ctx.strokeStyle = palette.accent + '34';
  ctx.lineWidth = 1;
  const sides = { verdant: 0, iron: 4, glaze: 6, king: 8, chaos: 3, abyss: 5 }[biome];
  ctx.beginPath();
  ctx.arc(0, 0, 159, 0, TAU);
  for (const radius of [76, 145, 203]) {
    if (!sides) {
      ctx.moveTo(radius, 0);
      ctx.arc(0, 0, radius, 0, TAU);
      continue;
    }
    for (let i = 0; i <= sides; i++) {
      const angle = i * TAU / sides - Math.PI / 2;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  }
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 32; i++) {
    const angle = i * TAU / 32;
    const x = Math.cos(angle);
    const y = Math.sin(angle);
    const outer = i % 4 ? 165 : 182;
    ctx.moveTo(x * 155, y * 155);
    ctx.lineTo(x * outer, y * outer);
  }
  ctx.stroke();
  ctx.strokeRect(-width * .47, -height * .45, width * .94, height * .9);
  ctx.translate(-width / 2, -height / 2);
  drawArenaDrift(ctx, biome, 0, width, height, .15);
  return layer;
}

export function drawArenaDrift(
  ctx: CanvasRenderingContext2D, biome: TowerBiome, time: number, width: number, height: number, opacity = .32,
) {
  const { form, accent } = TOWER_BIOMES[biome];
  ctx.strokeStyle = accent;
  ctx.globalAlpha = opacity;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (let i = 0; i < 13; i++) {
    const x = (i * 163 + 21 + time * (7 + i % 5)) % width;
    const y = (i * 103 + 45 + time * (3 + i % 6)) % height;
    if (form === 'leaves') {
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 8, y - 8, x + 17, y - 3);
      ctx.quadraticCurveTo(x + 9, y + 3, x, y);
    } else if (form === 'sparks') {
      ctx.moveTo(x, y);
      ctx.lineTo(x + 4, y - 10 - (i % 3) * 2);
    } else if (form === 'dust') {
      ctx.rect(x, y, 2 + i % 3, 2 + i % 3);
    } else if (form === 'sigils') {
      ctx.moveTo(x, y - 7);
      ctx.lineTo(x, y + 8);
      ctx.moveTo(x - 4, y - 1);
      ctx.lineTo(x + 6, y - 1);
      ctx.lineTo(x + 3, y + 5);
    } else if (form === 'rifts') {
      ctx.moveTo(x + 11, y - 13);
      ctx.lineTo(x + 3, y - 1);
      ctx.lineTo(x + 8, y - 3);
      ctx.lineTo(x, y + 8);
    } else {
      ctx.moveTo(x - 5, y);
      ctx.lineTo(x + 5, y);
      ctx.moveTo(x, y - 5);
      ctx.lineTo(x, y + 5);
    }
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
}

export function drawEnemy(ctx: CanvasRenderingContext2D, enemy: Vec2 & {
  kind: TowerBeast | 'boss'; radius: number; hp: number; maxHp: number; hitFlash: number;
}, angle: number, enraged = false) {
  const { kind, radius: r } = enemy;
  const beast = kind === 'boss' ? null : TOWER_BEASTS[kind];
  ctx.save();
  ctx.translate(enemy.x, enemy.y);
  ctx.rotate(angle);
  ctx.fillStyle = enemy.hitFlash > 0 ? '#fff5e1' : beast?.fill ?? (enraged ? '#702927' : '#462127');
  ctx.strokeStyle = beast?.stroke ?? (enraged ? '#ffba7c' : '#ee8070');
  ctx.lineWidth = beast ? 1.6 : 2.6;
  ctx.beginPath();
  switch (kind) {
    case 'wolf':
      ctx.moveTo(r * 1.5, 0);
      ctx.lineTo(.35 * r, -.46 * r);
      ctx.lineTo(.1 * r, -r);
      ctx.lineTo(-.45 * r, -.5 * r);
      ctx.lineTo(-1.7 * r, -.36 * r);
      ctx.lineTo(-.85 * r, .47 * r);
      ctx.lineTo(.42 * r, .32 * r);
      break;
    case 'shield':
      ctx.moveTo(r * .94, -r);
      ctx.lineTo(r * .94, r);
      ctx.lineTo(-r * .67, r * .76);
      ctx.lineTo(-r, 0);
      ctx.lineTo(-r * .67, -r * .76);
      break;
    case 'archer':
      ctx.moveTo(r * .8, 0);
      ctx.lineTo(-r * .8, -r * .96);
      ctx.lineTo(-r * .32, 0);
      ctx.lineTo(-r * .8, r * .96);
      break;
    case 'brood':
    case 'mite':
      ctx.ellipse(-r * .13, 0, r * 1.13, r * .68, 0, 0, TAU);
      break;
    default:
      ctx.moveTo(r, 0);
      ctx.quadraticCurveTo(r * .62, r * .65, -r * .48, r);
      ctx.lineTo(-r * .22, r * .44);
      ctx.lineTo(-r, r * .6);
      ctx.lineTo(-r * .78, 0);
      ctx.lineTo(-r, -r * .6);
      ctx.lineTo(-r * .22, -r * .44);
      ctx.lineTo(-r * .48, -r);
      ctx.quadraticCurveTo(r * .62, -r * .65, r, 0);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  if (kind === 'archer') {
    ctx.arc(-r * .25, 0, r * 1.12, -1.12, 1.12);
  } else if (kind === 'shield') {
    ctx.moveTo(r * .28, -.68 * r);
    ctx.lineTo(r * .28, .68 * r);
    ctx.moveTo(-r * .34, 0);
    ctx.lineTo(r * .58, 0);
  } else if (kind === 'brood' || kind === 'mite') {
    for (const side of [-1, 1]) {
      for (let i = -1; i <= 1; i++) {
        ctx.moveTo(i * r * .48, side * r * .52);
        ctx.lineTo((i - .3) * r * .48, side * r * .89);
      }
    }
  } else {
    ctx.moveTo(r * .32, -r * .26);
    ctx.lineTo(r * .62, -r * .13);
    ctx.moveTo(r * .32, r * .26);
    ctx.lineTo(r * .62, r * .13);
    if (kind === 'boss') {
      ctx.moveTo(0, -r * 1.1);
      ctx.lineTo(-r * 1.2, -r * .8);
      ctx.moveTo(0, r * 1.1);
      ctx.lineTo(-r * 1.2, r * .8);
    }
  }
  ctx.stroke();
  ctx.restore();

  if (kind !== 'boss' && enemy.hp < enemy.maxHp) {
    const width = r * 2.2;
    ctx.fillStyle = '#0009';
    ctx.fillRect(enemy.x - width / 2, enemy.y - r - 8, width, 3);
    ctx.fillStyle = beast?.stroke ?? '#a48da8';
    ctx.fillRect(enemy.x - width / 2, enemy.y - r - 8, width * Math.max(0, enemy.hp / enemy.maxHp), 3);
  }
}

export interface EnemyShot extends Vec2 {
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
}

export function drawEnemyShots(ctx: CanvasRenderingContext2D, shots: readonly EnemyShot[]) {
  if (!shots.length) return;
  ctx.fillStyle = '#c44f44';
  ctx.strokeStyle = '#ffb29a';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (const shot of shots) {
    const { x, y, radius } = shot;
    ctx.moveTo(x + radius, y);
    ctx.arc(x, y, radius, 0, TAU);
  }
  ctx.fill();
  ctx.stroke();
}

export function drawSword(ctx: CanvasRenderingContext2D, sword: Vec2 & {
  vx: number; vy: number; tailX: number; tailY: number; bendX: number; bendY: number;
  critCount: number; count: number; heavy?: boolean;
}) {
  const critical = sword.critCount > 0;
  const width = sword.heavy ? 3 : Math.min(2.2, 1 + .16 * (sword.count - 1));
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
  const tip = sword.heavy ? 32 : critical ? 20 : 17;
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
  } else if (kind === 'charge') {
    ctx.rotate(angle);
    const travelled = chargeDistance(hazard);
    ctx.fillRect(travelled, -CHARGE_HALF_WIDTH, radius - travelled, CHARGE_HALF_WIDTH * 2);
    ctx.strokeRect(travelled, -CHARGE_HALF_WIDTH, radius - travelled, CHARGE_HALF_WIDTH * 2);
    ctx.rotate(-angle);
  } else if (kind === 'barrage' || kind === 'summon') {
    ctx.setLineDash(kind === 'barrage' ? [2, 7] : [9, 5]);
    ctx.arc(0, 0, radius, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(0, 0, radius * progress, 0, TAU);
    ctx.fill();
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
