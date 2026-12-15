import { badges, drawBadges, type Box } from './badges'
import { layout, type View } from './view'
import { formatNumber } from '../../utils/format'
import { PaintBudget } from './clock'
import type { ArenaState, Point } from '../../engine/towerInk/types'
import { arc, foe, hero, legend, line, mint, ochre, pale, red, silhouette, tau, type Pen } from './figures'
import { washLandscape } from './landscape'
import { technique, warning } from './techniques'

// White rime moves inward while freezing and splits outward on exposure.
// Other terrain signatures are not enemy damage footprints (no teeth or '!').
const signs = [
  'M0-8Q-11-7-13 6Q-2 6 0-8Z', 'M-8 8L-2-4 0 2 6-10 7 3 2 9Z',
  'M0-14L5 0 0 9-5 0Z', 'M-5-4Q-12-12-9 2L0 4Q2-9-5-4ZM3-3Q4-11 8-5L9 4Z',
  'M-8 6L-4-8H4L8 6Z', 'M1-12L-7 1H0L-3 11 7-2H2Z',
  'M-7-4L-3-8H3L7-4V4L0 10-7 4Z', 'M-9-9H-2V8H-9ZM2-5H9V12H2Z',
  'M-11 3Q0-8 4 2L11-2Q4 9 0 4Z', 'M-11-2L-5 5H6L11-2Z M-2-10V-4H4Z',
  'M-6-10L8-4-3 0-6 10Z', 'M0-10L2-2 10 0 2 2 0 10-2 2-10 0-2-2Z',
  'M-3 12L-2 1-9-7-1-2 2-12 4-3 10-8 3 2 1 11Z', 'M-12 7L-4-8 1 0 6-10 13 7 7-1 1 7-4 0Z',
]

function terrain(view: View, c: Pen, s: ArenaState, anchor: Point, group: boolean, quiet: boolean) {
  const { px, py } = view
  const phase = s.forecast, ice = s.floor.domain === 3
  if (!group && phase.now === '常' && !phase.next) return
  const open = phase.now === '露'
  const color = ice ? '#d9f4ff' : open ? pale : ochre
  const drift = quiet || !phase.next ? 0 : (phase.inTicks / 72 - .5) * (phase.next === '露' ? -28 : 28)
  const r = group ? 48 : (open ? 77 : 59) + drift
  c.save()
  c.translate(px(anchor), py(anchor))
  arc(c, 0, 0, r, color + 'a6', 1.3, .3, tau - .3)
  for (let n = 0; n < 8; n++) {
    c.rotate(tau / 8)
    c.save()
    c.translate(0, r)
    if (open || phase.next === '露') c.rotate(Math.PI)
    silhouette(c, signs[s.floor.domain - 1], color + (ice ? 'cf' : '99'))
    if (ice && (open || phase.next === '露')) line(c, -3, -8, 4, 6, '#192f42', 1.6)
    c.restore()
  }
  c.restore()
}

function destination(view: View, c: Pen, target: Point, isAim: boolean) {
  const { px, py } = view
  const x = px(target), y = py(target)
  arc(c, x, y, 12, isAim ? ochre : mint, 2)
  if (isAim) {
    line(c, x - 17, y, x + 17, y, ochre, 1.7)
    line(c, x, y - 17, x, y + 17, ochre, 1.7)
  } else {
    c.save()
    c.translate(x, y)
    silhouette(c, 'M0-6L5 0 0 6-5 0Z', pale)
    c.restore()
  }
}

function wounds(view: View, c: Pen, s: ArenaState, budget: PaintBudget, occupied: Box[], small: boolean, quiet: boolean) {
  const { px, py } = view
  const rows = new Map<number, number>()
  for (let i = s.log.length - 1; i >= 0; i--) {
    const hit = s.log[i]
    const age = s.tick - hit.tick
    if (age >= 67) break
    if (hit.actual <= 0) continue
    const row = rows.get(hit.target) ?? 0
    if (small && row >= 2) continue
    if (!budget.take('labels')) break
    rows.set(hit.target, row + 1)
    const tint = hit.target === 0 ? red : hit.q || hit.broken ? ochre : pale
    const amount = formatNumber(hit.actual)
    const text = (hit.target === 0 ? '−' : hit.critical ? '✦ ' : '') + amount
    const size = (small ? 23 : 16) + (hit.critical ? 4 : 0)
    const w = 7 + text.length * size * .32, h = size * .5 + 2
    const boss = s.setup.enemy.boss && hit.target !== 0
    const offset = boss ? (row % 2 ? -1 : 1) * (72 + w) : 0
    const x = Math.max(w, Math.min(view.width - w, px(hit) + offset))
    const origin = py(hit) - 58 - (quiet ? 0 : age * .44)
    const fits = (y: number) => y > h && y < view.height - h &&
      !occupied.some(b => Math.abs(x - b.x) < w + b.w && Math.abs(y - b.y) < h + b.h)
    // A volley through several shoulders must not print three numbers on
    // one baseline. Stack away from the target, wrapping below at the edge.
    let y = origin
    for (let n = 1; n <= 16 && !fits(y); n++) {
      y = origin - n * (size + 6)
      if (y < h) y = py(hit) + 36 + (n - Math.max(1, Math.floor(origin / (size + 6)))) * (size + 6)
    }
    y = Math.max(h, Math.min(view.height - h, y))
    if (!fits(y)) continue
    occupied.push({ x, y, w, h })
    c.globalAlpha = quiet ? 1 : Math.min(1, (67 - age) / 19)
    legend(c, text, x, y, tint, size)
  }
  c.globalAlpha = 1
}

/** Shared by the real stage and offscreen overload test. No timer or simulation writes. */
export function paintArena(view: View, c: Pen, s: ArenaState, small: boolean, quiet: boolean) {

  const budget = new PaintBudget(small, quiet)
  const warnings = s.hazards.filter(h => h.start <= s.tick && s.tick < h.end && budget.take('effects'))
  const bolts = s.shots.filter(() => budget.take('effects'))
  const present = s.enemies.filter(e => e.hp > 0 && e.spawnTick <= s.tick)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  for (const e of present) {
    const visible = s.forecast.now !== '常' || !!s.forecast.next
    if (((e.role === '王' && visible) || e.markUntil > s.tick) && budget.take('effects')) {
      terrain(view, c, s, e, e.role !== '王', quiet)
    }
  }
  if (s.player.destination && s.mode === 'manual' && budget.take('effects')) destination(view, c, s.player.destination, false)
  if (s.player.aim && budget.take('effects')) destination(view, c, s.player.aim, true)
  for (let i = s.effects.length - 1; i >= 0; i--) {
    const effect = s.effects[i]
    if (effect.start <= s.tick && effect.end > s.tick) technique(view, c, effect, s, budget, quiet)
  }
  // Lock the footprints above friendly trails. Robes, scales and true
  // ground seals stay readable instead of being tinted by the red wash.
  const plan = badges(view, s, present, small)
  for (const h of warnings) warning(view, c, h, s, small, plan.reserved)
  for (const e of present) foe(view, c, e, s.tick, s.player)
  hero(view, c, s, budget, quiet)
  drawBadges(c, plan)
  wounds(view, c, s, budget, plan.reserved, small, quiet)
  for (const bolt of bolts) {
    const x = view.px(bolt), y = view.py(bolt)
    const tip = { x: bolt.x + bolt.vx, y: bolt.y + bolt.vy }
    c.save()
    c.translate(x, y)
    c.rotate(Math.atan2(view.py(tip) - y, view.px(tip) - x))
    silhouette(c, 'M8 0L-5-6L-26-3L-13 0L-26 3L-4 6Z', '#ff967b', '#260f17', 2)
    line(c, -3, -3, 5, 0, pale, 2)
    c.restore()
  }
  return budget.used
}

export function createPainter(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d', { alpha: false })
  if (!c) throw new Error('此处无法铺开画卷')
  const paper = canvas.ownerDocument.createElement('canvas')
  let domain = 0, width = 0, height = 0, ratio = 0
  let frame = layout(800, 480)
  return {
    resize() {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      if (!rect.width || !rect.height || (width === rect.width && height === rect.height && ratio === dpr)) return
      width = rect.width
      height = rect.height
      ratio = dpr
      frame = layout(width, height)
      canvas.width = paper.width = Math.round(width * ratio)
      canvas.height = paper.height = Math.round(height * ratio)
      domain = 0
    },
    draw(s: ArenaState, quiet: boolean) {
      if (domain !== s.floor.domain) {
        washLandscape(paper, s.floor.domain)
        domain = s.floor.domain
      }
      c.resetTransform()
      c.drawImage(paper, 0, 0)
      const { view, scale, left, top } = frame
      c.setTransform(scale * ratio, 0, 0, scale * ratio, left * ratio, top * ratio)
      return paintArena(view, c, s, scale < .86, quiet)
    },
  }
}
