import { TOWER_DOMAINS, type TowerDomain } from './atlas-domains.ts'
import { placementSeed } from './atlas-seed.ts'
import {
  NEUTRAL, QUIET, domainForecast, domainPhase, type TowerForecast, type TowerPhase,
} from './atlas-phases.ts'

export { TOWER_DOMAINS, towerVisit, towerSamplePlan } from './atlas-domains.ts'
export type { TowerDomain, TowerVisitFact, TowerBranch } from './atlas-domains.ts'
export type { TowerForecast, TowerPhase } from './atlas-phases.ts'

const gates = new Set([50, 160, 280, 430, 615, 720, 850, 1000])
// The hint changes, not the full three-stroke clock.
const summits = new Map<number, readonly [number, string]>([
  [875, [1540, '慢']], [900, [1700, '散']], [925, [1840, '收']],
  [950, [1960, '慢散']], [975, [2060, '散收']], [990, [2140, '三笔']],
])

// crowd.py order is part of seed 812, including the insertion order of the
// shapes. The same half-squad is repeated at the last three points.
const points = {
  溪径: [[1, 0], [2, .2], [3, .1], [4, -.1], [5, .1], [6, 0]],
  堆叠: [[1.3, 1.4], [.9, 1], [1.2, 2], [2, 2.3], [2.4, .4], [2.8, .8]],
  合围: [[2.4, 0], [1.2, 2.1], [-1.2, 2.1], [-2.4, 0], [-1.2, -2.1], [1.2, -2.1]],
  浮桥: [[2.5, .2], [4, 1.5], [4, 3], [5, 3.3], [6, 3], [7, 1.6]],
  林隙: [[1, 0], [1, .4], [-1, 0], [-2, -.5], [0, 2.2], [0, 2.9]],
  四散: [[2.6, 0], [-1, -2], [0, 3], [-5, 2], [0, -6], [6.5, 0]],
} as const

type Shape = keyof typeof points
type Pattern = Readonly<{ formation: Shape; roles: string; arrival: '同至' | '后至' | '分流' }>
const candidates: Pattern[] = []
for (const formation of Object.keys(points) as Shape[]) {
  for (const roles of ['追挡射', '追追挡', '追射射', '挡挡射', '追挡挡']) {
    for (const arrival of ['同至', '后至', '分流'] as const) {
      candidates.push({ formation, roles, arrival })
    }
  }
}

function opening(formation: Shape, roles: string, arrival: Pattern['arrival']): Pattern {
  const entry = candidates.find(c => c.formation === formation && c.roles === roles && c.arrival === arrival)
  if (!entry) throw new Error('首四层编排不在六阵中')
  return entry
}

function placements() {
  const placed = [
    opening('溪径', '追挡射', '同至'), opening('合围', '追追挡', '同至'),
    opening('浮桥', '追射射', '后至'), opening('林隙', '挡挡射', '分流'),
  ]
  return (floor: number): Pattern => {
    const index = floor - 1 - Math.floor(floor / 5)
    // Advance only to the requested group. Never reset history on crossing a
    // domain: the previous 36 *groups* (not floors) are excluded globally.
    while (placed.length <= index) {
      const layer = placed.length + 1 + Math.floor(placed.length / 4)
      const recent = placed.slice(-36)
      const last = recent[recent.length - 1]
      const pool = candidates.filter(c => c.formation !== last.formation &&
        (c.roles !== last.roles || c.arrival !== last.arrival) && !recent.includes(c))
      const at = Number(placementSeed(layer) % BigInt(pool.length))
      placed.push(pool[at])
    }
    return placed[index]
  }
}

export type TowerEnemy = Readonly<{
  id: number
  role: '追' | '挡' | '射' | '王'
  name: string
  x: number
  y: number
  spawnTick: number
  hp4: number
}>

function squad(d: TowerDomain, pattern: Pattern, total: number): readonly TowerEnemy[] {
  const enemies = points[pattern.formation].map(([x, y], i) => {
    const role = pattern.roles[i % 3] as '追' | '挡' | '射'
    const split = i >= 3 && pattern.arrival === '分流'
    return Object.freeze({
      id: i + 1, role, name: d.creatures['追挡射'.indexOf(role)],
      x: split && x !== 0 ? -x : x, y,
      spawnTick: split ? 96 : i >= 3 && pattern.arrival === '后至' ? 192 : 0,
      hp4: Math.floor(total / 6) + (i === 0 ? total % 6 : 0),
    })
  })
  return Object.freeze(enemies)
}

function solo(d: TowerDomain, floor: number, boss: string, total: number): readonly TowerEnemy[] {
  const name = boss === '巡王' ? d.creatures[(floor / 5) % 3] + '首' : boss
  return Object.freeze([Object.freeze({
    id: 1, name, role: '王', x: 4, y: 0, spawnTick: 0, hp4: total,
  })])
}

function assemble(floor: number, d: TowerDomain, group?: Pattern) {
  const local = floor - d.start + 1
  const depth = d.end - d.start + 1
  const anchor = TOWER_DOMAINS[d.id - 2] ?? { end: 5, top: 146 }
  const rawPressure = floor < 5 ? 96 + 10 * floor :
    anchor.top + Math.floor((d.top - anchor.top) * (floor - anchor.end) / (d.end - anchor.end))
  const relief = d.id === 1 ? 100 : local <= 3 ? 75 : local <= 5 ? 87 : 100
  const pressure = Math.floor(rawPressure * relief / 100)
  const summit = summits.get(floor)
  const last = floor === d.end
  const boss = group ? '群' : last ? d.boss : floor === 5 ? '玄鳞妖蟒' : summit ? '峰影' : '巡王'
  const hpPercent = group ? 360 + (13 * floor % 5) * 60 : last ? d.bossHpPercent :
    summit ? summit[0] : floor === 5 ? 760 : floor % 10 === 0 ? 1270 : 1140
  const hp4 = pressure * hpPercent * 100
  const poise10 = group ? 80 : floor === 5 ? 90 : floor === 50 ? 200 : last || summit ? 172 : 128
  const enemies = group ? squad(d, group, hp4) : solo(d, floor, boss, hp4)
  const mark = !group ? (floor === 5 ? '吐息' : '相位' + d.id) :
    local === depth - 1 ? '预示' : local * 3 > depth * 2 ? '变势' : local * 3 > depth ? '显形' : '初见'
  return Object.freeze({
    floor, domain: d.id, zone: d.zone, label: d.label, pressure, rawPressure, hpPercent, hp4, poise10,
    boss, firstEncounter: gates.has(floor), extreme: floor >= 721,
    formation: group?.formation ?? '独镇', roles: group?.roles ?? '王', arrival: group?.arrival ?? '右中',
    foes: enemies.slice(0, 3).map(e => e.name).join('、'), mark, sample: last ? d.sample : '',
    peakHint: summit?.[1] ?? '', enemies,
  })
}
export type TowerFloor = ReturnType<typeof assemble>

function reader() {
  const groups = placements()
  const cache: TowerFloor[] = []
  return (floor: number): TowerFloor => {
    if (!Number.isInteger(floor) || floor < 1 || floor > 1000) throw new RangeError('塔层应为 1–1000')
    if (cache[floor]) return cache[floor]
    const d = TOWER_DOMAINS.find(zone => floor <= zone.end)!
    return cache[floor] = assemble(floor, d, floor % 5 === 0 ? undefined : groups(floor))
  }
}

/** Memoized individual lookups: entering a king directly needs no random draws. */
export const towerFloor = reader()

/** Independent build for audit, without relying on global lookup order or cache. */
export function generateTowerAtlas(): readonly TowerFloor[] {
  const read = reader()
  return Object.freeze(Array.from({ length: 1000 }, (_, i) => read(i + 1)))
}

function checkTick(tick: number) {
  if (!Number.isSafeInteger(tick) || tick < 0) throw new RangeError('战时刻应为非负安全整数')
}

/** A logical tick is 1/120 s; power is the uncritical percentage of this blow. */
export function towerPhase(floor: number, tick: number, kind: string, power: number): TowerPhase {
  const site = towerFloor(floor)
  checkTick(tick)
  if (!kind || !Number.isFinite(power) || power < 0) throw new RangeError('缺招式或百份无效')
  if (site.boss === '群' || floor === 5) return NEUTRAL
  return domainPhase(site.domain, tick, kind, power)
}

/** Domain-level telegraph, not an automatic multiplier for the current strike. */
export function towerForecast(floor: number, tick: number): TowerForecast {
  const site = towerFloor(floor)
  checkTick(tick)
  if (site.mark === '初见' || floor === 5) return QUIET
  return domainForecast(site.domain, tick)
}

/** U2 terrain markings only, prior to the engine's live-target filter. */
export function towerBearers(floor: number, tick: number): readonly number[] {
  const { mark, enemies } = towerFloor(floor)
  checkTick(tick)
  if (mark === '初见' || enemies.length === 1) return []
  const present = enemies.filter(e => tick >= e.spawnTick)
  if (mark === '预示') return present.map(e => e.id)
  if (mark === '显形') return present.filter(e => e.role === '挡' && tick < e.spawnTick + 456).map(e => e.id)
  for (const role of ['挡', '射', '追']) {
    const ids = present.filter(e => e.role === role).map(e => e.id)
    if (ids.length) return [ids[Math.floor(tick / 240) % Math.min(2, ids.length)]]
  }
  return []
}
