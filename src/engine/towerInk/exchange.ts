import { active, distance, EPS, nearest, point, primary, touches } from './geometry'
import { resonance } from './resonance'
import { fallen } from './tide'
import { domainPhase, NEUTRAL } from './phases'
import type { ArenaEnemy, ArenaHazard, ArenaHit, ArenaState, Point } from './types'

const rounded = (hp: number) => Math.round(hp * 10000) / 10000
const remainder = (hp: number, debit: number) => Math.max(0, rounded(hp - debit))

/** Effects carry immutable impact geometry; the paint budget can never cancel an attack. */
export function cue(s: ArenaState, kind: string, from: Point, to: Point, radius: number,
  duration = 38, q = false, windup = false) {
  s.effects.push({ kind, from: point(from), to: point(to), radius, start: s.tick, end: s.tick + duration, q, windup })
}

export function record(s: ArenaState, kind: string, description: string,
  options: Partial<ArenaHit> = {}, at: Point = s.player) {
  const event: ArenaHit = {
    tick: s.tick, kind, source: 0, target: 0, damage: 0, actual: 0, poise: 0, phase: '常',
    description, ...point(at), hp: s.player.hp, shield: s.player.shield,
    enemyHp: rounded(s.enemies.reduce((n, e) => n + e.hp, 0)), broken: false, q: false, ...options,
  }
  s.log.push(event)
  return event
}

export function gainCharge(s: ArenaState, amount: number) {
  const p = s.player
  p.charge12 = Math.max(0, Math.min(1200, p.charge12 + amount * 12))
  p.charge = p.charge12 / 12
}

// A chance is a stable rhythm, not a fresh roll on each retry.
function rhythm(s: ArenaState, lane: keyof ArenaState['fractions'], chance: number) {
  const value = s.fractions[lane] + Math.max(0, Math.min(1, chance))
  s.fractions[lane] = value + EPS < 1 ? value : Math.max(0, value - 1)
  return value + EPS >= 1
}

type Strike = {
  kind: string; percent: number; poise: number; weight?: number; q?: boolean
  absolute?: number; settled?: boolean; divine?: boolean; at?: Point; derived?: boolean
  shardCritical?: boolean; infectionDepth?: number
}

/** Base damage already incorporates the first edition's equipment multipliers.
 *  Domain windows are read on impact, never when a sword takes flight. */
export function strike(s: ArenaState, e: ArenaEnemy, hit: Strike): ArenaHit | undefined {
  if (e.hp <= 0 || s.tick < e.spawnTick) return
  const { kind, percent, weight = 100, q = false } = hit
  const { stars, gear, lawRules: laws, player, enemy, tech } = s.setup
  const open = s.tick < e.openUntil
  const phase = e.role !== '王' || s.setup.floor === 5 || kind === '追'
    ? NEUTRAL : domainPhase(s.floor.domain, s.tick, kind, percent)
  const base = hit.divine ? s.config.magicPower : s.config.attack
  const critical = hit.derived ? !!hit.shardCritical : s.redDash || rhythm(s, 'crit', player.crit)
  const opening = !s.tally.lastHit
  if (critical && !hit.derived) s.redDash = false
  const raw = hit.absolute ?? base * percent / 100
  const ward = hit.divine ? 1 : 1 - enemy.defense
  const erosion = (e.erosionUntil ?? 0) > s.tick ? 1.35 : 1
  const magnitude = hit.settled ? raw : raw * weight / 100 * phase.percent / 100 * (open ? 1.25 : 1) * ward * erosion
    * (critical ? player.critDamage : 1) * (opening ? (stars?.firstStrike ?? 1) * (s.setup.openingStrike ?? 1) : 1)
  const execute = hit.divine ? gear?.executeUltimate : gear?.execution
  const damage = execute && e.hp <= e.maxHp * execute ? e.hp : rounded(magnitude)
  const actual = Math.min(e.hp, damage)
  e.hp = remainder(e.hp, actual)
  if (actual > 0) {
    s.tally.lastHit = kind
    if (hit.divine) s.moments.add('ultimate')
    if (hit.divine && stars?.ultimatePower || ['破军剑雨', '星雷', '赤锋'].includes(kind) || stars?.formationPower) s.moments.add('star')
    if (['去', '回', '劈', '扫', '追', '借剑', '收山', '剑影'].includes(kind)) {
      s.moments.add('sword')
      if (stars?.swordRhythm) s.moments.add('star')
    }
    if (['蛊', '爆', '残爆', '移雾', '毒巢', '蚀骨', '殉爆'].includes(kind)) {
      s.moments.add('poison')
      const venom = s.setup.formTraits?.venom
      if (venom?.shield || venom?.awakened) {
        const amount = actual * (venom.shield + (venom.awakened ? .09 : 0))
        s.player.shield = Math.max(s.player.shield, Math.min(s.player.maxHp * (venom.shield ? .55 : .28),
          s.player.shield + amount))
      }
    }
    if (['霆', '余', '导雷', '点雷', '接雷', '踏雷', '回雷', '香火天威', '天劫', '影雷', '星雷', '弟子引雷'].includes(kind)) s.moments.add('thunder')
    if (['束', '交曜', '星回', '星轨余波'].includes(kind)) s.moments.add('beam')
    if (!e.hp) { s.moments.add('kill'); s.moments.add('loot') }
    if (s.setup.wallPierced) s.witnesses.add('wall_word')
    s.player.hp = Math.min(s.player.maxHp, s.player.hp + actual * player.lifesteal)
  }
  const seals = s.setup.mechanisms
  if (seals && actual > 0) {
    if (seals.venom && !hit.derived) e.mireUntil = s.tick + 144
    if (!e.hp) {
      fallen(s, e)
      const depth = hit.infectionDepth ?? 0
      if (seals.venom && (e.mireUntil ?? 0) > s.tick && depth < 5) {
        s.flow.bursts.push({ origin: e, depth })
      }
    }
    if (seals.reflux) returnBlood(s, actual, seals.reflux)
  }
  if (e.hp === 0 && gear?.killShield) s.player.shield = Math.max(s.player.shield,
    Math.min(s.player.maxHp * .32, s.player.shield + s.player.maxHp * .025))
  const personal = s.tally.manual && s.mode === 'manual' && e.role === '王'
  const dao = personal && !hit.derived ? s.setup.swordDao : undefined
  const pressure = dao ? dao.poiseRate * (1 + dao.poiseShare) : 1
  const intent = personal && !s.tally.breaks ? .18 * (s.setup.intentStacks ?? 0) : 0
  const poiseScale = e.role === '王' ? 1 + Math.min(.94, (s.setup.breakBonus ?? 0) + intent) : 1
  const poise = open ? 0 : Math.min(e.poise, hit.poise * (tech?.poiseMult ?? 1) * poiseScale * pressure)
  e.poise = Math.round((e.poise - poise) * 1000) / 1000
  const broken = !open && e.poise === 0
  if (broken) {
    e.openUntil = s.tick + 360
    s.tally.breaks++
    if (personal) s.manualBreaks |= s.tally.enraged ? 2 : 1
    if (dao?.blood && !s.bloodHealed) {
      const p = s.player
      p.hp = Math.min(p.maxHp, p.hp + p.maxHp * .08)
      s.bloodHealed = true
    }
    s.moments.add('break')
  }
  if (e.hp === 0 || (broken && e.role !== '王')) s.hazards = s.hazards.filter(h => h.source !== e.id)
  const result = record(s, kind, kind + ' · ' + e.name, {
    target: e.id, damage, actual, poise, phase: open ? '空门' : phase.name, broken, q, critical,
  }, hit.at ?? e)
  if (e.role === '王' && e.hp > 0 && e.hp <= e.maxHp / 2 && !s.tally.enraged) {
    s.tally.enraged = true
    e.nextCast = Math.min(e.nextCast, s.tick + 98)
    cue(s, '怒', e, e, 1.6, 72)
    record(s, '暴走', e.name + ' · 妖气暴涨', { source: e.id }, e)
  }
  // Derived hits cannot re-enter any chain. Law witnesses record only effective triggers.
  if (hit.derived || !actual) return result
  if (seals) s.flow.roots.push(result)
  if (!seals?.venom && !e.hp && e.venomUntil > s.tick && s.config.form === '千蛊') {
    // A dead body can burst once, but cannot start an unlimited infection loop.
    s.poisonBurst = true
    const venom = s.setup.formTraits?.venom
    const radius = (venom?.burstRadius ?? 104) / 40 * (venom?.awakened ? 1.26 : 1)
    cue(s, '爆', e, e, radius, 55)
    record(s, '殉爆', e.name + ' · 蛊毒殉爆', {}, e)
    for (const other of nearest(e, active(s)).filter(a => distance(e, a) <= radius).slice(0, 3)) {
      strike(s, other, { kind: '殉爆', percent: 62 * (venom?.burstScale ?? 1), poise: 0, derived: true })
    }
  }
  const { echo, restores } = resonance(s, e, result)
  if (restores) gainCharge(s, 2)
  for (const { target, kind, ink, amount, settled } of echo) {
    if (!target.hp) continue
    cue(s, ink, s.player, target, .6)
    strike(s, target, { kind, percent: 100, absolute: amount, settled, poise: 0, derived: true })
  }
  if (opening && gear?.openingEcho && e.hp) {
    cue(s, '回', e, s.player, .5)
    strike(s, e, { kind: '剑影', percent: 100, absolute: actual * gear.openingEcho, settled: true, poise: 0, derived: true })
  }
  if ((kind === '去' || kind === '回' || kind === '借剑') && critical && laws?.redCrit && e.hp &&
    rhythm(s, 'red', laws.redCrit.chance)) {
    s.witnesses.add('double_pupil')
    cue(s, '回', e, s.player, .55)
    strike(s, e, { kind: '重瞳', percent: 100, absolute: actual * laws.redCrit.damage, settled: true, poise: 0, derived: true })
  }
  if (kind === '爆' && laws?.novaCharge && s.player.charge < 100 && rhythm(s, 'nova', laws.novaCharge.chance)) {
    gainCharge(s, laws.novaCharge.amount)
    s.witnesses.add('reverse_venom')
  }
  if (kind === '束' && (laws?.laserEcho || gear?.starChain)) {
    const next = nearest(e, active(s).filter(other => other !== e))[0]
    if (next) {
      cue(s, '束', e, next, .5)
      strike(s, next, { kind: '星回', percent: 100, absolute: actual * (laws?.laserEcho || .55), poise: 0, derived: true })
      if (laws?.laserEcho) s.witnesses.add('astral_echo')
    }
  }
  return result
}

function takeHit(s: ArenaState, e: ArenaEnemy, name: string, power: number) {
  const p = s.player, { lawRules, player, gear, formTraits } = s.setup
  if (p.hp <= 0 || e.hp <= 0) return
  if (s.tick < p.dashUntil || rhythm(s, 'dodge', player.dodge)) {
    s.tally.dodges++
    record(s, '闪避', '避过' + name, { source: e.id, phase: '避' })
    return
  }
  p.blows++
  s.moments.add('guard')
  const intercept = s.config.stance !== '甲' || p.blows % 3 !== 0 ? 0
    : s.config.form === '周天' ? .20 : s.config.form === '斩岳' && p.lastMove !== s.tick
      ? formTraits?.melee.guard ?? .08 : 0
  const ward = 1 - player.defense
  const damage = rounded(power * ward * (1 - intercept))
  const absorbed = Math.min(p.shield, damage)
  p.shield = remainder(p.shield, absorbed)
  s.flow.shield = remainder(s.flow.shield, absorbed)
  const actual = Math.min(p.hp, remainder(damage, absorbed))
  p.hp = remainder(p.hp, actual)
  s.tally.lastMove = name
  cue(s, '来', e, p, .6, 18)
  record(s, '来', name, { source: e.id, damage, actual, phase: absorbed ? '护' : intercept ? '截' : '中' })
  if (p.hp === 0) {
    const cost = lawRules?.lifeGuardCharge
    if (cost && !s.guardUsed && p.charge >= cost) {
      gainCharge(s, -cost)
      s.guardUsed = true
      s.witnesses.add('life_guard')
      p.hp = 1
      record(s, '护命', '玄都护命')
    } else if (s.setup.revive && !s.revived) {
      s.revived = true
      p.hp = Math.max(1, rounded(p.maxHp * s.setup.revive))
      cue(s, '护', p, p, .8, 65)
      record(s, '还生', '丹气还生')
    }
  }
  const retaliate = (gear?.retaliation ?? 0) + (absorbed && gear?.shieldBurst ? 1.95 : 0)
  if (p.hp > 0 && retaliate) strike(s, e, {
    kind: '反震', percent: 100 * retaliate, poise: 0, derived: true,
  })
}

function volley(s: ArenaState, e: ArenaEnemy, h: ArenaHazard) {
  const count = 12
  const yaw = Math.atan2(s.player.y - e.y, s.player.x - e.x)
  const pace = .039 * s.setup.enemy.speed
  for (let i = 0; i < count; i++) {
    const a = yaw + i * Math.PI * 2 / count
    s.shots.push({ ...point(e), vx: Math.cos(a) * pace, vy: Math.sin(a) * pace,
      source: e.id, damage: h.damage * .55, until: s.tick + 360 })
  }
  record(s, '血潮', '环刃四散', { source: e.id }, e)
}

export function receive(s: ArenaState, previous: Point) {
  if (!s.hazards.length && !s.shots.length) return
  const p = s.player
  const due = s.hazards.filter(h => h.end === s.tick)
  s.hazards = s.hazards.filter(h => h.end > s.tick)
  for (const h of due) {
    const e = s.enemies.find(enemy => enemy.id === h.source)
    if (!e || e.hp <= 0 || p.hp <= 0) continue
    if (h.barrage) { volley(s, e, h); continue }
    if (!touches(h, p, previous, p.radius)) {
      record(s, '避', h.name + ' · 已离落点', { source: e.id, phase: '空' }, h.to)
      continue
    }
    const power = h.damage * (s.tick < e.openUntil ? .75 : 1)
    if (h.white && p.guardUntil > s.tick) {
      p.guardUntil = s.tick
      s.tally.counters++
      s.moments.add('guard')
      s.effects = s.effects.filter(f => f.kind !== '护弧')
      const rank = s.setup.mechanisms?.bell
      if (rank) {
        const radius = 2.65 + .7 * rank
        s.flow.bellAt = s.tick
        s.flow.bladeUntil = s.tick + 396
        s.flow.bellPower = s.flow.shield > 0 ? 1.4 : 1
        s.shots = s.shots.filter(shot => distance(shot, p) > radius)
        cue(s, '金钟', p, p, radius, 52)
      }
      const amount = Math.min(power * .5, s.config.attack * .7)
      cue(s, '化解', p, e, .55)
      strike(s, e, { kind: '化解', absolute: amount, percent: 100 * amount / s.config.attack, poise: 2.5 })
      if (s.setup.tech?.poisonCounter) strike(s, e, { kind: '蛊', percent: 45, poise: 0, derived: true })
      continue
    }
    const left = p.dashUntil - s.tick
    const intercepting = distance(p, e) < distance(previous, e) - EPS || !touches(h, previous)
    if (h.shape === 'line' && left > 0 && left <= 6 && !p.perfectSpent && intercepting) {
      p.perfectSpent = true
      s.tally.dodges++
      cue(s, '极闪', p, e, .45, 34)
      strike(s, e, { kind: '极闪', percent: 45, poise: 1 })
      continue
    }
    takeHit(s, e, h.name, power)
  }
  if (!s.shots.length) return
  s.shots = s.shots.filter(shot => {
    const enemy = s.enemies.find(e => e.id === shot.source)
    if (!enemy?.hp || shot.until <= s.tick) return false
    shot.x += shot.vx; shot.y += shot.vy
    if (Math.abs(shot.x) > 10 || Math.abs(shot.y) > 6) return false
    if (distance(p, shot) > .43) return true
    takeHit(s, enemy, '环刃血潮', shot.damage)
    return false
  })
}

/** Fixed-tick equivalents of classic GearBattle and StarBattle pulses.
 *  Count crossed boundaries, not floating wall time, so replay and retry agree. */
export function advanceSupport(s: ArenaState) {
  const { stars, gear, sect, lawRules: laws } = s.setup, p = s.player
  const every = (seconds: number | undefined) => !!seconds &&
    Math.floor(s.tick / (seconds * 120)) > Math.floor((s.tick - 1) / (seconds * 120))
  const shield = every(stars?.shieldInterval) ? stars?.shieldFraction : every(12) ? gear?.shield : 0
  if (shield) p.shield = Math.max(p.shield, p.maxHp * shield)
  if (every(stars?.shieldInterval) && shield) s.moments.add('star')
  if (every(stars?.freezeInterval)) {
    s.moments.add('star')
    s.frozenUntil = s.tick + 240
    record(s, '太阴', '太阴凝霜')
  }
  const { chief, natalSpirit } = s.setup
  if (chief?.style === 'ward' && every(chief.interval)) {
    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * chief.force * .035)
    p.shield = Math.max(p.shield, p.maxHp * chief.force * .1)
    cue(s, '护', p, p, 1.1)
    record(s, '弟子护阵', chief.name + ' · 护阵')
  }
  // With thirty moving bodies, a sort every step for a two-second pulse
  // is the dominant avoidable cost. A pulse group still shares one victim.
  let target: ArenaEnemy | undefined
  function pulse(kind: string, effect: string, percent: number, poise = .4) {
    target ??= primary(s)
    if (!target?.hp) return
    cue(s, effect, p, target, .8, 39)
    strike(s, target, { kind, percent, poise, derived: true })
  }
  if (every(stars?.swordRainInterval)) pulse('破军剑雨', '去', 350 * (gear?.starPower ?? 1))
  if (gear?.poisonNest && every(3)) pulse('毒巢', '蛊', 80)
  if (gear?.puppet && every(3)) pulse('灵傀', '去', 135)
  if (gear?.thunderEcho && every(4)) pulse('回雷', '霆', 100)
  if (gear?.dashThunder && s.tick === p.dashUntil - 17) pulse('踏雷', '霆', 90)
  if (chief && chief.style !== 'ward' && every(chief.interval)) {
    if (chief.style === 'thunder') pulse('弟子引雷', '霆', chief.force * 100)
    else pulse('弟子飞剑', '去', chief.force * 100)
  }
  if (natalSpirit && every(natalSpirit.interval)) {
    const ink = { 御剑: '去', 斩岳: '劈', 引雷: '霆', 千蛊: '蛊', 周天: '束' }[s.config.form]
    pulse(natalSpirit.name + '器灵', ink, natalSpirit.damageScale * 100, natalSpirit.poise)
  }
  if (sect > 0 && every(1.8) && (target ??= primary(s))?.hp) {
    const mandate = laws?.incenseCrit
    const enhanced = mandate && rhythm(s, 'incense', mandate.chance)
    pulse('护宗合击', '神', 180 * sect * (enhanced ? mandate.damage : 1))
    if (enhanced) {
      s.witnesses.add('incense_mandate')
      pulse('香火天威', '霆', 100 * sect * mandate.thunder)
      pulse('星轨余波', '束', 100 * sect * mandate.laser)
    }
  }
}

/** Convert only excess healing. Track the temporary part of the combined
 * shield separately so that expiry cannot erase the mural or a ward pill. */
function returnBlood(s: ArenaState, loss: number, rank: number) {
  const p = s.player, f = s.flow
  const recovered = loss * (rank === 1 ? .055 : .085)
  const restored = Math.min(p.maxHp - p.hp, recovered)
  const shield = Math.min(p.maxHp * (rank === 1 ? .15 : .22) - f.shield, recovered - restored)
  if (restored <= 0 && shield <= 0) return
  if (restored > 0) p.hp = Math.min(p.maxHp, rounded(p.hp + restored))
  if (shield > 0) {
    f.shield = rounded(f.shield + shield)
    p.shield = rounded(p.shield + shield)
    f.shieldUntil = s.tick + 300
  }
  if (s.tick >= f.leechAt) {
    cue(s, '回元', p, p, .95, 43)
    f.leechAt = s.tick + 54
  }
}
