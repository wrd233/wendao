import type { ArenaEffect, ArenaState, JadeBead } from '../../engine/towerInk/types'
import type { PaintBudget } from './clock'
import type { InkFrame } from './motion'
import type { View } from './view'
import { arc, dot, line, mint, ochre, pale, silhouette, tau, type Pen } from './figures'
import { sigil } from './relicBrush'

const marks = ['分剑', '虚空剑', '链雷', '毒雾', '毒爆', '金钟', '巨刃', '星阵', '星环', '回元', '拾珠', '余势', '灵珠']
const lanes = new Map(marks.map((name, i) => [name, i]))
const limits = [5, 3, 7, 3, 5, 1, 1, 2, 3, 1, 1, 4, 1]
const isFlower = (fx: ArenaEffect) => fx.kind === '毒雾' || fx.kind === '毒爆'
export const isSigil = (kind: string) => lanes.has(kind)

/** One allocation per painter, not per spark. Prevent a single storm from
 * taking all the slots: one representative per event family, then repeats.
 * The mask reports painted strokes only, never equipped-but-idle gear. */
export class RelicRack {
  readonly primary: ArenaEffect[] = []
  readonly echoes: ArenaEffect[] = []
  readonly blossoms: ArenaEffect[] = []
  readonly drops: JadeBead[] = []
  private readonly wash: ArenaEffect[] = []
  private readonly bright: ArenaEffect[] = []
  private readonly counts = new Uint8Array(marks.length)
  mask = 0

  select(effects: readonly ArenaEffect[], tick: number, small: boolean) {
    this.primary.length = this.echoes.length = this.mask = 0
    this.blossoms.length = this.drops.length = this.wash.length = this.bright.length = 0
    this.counts.fill(0)
    for (let i = effects.length - 1; i >= 0; i--) {
      const fx = effects[i], slot = lanes.get(fx.kind)
      if (slot === undefined || fx.start > tick || fx.end <= tick || fx.windup) continue
      if (this.counts[slot] >= limits[slot]) continue
      if (this.counts[slot]++ === 0) this.primary.push(fx)
      else if (this.echoes.length < (small ? 10 : 16)) this.echoes.push(fx)
      else continue
      if (isFlower(fx)) {
        let crowded = false
        for (const main of this.blossoms) {
          if (main.kind !== fx.kind) continue
          const r = .6 * (main.radius + fx.radius)
          if ((main.to.x - fx.to.x) ** 2 + (main.to.y - fx.to.y) ** 2 < r * r) {
            crowded = true
            break
          }
        }
        if (!crowded) this.blossoms.push(fx)
      }
    }
  }

  stamp(kind: string) {
    this.mask |= 1 << lanes.get(kind)!
  }

  names() {
    return marks.filter((_, i) => this.mask & (1 << i)).join(' ')
  }

  // Reserve before adding a stroke to a layer. A lightning thread can
  // cross an older bloom, a bright pearl can cross both, never a warning.
  reserve(budget: PaintBudget, beads: readonly JadeBead[], small: boolean) {
    this.reserveLayer(budget, this.primary)
    const limit = Math.min(small ? 11 : 17, 34 - budget.used.effects)
    for (let layer = 0; layer < 2 && this.drops.length < limit; layer++) {
      for (const bead of beads) {
        if (bead.gold !== (layer === 0)) continue
        if (!budget.take('effects')) break
        this.drops.push(bead)
        if (this.drops.length >= limit) break
      }
    }
  }

  private reserveLayer(budget: PaintBudget, rows: readonly ArenaEffect[]) {
    for (const fx of rows) {
      if (!budget.take('effects')) break
      if (isFlower(fx)) this.wash.push(fx)
      else this.bright.push(fx)
    }
  }

  draw(view: View, c: Pen, budget: PaintBudget, quiet: boolean, time: number) {
    this.reserveLayer(budget, this.echoes)
    for (const fx of this.wash) {
      sigil(view, c, fx, budget, quiet, time, this.blossoms.includes(fx))
      this.stamp(fx.kind)
    }
    for (const fx of this.bright) {
      sigil(view, c, fx, budget, quiet, time, true)
      this.stamp(fx.kind)
    }
  }
}

export function orbit(view: View, c: Pen, budget: PaintBudget, s: ArenaState, quiet: boolean, time: number) {
  if (!s.setup.mechanisms?.orbit) return
  c.save()
  c.translate(view.px(s.player), view.py(s.player))
  for (let i = 0; i < 2 && budget.take('effects'); i++) {
    const radius = (i ? 2.65 : 1.55) * 40
    const phase = (i ? .6 : 0) + (quiet ? 0 : time * (i ? -.016 : .024))
    arc(c, 0, 0, radius, '#b6b2ff87', 1.4)
    c.save()
    c.rotate(phase)
    for (let j = 0; j < 3 && budget.take('swords'); j++) {
      c.rotate(tau / 3)
      arc(c, 0, 0, radius, '#dbd8ffc4', 3.2, -.52, -.06)
      c.save()
      c.translate(radius, 0)
      silhouette(c, 'M0 14L-4 3-2-12-6-13 0-17 6-13 2-12 4 3Z', '#e9e2ff', '#8b86df')
      dot(c, 0, -12, 2, ochre)
      c.restore()
    }
    c.restore()
  }
  c.restore()
}

/** A pearl is one active pickup, never an invented particle or reward.
 * First preserve the brightest drops on a crowded screen. Short tails follow
 * their last simulation vector, never a straight line through the hero. */
export function pearls(view: View, c: Pen, frame: InkFrame | undefined,
  rack: RelicRack, small: boolean, quiet: boolean) {
  for (const bead of rack.drops) {
    rack.stamp('灵珠')
    const x = view.px(bead), y = view.py(bead)
    const last = frame?.pearls[bead.id]
    const tone = bead.gold ? '#ffce68' : mint
    if (last && !quiet) {
      const dx = (view.portrait ? last.dy : last.dx) * 40
      const dy = (view.portrait ? -last.dx : last.dy) * 40
      const speed = Math.hypot(dx, dy)
      if (speed > .16) {
        const k = Math.min(5, 42 / speed)
        c.beginPath()
        c.moveTo(x, y)
        c.quadraticCurveTo(x - dx * k * .45 - dy * .59, y - dy * k * .45 + dx * .59, x - dx * k, y - dy * k)
        c.quadraticCurveTo(x - dx * k * .45 + dy * .26, y - dy * k * .45 - dx * .26, x, y)
        c.fillStyle = bead.gold ? '#ffdc7fc9' : '#7dffdaae'
        c.fill()
      }
    }
    const r = (bead.gold ? 6.4 : 5.1) + (small ? 1 : 0)
    dot(c, x, y, r * 2.16, bead.gold ? '#ffd37c30' : '#56edcc2b')
    dot(c, x, y, r + 1.4, '#122528')
    dot(c, x, y, r, tone)
    dot(c, x - 1.1, y - 1.4, r * .5, pale)
    if (bead.gold) {
      line(c, x, y - r * 1.85, x, y + r * 1.85, '#fff7cdcb', 1.65)
      line(c, x - r * 1.7, y, x + r * 1.7, y, '#fff7cdcb', 1.2)
    }
  }
}
