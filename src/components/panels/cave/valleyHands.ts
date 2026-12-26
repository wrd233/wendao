import type { Defense, Point, Valley } from '../../../engine/caveDao/defenseTypes'
import { padSize, project, type ValleyView } from './valleyView.ts'

/** All dimensions are CSS pixels. The finger, halo and ink never scale twice with DPR. */
export type Box = Point & { w: number; h: number }
export type HeraldBox = Box & { tail: number }
export type Aim = { type: 'hero' | 'clone' | 'meteor' } | { type: 'rally'; pad: number }

export const cap = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max))
export const anchor = (p: Point) => ({ left: p.x, top: p.y })
export const extent = (p: Box) => ({ ...anchor(p), width: p.w, height: p.h })
export const collision = (a: Box, b: Box, gap = 2) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 + gap && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + gap

export function lotusLayout(v: ValleyView, origin: Point, five = false) {
  const compact = v.width < 600 || v.height < 540
  const dx = compact ? 90 : 108, dy = compact ? 76 : 88
  const w = compact ? 92 : 110, h = compact ? 66 : 74
  const ex = dx + w / 2 + 6, ey = dy + h / 2 + 8
  const x = cap(origin.x, ex, v.width - ex)
  const y = cap(origin.y, ey + (v.height > 540 ? 68 : 0), v.height - ey - (v.height > 540 ? 88 : 0))
  const spots = [
    { x, y: y - dy, w, h }, { x: x + dx, y, w, h },
    { x, y: y + dy, w, h }, { x: x - dx, y, w, h },
  ]
  if (five) {
    spots[0].x -= w / 2 + 3
    spots.push({ x: x + w / 2 + 3, y: y - dy, w, h })
  }
  return { x, y, spots, compact, dy, dx }
}

/**
 * Keep the order seal by the road mouth, not in the fixed HUD.
 * Search from the mouth outwards, preferring a bare patch of slope.
 */
export function flagBox(v: ValleyView, map: Valley, path: number) {
  const mouth = project(v, map.paths[path][0])
  const compact = v.width < 600 || v.height < 540
  const w = (compact ? 164 : 178) - (map.paths.length === 1 ? 22 : 0), h = 54
  const size = padSize(v)
  const pads = map.pads.map(p => ({ ...project(v, p), w: size, h: size }))
  const best = { x: 0, y: 0, w, h }
  let score = Infinity
  for (let y = v.height < 480 ? 78 : 96; y < v.height - 76; y += 9) {
    for (let x = 8 + w / 2; x <= v.width - 6 - w / 2; x += 8) {
      const candidate = { x, y, w, h }
      const distance = (x - mouth.x) ** 2 + (y - mouth.y + (v.portrait ? 43 : 76)) ** 2
      const cost = distance + (pads.some(p => collision(candidate, p)) ? 1e6 : 0)
      if (cost < score) { score = cost; best.x = x; best.y = y }
    }
  }
  return { ...best, tail: cap(mouth.x - best.x + w / 2, 14, w - 14) }
}

export const markerSize = 44
export const gripLift = (pad: number) => pad === -1 ? 9 : 16

/** The nearest free point in a union of rectangular exclusion zones lies
 * on the target axis or on a rectangle edge. Try those, not arbitrary rings:
 * even a narrow gap between two emplacements stays usable on a small phone. */
function freeHandle(bounds: Box, origin: Box, occupied: Box[]) {
  const x0 = bounds.x, x1 = bounds.x + bounds.w
  const y0 = bounds.y, y1 = bounds.y + bounds.h
  const x = cap(origin.x, x0, x1), y = cap(origin.y, y0, y1)
  const target = { ...origin, x, y }
  if (occupied.every(box => !collision(box, target, 0))) return target
  const xs = [x, x0, x1], ys = [y, y0, y1]
  for (const box of occupied) {
    const dx = (box.w + origin.w) / 2 + .1, dy = (box.h + origin.h) / 2 + .1
    if (box.x - dx >= x0) xs.push(box.x - dx)
    if (box.x + dx <= x1) xs.push(box.x + dx)
    if (box.y - dy >= y0) ys.push(box.y - dy)
    if (box.y + dy <= y1) ys.push(box.y + dy)
  }
  let best = Infinity
  const result = { ...target }
  xs.sort((a, b) => Math.abs(a - x) - Math.abs(b - x))
  ys.sort((a, b) => Math.abs(a - y) - Math.abs(b - y))
  for (const tx of xs) {
    const dx2 = (tx - x) ** 2
    if (dx2 >= best) break
    for (const ty of ys) {
      const d2 = dx2 + (ty - y) ** 2
      if (d2 >= best) break
      target.x = tx
      target.y = ty
      if (occupied.some(b => collision(b, target, 0))) continue
      result.x = tx
      result.y = ty
      best = d2
    }
  }
  return result
}

export function dragMarks(v: ValleyView, game: Defense, flag: Box | null) {
  // The hero can land right on a pennant. Never leave an unclickable control
  // under another. In a tight knot keep the real location and the handle joined.
  const size = padSize(v)
  const occupied: Box[] = game.map.pads.map(pos => ({ ...project(v, pos), w: size, h: size }))
  const compact = v.width < 600 || v.height < 540
  const w = compact ? 200 : v.width * .024 + 241, h = compact ? 90 : 108
  if (game.map.terrain.kind === 'dragon') occupied.push({ x: v.width - 53, y: v.height - 49, w: 106, h: 98 })
  occupied.push({ x: w / 2, y: v.height - h / 2, w, h })
  if (flag) occupied.push(flag)
  const marks: { pad: number; at: Point; handle: Box }[] = []
  function mark(pad: number, pos: Point) {
    const at = project(v, pos)
    const origin = { x: at.x, y: at.y - gripLift(pad), w: markerSize, h: markerSize }
    const handle = freeHandle({x: 23, y: 81, w: v.width - 46, h: v.height - 104}, origin, occupied)
    occupied.push(handle)
    marks.push({ pad, at, handle })
  }
  if (game.hero.hp > 0) mark(-1, game.hero)
  for (const tower of game.towers) if (tower.kind === 'camp' && !tower.sealed) mark(tower.pad, tower.rally)
  return marks
}

/** Arrow keys move along the sampled road, without guessing a screen-space grid. */
export function keyTarget(map: Valley, at: Point, key: string) {
  let distance = Infinity, lane = 0, node = 0
  map.paths.forEach((points, i) => points.forEach((p, j) => {
    const d = (p.x - at.x) ** 2 + (p.y - at.y) ** 2
    if (d < distance) { distance = d; lane = i; node = j }
  }))
  const path = map.paths[lane]
  if (key === 'ArrowRight' || key === 'ArrowLeft') {
    const step = Math.max(1, Math.ceil(path.length / 50))
    return path[cap(node + (key === 'ArrowRight' ? step : -step), 0, path.length - 1)]
  }
  const next = map.paths[(lane + (key === 'ArrowDown' ? 1 : -1) + map.paths.length) % map.paths.length]
  return next[Math.round(node * (next.length - 1) / Math.max(1, path.length - 1))]
}
