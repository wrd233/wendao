import type { ArenaEnemy, ArenaHazard, ArenaState, Point } from './types.ts'

export const EPS = 1e-9
export const still = { x: 0, y: 0 } as const
export const point = ({ x, y }: Point): Point => ({ x, y })
export const clamp = (x: number, max: number) => Math.max(-max, Math.min(max, x))
export const bounded = (p: Point): Point => ({ x: clamp(p.x, 10), y: clamp(p.y, 6) })
export const inside = (p: Point) => Math.abs(p.x) <= 10 && Math.abs(p.y) <= 6
export const delta = (a: Point, b: Point): Point => ({ x: b.x - a.x, y: b.y - a.y })
export const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y
export const norm = (p: Point) => Math.sqrt(dot(p, p))
export const distance = (a: Point, b: Point) => norm(delta(a, b))
export const scale = (p: Point, by: number): Point => ({ x: p.x * by, y: p.y * by })
export function unit(vector: Point, fallback: Point = { x: 1, y: 0 }) {
  const length = norm(vector)
  return length > EPS ? scale(vector, 1 / length) : point(fallback)
}
export const toward = (a: Point, b: Point) => unit(delta(a, b))
export const offset = (p: Point, u: Point, d: number): Point => ({ x: p.x + u.x * d, y: p.y + u.y * d })
export const clockwise = (u: Point) => ({ x: -u.y, y: u.x })
export const extra = (e: ArenaEnemy) => Math.max(0, e.radius - .30)
export const inRange = (p: Point, e: ArenaEnemy, r: number) => distance(p, e) <= r + extra(e) + EPS
export const active = (s: ArenaState) => s.enemies.filter(e => e.hp > 0 && e.spawnTick <= s.tick)
export function nearest<T extends ArenaEnemy>(p: Point, list: readonly T[]) {
  return [...list].sort((a, b) => distance(p, a) - distance(p, b) || a.id - b.id)
}

/** Finite straight tracks: square-ended sword, round-ended player footprint. */
export function inLane(p: Point, from: Point, to: Point, width: number, extension = 0) {
  const axis = toward(from, to)
  const local = delta(from, p)
  const depth = dot(local, axis)
  return depth >= -extension - EPS && depth <= distance(from, to) + extension + EPS
    && Math.abs(dot(clockwise(axis), local)) <= width + extension + EPS
}

export function primary(s: ArenaState, aim = s.player.aim) {
  const actor = s.player
  const near = nearest(actor, active(s).filter(e => inRange(actor, e, 8)))
  const target = aim ? nearest(aim, near)[0] : near.find(e => e.role === '王') ?? near[0]
  if (!target) return
  // A blocker on the actual ray can take the first contact, never erase the targets behind it.
  return near.find(e => e.role === '挡' && e !== target && distance(actor, e) < distance(actor, target)
    && inLane(e, actor, target, e.radius)) ?? target
}

function segmentDistance(p: Point, a: Point, b: Point) {
  const v = delta(a, b)
  const t = Math.min(1, Math.max(0, dot(delta(a, p), v) / (dot(v, v) || 1)))
  return distance(p, offset(a, v, t))
}

function sweptDistance(a: Point, b: Point, c: Point, d: Point) {
  const u = delta(a, b), v = delta(c, d), w = delta(a, c)
  const den = dot(clockwise(u), v)
  if (Math.abs(den) > EPS) {
    const t = dot(clockwise(w), v) / den, k = dot(clockwise(w), u) / den
    if (t >= 0 && t <= 1 && k >= 0 && k <= 1) return 0
  }
  return Math.min(segmentDistance(a, c, d), segmentDistance(b, c, d),
    segmentDistance(c, a, b), segmentDistance(d, a, b))
}

/** The final tick is swept, not sampled at just the endpoint. Enemy lock never follows the hero. */
export function touches(h: ArenaHazard, p: Point, previous: Point = p, radius = .28) {
  if (h.shape === 'line') return sweptDistance(previous, p, h.from, h.to) <= h.radius + radius + EPS
  if (h.shape === 'circle') return segmentDistance(h.to, previous, p) <= h.radius + radius + EPS
  const dir = toward(h.from, h.to)
  const onArc = (v: Point) => {
    const d = distance(h.from, v)
    return d <= h.radius + radius + EPS && dot(dir, delta(h.from, v)) >= Math.SQRT1_2 * d - EPS
  }
  if (onArc(p) || onArc(previous)) return true
  for (const side of [-1, 1]) {
    const edge = unit(offset(dir, clockwise(dir), side))
    if (sweptDistance(previous, p, h.from, offset(h.from, edge, h.radius)) <= radius + EPS) return true
  }
  return false
}

export function boundary(p: Point, u: Point) {
  const x = Math.abs(u.x) < EPS ? Infinity : (Math.sign(u.x) * 10 - p.x) / u.x
  const y = Math.abs(u.y) < EPS ? Infinity : (Math.sign(u.y) * 6 - p.y) / u.y
  return bounded(offset(p, u, Math.min(x, y)))
}
