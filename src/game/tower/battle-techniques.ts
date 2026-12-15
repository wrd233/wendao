import type { BattleBuild, BattlePoint } from './battle-model.ts'
import { direction, distance, extra, facing, inReach, movePoint, offset, point, sideways, sorted, within, type Foe } from './battle-geometry.ts'

export type Technique = {
  kind: string; percent: number; poise: number; foe?: Foe; weight?: number
}
type Scheduled = { at: number; hits: (live: Foe[]) => Technique[] }
const cooldown = { 御剑: 600, 斩岳: 660, 引雷: 540, 千蛊: 600, 星轨: 720 }

// G2 只在有合法目标、真正起势时扣 CD。延后段保留落点而非追着原目标跑。
export class Techniques {
  private ready = 1
  private pending: Scheduled[] = []
  private relay = false

  prepare(tick: number, build: BattleBuild, hero: BattlePoint, live: Foe[]) {
    if (!build.q || tick < this.ready) return
    const nearby = inReach(hero, live)
    const first = nearby.find(e => e.id === build.targetId) ?? nearby[0]
    if (!first) return
    const origin = point(hero)
    const aim = direction(origin, first)
    const range = distance(origin, first)
    const add = (delay: number, hits: Scheduled['hits']) => this.pending.push({ at: tick + delay, hits })
    switch (build.form) {
      case '御剑': {
        // Front-facing routes share 150%, even with fewer than four real destinations.
        const fan = [first, ...nearby.filter(e => e !== first && facing(origin, aim, e) >= 0)].slice(0, 4)
        add(0, () => Array.from({ length: 4 }, (_, i) => ({
          kind: '借剑', percent: 37.5, poise: .4, foe: fan[i % fan.length],
        })))
        break
      }
      case '斩岳': {
        if (range > 6 + extra(first)) return
        for (const e of nearby) {
          if (e.role === '王' || distance(origin, e) > 6) continue
          movePoint(e, direction(e, origin), Math.min(distance(origin, e), .6))
        }
        add(42, current => sorted(origin, current).filter(e => within(distance(origin, e), 6 + extra(e)) &&
          facing(origin, aim, e) >= -extra(e)).slice(0, 4).map(foe => ({
          kind: '收山', foe, percent: 165, poise: 2.4, weight: within(distance(origin, foe), 3 + extra(foe)) ? 100 : 50,
        })))
        break
      }
      case '引雷': {
        const second = nearby.find(e => e !== first)
        add(0, () => {
          const hits = [{ kind: '点雷', foe: first, percent: 95, poise: .8 }]
          if (second) hits.push({ kind: '接雷', foe: second, percent: 70, poise: .8 })
          else this.relay = true
          return hits
        })
        break
      }
      case '千蛊': {
        const center = offset(origin, aim, Math.min(range, 3))
        if (!within(distance(center, first), 1.35 + extra(first))) return
        const touched = new Set<string>()
        for (let i = 1; i <= 4; i++) add(60 * i, current =>
          sorted(center, current).filter(e => within(distance(center, e), 1.35 + extra(e))).map(foe => {
            if (!touched.has(foe.id)) {
              touched.add(foe.id)
              foe.venomUntil = Math.max(foe.venomUntil, tick + 60 * i + 120)
              foe.venomPoint = point(foe)
            }
            return { kind: '移雾', foe, percent: 36, poise: .3 }
          }))
        break
      }
      case '星轨': {
        const cross = offset(origin, aim, 2)
        // Two perpendicular beams cross at the displaced centre. Either may miss.
        add(0, current => [aim, { x: -aim.y, y: aim.x }].map(axis => ({
          kind: '交曜', percent: 85, poise: 1.1,
          foe: sorted(cross, current).find(e => within(sideways(cross, axis, e), .65 + extra(e)) &&
            within(distance(cross, e), 8 + extra(e))),
        })))
        break
      }
    }
    this.ready = tick + cooldown[build.form]
  }

  resolve(tick: number, live: Foe[]): Technique[] {
    if (!this.pending.length || this.pending[0].at > tick) return []
    const due = this.pending.filter(e => e.at === tick)
    this.pending = this.pending.filter(e => e.at > tick)
    return due.flatMap(e => {
      const hits = e.hits(live)
      return hits.length ? hits : [{ kind: '战技', percent: 0, poise: 0 }]
    })
  }

  conduct(foe: Foe, percent: number): Technique | undefined {
    if (!this.relay) return
    this.relay = false
    return { kind: '导雷', foe, percent, weight: 35, poise: 0 }
  }
}
