/** rAF timestamps gate presentation only. Keep unspent fractions across
 * speed changes; freezing drops the wall-clock anchor, not logical debt. */
export class ArenaClock {
  private last?: number
  private credit = 0
  private paintAt = 0

  freeze() {
    this.last = undefined
  }

  sample(now: number, rate: 1 | 0.5) {
    if (this.last === undefined) {
      this.last = now
      this.paintAt = now
    }
    const dt = Math.max(0, now - this.last)
    this.last = now
    this.credit += dt * 120 * rate
    // A stalled tab must not monopolize the main thread. Never drop battle ticks.
    const ticks = Math.min(120, Math.floor((this.credit + 1e-6) / 1000))
    this.credit -= ticks * 1000
    const beat = 1000 / 60
    // A missed callback must not leave the presentation phase drifting.
    // Lock to ordinary 60 Hz vsync (16.5–16.8 ms with timestamp rounding);
    // on fast panels keep the fractional deadline rather than rounding to
    // every Nth callback. Only presentation is re-anchored, never credit.
    if (dt > beat * 1.5 || (Math.abs(dt - beat) <= .2 && Math.abs(this.paintAt - now) <= 1)) {
      this.paintAt = now
    }
    const draw = now + .4 >= this.paintAt
    if (draw) {
      this.paintAt += (Math.floor((now + .4 - this.paintAt) / beat) + 1) * beat
    }
    return { ticks, draw }
  }
}

export const DRAW_CAPS = { swords: 112, effects: 40, labels: 32, particles: 96 } as const
export type FrameUse = Record<keyof typeof DRAW_CAPS, number>
export const emptyFrame = (): FrameUse => ({ swords: 0, effects: 0, labels: 0, particles: 0 })

/** Count at the draw site. Reject before drawing; never clamp counters after the fact. */
export class PaintBudget {
  readonly used = emptyFrame()
  private readonly particleCap: number

  constructor(narrow: boolean, quiet: boolean) {
    this.particleCap = quiet ? 0 : narrow ? 32 : DRAW_CAPS.particles
  }

  take(kind: keyof FrameUse) {
    if (this.used[kind] >= (kind === 'particles' ? this.particleCap : DRAW_CAPS[kind])) return false
    this.used[kind]++
    return true
  }
}

export class FrameTrace {
  readonly peak = emptyFrame()
  readonly drawMs: number[] = []
  readonly intervalMs: number[] = []
  frameCount = 0
  private prior?: number

  breakInterval() { this.prior = undefined }

  record(now: number, cost: number, used: FrameUse) {
    this.frameCount++
    if (this.prior !== undefined) this.intervalMs.push(now - this.prior)
    this.prior = now
    this.drawMs.push(cost)
    if (this.drawMs.length > 7200) this.drawMs.shift()
    if (this.intervalMs.length > 7200) this.intervalMs.shift()
    for (const key of Object.keys(this.peak) as (keyof FrameUse)[]) {
      this.peak[key] = Math.max(this.peak[key], used[key])
    }
  }
}
