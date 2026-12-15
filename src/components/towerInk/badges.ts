import type { ArenaEnemy, ArenaState } from '../../engine/towerInk/types'
import type { View } from './view'
import { dot, legend, line, pale, type Pen } from './figures'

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
      w: king ? 56 : 28, h: king ? 46 : 25 })
  }
  const bars = present.map(e => {
    const boss = e.role === '王', broken = e.openUntil > s.tick
    const angry = boss && e.hp <= e.maxHp / 2
    const label = broken ? '空门 ' + ((e.openUntil - s.tick) / 120).toFixed(1)
      : boss ? (angry ? '怒 · ' : '') + e.name : ''
    const bar = boss ? 96 : 34, size = small ? 22 : 16
    const w = label ? Math.max(bar / 2, label.length * size * .52) + 5 : 23
    const h = label ? size / 2 + 9 : 5
    const x = px(e), y = Math.max(boss ? 74 : 40, py(e))
    const side = (boss ? 62 : 31) + w, direction = e.id % 2 ? 1 : -1
    const roof = y - (boss ? 79 : 45) - h
    const candidates = [[x, roof], [x + direction * side, y - 20], [x - direction * side, y - 20],
      [x, y + h + (boss ? 28 : 12)], [x + direction * side, roof], [x - direction * side, roof]]
    // A horizontal file can be only one step apart. Use successively
    // higher rows before giving up a bar that the body would have hidden.
    for (let k = 1; k <= 4; k++) {
      candidates.push([x, roof - k * (2 * h + 4)], [x, y + h + 16 + k * (2 * h + 4)])
    }
    const options = candidates.map(([a, b]) => ({
      x: Math.max(w, Math.min(width - w, a)), y: Math.max(h + 8, Math.min(height - h, b)), w, h,
    }))
    const box = options.find(rect => !reserved.some(b => overlaps(rect, b)))
    // The top meter still includes every enemy even at an overcrowded wall.
    if (!box) return
    reserved.push(box)
    return { x, y, box, boss, broken, label, bar, size, hp: e.hp / e.maxHp, venom: e.venomUntil > s.tick }
  })
  return { reserved, bars }
}

export function drawBadges(c: Pen, plan: ReturnType<typeof badges>) {
  for (const mark of plan.bars) {
    if (!mark) continue
    const { x, y, box, boss, broken, label, bar, size, hp, venom } = mark
    const row = box.y + (label ? size / 2 + 4 : 0)
    const side = Math.sign(box.x - x)
    if (Math.abs(box.x - x) > bar / 2) {
      line(c, x + side * (boss ? 38 : 13), y - 18, box.x - side * bar / 2, row, '#ffc89eb9', 1.2)
    }
    line(c, box.x - bar / 2, row, box.x + bar / 2, row, '#230e14', 7)
    line(c, box.x - bar / 2, row, box.x + bar * (hp - .5), row, '#ff987b', 3)
    if (label) legend(c, label, box.x, box.y - 4, broken ? pale : '#ffdcb4', size)
    if (venom) dot(c, box.x + bar / 2 + 5, row, 3, '#c2fc75')
  }
}
