import { divert, type Volley } from './chemistry'
import { crossProjectile, defendPlayer } from './primitives'
import { closeImpact, observeImpact } from './observation'
import * as builtins from '../../data/natalCraft/builtinRules'
const { Math_PI, Math_abs, Math_atan2, Math_cos, Math_floor, Math_max, Math_min, Math_round, Math_sin } = builtins
import * as fields from '../../data/natalCraft/compactKeys'
const { K_actual, K_attack, K_charge, K_charge12, K_config, K_damage, K_dashUntil, K_derived, K_description, K_effects, K_enemies, K_enemy, K_execution, K_filter, K_floor, K_formTraits, K_guard, K_guardUntil, K_hazards, K_includes, K_intentStacks, K_lastHit, K_lastMove, K_length, K_manual, K_maxHp, K_mechanisms, K_mireUntil, K_moments, K_nextCast, K_openUntil, K_origin, K_perfectSpent, K_phase, K_player, K_poise, K_poisonBurst, K_radius, K_reflux, K_retaliation, K_setup, K_shape, K_shield, K_slice, K_source, K_spawnTick, K_stance, K_stars, K_start, K_style, K_tally, K_target, K_thunder, K_venom, K_venomUntil, K_witnesses, V_guard, V_manual, V_poison, V_sword, V_thunder } = fields
import { active, arenaHalfX, arenaHalfY, distance, extra, inLane, offset, toward, EPS, nearest, point, primary, touches } from './geometry'
import { damageGuardian, guardianDamageMitigation, onPlayerCritSync, onPlayerGraze, tryGuardianSavePlayer } from './guardians'
import {
  daoAspectBreakVulnerability, daoAspectDamageMult, daoAspectExecuteThreshold, daoAspectIncomingMult,
  daoAspectSkillPoiseMult, healWithDaoOverflow, onDaoAspectDefendOrDodge, onDaoAspectHit, onDaoAspectPlayerDamaged,
} from './daoAspect'
import { ecologyDamageMultiplier, onEcologyEnemyDefeated } from './ecology'
import { OLD_DOMAIN_BOSS_AWE_MULT } from '../../data/grandTowerContract'
import { resolveIntrusionKill } from './demonIntrusion'
import { resonance } from './resonance'
import { fallen } from './tide'
import { domainPhase, NEUTRAL } from './phases'
import type { ArenaEnemy, ArenaHazard, ArenaHit, ArenaState, Point } from './types'

const rounded = (hp: number) => Math_round(hp * 10000) / 10000
const remainder = (hp: number, debit: number) => Math_max(0, rounded(hp - debit))

/** Effects carry immutable impact geometry; the paint budget can never cancel an attack. */
export function cue(s: ArenaState, kind: string, from: Point, to: Point, radius: number,
  duration = 38, q = false, windup = false) {
  s[K_effects].push({ kind, from: point(from), to: point(to), [K_radius]: radius, [K_start]: s.tick, end: s.tick + duration, q, windup })
}

export function record(s: ArenaState, kind: string, description: string,
  options: Partial<ArenaHit> = {}, at: Point = s[K_player]) {
  const event: ArenaHit = {
    tick: s.tick, kind, [K_source]: 0, [K_target]: 0, [K_damage]: 0, [K_actual]: 0, [K_poise]: 0, [K_phase]: '常',
    [K_description]: description, ...point(at), hp: s[K_player].hp, [K_shield]: s[K_player][K_shield],
    enemyHp: rounded(s[K_enemies].reduce((n, e) => n + e.hp, 0)), broken: false, q: false, ...options,
  }
  s.log.push(event)
  return event
}

export function gainCharge(s: ArenaState, amount: number) {
  const p = s[K_player]
  const gain = amount > 0 ? amount * (1 + s.chainMomentum.chargeGainBonus) : amount
  p[K_charge12] = Math_max(0, Math_min(1200, p[K_charge12] + gain * 12))
  p[K_charge] = p[K_charge12] / 12
}

// A chance is a stable rhythm, not a fresh roll on each retry.
function rhythm(s: ArenaState, lane: keyof ArenaState['fractions'], chance: number) {
  const value = s.fractions[lane] + Math_max(0, Math_min(1, chance))
  s.fractions[lane] = value + EPS < 1 ? value : Math_max(0, value - 1)
  return value + EPS >= 1
}

type Strike = {
  volley?: Volley
  kind: string; percent: number; poise: number; weight?: number; q?: boolean
  absolute?: number; settled?: boolean; independent?: boolean; divine?: boolean; at?: Point; derived?: boolean
  trueDamage?: boolean; shardCritical?: boolean; infectionDepth?: number
}

/** Base damage already incorporates the first edition's equipment multipliers.
 *  Domain windows are read on impact, never when a sword takes flight. */
export function strike(s: ArenaState, e: ArenaEnemy, hit: Strike): ArenaHit | undefined {
  return impact(s, e, hit.kind, hit.percent, hit[K_poise], hit)
}

type ImpactRules = Omit<Strike, 'kind' | 'percent' | 'poise'>
// A parry can emit a real secondary hit called 蛊, the same display label as a primary.
// Mark only ambiguous one-character secondaries. This is not a save, counter or log field.
const secondaryPulses26 = new WeakSet<ArenaHit>()
export const isPrimaryPulse26 = (h:ArenaHit) => !secondaryPulses26.has(h)
const PLAIN: ImpactRules = {}, SKILL: ImpactRules = { q: true }, SECONDARY: ImpactRules = { [K_derived]: true }
export const DIVINE: ImpactRules = { divine: true }

/** Common fixed-tick attacks do not allocate an options bag for every touched body. A
 * secondary hit cannot recursively call a primary listener; a skill remains tagged as Q. */
export function sealStrike(s: ArenaState, e: ArenaEnemy, kind: string, percent: number, poise = 0) {
  return impact(s, e, kind, percent, poise, SECONDARY)
}
export function echoStrike(s: ArenaState, e: ArenaEnemy, kind: string, absolute: number, settled = false, independent = false) {
  return impact(s, e, kind, 100, 0, { absolute, settled, independent, [K_derived]: true })
}
export function skillStrike(s: ArenaState, e: ArenaEnemy, kind: string, percent: number, poise: number, weight?: number) {
  return impact(s, e, kind, percent, poise, weight === undefined ? SKILL : { q: true, weight })
}
export function impact(s: ArenaState, e: ArenaEnemy, kind: string, percent: number, pressureLoss = 0, hit: ImpactRules = PLAIN): ArenaHit | undefined {
  const { [K_player]: p, tick, [K_setup]: setup, [K_tally]: tally, flow, [K_moments]: moments } = s
  if (e.hp <= 0 || tick < e[K_spawnTick]) return
  const { weight = 100, q = false } = hit
  const { [K_stars]: stars, gear, lawRules: laws, [K_player]: player, [K_enemy]: enemy, tech } = setup
  const open = tick < e[K_openUntil]
  const phase = s.raid || e.role !== '王' || (!setup.grandStage && setup[K_floor] === 5) || kind === '追'
    ? NEUTRAL : domainPhase(s[K_floor].domain, tick - s.stageStartTick, kind, percent)
  const base = hit.divine ? s[K_config].magicPower : s[K_config][K_attack]
  const critical = s.raid?.bellActive || (hit[K_derived] ? !!hit.shardCritical : s.redDash || rhythm(s, 'crit', player.crit))
  const opening = !tally[K_lastHit]
  if (critical && !hit[K_derived]) s.redDash = false
  const raw = hit.absolute ?? base * percent / 100
  const ward = hit.divine ? 1 : 1 - enemy.defense
  const erosion = (e.erosionUntil ?? 0) > tick ? 1.35 : 1
  const ecoMult = ecologyDamageMultiplier(s, e)
  const daoDmg = hit[K_derived] ? 1 : daoAspectDamageMult(s, q) * daoAspectBreakVulnerability(s, e)
  const magnitude = hit.settled ? raw : raw * weight / 100 * phase.percent / 100 * (open ? 1.25 : 1) * ward * erosion * ecoMult * daoDmg
    * (critical ? player.critDamage : 1) * (opening ? (stars?.firstStrike ?? 1) * (setup.openingStrike ?? 1) : 1)
  const baseExec = hit.divine ? gear?.executeUltimate : gear?.[K_execution]
  const execute = s.raid && e.role === '王' ? 0 : Math_max(baseExec ?? 0, daoAspectExecuteThreshold(s, e))
  const awe = setup.oldBossAwe && setup.grandStage?.isDomainBoss && e.role === '王' && !e.intrusion
    ? OLD_DOMAIN_BOSS_AWE_MULT : 1
  const inherited = hit.settled && !hit.independent
  const power = hit.trueDamage ? raw * (s.raid?.bellActive ? player.critDamage : 1) : magnitude
  const raidScale = s.raid ? s.raid.damageScale(e, tick, !!hit.trueDamage) : 1
  // 已结算的回响沿用实伤。星回仍需重算新目标防御，但其基数也已包含道压。
  // 10e 返场妖王已有独立的 ×2.6 境界威压，不能再叠一层。乱入者照常按本域计算。
  const king = setup.barrier?.returningKing && e.role === '王' && !e.intrusion
  const suppression = king ? 1 : setup.barrier?.suppression.damageDealtMult ?? 1
  const personal = tally[K_manual] && s.mode === V_manual && e.role === '王'
  const dao = personal && !hit[K_derived] ? setup.swordDao : undefined
  const pressure = dao ? dao.poiseRate * (1 + dao.poiseShare) : 1
  const intent = personal && !tally.breaks ? .18 * (setup[K_intentStacks] ?? 0) : 0
  const poiseScale = e.role === '王' ? 1 + Math_min(.94, (setup.breakBonus ?? 0) + intent) : 1
  const poise = open ? 0 : Math_min(e[K_poise], pressureLoss * (setup.artifacts?.poise ?? 1) * (tech?.poiseMult ?? 1) * poiseScale * pressure * daoAspectSkillPoiseMult(s, q))
  e[K_poise] = Math_round((e[K_poise] - poise) * 1000) / 1000
  const broken = !open && e[K_poise] === 0
  if (broken) {
    e[K_openUntil] = tick + 360
    tally.breaks++
    if (personal) s.manualBreaks |= tally.enraged ? 2 : 1
    if (dao?.blood && !s.bloodHealed) {
      p.hp = Math_min(p[K_maxHp], p.hp + p[K_maxHp] * .08)
      s.bloodHealed = true
    }
    moments.add('break')
  }
  const factor = inherited ? 1 : awe * (setup.barrier?.barrierDamageTakenMult ?? 1) * raidScale * suppression
  let incoming = rounded(power*factor)
  if(hit.volley && incoming>(e.wardHp??0) && raw>0 && weight>0) {
    const fraction=divert(s,hit.volley,raw*weight/100,broken,incoming-(e.wardHp??0)-e.hp,(m,amount)=>{
      const amountIn=rounded(amount*(1-enemy.defense)*ecologyDamageMultiplier(s,m)*
        (setup.barrier?.barrierDamageTakenMult??1)*suppression)
      const wardPaid=Math.min(amountIn,m.wardHp??0)
      if(wardPaid) m.wardHp!-=wardPaid
      m.hp=remainder(m.hp,amountIn-wardPaid)
      if(!m.hp) {
        fallen(s,m,true)
        s.hazards=s.hazards.filter(h=>h.source!==m.id)
      }
    })
    incoming=rounded(power*factor*fraction)
  }
  const absorbed = Math.min(e.wardHp ?? 0, incoming)
  if (absorbed) e.wardHp! -= absorbed
  const damage = !absorbed && execute && e.hp <= e[K_maxHp] * execute ? e.hp : incoming - absorbed
  const actual = Math_min(e.hp, damage)
  const beforeHp = e.hp
  if (actual > 0) e.hp = remainder(e.hp, actual)
  if (actual > 0) {
    e.flashUntil = tick + 8
    if (!hit[K_derived]) {
      if (hit.divine || q) p.lastCastTick = tick
      else p.lastAttackTick = tick
    }
    // 近身重刃扫开怪群，远端剑气只轻推。派生伤害不叠加硬直。
    if (!hit[K_derived] && s[K_setup].wideArena && e.role !== '王' && e.hp > 0 && !e.fuseUntil &&
        (setup.ecologyV2 && !s.raid || distance(p, e) < 1.55)) {
      const push = toward(p, e)
      const heavy = s[K_config].form === '斩岳'
      const force = !setup.ecologyV2 || s.raid ? (heavy ? .14 : .05) : (heavy ? .32 : .11) * (distance(p, e) < 3.5 ? 1 : .45) * (e.role === '挡' ? .45 : 1)
      if (setup.ecologyV2 && !s.raid) e.stunUntil = Math_max(e.stunUntil ?? 0, tick + (heavy ? 14 : 6))
      e.kx = (e.kx ?? 0) + push.x * force
      e.ky = (e.ky ?? 0) + push.y * force
    }
    if (!hit[K_derived] && (e.role === '王' || e.role === '挡') && (critical || hit.divine)) {
      s.hitstopTicks = Math_max(s.hitstopTicks ?? 0, hit.divine ? 4 : 3)
    }
    if (critical && !hit[K_derived]) onPlayerCritSync(s, e)
    tally[K_lastHit] = kind
    if (hit.divine) moments.add('ultimate')
    if (hit.divine && stars?.ultimatePower || ['破军剑雨', '星雷', '赤锋'][K_includes](kind) || stars?.formationPower) moments.add('star')
    if (['去', '回', '劈', '扫', '追', '借剑', '收山', '剑影'][K_includes](kind)) {
      moments.add(V_sword)
      if (stars?.swordRhythm) moments.add('star')
    }
    if (['蛊', '爆', '残爆', '移雾', '毒巢', '蚀骨', '殉爆'][K_includes](kind)) {
      moments.add(V_poison)
      const venom = setup[K_formTraits]?.[K_venom]
      if (venom?.[K_shield] || venom?.awakened) {
        const amount = actual * (venom[K_shield] + (venom.awakened ? .09 : 0))
        p[K_shield] = Math_max(p[K_shield], Math_min(p[K_maxHp] * (venom[K_shield] ? .55 : .28),
          p[K_shield] + amount))
      }
    }
    if (['霆', '余', '导雷', '点雷', '接雷', '踏雷', '回雷', '香火天威', '天劫', '影雷', '星雷', '弟子引雷'][K_includes](kind)) moments.add(V_thunder)
    if (['束', '交曜', '星回', '星轨余波'][K_includes](kind)) moments.add('beam')
    if (!e.hp) { moments.add('kill'); moments.add('loot') }
    if (setup.wallPierced) s[K_witnesses].add('wall_word')
    healWithDaoOverflow(s, actual * player.lifesteal)
  }
  const seals = setup[K_mechanisms]
  if (!seals && setup.grandStage && actual > 0 && !e.hp) fallen(s, e, hit.derived)
  if (seals && actual > 0) {
    if (seals[K_venom] && !hit[K_derived]) e[K_mireUntil] = tick + 144
    if (!e.hp) {
      fallen(s, e, hit.derived)
      const depth = hit.infectionDepth ?? 0
      if (seals[K_venom] && (e[K_mireUntil] ?? 0) > tick && depth < 5) {
        flow.bursts.push({ [K_origin]: e, depth })
      }
    }
    if (seals[K_reflux]) returnBlood(s, actual, seals[K_reflux])
  }
  if (e.hp === 0 && gear?.killShield) p[K_shield] = Math_max(p[K_shield],
    Math_min(p[K_maxHp] * .32, p[K_shield] + p[K_maxHp] * .025))
  if (actual && e.affix === 'thorns' && !hit[K_derived] && e.hp > 0) {
    s.hazards.push({ source: e.id, start: tick, end: tick + 30, shape: 'circle',
      from: point(e), to: point(p), radius: .8, damage: enemy.attack * .08,
      sequence: e.sequence, name: '魔棘反震', white: false })
  }
  if (beforeHp > 0 && e.hp === 0) {
    if (setup.artifacts?.swordRain && e.role !== '王' && e.raidKind !== 'pillar') s.swordKills = (s.swordKills ?? 0) + 1
    resolveIntrusionKill(s, e)
    onEcologyEnemyDefeated(s, e, !hit.derived)
  }
  if (e.hp === 0 || (broken && (e.role !== '王' || setup.grandStage?.isHardWall))) s[K_hazards] = s[K_hazards][K_filter](h => h[K_source] !== e.id)
  const result = record(s, kind, kind + ' · ' + e.name, {
    [K_target]: e.id, [K_damage]: damage, [K_actual]: actual, [K_poise]: poise, [K_phase]: open ? '空门' : phase.name, broken, q, critical,
  }, hit.at ?? e)
  if (actual > 0) observeImpact(s, kind, e.id, p.hp, beforeHp, e.hp, false, !!hit.derived)
  if(hit.derived&&kind.length===1)secondaryPulses26.add(result)
  if (!s.raid && e.role === '王' && !e.intrusion && !setup.grandStage?.isMiniBoss && e.hp > 0 && e.hp <= e[K_maxHp] / 2 && !tally.enraged) {
    tally.enraged = true
    e[K_nextCast] = Math_min(e[K_nextCast], tick + 98)
    cue(s, '怒', e, e, 1.6, 72)
    record(s, '暴走', e.name + ' · 妖气暴涨', { [K_source]: e.id }, e)
  }
  // Derived hits cannot re-enter any chain. Law witnesses record only effective triggers.
  if (hit[K_derived] || !actual) return result
  onDaoAspectHit(s, e, result, true)
  if (seals) flow.roots.push(result)
  if (!seals?.[K_venom] && !e.hp && e[K_venomUntil] > tick && s[K_config].form === '千蛊') {
    // A dead body can burst once, but cannot start an unlimited infection loop.
    s[K_poisonBurst] = true
    const venom = setup[K_formTraits]?.[K_venom]
    const radius = (venom?.burstRadius ?? 104) / 40 * (venom?.awakened ? 1.26 : 1)
    cue(s, '爆', e, e, radius, 55)
    record(s, '殉爆', e.name + ' · 蛊毒殉爆', {}, e)
    for (const other of nearest(e, active(s))[K_filter](a => distance(e, a) <= radius)[K_slice](0, 3)) {
      sealStrike(s, other, '殉爆', 62 * (venom?.burstScale ?? 1))
    }
  }
  const { echo, restores } = resonance(s, e, result, awe)
  if (restores) gainCharge(s, 2)
  for (const { [K_target]: target, kind, ink, amount, settled } of echo) {
    if (!target.hp) continue
    cue(s, ink, p, target, .6)
    echoStrike(s, target, kind, amount, settled)
  }
  if (opening && gear?.openingEcho && e.hp) {
    cue(s, '回', e, p, .5)
    echoStrike(s, e, '剑影', actual * gear.openingEcho, true)
  }
  if ((kind === '去' || kind === '回' || kind === '借剑') && critical && laws?.redCrit && e.hp &&
    rhythm(s, 'red', laws.redCrit.chance)) {
    s[K_witnesses].add('double_pupil')
    cue(s, '回', e, p, .55)
    echoStrike(s, e, '重瞳', actual * laws.redCrit[K_damage], true)
  }
  if (kind === '爆' && laws?.novaCharge && p[K_charge] < 100 && rhythm(s, 'nova', laws.novaCharge.chance)) {
    gainCharge(s, laws.novaCharge.amount)
    s[K_witnesses].add('reverse_venom')
  }
  if (kind === '束' && (laws?.laserEcho || gear?.starChain)) {
    const next = nearest(e, active(s)[K_filter](other => other !== e))[0]
    if (next) {
      cue(s, '束', e, next, .5)
      echoStrike(s, next, '星回', actual / awe / suppression * (laws?.laserEcho || .55))
      if (laws?.laserEcho) s[K_witnesses].add('astral_echo')
    }
  }
  closeImpact(s)
  return result
}

export function takeHit(s: ArenaState, e: ArenaEnemy, name: string, power: number, kind:'hazard'|'shot'='hazard', cap?:number) {
  const p = s[K_player], { lawRules, [K_player]: player, gear, [K_formTraits]: formTraits } = s[K_setup]
  if (p.hp <= 0 || e.hp <= 0) return
  if (s.tick < (s.breakInvulnUntil ?? 0)) return
  if (s.tick < p[K_dashUntil] || rhythm(s, 'dodge', player.dodge)) {
    if (s.tick < p[K_dashUntil] && s[K_setup].wideArena && !p[K_perfectSpent]) {
      p[K_perfectSpent] = true
      onPlayerGraze(s, p)
      if (kind === 'hazard' && s.raid?.boss === e) {
        s.raid.counterUntil = s.tick + (s.raid.mechanics.length > 1 ? 360 : 240)
        cue(s, '极闪反击', p, e, 1.5, 60)
      }
    } else {
      s[K_tally].dodges++
      record(s, '闪避', '避过' + name, { [K_source]: e.id, [K_phase]: '避' })
    }
    return
  }
  p.blows++
  s[K_moments].add(V_guard)
  const intercept = s[K_config][K_stance] !== '甲' || p.blows % 3 !== 0 ? 0
    : s[K_config].form === '周天' ? .20 : s[K_config].form === '斩岳' && p[K_lastMove] !== s.tick
      ? formTraits?.melee[K_guard] ?? .08 : 0
  const ward = 1 - player.defense
  const guard = s.mountainGuard && s.tick < s.mountainGuard.until ? s.mountainGuard : undefined
  const starMit = guardianDamageMitigation(s)
  if (e.affix === 'frenzy') power *= 1.25
  let damage = rounded(power * ward * (1 - intercept) * (guard ? .65 : 1) * starMit * daoAspectIncomingMult(s)
    * (s.setup.barrier?.suppression.damageTakenMult ?? 1))
  if(cap) damage=Math.min(damage,cap*p.maxHp)
  // 陆畏因 30 级仙蛊：单次超 25% 血量重击削半转由石壁硬扛
  const lu30 = s.guardians?.find((g) => g.alive && g.id === 'lu_weiyin' && g.guLevel >= 30)
  if (lu30 && damage >= p[K_maxHp] * 0.25) {
    damage = rounded(damage * 0.5)
    const wall = s.obstacles?.find((o) => o.kind === 'earth_wall' && o.hp > 0)
    if (wall) wall.hp = Math_max(0, wall.hp - 1)
  }
  // 脉道映星：全队护盾分摊重击
  if (s[K_setup].starSquad?.reflections.includes('meridian') && s.guardians?.length && damage > 0) {
    const alive = s.guardians.filter((g) => g.alive && g.shield > 0)
    if (alive.length) {
      const share = Math_min(damage * 0.35, alive.reduce((sum, g) => sum + g.shield, 0))
      const each = share / alive.length
      for (const g of alive) g.shield = Math_max(0, g.shield - each)
      damage = rounded(Math_max(0, damage - share))
    }
  }
  // 元气骑士双层蓝盾优先吸收（保留 damage 原值用于日志与反震，仅减少穿透后的 actual）
  s.lastDamageTick = s.tick
  let afterBlue = damage
  let blueAbs = 0
  if (s[K_setup].wideArena && (s.blueShield ?? 0) > 0 && afterBlue > 0) {
    const blueBefore = s.blueShield ?? 0
    blueAbs = Math_min(blueBefore, afterBlue)
    s.blueShield = remainder(blueBefore, blueAbs)
    afterBlue = remainder(afterBlue, blueAbs)
    if (blueBefore > 0 && s.blueShield === 0) {
      s.breakInvulnUntil = s.tick + 54
      if (kind === 'shot') afterBlue = 0
      record(s, '破盾', '护体真元震碎 · 暂获无敌', { [K_source]: e.id, [K_phase]: '护' })
    }
  }
  const absorbed = Math_min(p[K_shield], afterBlue)
  let actual = Math_min(p.hp, remainder(afterBlue, absorbed))
  const totalAbsorbed = absorbed + blueAbs
  // The very same fallback predicates decide an actual fatal hit and a counterfactual one.
  const toll=lawRules?.lifeGuardCharge??0, canPay=toll&&!s.guardUsed&&p.charge>=toll
  const revive=s.revived?0:s.setup.revive
  const mirror=p.guardUntil>s.tick&&s.living?.find(l=>l.spec.study26?.key==='mirror-turn')?.spec.study26
  if(mirror && damage>0){
    // Geometry, native white parry, dash/dodge and actual stance mitigation already ran.
    // Spend this guard: simultaneous impacts cannot all be intercepted, nor can a child recurse.
    p.guardUntil=s.tick
    const witness={objectId:mirror.recipientId,originId:mirror.originId,tick:s.tick,enemy:e.id,kind,
      hp:p.hp,shield:p.shield,incoming:damage,wouldDebit:actual}
    record(s,'化解',name,{source:e.id,phase:'护',intercept26:witness})
    if(actual>0&&remainder(p.hp,actual)===0&&!canPay&&!revive)
      s.rescue26??=witness
    return
  }
  p[K_shield] = remainder(p[K_shield], absorbed)
  s.flow[K_shield] = remainder(s.flow[K_shield], absorbed)
  // An assault has already arbitrated its frozen cast and cover.
  let hitRoot:string|undefined
  if(!cap && s.guardians?.length) actual=defendPlayer(s,e,actual,id=>{hitRoot=id})
  const hpBeforeHit = p.hp
  p.hp = remainder(p.hp, actual)
  if (actual > 0 && !cap) observeImpact(s, name, e.id, e.hp, hpBeforeHit, p.hp, true, false, hitRoot)
  s[K_tally][K_lastMove] = name
  cue(s, '来', e, p, .6, 18)
  record(s, '来', name, { [K_source]: e.id, [K_damage]: damage, [K_actual]: actual, [K_phase]: totalAbsorbed ? '护' : intercept ? '截' : '中' })
  if (p.hp === 0) {
    if (tryGuardianSavePlayer(s)) {
      // 护道人替死/时光回溯成功
    } else if (canPay) {
      gainCharge(s, -toll)
      s.guardUsed = true
      s[K_witnesses].add('life_guard')
      p.hp = 1
      record(s, '护命', '玄都护命')
    } else if (revive) {
      s.revived = true
      p.hp = Math_max(1, rounded(p[K_maxHp] * revive))
      cue(s, '护', p, p, .8, 65)
      record(s, '还生', '丹气还生')
    }
  }
  // The interception is real, but a second lethal contact in this same fixed step left no survivor.
  if(!p.hp&&s.rescue26?.tick===s.tick)delete s.rescue26
  if (guard && !guard.spent && damage > 0 && p.hp > 0) {
    guard.spent = true
    const end = offset(p, toward(p, e), 4)
    cue(s, '镇山反震', p, end, .65, 42)
    for (const foe of active(s)) {
      if (inLane(foe, p, end, .65, extra(foe))) sealStrike(s, foe, '反震', 65, 3)
    }
  }
  const retaliate = (gear?.[K_retaliation] ?? 0) + (absorbed && gear?.shieldBurst ? 1.95 : 0)
  if (p.hp > 0 && retaliate) sealStrike(s, e, '反震', 100 * retaliate)
  if (p.hp > 0 && damage > 0) onDaoAspectPlayerDamaged(s, e, damage)
  closeImpact(s)
}

function volley(s: ArenaState, e: ArenaEnemy, h: ArenaHazard) {
  const count = 12
  const yaw = Math_atan2(s[K_player].y - e.y, s[K_player].x - e.x)
  const pace = .039 * s[K_setup][K_enemy].speed
  for (let i = 0; i < count; i++) {
    const a = yaw + i * Math_PI * 2 / count
    s.shots.push({ ...point(e), vx: Math_cos(a) * pace, vy: Math_sin(a) * pace,
      [K_source]: e.id, [K_damage]: h[K_damage] * .55, until: s.tick + 360 })
  }
  record(s, '血潮', '环刃四散', { [K_source]: e.id }, e)
}

export function receive(s: ArenaState, previous: Point) {
  if (!s[K_hazards][K_length] && !s.shots[K_length]) return
  const p = s[K_player]
  const due = s[K_hazards][K_filter](h => h.end === s.tick)
  s[K_hazards] = s[K_hazards][K_filter](h => h.end > s.tick)
  for (const h of due) {
    const e = s[K_enemies].find(enemy => enemy.id === h[K_source])
    if (!e || e.hp <= 0 || p.hp <= 0) continue
    if (h.barrage) { volley(s, e, h); continue }
    if (h.backline) {
      const g=s.guardians?.find(m=>m.id===h.backline && m.alive)
      if(g && touches(h,g,h.previousTarget??g,.32))damageGuardian(s,g,h.damage,e)
      continue
    }
    if (!touches(h, p, previous, p[K_radius])) {
      record(s, '避', h.name + ' · 已离落点', { [K_source]: e.id, [K_phase]: '空' }, h.to)
      continue
    }
    const power = h[K_damage] * (s.tick < e[K_openUntil] ? .75 : 1)
    if (h.white && p[K_guardUntil] > s.tick) {
      p[K_guardUntil] = s.tick
      s[K_tally].counters++
      s[K_moments].add(V_guard)
      s[K_effects] = s[K_effects][K_filter](f => f.kind !== '护弧')
      const rank = s[K_setup][K_mechanisms]?.bell
      if (rank) {
        const radius = 2.65 + .7 * rank
        s.flow.bellAt = s.tick
        s.flow.bladeUntil = s.tick + 396
        s.flow.bellPower = s.flow[K_shield] > 0 ? 1.4 : 1
        s.shots = s.shots[K_filter](shot => distance(shot, p) > radius)
        cue(s, '金钟', p, p, radius, 52)
      }
      const amount = Math_min(power * .5, s[K_config][K_attack] * .7)
      cue(s, '化解', p, e, .55)
      impact(s, e, '化解', 100 * amount / s[K_config][K_attack], 2.5, {absolute: amount})
      if (s[K_setup].tech?.poisonCounter) sealStrike(s, e, '蛊', 45)
      onDaoAspectDefendOrDodge(s)
      continue
    }
    const left = p[K_dashUntil] - s.tick
    const intercepting = distance(p, e) < distance(previous, e) - EPS || !touches(h, previous)
    if (h[K_shape] === 'line' && left > 0 && left <= 6 && !p[K_perfectSpent] && intercepting) {
      p[K_perfectSpent] = true
      s[K_tally].dodges++
      cue(s, '极闪', p, e, .45, 34)
      impact(s, e, '极闪', 45, 1)
      onDaoAspectDefendOrDodge(s)
      continue
    }
    takeHit(s, e, h.name, power)
  }
  if (!s.shots[K_length]) return
  const bulletSlow = ((s.starBuffs?.hongTimeUntil ?? 0) > s.tick || (s.starBuffs?.baiFrostUntil ?? 0) > s.tick) ? 0.22 : 1
  const baiShatter = (s.starBuffs?.baiFrostUntil ?? 0) > s.tick && s.guardians?.some((g) => g.alive && g.id === 'bai_ningbing' && g.guLevel >= 10)
  const margin = s.raid ? 0 : 1
  const hx = arenaHalfX(s) + margin, hy = arenaHalfY(s) + margin
  s.shots = s.shots[K_filter](shot => {
    const enemy = s[K_enemies].find(e => e.id === shot[K_source])
    if (!enemy?.hp || shot.until <= s.tick) return false
    if ((shot.frozenUntil??0)>s.tick) return true
    const from=!s.raid && s.setup.grandStage && s.guardians?.length ? point(shot) : undefined
    shot.x += shot.vx * bulletSlow; shot.y += shot.vy * bulletSlow
    if(from && crossProjectile(s,shot,from,enemy)) return false
    if((shot.frozenUntil??0)>s.tick) return true
    if (Math_abs(shot.x) > hx || Math_abs(shot.y) > hy) return false
    const d = distance(p, shot)
    if (s.raid?.starCore && d <= .72 && s.tick < p.dashUntil && !p.perfectSpent) {
      p.perfectSpent = true
      s.raid.starCore.charge += 14
      s.raid.grazes++
      onPlayerGraze(s, p)
      return false
    }
    if (d <= 0.72 && s.tick < p[K_dashUntil] && baiShatter) {
      onPlayerGraze(s, p)
      return false
    }
    if (d > .43) return true
    takeHit(s, enemy, '环刃血潮', shot[K_damage],'shot')
    return false
  })
}

/** Fixed-tick equivalents of classic GearBattle and StarBattle pulses.
 *  Count crossed boundaries, not floating wall time, so replay and retry agree. */
export function advanceSupport(s: ArenaState) {
  const { [K_stars]: stars, gear, sect, lawRules: laws } = s[K_setup], p = s[K_player]
  const every = (seconds: number | undefined) => !!seconds &&
    Math_floor(s.tick / (seconds * 120)) > Math_floor((s.tick - 1) / (seconds * 120))
  const shield = every(stars?.shieldInterval) ? stars?.shieldFraction : every(12) ? gear?.[K_shield] : 0
  if (shield) p[K_shield] = Math_max(p[K_shield], p[K_maxHp] * shield)
  if (every(stars?.shieldInterval) && shield) s[K_moments].add('star')
  if (every(stars?.freezeInterval)) {
    s[K_moments].add('star')
    s.frozenUntil = s.tick + 240
    record(s, '太阴', '太阴凝霜')
  }
  const { chief, natalSpirit } = s[K_setup]
  if (chief?.[K_style] === 'ward' && every(chief.interval)) {
    p.hp = Math_min(p[K_maxHp], p.hp + p[K_maxHp] * chief.force * .035)
    p[K_shield] = Math_max(p[K_shield], p[K_maxHp] * chief.force * .1)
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
    sealStrike(s, target, kind, percent, poise)
  }
  if (every(stars?.swordRainInterval)) pulse('破军剑雨', '去', 350 * (gear?.starPower ?? 1))
  if (gear?.poisonNest && every(3)) pulse('毒巢', '蛊', 80)
  if (gear?.puppet && every(3)) pulse('灵傀', '去', 135)
  if (gear?.thunderEcho && every(4)) pulse('回雷', '霆', 100)
  if (gear?.dashThunder && s.tick === p[K_dashUntil] - 17) pulse('踏雷', '霆', 90)
  if (chief && chief[K_style] !== 'ward' && every(chief.interval)) {
    if (chief[K_style] === V_thunder) pulse('弟子引雷', '霆', chief.force * 100)
    else pulse('弟子飞剑', '去', chief.force * 100)
  }
  if (natalSpirit && every(natalSpirit.interval)) {
    const ink = { 御剑: '去', 斩岳: '劈', 引雷: '霆', 千蛊: '蛊', 周天: '束' }[s[K_config].form]
    pulse(natalSpirit.name + '器灵', ink, natalSpirit.damageScale * 100, natalSpirit[K_poise])
  }
  if (sect > 0 && every(1.8) && (target ??= primary(s))?.hp) {
    const mandate = laws?.incenseCrit
    const enhanced = mandate && rhythm(s, 'incense', mandate.chance)
    pulse('护宗合击', '神', 180 * sect * (enhanced ? mandate[K_damage] : 1))
    if (enhanced) {
      s[K_witnesses].add('incense_mandate')
      pulse('香火天威', '霆', 100 * sect * mandate[K_thunder])
      pulse('星轨余波', '束', 100 * sect * mandate.laser)
    }
  }
}

/** Convert only excess healing. Track the temporary part of the combined
 * shield separately so that expiry cannot erase the mural or a ward pill. */
function returnBlood(s: ArenaState, loss: number, rank: number) {
  const p = s[K_player], f = s.flow
  const recovered = loss * (rank === 1 ? .055 : .085)
  const restored = Math_min(p[K_maxHp] - p.hp, recovered)
  const shield = Math_min(p[K_maxHp] * (rank === 1 ? .15 : .22) - f[K_shield], recovered - restored)
  if (restored <= 0 && shield <= 0) return
  if (restored > 0) p.hp = Math_min(p[K_maxHp], rounded(p.hp + restored))
  if (shield > 0) {
    f[K_shield] = rounded(f[K_shield] + shield)
    p[K_shield] = rounded(p[K_shield] + shield)
    f.shieldUntil = s.tick + 300
  }
  if (s.tick >= f.leechAt) {
    cue(s, '回元', p, p, .95, 43)
    f.leechAt = s.tick + 54
  }
}
