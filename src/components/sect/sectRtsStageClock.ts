import { RTS_STEP, stepSectRts, type RtsBattle } from '../../engine/sectRtsEngine';

export type SectRtsSpeed = 0.75 | 1 | 1.5;
type Rate = 0 | SectRtsSpeed;
const STEP = Math.round(RTS_STEP * 4_000_000);

// Quantize timestamps, not frame durations. Quarter-microseconds keep both speeds exact.
// A tactical pause or a covered board drops wall time, not the unfinished step.
export class SectRtsStageClock {
  private remainder = 0;
  private previous = 0;
  private rate: Rate = 0;

  reset(now: number, rate: Rate = 0) {
    this.previous = Math.round(now * 1000);
    this.remainder = 0;
    this.rate = rate;
  }

  rebase(now: number) {
    this.previous = Math.round(now * 1000);
  }

  // Apply the previous rate up to the actual UI event, then change tempo.
  // Do not let a frame's old timestamp rewind a later input boundary.
  advance(battle: RtsBattle, now: number, rate = this.rate) {
    const end = Math.max(this.previous, Math.round(now * 1000));
    this.remainder += (end - this.previous) * (this.rate * 4);
    this.previous = end;
    this.rate = rate;
    while (!battle.result && this.remainder >= STEP) {
      stepSectRts(battle, RTS_STEP);
      this.remainder -= STEP;
    }
  }
}
