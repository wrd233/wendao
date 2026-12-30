import type { ArenaEnemy, ArenaHit, ArenaState } from '../../engine/towerInk/types'
import type { InkFrame } from './motion'
import type { PaintBudget } from './clock'
import type { View } from './view'
import { dot, legend, line, ochre, pale, red, type Pen } from './figures'
import { formatNumber } from '../../utils/format'

export type Box = { x: number; y: number; w: number; h: number }
export function overlaps(a: Box, b: Box) {
  return Math.abs(a.x - b.x) < a.w + b.w && Math.abs(a.y - b.y) < a.h + b.h
}

/** Keep the collision seal fixed. Only move the paper marks, never the sprite
 * or the hitbox. In a column of six enemies, bind side bars with a leader. */
export function badges(view: View, s: ArenaState, present: ArenaEnemy[], small: boolean) {
  const { px, py, width, height } = view
  const reserved: Box[] = [{ x: px(s.player), y: Math.max(50, py(s.player)) - 21, w: 40, h: 35 }]
  for (const e of present) {
    const king = e.role === '王'
    reserved.push({ x: px(e), y: Math.max(king ? 74 : 40, py(e)) - (king ? 32 : 18),
      w: king ? 56 : 35, h: king ? 46 : 26 })
  }
  const bars = present.map(e => {
    const boss = e.role === '王', broken = e.openUntil > s.tick
    const venom = Math.max(e.mireUntil ?? 0, e.venomUntil) > s.tick
    // Presence can cross 8 ↔ 9 repeatedly within a single sweep. An
    // untouched wave never needs a scar; being wounded or marked does.
    if (s.flow.waves > 1 && !boss && !broken && e.hp === e.maxHp && !venom) return
    const angry = boss && e.hp <= e.maxHp / 2
    const label = broken ? '空门 ' + ((e.openUntil - s.tick) / 120).toFixed(1)
      : boss ? (angry ? '怒 · ' : '') + e.name : ''
    const bar = boss ? 96 : 34, size = small ? 22 : 16
    const w = label ? Math.max(bar / 2, label.length * size * .52) + 5 : 23
    const h = label ? size / 2 + 9 : 5
    const x = px(e), y = Math.max(boss ? 74 : 40, py(e))
    const side = (boss ? 62 : 39) + w, direction = e.id % 2 ? 1 : -1
    const roof = y - (boss ? 79 : 45) - h
    // Test the original fourteen positions in order, reusing one box.
    // Materialising two candidate lists per body used to churn on a horde.
    const box = { x: 0, y: 0, w, h }
    let found = false
    for (let k = 0; k < 14; k++) {
      const sideStep = k === 1 || k === 4 ? 1 : k === 2 || k === 5 ? -1 : 0
      const row = Math.floor((k - 4) / 2) * (2 * h + 4)
      const by = k === 1 || k === 2 ? y - 20 : k === 3 ? y + h + (boss ? 28 : 12)
        : k < 6 ? roof : k % 2 ? y + h + 16 + row : roof - row
      box.x = Math.max(w, Math.min(width - w, x + sideStep * direction * side))
      box.y = Math.max(h + 8, Math.min(height - h, by))
      found = true
      for (const item of reserved) {
        if (overlaps(item, box)) { found = false; break }
      }
      if (found) break
    }
    if (!found) return
    reserved.push(box)
    return { id: e.id, x, y, box, boss, broken, label, bar, size, hp: e.hp / e.maxHp, venom }
  })
  return { reserved, bars }
}

export function drawBadges(c: Pen, plan: ReturnType<typeof badges>, budget: PaintBudget, frame?: InkFrame) {
  for (const mark of plan.bars) {
    if (!mark) continue
    const { x, y, box, boss, broken, label, bar, size, hp, venom } = mark
    const row = box.y + (label ? size / 2 + 4 : 0)
    const side = Math.sign(box.x - x)
    if (Math.abs(box.x - x) > bar / 2) {
      line(c, x + side * (boss ? 38 : 13), y - 18, box.x - side * bar / 2, row, '#ffc89eb9', 1.2)
    }
    line(c, box.x - bar / 2, row, box.x + bar / 2, row, '#230e14', 7)
    const trail = frame?.health[mark.id]?.hp.trail ?? hp
    if (trail > hp) line(c, box.x - bar / 2, row, box.x + bar * (trail - .5), row, pale, 3)
    line(c, box.x - bar / 2, row, box.x + bar * (hp - .5), row, '#ff987b', 3)
    if (label && budget.take('labels')) legend(c, label, box.x, box.y - 4, broken ? pale : '#ffdcb4', size)
    if (venom) {
      const x = box.x + bar / 2 + 4
      dot(c, x, row, 4.6, '#411f52')
      dot(c, x, row, 2.8, '#efaaff')
      line(c, x - 2, row - 5, x, row - 2, '#efc0ff', 1.6)
    }
  }
}

type Blow = {
  tick: number; x: number; y: number; amount: number
  self: boolean; bright: boolean; critical: boolean
}

// One number per side and impact tick, not one per body in the same sweep.
// Use actual loss after shields and overkill, never the nominal attack value.
function recentBlows(log: readonly ArenaHit[], time: number) {
  const dealt: Blow[] = [], taken: Blow[] = []
  for (let i = log.length - 1; i >= 0; i--) {
    const hit = log[i]
    if (time - hit.tick >= 67) break
    if (hit.actual <= 0) continue
    const self = hit.target === 0, rows = self ? taken : dealt
    const last = rows.at(-1)
    const bright = hit.q || hit.broken
    if (last?.tick === hit.tick) {
      last.amount += hit.actual
      last.x += (hit.x - last.x) * hit.actual / last.amount
      last.y += (hit.y - last.y) * hit.actual / last.amount
      last.bright ||= bright
      last.critical &&= !!hit.critical
    } else if (rows.length < (self ? 1 : 2)) {
      rows.push({ tick: hit.tick, x: hit.x, y: hit.y, amount: hit.actual, self, bright, critical: !!hit.critical })
    }
  }
  return taken.concat(dealt)
}

type Wound = Box & { text: string; color: string; size: number; alpha: number; scale: number }

/** First reserve faces, health seals and warnings. If no nearby gap remains,
 * omit the number instead of wrapping an enemy's injury under the player. */
export function wounds(view: View, s: ArenaState, occupied: readonly Box[], small: boolean, quiet: boolean, time: number) {
  const marks: Wound[] = []
  if (s.status !== 'running') return marks
  for (const hit of recentBlows(s.log, time)) {
    const age = Math.max(0, time - hit.tick)
    const text = (hit.self ? '−' : hit.critical ? '✦ ' : '') + formatNumber(Math.round(hit.amount * 1e4) / 1e4)
    const color = hit.self ? red : hit.critical ? '#ffe48e' : hit.bright ? ochre : pale
    const size = (small ? 23 : 16) + (hit.critical ? 4 : 0)
    const pop = !quiet && (hit.critical || hit.bright) && age < 14
      ? 1 + .34 * Math.sin((age / 14) * Math.PI) * (1 - (age / 14) * .45)
      : 1
    const w = 7 + text.length * size * .32, h = size * .5 + 2
    const boss = s.setup.enemy.boss && !hit.self
    const u = view.px(hit), v = view.py(hit) - (quiet ? 0 : age * .32)
    // Keep the gold stroke on its own bank: an older number should not
    // leap across the lake when a new stroke enters the column.
    const side = (hit.bright && !hit.self ? 1 : -1) * (w + (boss ? 69 : view.portrait ? 111 : 48))
    const roof = v - (boss ? 119 : 77), shoulder = v - (boss ? 54 : 25)
    const gaps = [[u + side, shoulder], [u + side, roof], [u - side, shoulder], [u - side, roof]]
    if (view.portrait || boss) gaps.push([u, roof])
    else gaps.unshift([u, roof])
    for (const [cx, y] of gaps) {
      if (y < h + 18 || y > view.height - h) continue
      const box = { x: Math.max(w, Math.min(view.width - w, cx)), y, w, h }
      if (occupied.some(b => overlaps(b, box)) || marks.some(b => overlaps(b, box))) continue
      marks.push({ ...box, text, color, size, alpha: quiet ? 1 : Math.min(1, (67 - age) / 19), scale: pop })
      break
    }
  }
  return marks
}
