import { towerPhase } from '../../../game/content/atlas.ts'
import { active, bounded, clockwise, delta, distance, dot, extra, inLane, inRange, nearest,
  offset, point, primary, toward } from './geometry.ts'
import { cue, record, strike } from './exchange.ts'
import type { ArenaState, PendingQ } from './types.ts'

const cooldown = { 御剑: 600, 斩岳: 660, 引雷: 540, 千蛊: 600, 周天: 720 }

/** G2: no target, no charge. Delayed moves own their original geometry through a change of hands. */
export function prepareQ(s: ArenaState) {
  const p = s.player
  if (s.config.tactics === false || p.ready.q > s.tick) return
  const first = primary(s)
  if (!first) return
  const origin = point(p), aim = toward(p, first)
  const q: PendingQ = { at: s.tick, origin, aim, center: point(first), targetId: first.id, pulse: 0, touched: [] }
  switch (s.config.form) {
    case '斩岳':
      if (!inRange(origin, first, 6)) return
      for (const foe of active(s)) {
        if (foe.role === '王' || !inRange(origin, foe, 6)) continue
        Object.assign(foe, offset(foe, toward(foe, origin), Math.min(.6, distance(foe, origin))))
      }
      q.at += 42
      cue(s, '劈', p, offset(p, aim, 3), 3, 42, true, true)
      break
    case '千蛊':
      q.center = bounded(offset(p, aim, Math.min(3, distance(p, first))))
      if (!inRange(q.center, first, 1.35)) return
      q.at += 60
      cue(s, '蛊', p, q.center, 1.35, 240, true)
      break
    case '周天': {
      q.center = bounded(offset(origin, aim, 2))
      const cycle = Math.floor((s.tick - 1) * s.config.frequency / 24000)
      s.orbit = { center: point(q.center), until: 12 * Math.ceil((cycle + 1) * 2000 / s.config.frequency) }
      break
    }
  }
  s.pendingQ.push(q)
  p.ready.q = s.tick + cooldown[s.config.form]
  p.aim = undefined
}

function resolve(s: ArenaState, q: PendingQ) {
  const { origin, center, aim } = q
  const live = active(s)
  const nearby = nearest(origin, live.filter(e => inRange(origin, e, 8)))
  const first = nearby.find(e => e.id === q.targetId)
  switch (s.config.form) {
    case '御剑': {
      if (!first) return
      const fan = [first, ...nearby.filter(e => e !== first && dot(aim, delta(origin, e)) >= 0)].slice(0, 4)
      for (let i = 0; i < 4; i++) {
        const foe = fan[i % fan.length]
        const start = offset(origin, clockwise(aim), (i - 1.5) * .32)
        cue(s, '去', start, foe, .32, 44, true)
        strike(s, foe, { kind: '借剑', percent: 37.5, poise: .4, q: true })
      }
      break
    }
    case '斩岳': {
      cue(s, '劈', origin, offset(origin, aim, 6), 3, 42, true)
      const targets = nearby.filter(e => inRange(origin, e, 6) && dot(aim, delta(origin, e)) >= -extra(e)).slice(0, 4)
      for (const e of targets) strike(s, e, { kind: '收山', percent: 165,
        weight: inRange(origin, e, 3) ? 100 : 50, poise: 2.4, q: true })
      break
    }
    case '引雷': {
      if (!first) return
      const second = nearby.find(e => e !== first)
      cue(s, '霆', origin, first, .6, 46, true)
      strike(s, first, { kind: '点雷', percent: 95, poise: .8, q: true })
      if (second) {
        cue(s, '余', first, second, .4, 46, true)
        strike(s, second, { kind: '接雷', percent: 70, poise: .8, q: true })
      } else s.relay = true
      break
    }
    case '千蛊': {
      cue(s, '蛊', center, center, 1.35, 38, true)
      for (const e of nearest(center, live).filter(e => inRange(center, e, 1.35))) {
        if (!q.touched.includes(e.id)) {
          q.touched.push(e.id)
          e.venomUntil = Math.max(e.venomUntil, s.tick + 120)
          e.venomPoint = point(e)
        }
        strike(s, e, { kind: '移雾', percent: 36, poise: .3, q: true })
      }
      if (++q.pulse < 4) {
        q.at += 60
        s.pendingQ.push(q)
      }
      break
    }
    case '周天': {
      for (const u of [aim, clockwise(aim)]) {
        const start = offset(center, u, -8), end = offset(center, u, 8)
        const contact = nearest(center, live).find(e => inLane(e, start, end, .65, extra(e)) && inRange(center, e, 8))
        cue(s, '束', start, end, .65, 42, true)
        if (contact) strike(s, contact, { kind: '交曜', percent: 85, poise: 1.1, q: true })
      }
      cue(s, '环', origin, center, 2.5, 54, true)
      break
    }
  }
}

export function executeQ(s: ArenaState) {
  if (!s.pendingQ.length) return
  const due = s.pendingQ.filter(q => q.at === s.tick)
  s.pendingQ = s.pendingQ.filter(q => q.at > s.tick)
  for (const q of due) {
    if (!active(s).length) break
    const before = s.log.length
    resolve(s, q)
    if (s.log.length === before) record(s, '战技', '战技 · 落空', { phase: '空', q: true }, q.center)
  }
}

/** Hold reserves only the divine art; it neither fills it early nor suppresses the other automatic actions. */
export function castArt(s: ArenaState, explicit: boolean) {
  const p = s.player
  if (p.charge12 < 1200 || p.ready.art > s.tick) return
  const live = active(s)
  if (!live.length) return
  if (!explicit) {
    if (s.hold === 'manual' || (s.hold === 'none' && s.mode !== 'auto')) return
    if (s.hold === 'ice' && (s.floor.domain !== 3 || towerPhase(s.config.floor, s.tick, '神', 250).percent !== 132)) return
    if (s.hold === 'open' && !live.some(e => e.openUntil > s.tick)) return
  }
  const target = s.hold === 'open' && !explicit
    ? nearest(p, live).find(e => e.openUntil > s.tick && inRange(p, e, 8)) : primary(s)
  if (!target && s.art === 'attack') return
  p.charge12 = p.charge = 0
  p.ready.art = s.tick + 120
  s.hold = 'none'
  if (s.art === 'shield') {
    p.shield = Math.min(2 * s.config.magicPower, .6 * p.maxHp)
    p.shieldUntil = s.tick + 480
    cue(s, '护', p, p, .75, 52)
    record(s, '护', '神通 · 护身四息 ' + p.shield, { phase: '护' })
  } else if (target) {
    p.aim = undefined
    const splash = nearest(target, live).filter(e => e !== target && inRange(target, e, 1.8)).slice(0, 2)
    cue(s, '神', p, target, 1.8, 56)
    strike(s, target, { kind: '神', percent: 250, poise: 2, divine: true })
    for (const e of splash) strike(s, e, { kind: '余波', percent: 100, poise: 0, divine: true })
  }
}
