import type { DerivedStats } from '../../types/modifiers';

export class GearBattle {
  dragon = 0;
  redDash = false;
  echo = 0;
  firstEcho = true;
  private time = 0;
  private strikes = 0;

  advance(dt: number, profile: DerivedStats['gear']) {
    const before = this.time;
    this.time += dt;
    this.dragon = Math.max(0, this.dragon - dt);
    const crossed = (interval: number) => Math.floor(this.time / interval) > Math.floor(before / interval);
    const third = crossed(3);
    const fourth = crossed(4);
    return {
      shield: profile?.shield && crossed(12) ? profile.shield : 0,
      poison: profile?.poisonNest && third,
      companion: profile?.puppet && third,
      thunder: profile?.thunderEcho && fourth,
    };
  }

  tribulation() {
    return ++this.strikes % 6 === 0;
  }
}
