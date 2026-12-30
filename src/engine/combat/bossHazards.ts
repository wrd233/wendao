import type { Vec2 } from '../../types/combat';

export type BossSkill = 'cone' | 'lightning' | 'ring' | 'charge' | 'barrage' | 'summon';

interface HazardSpec {
  title: string;
  hint: string;
  radius: number;
  windup: number;
  damage: number;
}

export const BOSS_SKILLS: Record<BossSkill, HazardSpec> = {
  cone: { title: '截云扇斩', hint: '横移出扇面', radius: 245, windup: 1.18, damage: 27 },
  lightning: { title: '追魂落雷', hint: '锁定后离开圆心', radius: 62, windup: 1.22, damage: 31 },
  ring: { title: '裂地妖环', hint: '起环前贴近中心，或远离外缘', radius: 290, windup: 1.25, damage: 34 },
  charge: { title: '破阵冲锋斩', hint: '横移离开朱砂长痕', radius: 360, windup: .88, damage: 36 },
  barrage: { title: '环刃血潮', hint: '从妖弹空隙穿过', radius: 72, windup: .88, damage: 19 },
  summon: { title: '召唤护法', hint: '以神通截断召法', radius: 55, windup: .96, damage: 0 },
};
export const BOSS_PATTERN = ['cone', 'lightning', 'ring'] as const;
export const ENRAGED_PATTERN = ['charge', 'barrage', 'summon', 'lightning'] as const;
export const CONE_HALF_ANGLE = 0.56;
export const RING_START_RADIUS = 36;
export const RING_DURATION = 1.05;
export const RING_HALF_WIDTH = 14;
export const LIGHTNING_LOCK = 0.48;
export const CHARGE_DURATION = .34;
export const CHARGE_HALF_WIDTH = 24;

export interface BossHazard {
  owner?: number;
  kind: BossSkill;
  origin: Vec2;
  angle: number;
  timer: number;
  radius: number;
  windup: number;
  damage: number;
  hit: boolean;
  rewardGiven: boolean;
}

export function ringRadius(hazard: BossHazard, timer = hazard.timer): number {
  const progress = Math.max(0, Math.min(1, (timer - hazard.windup) / RING_DURATION));
  return RING_START_RADIUS + (hazard.radius - RING_START_RADIUS) * progress;
}

export function chargeDistance(hazard: BossHazard, timer = hazard.timer): number {
  return hazard.radius * Math.max(0, Math.min(1, (timer - hazard.windup) / CHARGE_DURATION));
}

export function hazardActiveDuration(kind: BossSkill): number {
  return kind === 'ring' ? RING_DURATION : kind === 'charge' ? CHARGE_DURATION : 0;
}

function chargeClearance(hazard: BossHazard, p: Vec2, start: number, end: number): number {
  const dx = p.x - hazard.origin.x;
  const dy = p.y - hazard.origin.y;
  const vx = Math.cos(hazard.angle);
  const vy = Math.sin(hazard.angle);
  const projection = Math.max(start, Math.min(end, dx * vx + dy * vy));
  return Math.hypot(dx - vx * projection, dy - vy * projection) - CHARGE_HALF_WIDTH;
}

export function hazardClearance(hazard: BossHazard, p: Vec2, futureSec = 0): number {
  if (hazard.kind === 'charge') return chargeClearance(hazard, p, chargeDistance(hazard), hazard.radius);
  if (hazard.kind === 'barrage' || hazard.kind === 'summon') return Infinity;
  const dx = p.x - hazard.origin.x;
  const dy = p.y - hazard.origin.y;
  const distance = Math.hypot(dx, dy);
  if (hazard.kind === 'cone') {
    const heading = Math.atan2(dy, dx) - hazard.angle;
    const offset = Math.abs(Math.atan2(Math.sin(heading), Math.cos(heading)));
    return Math.max(distance - hazard.radius, Math.sin(Math.min(Math.PI / 2, offset - CONE_HALF_ANGLE)) * distance);
  }
  if (hazard.kind === 'ring') return Math.abs(distance - ringRadius(hazard, hazard.timer + futureSec)) - RING_HALF_WIDTH;
  return distance - hazard.radius;
}

export function hazardHits(hazard: BossHazard, p: Vec2, previousTimer: number, hitRadius: number): boolean {
  if (hazard.timer < hazard.windup) return false;
  if (hazard.kind === 'charge') {
    return chargeClearance(hazard, p, chargeDistance(hazard, previousTimer), chargeDistance(hazard)) <= hitRadius;
  }
  if (hazard.kind !== 'ring') return previousTimer < hazard.windup && hazardClearance(hazard, p) <= hitRadius;
  const distance = Math.hypot(p.x - hazard.origin.x, p.y - hazard.origin.y);
  const margin = RING_HALF_WIDTH + hitRadius;
  return distance >= ringRadius(hazard, previousTimer) - margin && distance <= ringRadius(hazard) + margin;
}
