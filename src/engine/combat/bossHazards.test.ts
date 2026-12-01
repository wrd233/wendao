import { describe, expect, it } from 'vitest';
import { BOSS_SKILLS, hazardHits } from './bossHazards';
import type { BossHazard, BossSkill } from './bossHazards';

function struck(kind: BossSkill, delay = 0.02): BossHazard {
  const { windup, radius, damage } = BOSS_SKILLS[kind];
  return { kind, origin: { x: 0, y: 0 }, angle: 0, timer: windup + delay, radius, windup, damage, hit: false, rewardGiven: false };
}

describe('锁妖塔首领预警', () => {
  it('扇斩只伤扇面，落雷只伤锁定圆内', () => {
    const cone = struck('cone');
    expect(hazardHits(cone, { x: 150, y: 0 }, cone.windup - 0.01, 10)).toBe(true);
    expect(hazardHits(cone, { x: 0, y: 150 }, cone.windup - 0.01, 10)).toBe(false);
    const lightning = struck('lightning');
    expect(hazardHits(lightning, { x: 0, y: 55 }, lightning.windup - 0.01, 10)).toBe(true);
    expect(hazardHits(lightning, { x: 0, y: 90 }, lightning.windup - 0.01, 10)).toBe(false);
    expect(hazardHits(lightning, { x: 0, y: 0 }, lightning.windup + 0.01, 10)).toBe(false);
  });

  it('妖环按扫掠环带命中，中心和外缘在尚未扫到时可躲避', () => {
    const ring = struck('ring', 0.5);
    expect(hazardHits(ring, { x: 150, y: 0 }, ring.windup + 0.4, 10)).toBe(true);
    expect(hazardHits(ring, { x: 0, y: 0 }, ring.windup + 0.4, 10)).toBe(false);
    expect(hazardHits(ring, { x: 280, y: 0 }, ring.windup + 0.4, 10)).toBe(false);
  });

  it('冲锋沿预警走廊扫过，提前横移可无伤', () => {
    const charge = struck('charge', .17);
    const previous = charge.windup + .08;
    expect(hazardHits(charge, { x: 150, y: 0 }, previous, 10)).toBe(true);
    expect(hazardHits(charge, { x: 150, y: 40 }, previous, 10)).toBe(false);
    expect(hazardHits(charge, { x: 260, y: 0 }, previous, 10)).toBe(false);
  });
});
