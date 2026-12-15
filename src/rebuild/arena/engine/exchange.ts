import { towerPhase } from '../../../game/content/atlas.ts'
import { distance, EPS, point, touches } from './geometry.ts'
import type { ArenaEnemy, ArenaHit, ArenaState, Point } from './types.ts'

const units = (hp: number) => Math.round(hp * 10000)
const remainder = (hp: number, debit: number) => Math.max(0, units(hp) - units(debit)) / 10000

/** Data only. A dropped/expired picture is not a cancelled blow. */
export function cue(s: ArenaState, kind: string, from: Point, to: Point, radius: number,
  duration = 38, q = false, windup = false) {
  s.effects.push({ kind, from: point(from), to: point(to), radius, start: s.tick, end: s.tick + duration, q, windup })
}

export function record(s: ArenaState, kind: string, description: string,
  options: Partial<ArenaHit> = {}, at: Point = s.player) {
  const event: ArenaHit = {
    tick: s.tick, kind, source: 0, target: 0, damage: 0, actual: 0, poise: 0, phase: '常',
    description, ...point(at), hp: s.player.hp, shield: s.player.shield,
    enemyHp: s.enemies.reduce((n, e) => n + units(e.hp), 0) / 10000,
    broken: false, q: false, ...options,
  }
  s.log.push(event)
  return event
}

type Strike = {
  kind: string; percent: number; poise: number; weight?: number; q?: boolean
  absolute?: number; divine?: boolean; at?: Point
}

/** G4: price only on impact. Apply the domain and opening exactly once before discarding fractional 1/10000 HP. */
export function strike(s: ArenaState, e: ArenaEnemy, hit: Strike) {
  if (e.hp <= 0 || s.tick < e.spawnTick) return
  const { kind, percent, weight = 100, q = false } = hit
  const open = s.tick < e.openUntil
  const phase = kind === '追' ? { name: '空门', percent: 100 }
    : towerPhase(s.config.floor, s.tick, kind, percent)
  const base = hit.divine ? s.config.magicPower : s.config.attack
  const raw = hit.absolute === undefined ? BigInt(base) * BigInt(Math.round(percent * 100)) : BigInt(units(hit.absolute))
  const amount = Number(raw * BigInt(weight) * BigInt(phase.percent) * (open ? 125n : 100n) / 1000000n)
  const damage = amount / 10000
  const actual = Math.min(e.hp, damage)
  e.hp = remainder(e.hp, actual)
  const poise = open ? 0 : Math.min(e.poise, hit.poise)
  e.poise = Math.round((e.poise - poise) * 1000) / 1000
  const broken = !open && e.poise === 0
  if (broken) e.openUntil = s.tick + 360
  // 群攻起势可断。王的场地招不能靠打断时间轴取消；王死则不补尾杀。
  if (e.hp === 0 || (broken && e.role !== '王')) s.hazards = s.hazards.filter(h => h.source !== e.id)
  const name = open ? '空门' : phase.name
  const ending = e.hp === 0 ? ' · 退场' : broken ? ' · 破定' : ''
  const what = (q ? '战技 · ' : '') + kind + ' · ' + e.name + ' ' + actual + '（' + name + '）' + ending
  return record(s, kind, what, { target: e.id, damage, actual, poise, phase: name, broken, q }, hit.at ?? e)
}

export function receive(s: ArenaState, previous: Point) {
  const p = s.player
  const due = s.hazards.filter(h => h.end === s.tick)
  s.hazards = s.hazards.filter(h => h.end > s.tick)
  for (const h of due) {
    const e = s.enemies.find(enemy => enemy.id === h.source)
    if (!e || e.hp <= 0 || p.hp <= 0) continue
    const source = e.id
    if (!touches(h, p, previous, p.radius)) {
      record(s, '来', e.name + ' · 已离落点', { source, phase: '空' }, h.to)
      continue
    }
    const blocked = h.damage * (s.tick < e.openUntil ? .75 : 1)
    if (h.white && p.guardUntil > s.tick) {
      p.guardUntil = s.tick
      s.effects = s.effects.filter(f => f.kind !== '护弧')
      // Deflection takes one eligible move only, not every attack in 29 ticks.
      const amount = Math.min(blocked * .5, s.config.attack * .7)
      cue(s, '化解', p, e, .55)
      strike(s, e, { kind: '化解', absolute: amount, percent: 100 * amount / s.config.attack, poise: 2.5 })
      continue
    }
    const left = p.dashUntil - s.tick
    const intercepting = distance(p, e) < distance(previous, e) - EPS || !touches(h, previous)
    if (h.shape === 'line' && left > 0 && left <= 6 && !p.perfectSpent && intercepting) {
      p.perfectSpent = true
      cue(s, '极闪', p, e, .45, 34)
      strike(s, e, { kind: '极闪', percent: 45, poise: 1 })
      continue
    }
    if (left > 3) {
      record(s, '闪', e.name + ' · 闪避', { source, phase: '避' })
      continue
    }
    p.blows++
    const intercept = s.config.stance !== '甲' || p.blows % 3 !== 0 ? 0
      : s.config.form === '周天' ? 20 : s.config.form === '斩岳' && p.lastMove !== s.tick ? 8 : 0
    const damage = Math.floor(units(blocked) * (100 - intercept) / 100) / 10000
    const absorbed = Math.min(p.shield, damage)
    p.shield = remainder(p.shield, absorbed)
    const actual = Math.min(p.hp, remainder(damage, absorbed))
    p.hp = remainder(p.hp, actual)
    const phase = absorbed ? '护' : intercept ? '截' : '中'
    cue(s, '来', h.from, p, h.radius, 18)
    record(s, '来', e.name + ' · ' + phase + ' · 失血 ' + actual, { source, damage, actual, phase })
  }
}
