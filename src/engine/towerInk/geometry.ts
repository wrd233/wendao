import * as builtins from '../../data/natalCraft/builtinRules'
const { Math_abs, Math_max, Math_min, Math_sqrt } = builtins
import * as fields from '../../data/natalCraft/compactKeys'
const { K_enemies, K_filter, K_player, K_radius, K_shape, K_spawnTick } = fields
import type { ArenaEnemy, ArenaHazard, ArenaState, Point } from './types'

export const EPS = 1e-9
export const still = { x: 0, y: 0 } as const
export const point = ({ x, y }: Point): Point => ({ x, y })
export const clamp = (x: number, max: number) => Math_max(-max, Math_min(max, x))
export const CLASSIC_HALF_X = 9.15
export const CLASSIC_HALF_Y = 5.20
export const WIDE_HALF_X = 15.6
export const WIDE_HALF_Y = 9.6

export const arenaHalfX = (s?: Pick<ArenaState, 'setup'>) => s?.setup.wideArena ? WIDE_HALF_X : CLASSIC_HALF_X
export const arenaHalfY = (s?: Pick<ArenaState, 'setup'>) => s?.setup.wideArena ? WIDE_HALF_Y : CLASSIC_HALF_Y
export const bounded = (p: Point): Point => ({ x: clamp(p.x, CLASSIC_HALF_X), y: clamp(p.y, CLASSIC_HALF_Y) })
export const boundedFor = (s: Pick<ArenaState, 'setup'>, p: Point): Point => ({ x: clamp(p.x, arenaHalfX(s)), y: clamp(p.y, arenaHalfY(s)) })
export const inside = (p: Point, s?: Pick<ArenaState, 'setup'>) => Math_abs(p.x) <= arenaHalfX(s) && Math_abs(p.y) <= arenaHalfY(s)
export const delta = (a: Point, b: Point): Point => ({ x: b.x - a.x, y: b.y - a.y })
export const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y
export const norm = (p: Point) => Math_sqrt(dot(p, p))
export const distance = (a: Point, b: Point) => norm(delta(a, b))
export const scale = (p: Point, by: number): Point => ({ x: p.x * by, y: p.y * by })
export function unit(vector: Point, fallback: Point = { x: 1, y: 0 }) {
  const length = norm(vector)
  return length > EPS ? scale(vector, 1 / length) : point(fallback)
}
export const toward = (a: Point, b: Point) => unit(delta(a, b))
export const offset = (p: Point, u: Point, d: number): Point => ({ x: p.x + u.x * d, y: p.y + u.y * d })
export const clockwise = (u: Point) => ({ x: -u.y, y: u.x })
export const extra = (e: ArenaEnemy) => Math_max(0, e[K_radius] - .30)
export const inRange = (p: Point, e: ArenaEnemy, r: number) => distance(p, e) <= r + extra(e) + EPS
export const active = (s: ArenaState) => s[K_enemies][K_filter](e => e.hp > 0 && e[K_spawnTick] <= s.tick)
export function nearest<T extends ArenaEnemy>(p: Point, list: readonly T[]) {
  return [...list].sort((a, b) => distance(p, a) - distance(p, b) || a.id - b.id)
}

/** Finite straight tracks: square-ended sword, round-ended player footprint. */
export function inLane(p: Point, from: Point, to: Point, width: number, extension = 0) {
  const axis = toward(from, to)
  const local = delta(from, p)
  const depth = dot(local, axis)
  return depth >= -extension - EPS && depth <= distance(from, to) + extension + EPS
    && Math_abs(dot(clockwise(axis), local)) <= width + extension + EPS
}

export function primary(s: ArenaState, aim = s[K_player].aim) {
  const actor = s[K_player]
  const near = nearest(actor, active(s)[K_filter](e => inRange(actor, e, 8)))
  const target = aim ? nearest(aim, near)[0] : near.find(e => e.role === '王') ?? near[0]
  if (!target) return
  // A blocker on the actual ray can take the first contact, never erase the targets behind it.
  return near.find(e => e.role === '挡' && e !== target && distance(actor, e) < distance(actor, target)
    && inLane(e, actor, target, e[K_radius])) ?? target
}

export function segmentDistance(p: Point, a: Point, b: Point) {
  const v = delta(a, b)
  const t = Math_min(1, Math_max(0, dot(delta(a, p), v) / (dot(v, v) || 1)))
  return distance(p, offset(a, v, t))
}

export function sweptDistance(a: Point, b: Point, c: Point, d: Point) {
  const u = delta(a, b), v = delta(c, d), w = delta(a, c)
  const den = dot(clockwise(u), v)
  if (Math_abs(den) > EPS) {
    const t = dot(clockwise(w), v) / den, k = dot(clockwise(w), u) / den
    if (t >= 0 && t <= 1 && k >= 0 && k <= 1) return 0
  }
  return Math_min(segmentDistance(a, c, d), segmentDistance(b, c, d),
    segmentDistance(c, a, b), segmentDistance(d, a, b))
}

/** The final tick is swept, not sampled at just the endpoint. Enemy lock never follows the hero. */
export function touches(h: ArenaHazard, p: Point, previous: Point = p, radius = .28) {
  if (h[K_shape] === 'line') return sweptDistance(previous, p, h.from, h.to) <= h[K_radius] + radius + EPS
  if (h[K_shape] === 'circle') return segmentDistance(h.to, previous, p) <= h[K_radius] + radius + EPS
  const dir = toward(h.from, h.to)
  const onArc = (v: Point) => {
    const d = distance(h.from, v)
    return d <= h[K_radius] + radius + EPS && dot(dir, delta(h.from, v)) >= Math.SQRT1_2 * d - EPS
  }
  if (onArc(p) || onArc(previous)) return true
  for (const side of [-1, 1]) {
    const edge = unit(offset(dir, clockwise(dir), side))
    if (sweptDistance(previous, p, h.from, offset(h.from, edge, h[K_radius])) <= radius + EPS) return true
  }
  return false
}

export function boundary(p: Point, u: Point, s?: Pick<ArenaState, 'setup'>) {
  const hx = arenaHalfX(s) + 0.85, hy = arenaHalfY(s) + 0.8
  const x = Math_abs(u.x) < EPS ? Infinity : (Math.sign(u.x) * hx - p.x) / u.x
  const y = Math_abs(u.y) < EPS ? Infinity : (Math.sign(u.y) * hy - p.y) / u.y
  return offset(p, u, Math_min(x, y))
}
