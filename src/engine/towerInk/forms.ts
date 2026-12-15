import { BATTLE_MOVES, type BattlePart } from './moves'
import { cue, record, strike } from './exchange'
import {
  active, bounded, delta, distance, dot, EPS, extra, inLane, inRange, nearest,
  offset, point, primary, toward,
} from './geometry'
import type { ArenaEnemy, ArenaState } from './types'

type Contact = { foe: ArenaEnemy; weight: number; residual?: boolean; near?: boolean }
function weighted(enemies: ArenaEnemy[], shares: number[]): Contact[] {
  return enemies.slice(0, shares.length).map((foe, i) => ({ foe, weight: shares[i] }))
}

/** The index is absolute: accelerating does not repeat a rounding error every two seconds. */
export function nextMove(s: ArenaState) {
  const { form, stance, frequency } = s.config
  const move = BATTLE_MOVES[form === '周天' ? '星轨' : form][stance]
  const n = move.parts.length
  const [beat, kind, percent, poise] = move.parts[s.nextPart % n]
  const at = Math.ceil((20 * Math.floor(s.nextPart / n) + beat) * 1200 / frequency)
  return { at, kind, percent, poise, name: move.name }
}

function prepare(s: ArenaState, kind: BattlePart, at: number) {
  const p = s.player
  const enemy = primary(s)
  const origin = point(p)
  const target = p.aim ?? enemy
  const aim = target ? toward(p, target) : point(p.facing)
  const tip = offset(origin, aim, 8)
  s.windup = { at, kind, origin, aim }
  if (kind === '去') s.sword = { from: origin, tip }
  if (kind === '回' && s.sword && p.aim) {
    const start = s.sword.from
    s.sword.from = bounded(offset(start, toward(start, p.aim), Math.min(.72, distance(start, p.aim))))
  }
  if ('去回劈扫'.includes(kind)) p.aim = undefined
  if (s.tick === at) return
  const from = kind === '回' && s.sword ? s.sword.tip : origin
  const to = kind === '回' && s.sword ? s.sword.from : kind === '去' ? tip : (target ?? tip)
  cue(s, kind, from, to, kind === '劈' || kind === '扫' ? 3.2 : .65, at - s.tick, false, true)
}

function sword(s: ArenaState, live: ArenaEnemy[], kind: '去' | '回') {
  if (!s.sword) return []
  const { from, tip } = s.sword
  const length = s.tick < s.dragonUntil ? 6 : 3 + (s.setup.formTraits?.sword.pierce ?? 0)
  const line = nearest(from, live).filter(e => inLane(e, from, tip, .65, extra(e))).slice(0, length)
  const back = kind === '回'
  cue(s, kind, back ? tip : from, back ? from : tip, .65)
  if (back) s.sword = undefined
  return weighted(back ? line.reverse() : line, [100, 85, 70, 60, 55, 45])
}

function slash(s: ArenaState, close: ArenaEnemy[], kind: '劈' | '扫') {
  const p = s.player
  const aim = s.windup?.aim ?? p.facing
  const reach = 3.2 + Math.max(0, (s.setup.formTraits?.melee.radius ?? 115) - 115) / 40
  const near = close.filter(e => inRange(p, e, reach))
  if (!near.length && close.length && p.lastMove !== s.tick && s.mode === 'manual') {
    cue(s, kind, p, close[0], .5)
    return [{ foe: close[0], weight: kind === '扫' ? 54 : 64, near: false }]
  }
  cue(s, kind, p, offset(p, aim, reach), reach)
  const arc = near.filter(e => dot(aim, delta(p, e)) + extra(e) >= Math.cos((s.setup.formTraits?.melee.arc ?? 210 * Math.PI / 180) / 2) * distance(p, e) - EPS)
  return weighted(arc, [100, 88, 80, 70]).map(hit => ({ ...hit, near: true }))
}

function chain(s: ArenaState, live: ArenaEnemy[], kind: '霆' | '余') {
  const first = primary(s)
  if (!first) return []
  const path = [first]
  const leaps = 1 + (s.setup.formTraits?.thunder.jumps ?? 2) + (s.setup.tech?.thunderExtra ?? 0)
  while (path.length < leaps) {
    const last = path[path.length - 1]
    const next = nearest(last, live).find(e => !path.includes(e) && inRange(last, e, 2.8))
    if (!next) break
    path.push(next)
  }
  path.forEach((e, i) => cue(s, kind, i ? path[i - 1] : s.player, e, .28))
  return kind === '余' && path.length > 1
    ? weighted([...path.slice(1), first], [100, 80, 40, 35, 32, 24])
    : weighted(path, [100, 65, 50, 42, 35, 28])
}

function mist(s: ArenaState, live: ArenaEnemy[], close: ArenaEnemy[], kind: '蛊' | '爆') {
  const reach = 3.1 + Math.max(0, (s.setup.formTraits?.venom.radius ?? 113) - 113) / 40
  const near = close.filter(e => inRange(s.player, e, reach))
  const center = near.length ? s.player : primary(s)
  const field = !center ? [] : near.length ? near : nearest(center, live).filter(e => inRange(center, e, 1.35))
  const shares = near.length ? (kind === '爆' ? [100, 85, 75, 60] : [100, 75, 65, 50]) : [57, 44, 39]
  if (center) cue(s, kind, s.player, center, near.length ? reach : 1.35, 54)
  const contacts = weighted(field, shares)
  if (kind === '蛊') {
    for (const { foe } of contacts) {
      foe.venomUntil = s.tick + 240
      foe.venomPoint = point(foe)
    }
  } else {
    // The direct field spends its shares first. A residual mark is consumed once and cannot spread.
    let left = shares.slice(contacts.length).reduce((a, b) => a + b, 0)
    for (const foe of live) {
      if (!left || field.includes(foe) || !foe.venomPoint || s.tick >= foe.venomUntil) continue
      const weight = Math.min(30, left)
      contacts.push({ foe, weight, residual: true })
      left -= weight
      foe.venomUntil = 0
      cue(s, '残爆', foe.venomPoint, foe.venomPoint, .6)
    }
  }
  return contacts
}

function orbit(s: ArenaState, kind: '环' | '束') {
  const p = s.orbit && s.tick < s.orbit.until ? s.orbit.center : s.player
  const close = nearest(p, active(s).filter(e => inRange(p, e, 8)))
  const band = close.filter(e => distance(p, e) + extra(e) >= 1.8 - EPS && inRange(p, e, 3.2))
  let contacts: Contact[]
  if (kind === '环') {
    const rotation = s.rings++
    const head = band.length ? rotation % band.length : 0
    contacts = band.length ? weighted([...band.slice(head), ...band.slice(0, head)], [100, 75, 58, 45])
      : weighted(close, [67])
  } else {
    contacts = s.config.stance === '乙' ? weighted(close, [100, 55])
      : band.length ? weighted(band, [100, 70, 55]) : weighted(close, [86, 54])
  }
  if (kind === '束' && s.tick - s.player.lastMove > 144 && s.setup.formTraits) {
    for (const hit of contacts) hit.weight *= s.setup.formTraits.orbit.focus / 1.8
  }
  for (const hit of contacts) cue(s, kind, p, hit.foe, 2.5)
  return contacts
}

function contacts(s: ArenaState, kind: BattlePart): Contact[] {
  const live = active(s)
  const close = nearest(s.player, live.filter(e => inRange(s.player, e, 8)))
  switch (kind) {
    case '去': case '回': return sword(s, live, kind)
    case '劈': case '扫': return slash(s, close, kind)
    case '霆': case '余': return chain(s, live, kind)
    case '蛊': case '爆': return mist(s, live, close, kind)
    case '环': case '束': return orbit(s, kind)
  }
}

export function playForm(s: ArenaState) {
  const { kind, at, percent, poise } = nextMove(s)
  if (!s.windup && s.tick >= at - 30) prepare(s, kind, at)
  if (s.tick !== at) return
  const hits = contacts(s, kind)
  if (!'去回劈扫'.includes(kind)) s.player.aim = undefined
  if (!hits.length) record(s, kind, kind + ' · 落空', { phase: '空' })
  const pursuit: ArenaEnemy[] = []
  let relay: ArenaEnemy | undefined
  for (const { foe, weight, near, residual } of hits) {
    const result = strike(s, foe, {
      kind: residual ? '残爆' : kind,
      percent: kind === '爆' ? percent * (s.setup.formTraits?.venom.burstScale ?? 1) : percent, weight, poise: residual ? 0 : poise,
      at: residual ? foe.venomPoint : undefined,
    })
    if (kind === '劈' && near && result?.broken && foe.hp > 0) pursuit.push(foe)
    if (s.relay && (kind === '霆' || kind === '余')) {
      s.relay = false
      if (foe.hp > 0) relay = foe
    }
  }
  for (const foe of pursuit) {
    cue(s, '追', s.player, foe, .5)
    strike(s, foe, { kind: '追', percent: 42, poise: 0 })
  }
  if (relay) {
    cue(s, '导雷', s.player, relay, .35, 38, true)
    strike(s, relay, { kind: '导雷', percent, weight: 35, poise: 0, q: true })
  }
  s.windup = undefined
  s.nextPart++
}
