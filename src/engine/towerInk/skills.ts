import * as builtins from '../../data/natalCraft/builtinRules'
const { Math_ceil, Math_floor, Math_max, Math_min, Object_assign } = builtins
import * as fields from '../../data/natalCraft/compactKeys'
const { K_actual, K_apexSkillName, K_charge, K_charge12, K_config, K_enemy, K_filter, K_floor, K_freeze, K_guard, K_guardUntil, K_hazards, K_includes, K_length, K_manual, K_maxHp, K_mechanisms, K_nextCast, K_openUntil, K_orbit, K_origin, K_pendingQ, K_phase, K_player, K_ready, K_setup, K_shield, K_slice, K_tally, K_venomPoint, K_venomUntil, K_witnesses } = fields
import { active, bounded, clockwise, delta, distance, dot, extra, inLane, inRange, nearest,
  offset, point, primary, toward } from './geometry'
import { cue, gainCharge, record, skillStrike, impact, DIVINE } from './exchange'
import { onDaoAspectUltimate } from './daoAspect'
import type { ArenaState, PendingQ } from './types'

const cooldown = { 御剑: 600, 斩岳: 660, 引雷: 540, 千蛊: 600, 周天: 720 }

/** G2: no target, no charge. Delayed moves own their original geometry through a change of hands. */
export function prepareQ(s: ArenaState, explicit = false) {
  const p = s[K_player]
  if (p[K_ready].q > s.tick) return
  const first = primary(s)
  if (!first) return
  const origin = point(p), aim = toward(p, first)
  const q: PendingQ = { at: s.tick, [K_origin]: origin, aim, center: point(first), targetId: first.id, pulse: 0, touched: [] }
  switch (s[K_config].form) {
    case '斩岳':
      if (!inRange(origin, first, 6)) return
      for (const foe of active(s)) {
        if (foe.role === '王' || !inRange(origin, foe, 6)) continue
        Object_assign(foe, offset(foe, toward(foe, origin), Math_min(.6, distance(foe, origin))))
      }
      q.at += 42
      cue(s, '劈', p, offset(p, aim, 3), 3, 42, true, true)
      break
    case '千蛊':
      q.center = bounded(offset(p, aim, Math_min(3, distance(p, first))))
      if (!inRange(q.center, first, 1.35)) return
      q.at += 60
      cue(s, '蛊', p, q.center, 1.35, 240, true)
      break
    case '周天': {
      q.center = bounded(offset(origin, aim, 2))
      const cycle = Math_floor((s.tick - (s.beatOrigin ?? 0) - 1) * s[K_config].frequency / 24000)
      s[K_orbit] = { center: point(q.center), until: (s.beatOrigin ?? 0) + 12 * Math_ceil((cycle + 1) * 2000 / s[K_config].frequency) }
      break
    }
  }
  s[K_pendingQ].push(q)
  p[K_ready].q = s.tick + Math_ceil(cooldown[s[K_config].form] / (1 + s[K_setup][K_player].cdr))
  s[K_tally].q++
  if (explicit) s[K_tally][K_manual] = true
  if (s[K_setup].tech?.healOnSkill) p.hp = Math_min(p[K_maxHp], p.hp + p[K_maxHp] * s[K_setup].tech.healOnSkill)
  if (s[K_setup].tech?.shieldOnSkill) p[K_shield] = Math_max(p[K_shield], p[K_maxHp] * .1)
  record(s, '起势', s[K_setup].tech?.[K_apexSkillName] || '战技', { q: true })
  p.aim = undefined
}

function resolve(s: ArenaState, q: PendingQ) {
  const { [K_origin]: origin, center, aim } = q
  const live = active(s)
  const nearby = nearest(origin, live[K_filter](e => inRange(origin, e, 8)))
  const first = nearby.find(e => e.id === q.targetId)
  switch (s[K_config].form) {
    case '御剑': {
      if (!first) return
      const fan = [first, ...nearby[K_filter](e => e !== first && dot(aim, delta(origin, e)) >= 0)][K_slice](0, 4)
      for (let i = 0; i < 4; i++) {
        const foe = fan[i % fan[K_length]]
        const start = offset(origin, clockwise(aim), (i - 1.5) * .32)
        cue(s, '去', start, foe, .32, 44, true)
        skillStrike(s, foe, '借剑', 37.5, .4)
      }
      break
    }
    case '斩岳': {
      cue(s, '劈', origin, offset(origin, aim, 6), 3, 42, true)
      const targets = nearby[K_filter](e => inRange(origin, e, 6) && dot(aim, delta(origin, e)) >= -extra(e))[K_slice](0, 4)
      for (const e of targets) skillStrike(s, e, '收山', 165, 2.4, inRange(origin, e, 3) ? 100 : 50)
      break
    }
    case '引雷': {
      if (!first) return
      const second = nearby.find(e => e !== first)
      cue(s, '霆', origin, first, .6, 46, true)
      skillStrike(s, first, '点雷', 95, .8)
      if (second) {
        cue(s, '余', first, second, .4, 46, true)
        skillStrike(s, second, '接雷', 70, .8)
      } else s.relay = true
      break
    }
    case '千蛊': {
      cue(s, '蛊', center, center, 1.35, 38, true)
      for (const e of nearest(center, live)[K_filter](e => inRange(center, e, 1.35))) {
        if (!q.touched[K_includes](e.id)) {
          q.touched.push(e.id)
          e[K_venomUntil] = Math_max(e[K_venomUntil], s.tick + 120)
          e[K_venomPoint] = point(e)
        }
        skillStrike(s, e, '移雾', 36, .3)
      }
      if (++q.pulse < 4) {
        q.at += 60
        s[K_pendingQ].push(q)
      }
      break
    }
    case '周天': {
      for (const u of [aim, clockwise(aim)]) {
        const start = offset(center, u, -8), end = offset(center, u, 8)
        const contact = nearest(center, live).find(e => inLane(e, start, end, .65, extra(e)) && inRange(center, e, 8))
        cue(s, '束', start, end, .65, 42, true)
        if (contact) skillStrike(s, contact, '交曜', 85, 1.1)
      }
      cue(s, '环', origin, center, 2.5, 54, true)
      break
    }
  }
}

export function executeQ(s: ArenaState) {
  if (!s[K_pendingQ][K_length]) return
  const due = s[K_pendingQ][K_filter](q => q.at === s.tick)
  s[K_pendingQ] = s[K_pendingQ][K_filter](q => q.at > s.tick)
  for (const q of due) {
    if (!active(s)[K_length]) break
    const before = s.log[K_length]
    resolve(s, q)
    if (s.log[K_length] === before) record(s, '战技', '战技 · 落空', { [K_phase]: '空', q: true }, q.center)
  }
}

/** 留招只保留老祖神通。神识仍会应对危险，亲手一按不会把余下身法也夺回来。 */
export function castArt(s: ArenaState, explicit: boolean) {
  const p = s[K_player]
  if (p[K_charge12] < 1200 || p[K_ready].art > s.tick) return
  if (!explicit && (s.hold || s.mode !== 'auto')) return
  // Bank the fourth tide for the king. On a carried charge the spirit
  // waits for visible danger, instead of spending at the empty doorway.
  if (!explicit && s[K_setup][K_mechanisms]) {
    if (s[K_setup][K_floor] % 5 === 4) return
    if (s[K_setup][K_enemy].boss) {
      if (s.flow.opening && s.tick < 216) return
      // A full gauge must not erase the warning on its first frame. Keep
      // the last 32 ticks to interrupt. A bell lets a ready guard finish;
      // the spirit never waits past that tell or holds back a manual cast.
      const white = s[K_hazards].find(h => h.white)
      if (white && ((s.flow.opening && white.end - s.tick > 32) ||
        (s[K_setup][K_mechanisms].bell && (p[K_ready][K_guard] <= white.end || p[K_guardUntil] > white.end)))) return
      if (s.flow.bellAt > 0 && s.tick - s.flow.bellAt < 24) return
    }
  }
  const target = primary(s)
  if (!target) return
  const threats = s[K_hazards][K_length]
  // A spirit recognizes visible tells, but cannot see future inputs or spend pills.
  // Save a short breath for the next cast rather than throwing into ice.
  if (!explicit && s[K_setup][K_enemy].boss && !threats && !s.shots[K_length] && target[K_openUntil] <= s.tick &&
      (s.forecast.now === '冰' || target[K_nextCast] - s.tick < 144)) return
  if (explicit) s[K_tally][K_manual] = true
  s[K_tally].casts++
  s[K_tally].interrupts += threats
  s[K_hazards][K_length] = 0
  const cleared = s.shots[K_length]
  s.shots[K_length] = 0
  if (s[K_setup].gear?.[K_freeze]) s.frozenUntil = s.tick + 240
  if (s[K_setup].gear?.swordDragon) s.dragonUntil = s.tick + 960
  p[K_charge12] = p[K_charge] = 0
  if (s[K_tally].casts === 1) gainCharge(s, s[K_setup].focusReserve ?? 0)
  p[K_ready].art = s.tick + 120
  p.aim = undefined
  s.hold = false
  const splash = nearest(target, active(s))[K_filter](e => e !== target && inRange(target, e, 2.7))[K_slice](0, 4)
  cue(s, '神', p, target, 2.7, 68)
  const landed = impact(s, target, '神', 250, 2, DIVINE)
  if (explicit && landed?.[K_actual]) {
    if (s.artHits < (s[K_setup].swordDao?.thunderCharges ?? 0)) gainCharge(s, 15)
    s.artHits++
  }
  for (const e of splash) impact(s, e, '余波', 100, 0, DIVINE)
  onDaoAspectUltimate(s)
  const refund = s[K_setup].lawRules?.ultimateRefund
  if (refund) {
    gainCharge(s, Math_min(refund.max, (1 + splash[K_length]) * refund.perTarget))
    s[K_witnesses].add('thunder_reprise')
  }
  if (threats || cleared) {
    record(s, '断法', threats && cleared ? '神通断法 · 妖弹尽散' : threats ? '神通断法' : '妖弹尽散')
    cue(s, '散', p, p, 2.8, 62)
  }
}
