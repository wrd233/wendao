import type { BattleBuild, BattleEnemy, BattlePoint, BattlePart } from './battle-model.ts'

export type Foe = BattleEnemy & {
  x: number; y: number; index: number; life: number; lost: number; weakUntil: number
  venomUntil: number; venomPoint?: BattlePoint; cancelled: number; telegraph?: BattlePoint; switched?: boolean
}
export type Point = { x: number; y: number }
export type Contact = { foe: Foe; weight: number; near?: boolean; residual?: boolean }
export type Line = { from: BattlePoint; direction: BattlePoint }
export const distance = (a: BattlePoint, b: BattlePoint) => Math.hypot(b.x - a.x, b.y - a.y)
export const point = ({ x, y }: BattlePoint): Point => ({ x, y })
export const extra = (e: Foe) => Math.max(0, (e.radius ?? .3) - .3)
export const within = (d: number, radius: number) => d <= radius + 1e-9
export function direction(a: BattlePoint, b: BattlePoint): Point {
  const d = distance(a, b)
  return d ? { x: (b.x - a.x) / d, y: (b.y - a.y) / d } : { x: 1, y: 0 }
}
export function offset(origin: BattlePoint, vector: BattlePoint, length: number): Point {
  return { x: origin.x + length * vector.x, y: origin.y + length * vector.y }
}
export function movePoint(e: Point, vector: BattlePoint, length: number) {
  e.x = Math.max(-10, Math.min(10, e.x + vector.x * length))
  e.y = Math.max(-6, Math.min(6, e.y + vector.y * length))
}
export function sorted(from: BattlePoint, enemies: readonly Foe[]) {
  return [...enemies].sort((a, b) => distance(from, a) - distance(from, b) || a.index - b.index)
}
export function inReach(from: BattlePoint, enemies: readonly Foe[]) {
  return sorted(from, enemies.filter(e => within(distance(from, e), 8 + extra(e))))
}
export function facing(from: BattlePoint, unit: BattlePoint, target: BattlePoint) {
  return (target.x - from.x) * unit.x + (target.y - from.y) * unit.y
}
export function sideways(from: BattlePoint, unit: BattlePoint, target: BattlePoint) {
  return Math.abs((target.x - from.x) * unit.y - (target.y - from.y) * unit.x)
}

const weighted = (foes: readonly Foe[], weights: readonly number[]): Contact[] =>
  foes.slice(0, weights.length).map((foe, i) => ({ foe, weight: weights[i] }))

// One independent aim per form. The sword remembers a *line*, not a list of victims.
export class Aim {
  line?: Line
  rings = 0

  contacts(
    build: BattleBuild, kind: BattlePart, hero: BattlePoint, live: readonly Foe[],
    tick: number, fixedAim?: BattlePoint,
  ): Contact[] {
    const near = inReach(hero, live)
    const first = near.find(e => e.id === build.targetId) ?? near[0]
    if (kind === '去') this.line = first ? { from: point(hero), direction: direction(hero, first) } : undefined
    if (kind === '回' || kind === '去') {
      if (!this.line) return []
      let { from, direction: unit } = this.line
      if (kind === '回' && build.returnPoint) {
        const tip = offset(from, unit, 8)
        const anchor = point(from)
        movePoint(anchor, build.returnPoint, 1)
        from = anchor
        unit = direction(from, tip)
      }
      const candidates = sorted(from, live).filter(e => {
        const d = facing(from, unit, e)
        return d >= -extra(e) && within(d, 8 + extra(e)) && within(sideways(from, unit, e), .65 + extra(e))
      }).slice(0, 3)
      return weighted(kind === '回' ? candidates.reverse() : candidates, [100, 85, 70])
    }
    if (!first) return []
    switch (kind) {
      case '扫':
      case '劈': {
        if (!within(distance(hero, first), 3.2 + extra(first))) {
          if (!build.guardPosition || near.some(e => within(distance(hero, e), 3.2 + extra(e)))) return []
          return [{ foe: first, weight: kind === '扫' ? 54 : 64, near: false }]
        }
        const unit = fixedAim ?? direction(hero, first)
        const arc = near.filter(e => {
          const d = distance(hero, e)
          return within(d, 3.2 + extra(e)) && facing(hero, unit, e) + extra(e) >= Math.cos(105 * Math.PI / 180) * d - 1e-9
        })
        return weighted(arc, [100, 88, 80, 70]).map(hit => ({ ...hit, near: true }))
      }
      case '霆':
      case '余': {
        const chain = [first]
        while (chain.length < 3) {
          const last = chain[chain.length - 1]
          const next = sorted(last, live).find(e => !chain.includes(e) && within(distance(last, e), 2.8 + extra(e)))
          if (!next) break
          chain.push(next)
        }
        if (kind === '余' && chain.length > 1) return weighted([...chain.slice(1), first], [100, 80, 40])
        return weighted(chain, [100, 65, 50])
      }
      case '蛊':
      case '爆': {
        const local = near.filter(e => within(distance(hero, e), 3.1 + extra(e)))
        const area = local.length ? local : near.filter(e => within(distance(near[0], e), 1.35 + extra(e)))
        const weights = local.length ? (kind === '爆' ? [100, 85, 75, 60] : [100, 75, 65, 50]) : [57, 44, 39]
        const hits = weighted(area, weights)
        if (kind === '蛊') {
          for (const { foe } of hits) {
            foe.venomUntil = tick + 240
            foe.venomPoint = point(foe)
          }
        } else {
          // A departing target can spend at most 30% once, never the budget already spent on real contacts.
          let left = weights.slice(hits.length).reduce((s, n) => s + n, 0)
          for (const foe of live) {
            if (!left || tick >= foe.venomUntil || area.includes(foe)) continue
            const weight = Math.min(30, left)
            hits.push({ foe, weight, residual: true })
            left -= weight
            foe.venomUntil = 0
          }
        }
        return hits
      }
      case '环':
      case '束': {
        const band = near.filter(e => {
          const radius = distance(hero, e)
          return within(1.8 - extra(e), radius) && within(radius, 3.2 + extra(e))
        })
        if (kind === '束') {
          if (build.style === '乙') return weighted(near, [100, 55])
          return band.length ? weighted(band, [100, 70, 55]) : weighted(near, [86, 54])
        }
        const swing = this.rings++
        if (!band.length) return weighted(near, [67])
        const start = swing % band.length
        return weighted([...band.slice(start), ...band.slice(0, start)], [100, 75, 58, 45])
      }
    }
  }
}

// U2 站桩来敌用锁定时的落点；换向和挪步不能把旧落点吸在身上。
export function incomingHit(foe: Foe, hero: BattlePoint, fire: boolean): boolean {
  const lock = foe.telegraph ?? hero
  const dir = direction(foe, lock)
  const d = distance(foe, hero)
  switch (foe.role) {
    case '王': {
      const switched = foe.switched ?? (foe.life < foe.hp * 5000)
      return fire !== switched ? within(distance(hero, lock), 1.5) : within(sideways(foe, dir, hero), .6)
    }
    case '追': return within(distance(hero, lock), 1)
    case '挡': return within(d, 2) && facing(foe, dir, hero) >= Math.SQRT1_2 * d - 1e-9
    case '射': return facing(foe, dir, hero) >= 0 && within(d, 8) && within(sideways(foe, dir, hero), .3)
    default: return true
  }
}
