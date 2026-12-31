import { examContacts, wantsExamStrike, type ExamContact } from './examDirector'
import { startVolley, endVolley } from './chemistry'
import { tactics } from './tactics'
import * as builtins from '../../data/natalCraft/builtinRules'
const { Math_sin, Math_PI, Math_ceil, Math_cos, Math_floor, Math_max, Math_min } = builtins
import * as fields from '../../data/natalCraft/compactKeys'
const { K_config, K_facing, K_filter, K_formTraits, K_includes, K_lastMove, K_length, K_orbit, K_origin, K_phase, K_player, K_poise, K_radius, K_setup, K_slice, K_stance, K_sword, K_thunder, K_venom, K_venomPoint, K_venomUntil, V_manual } = fields
import { BATTLE_MOVES, type BattlePart } from './moves'
import { cue, record, impact, skillStrike } from './exchange'
import {
  active, bounded, delta, distance, dot, EPS, extra, inLane, inRange, nearest,
  offset, point, primary, toward,
} from './geometry'
import type { ArenaEnemy, ArenaState } from './types'

type Contact = { foe: ArenaEnemy; weight: number; residual?: boolean; near?: boolean }
function weighted(enemies: ArenaEnemy[], shares: number[]): Contact[] {
  return enemies[K_slice](0, shares[K_length]).map((foe, i) => ({ foe, weight: shares[i] }))
}

/** The index is absolute: accelerating does not repeat a rounding error every two seconds. */
export function nextMove(s: ArenaState) {
  const { form, [K_stance]: stance, frequency } = s[K_config]
  const move = BATTLE_MOVES[form === '周天' ? '星轨' : form][stance]
  const n = move.parts[K_length]
  const [beat, kind, percent, poise] = move.parts[s.nextPart % n]
  const at = (s.beatOrigin ?? 0) + Math_ceil((20 * Math_floor(s.nextPart / n) + beat) * 1200 / frequency)
  return { at, kind, percent, [K_poise]: poise, name: move.name }
}

function prepare(s: ArenaState, kind: BattlePart, at: number) {
  const p = s[K_player]
  if (!s.raid && s.setup.grandStage && s.guardians?.length) {
    const d=tactics(s), seam=d.seam
    if(seam && s.tick<seam.until && seam.host.hp>0 && seam.host.openUntil>s.tick &&
      (!p.aim||distance(p.aim,seam.pos)<=seam.snap)) {
      p.aim=seam.pos
      d.seam=undefined
    }
  }
  const enemy = primary(s)
  const origin = point(p)
  const target = p.aim ?? enemy
  const aim = target ? toward(p, target) : point(p[K_facing])
  const tip = offset(origin, aim, 8)
  s.windup = { at, kind, [K_origin]: origin, aim }
  if (kind === '去') s[K_sword] = { from: origin, tip }
  // prepare consumes aim before contact. Remember it only on this flight.
  if ((s.flow.waves > 1 || !!s.setup.grandStage) && s.sword && p.aim && (kind === '去' || kind === '回')) Object.assign(s.sword, { aimed: true })
  if (kind === '回' && s[K_sword] && p.aim) {
    const start = s[K_sword].from
    s[K_sword].from = bounded(offset(start, toward(start, p.aim), Math_min(.72, distance(start, p.aim))))
  }
  if ('去回劈扫'[K_includes](kind)) p.aim = undefined
  if (s.tick === at) return
  const from = kind === '回' && s[K_sword] ? s[K_sword].tip : origin
  const to = kind === '回' && s[K_sword] ? s[K_sword].from : kind === '去' ? tip : (target ?? tip)
  cue(s, kind, from, to, kind === '劈' || kind === '扫' ? 3.2 : .65, at - s.tick, false, true)
}

const evolved = (s: ArenaState) =>
  s.setup.evolutionTier === 2 && s.setup.mechanisms !== undefined && (s.flow.waves > 1 || !!s.setup.grandStage)

function sword(s: ArenaState, live: ArenaEnemy[], kind: '去' | '回') {
  if (!s[K_sword]) return []
  const { from, tip } = s[K_sword]
  const length = s.tick < s.dragonUntil ? 6 : 3 + (s[K_setup][K_formTraits]?.[K_sword].pierce ?? 0)
  let line = nearest(from, live)[K_filter](e => inLane(e, from, tip, .65, extra(e)))[K_slice](0, length)
  const back = kind === '回'
  let end = from
  if (back && (s.flow.waves > 1 || !!s.setup.grandStage) && s.mode === 'auto' && !s.player.aim && !('aimed' in s[K_sword])
    && !line.length && live.length) {
    const base = toward(tip, from), span = Math_max(1, distance(tip, from))
    let best: ArenaEnemy | undefined
    let cosine = Math_cos(25 * Math_PI / 180), range = Infinity
    for (const e of live) {
      const d = distance(tip, e)
      if (d > span + extra(e) + .65) continue
      const c = dot(base, toward(tip, e))
      if (c < cosine || (c === cosine && (d > range || (d === range && best && e.id > best.id)))) continue
      best = e
      cosine = c
      range = d
    }
    if (best) {
      end = bounded(offset(tip, toward(tip, best), span))
      line = nearest(end, live).filter(e => inLane(e, tip, end, .65, extra(e))).slice(0, length)
    }
  }
  cue(s, kind, back ? tip : from, back ? end : tip, .65)
  if (back) s[K_sword] = undefined
  const hits = weighted(back ? line.reverse() : line, [100, 85, 70, 60, 55, 45])
  if (back && evolved(s)) {
    const axis = toward(tip, end), span = distance(tip, from)
    for (const sign of [-1, 1]) {
      const angle = sign * 22 * Math_PI / 180
      const a = Math_cos(angle), b = Math_sin(angle)
      const edge = offset(tip, { x: axis.x*a - axis.y*b, y: axis.y*a + axis.x*b }, span)
      cue(s, sign < 0 ? '左折影' : '右折影', tip, edge, .65, 54)
      // Reserve main-line contacts first. The two lanes also overlap near the tip.
      for (const foe of live) {
        if (inLane(foe, tip, edge, .65, extra(foe)) && !hits.some(h => h.foe === foe))
          hits.push({ foe, weight: 55 })
      }
    }
  }
  return hits
}

function slash(s: ArenaState, close: ArenaEnemy[], kind: '劈' | '扫') {
  const p = s[K_player]
  const aim = s.windup?.aim ?? p[K_facing]
  const reach = bladeReach(s)
  const near = close[K_filter](e => inRange(p, e, reach))
  if (!near[K_length] && close[K_length] && p[K_lastMove] !== s.tick && s.mode === V_manual) {
    cue(s, kind, p, close[0], .5)
    return [{ foe: close[0], weight: kind === '扫' ? 54 : 64, near: false }]
  }
  cue(s, kind, p, offset(p, aim, reach), reach)
  const arc = near[K_filter](e => dot(aim, delta(p, e)) + extra(e) >= Math_cos((s[K_setup][K_formTraits]?.melee.arc ?? 210 * Math_PI / 180) / 2) * distance(p, e) - EPS)
  return weighted(arc, [100, 88, 80, 70]).map(hit => ({ ...hit, near: true }))
}

function chain(s: ArenaState, live: ArenaEnemy[], kind: '霆' | '余') {
  const first = primary(s)
  if (!first) return []
  const path = [first]
  const leaps = 1 + (s[K_setup][K_formTraits]?.[K_thunder].jumps ?? 2) + (s[K_setup].tech?.thunderExtra ?? 0)
  while (path[K_length] < leaps) {
    const last = path[path[K_length] - 1]
    const next = nearest(last, live).find(e => !path[K_includes](e) && inRange(last, e, 2.8))
    if (!next) break
    path.push(next)
  }
  path.forEach((e, i) => cue(s, kind, i ? path[i - 1] : s[K_player], e, .28))
  return kind === '余' && path[K_length] > 1
    ? weighted([...path[K_slice](1), first], [100, 80, 40, 35, 32, 24])
    : weighted(path, [100, 65, 50, 42, 35, 28])
}

function mist(s: ArenaState, live: ArenaEnemy[], close: ArenaEnemy[], kind: '蛊' | '爆') {
  const reach = 3.1 + Math_max(0, (s[K_setup][K_formTraits]?.[K_venom][K_radius] ?? 113) - 113) / 40
  const near = close[K_filter](e => inRange(s[K_player], e, reach))
  const center = near[K_length] ? s[K_player] : primary(s)
  const field = !center ? [] : near[K_length] ? near : nearest(center, live)[K_filter](e => inRange(center, e, 1.35))
  const shares = near[K_length] ? (kind === '爆' ? [100, 85, 75, 60] : [100, 75, 65, 50]) : [57, 44, 39]
  if (center) cue(s, kind, s[K_player], center, near[K_length] ? reach : 1.35, 54)
  const contacts = weighted(field, shares)
  if (kind === '蛊') {
    for (const { foe } of contacts) {
      foe[K_venomUntil] = s.tick + 240
      foe[K_venomPoint] = point(foe)
    }
  } else {
    // The direct field spends its shares first. A residual mark is consumed once and cannot spread.
    let left = shares[K_slice](contacts[K_length]).reduce((a, b) => a + b, 0)
    for (const foe of live) {
      if (!left || field[K_includes](foe) || !foe[K_venomPoint] || s.tick >= foe[K_venomUntil]) continue
      const weight = Math_min(30, left)
      contacts.push({ foe, weight, residual: true })
      left -= weight
      foe[K_venomUntil] = 0
      if(!s.raid && s.setup.grandStage && s.guardians?.length) tactics(s).marks.delete(foe)
      cue(s, '残爆', foe[K_venomPoint], foe[K_venomPoint], .6)
    }
  }
  return contacts
}

function orbit(s: ArenaState, kind: '环' | '束') {
  const p = s[K_orbit] && s.tick < s[K_orbit].until ? s[K_orbit].center : s[K_player]
  const close = nearest(p, active(s)[K_filter](e => inRange(p, e, 8)))
  const band = close[K_filter](e => distance(p, e) + extra(e) >= 1.8 - EPS && inRange(p, e, 3.2))
  let contacts: Contact[]
  if (kind === '环') {
    const rotation = s.rings++
    const head = band[K_length] ? rotation % band[K_length] : 0
    contacts = band[K_length] ? weighted([...band[K_slice](head), ...band[K_slice](0, head)], [100, 75, 58, 45])
      : weighted(close, [67])
  } else {
    contacts = s[K_config][K_stance] === '乙' ? weighted(close, [100, 55])
      : band[K_length] ? weighted(band, [100, 70, 55]) : weighted(close, [86, 54])
  }
  if (kind === '束' && s.tick - s[K_player][K_lastMove] > 144 && s[K_setup][K_formTraits]) {
    for (const hit of contacts) hit.weight *= s[K_setup][K_formTraits][K_orbit].focus / 1.8
  }
  for (const hit of contacts) cue(s, kind, p, hit.foe, 2.5)
  return contacts
}

function contacts(s: ArenaState, kind: BattlePart): Contact[] {
  const live = active(s)
  const close = nearest(s[K_player], live[K_filter](e => inRange(s[K_player], e, 8)))
  switch (kind) {
    case '去': case '回': return sword(s, live, kind)
    case '劈': case '扫': return slash(s, close, kind)
    case '霆': case '余': return chain(s, live, kind)
    case '蛊': case '爆': return mist(s, live, close, kind)
    case '环': case '束': return orbit(s, kind)
  }
}

const bladeReach = (s: ArenaState) => 3.2 + Math.max(0, (s.setup.formTraits?.melee.radius ?? 115) - 115) / 40

export function playForm(s: ArenaState) {
  const { kind, at:scheduled, percent, [K_poise]: poise } = nextMove(s)
  // An explicit response may commit the upcoming beat early. The absolute move
  // index still advances once. There is no extra attack at its scheduled tick.
  const responding=s.exam && wantsExamStrike(s) && scheduled>=s.tick && scheduled-s.tick<=72
  const at=responding?s.tick:scheduled
  if(responding) s.windup=undefined
  if ((s.setup.grandStage || s.chainRun || s.setup.chainStacks !== undefined) && s.mode === 'auto' && (kind === '劈' || kind === '扫') && s.tick >= at - 30) {
    const foe = nearest(s.player, active(s))[0]
    if (!foe || !inRange(s.player, foe, bladeReach(s))) {
      // Hold this beat until contact. Never catch up with a second swing on the next frame.
      if (s.tick >= at) s.beatOrigin = (s.beatOrigin ?? 0) + 1
      s.windup = undefined
      return
    }
    if (s.windup) s.windup.aim = toward(s.player, foe)
    else s.player.aim = point(foe)
  }
  if (!s.windup && s.tick >= at - 30) prepare(s, kind, at)
  if (s.tick !== at) return
  const axis=kind==='回'&&s.sword?toward(s.sword.tip,s.sword.from):s.windup?.aim??s.player.facing
  const hits = contacts(s, kind)
  const volley=!s.raid && s.setup.grandStage && s.guardians?.length ? startVolley(s,kind,hits.filter(h=>!h.residual).map(h=>h.foe),axis) : undefined
  if (!'去回劈扫'[K_includes](kind)) s[K_player].aim = undefined
  if (!hits[K_length]) record(s, kind, kind + ' · 落空', { [K_phase]: '空' })
  if (kind === '劈' && hits.length && evolved(s)) {
    s.mountainGuard = { until: s.tick + 120, spent: false }
    cue(s, '镇山', s.player, s.player, 1, 120)
  }
  const examined:ExamContact[]=[]
  const pursuit: ArenaEnemy[] = []
  let relay: ArenaEnemy | undefined
  for (const { foe, weight, near, residual } of hits) {
    const before=foe.hp, prior=foe.poise
    const result = impact(s, foe, residual ? '残爆' : kind, kind === '爆' ? percent * (s[K_setup][K_formTraits]?.[K_venom].burstScale ?? 1) : percent, residual ? 0 : poise, {weight, volley:volley?.donor===foe?volley:undefined, at: residual ? foe[K_venomPoint] : undefined})
    if(s.exam && !residual && result?.actual) examined.push({e:foe,before,poise:prior,actual:result.actual})
    if (kind === '劈' && near && result?.broken && foe.hp > 0) pursuit.push(foe)
    if (s.relay && (kind === '霆' || kind === '余')) {
      s.relay = false
      if (foe.hp > 0) relay = foe
    }
  }
  if(volley) endVolley(s)
  if(examined.length) examContacts(s,kind,examined)
  for (const foe of pursuit) {
    cue(s, '追', s[K_player], foe, .5)
    impact(s, foe, '追', 42)
  }
  if (relay) {
    cue(s, '导雷', s[K_player], relay, .35, 38, true)
    skillStrike(s, relay, '导雷', percent, 0, 35)
  }
  s.windup = undefined
  s.nextPart++
}
