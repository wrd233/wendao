import { TOWERS } from '../../data/caveDao/defenseData.ts'
import type { Defense, Effect, Enemy, Link, Point, Tower, TowerKind, Valley } from './defenseTypes.ts'

export const TICKS = 20
export const seconds = (n: number) => Math.round(n * TICKS)
export const copyPoint = (p: Point): Point => ({ x: p.x, y: p.y })
export const inField = (p: Point) => p && p.x >= 0 && p.x <= 1000 && p.y >= 0 && p.y <= 750
  && Number.isFinite(p.x) && Number.isFinite(p.y)
export const squared = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2
export const nearer = (a: Point, b: Point, r: number) => squared(a, b) <= r * r
export function random(g: Defense) {
  g.rand = (Math.imul(1664525, g.rand) + 1013904223) >>> 0
  return g.rand / 4294967296
}

export function fx(g: Defense, kind: Effect['kind'], from: Point, to: Point, value = 0) {
  // Keep a short, deterministic presentation trail, independent of the paint budget.
  if (g.effects.length >= 160) g.effects.shift()
  g.effects.push({ from: copyPoint(from), to: copyPoint(to), tick: g.tick, value, kind, id: ++g.serial })
}

const lengths = new WeakMap<Point[], number[]>()
function measures(path: Point[]) {
  const cached = lengths.get(path)
  if (cached) return cached
  const result = [0]
  for (let i = 1; i < path.length; i++) result.push(result[i - 1] + Math.sqrt(squared(path[i - 1], path[i])))
  lengths.set(path, result)
  return result
}
export function roadLength(path: Point[]) {
  return measures(path)[path.length - 1]
}

/** Distances are measured along exactly the same smoothed polyline as the renderer. */
export function setDistance(map: Valley, enemy: Enemy, d: number) {
  const path = map.paths[enemy.path]
  const cumulative = measures(path)
  let lo = 0, hi = path.length - 1
  const end = cumulative[hi]
  const distance = Math.max(0, Math.min(end, d))
  while (hi > lo + 1) {
    const mid = (lo + hi) >> 1
    if (cumulative[mid] < distance) lo = mid
    else hi = mid
  }
  const u = (distance - cumulative[lo]) / (cumulative[hi] - cumulative[lo] || 1)
  enemy.x = path[lo].x + u * (path[hi].x - path[lo].x)
  enemy.y = path[lo].y + u * (path[hi].y - path[lo].y)
  enemy.distance = distance
  enemy.progress = distance / end
}

export function snapRoad(g: Defense, at: Point): Point {
  let candidate = g.map.paths[0][0], best = Infinity
  for (const path of g.map.paths) {
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i]
      const x = b.x - a.x, y = b.y - a.y
      const t = Math.max(0, Math.min(1, ((at.x - a.x) * x + (at.y - a.y) * y) / (x * x + y * y || 1)))
      const point = { x: a.x + t * x, y: a.y + t * y }
      const dist = squared(at, point)
      if (dist < best) { best = dist; candidate = point }
    }
  }
  return copyPoint(candidate)
}

export const specFor = (tower: Tower) => TOWERS[tower.kind][tower.level - 1 + (tower.branch ?? 0)]
export const sellValue = (g: Defense, tower: Tower) =>
  Math.floor(tower.spent * (g.talents.cannon >= 3 ? 9 : 7) / 10)
export function towerRange(g: Defense, tower: Tower) {
  return specFor(tower).range * ((tower.kind === 'sword' || tower.kind === 'rune' || tower.kind === 'array') && g.talents[tower.kind] ? 1.15 : 1)
    * (g.map.terrain.kind === 'bamboo' && g.map.terrain.pads.includes(tower.pad) ? 1.15 : 1)
}

function bond(a: TowerKind, b: TowerKind): Link['kind'] | null {
  if (a === 'array' || b === 'array') {
    const other = a === 'array' ? b : a
    return other === 'camp' ? 'wall' : other === 'sword' ? 'split' : other === 'rune' ? 'bind'
      : other === 'cannon' ? 'overload' : null
  }
  // 协剑 is a tactical bond, not a claim that metal nourishes wood.
  if (a === 'camp' || b === 'camp') {
    const other = a === 'camp' ? b : a
    return other === 'sword' ? 'blade' : other === 'rune' ? 'frost' : other === 'cannon' ? 'blaze' : null
  }
  return (a === 'rune' && b === 'sword') || (a === 'sword' && b === 'rune') ? 'tide' : null
}
export function previewLinks(g: Defense, pad: number, kind: TowerKind) {
  const links: Link[] = []
  for (const [a, b] of g.map.links) {
    if (pad !== a && pad !== b) continue
    const adjacent = g.towers.find(t => t.pad === (a === pad ? b : a))
    const synergy = adjacent && bond(kind, adjacent.kind)
    if (synergy) links.push({ a, b, kind: synergy })
  }
  return links
}
export function linked(g: Defense, pad: number, kind: Link['kind']) {
  return g.links.some(l => l.kind === kind && (l.a === pad || l.b === pad))
}

export const flying = (e: Enemy) => e.kind === 'crow' || e.kind === 'thunder_hawk'
export const boss = (e: Enemy) => e.kind === 'lord' || e.kind.startsWith('boss_')
export const onIce = (g: Defense, e: Enemy) =>
  g.map.terrain.kind === 'frost' && !flying(e) && g.map.terrain.sites.some(site => nearer(e, site, 112))

export function adjacent(g: Defense, pad: number, kind: TowerKind) {
  return g.towers.filter(t => t.kind === kind && !t.sealed && g.map.links.some(([a, b]) =>
    (a === pad && b === t.pad) || (b === pad && a === t.pad)))
}

export function aura(g: Defense, t: Tower) {
  const sources = adjacent(g, t.pad, 'array').sort((a, b) => b.level - a.level)
  const speed = sources.slice(0, 2).reduce((sum, s) =>
    sum + [0, 12, 18, 24, 24][s.level] + (g.talents.array >= 3 ? 4 : 0), 0)
  return { speed, critical: sources.some(s => s.branch === 1) }
}

export function attackStats(g: Defense, t: Tower, damage: number, interval: number) {
  const { speed, critical } = aura(g, t)
  if (critical && random(g) < .2) damage *= 2
  if (g.options.mastery.includes(t.kind)) damage *= 1.1
  return { damage, ticks: Math.max(1, seconds(interval / (1 + speed / 100 + (t.boost ? .4 : 0)))) }
}

export function freeze(g: Defense, source: Point, tower: Tower | undefined, duration: number) {
  if (!tower || adjacent(g, tower.pad, 'cannon').length) return
  tower.frozen = Math.max(tower.frozen, seconds(duration))
  tower.sealed = Math.max(tower.sealed, tower.frozen)
  g.stats.seals++
  fx(g, 'freeze', source, tower, duration)
}

export function nearestTowers(g: Defense, p: Point) {
  return [...g.towers].sort((a, b) => squared(a, p) - squared(b, p))
}
