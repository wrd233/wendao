import type { DerivedStats } from '../../types/modifiers';

export class StarBattle {
  shield = 0;
  frozen = 0;
  private rainTime = 0;
  private freezeTime = 0;
  private shieldTime = 0;

  advance(dt: number, stars: DerivedStats['stars'], maxHp: number) {
    this.frozen = Math.max(0, this.frozen - dt);
    if (!stars) return false;
    if (stars.freezeInterval && (this.freezeTime += dt) >= stars.freezeInterval) {
      this.freezeTime -= stars.freezeInterval;
      this.frozen = 2;
    }
    if (stars.shieldInterval && (this.shieldTime += dt) >= stars.shieldInterval) {
      this.shieldTime -= stars.shieldInterval;
      this.shield = maxHp * stars.shieldFraction;
    }
    if (!stars.swordRainInterval || (this.rainTime += dt) < stars.swordRainInterval) return false;
    this.rainTime -= stars.swordRainInterval;
    return true;
  }

  absorb(damage: number) {
    const absorbed = Math.min(this.shield, damage);
    this.shield -= absorbed;
    return absorbed;
  }
}
