import { announceExam } from './examStage'
import type { GameState } from '../../types/game'
import { hashFurnace } from '../natalCraft/growth/furnaceKey'
import { createIdleChestBank } from '../idleChestEngine'
import { cashOutDemonPoolPatch, grandLootBox, readDemonPool, rollStageDemonEncounter,
  settleDemonStageClearPatch, type DemonClear } from '../heartDemonEngine'
import { HEART_DEMON_LIMITS, CHAIN_MOMENTUM_LIMITS as limits, chainMomentumAt, toGrandStageRef } from '../../data/grandTowerContract'
import type { InkSetup } from '../towerFusion'
import { artifactCombatModifiers, planOldDomainSpeedSkip } from './artifactCombat'
import { deployIntrusion, type DemonIntrusionSpec, type IntrusionOutcome } from './demonIntrusion'
import { gatherDaoGold } from './daoAspect'
import { deployEcologyEncounter, tagLegacyEnemies } from './ecology'
import { muster } from './encounters'
import { nextMove } from './forms'
import { boundedFor, distance, point } from './geometry'
import { buildArenaObstacles, gatherStarOrbs } from './guardians'
import { newLanes } from './lifetime'
import { BATTLE_HZ } from './moves'
import { QUIET } from './phases'
import { deployTide, gather, newFlow } from './tide'
import type { ArenaState } from './types'

export const TRANSITION_TICKS = Math.round(limits.transitionSec * BATTLE_HZ)
export interface ChainTransition {
  fromStage: number
  toStage: number
  skippedStages?: number[]
  remainingTicks: number
  stampLabel: string
}
export interface ChainRunSummary {
  startStage: number
  lastCleared: number
  clears: number
  bosses: number
  kills: number
  picked: number
  elapsedTicks: number
  intrusions: { stage: number; outcome: IntrusionOutcome }[]
}

export function chainSnapshot(s: ArenaState) {
  const run = s.chainRun ?? { startStage: s.setup.floor, lastCleared: 0, clears: 0, bosses: 0,
    kills: 0, picked: 0, elapsedTicks: 0, intrusions: [] }
  const summary = { ...run, elapsedTicks: s.tick, intrusions: run.intrusions.map(x => ({ ...x })) }
  if (!s.chainTransition) {
    summary.kills += s.enemies.filter(e => !e.hp && !e.escaped).length
    summary.picked += s.flow.picked
    if (s.intrusionOutcome) summary.intrusions.push({ stage: s.setup.floor, outcome: s.intrusionOutcome })
    if (s.status === 'win') {
      summary.lastCleared = s.setup.floor
      summary.clears++
      if (s.setup.enemy.boss) summary.bosses++
    }
  }
  return { summary, stage: s.setup.floor, hp: s.player.hp, maxHp: s.player.maxHp,
    momentum: { ...s.chainMomentum }, transition: s.chainTransition && { ...s.chainTransition },
    canWithdraw: s.status === 'running' || s.status === 'win' }
}

export function condensedAttack(setup: InkSetup) {
  const { speed, attack } = setup.player
  const frequency = Math.max(60, Math.min(200, Math.round(100 * speed)))
  return { frequency, attack: attack * speed * 100 / frequency }
}

export function setChainMomentum(s: ArenaState, stacks: number) {
  const due = nextMove(s).at
  const previous = s.config.frequency
  s.chainMomentum = chainMomentumAt(stacks)
  s.config.frequency = Math.round(condensedAttack(s.setup).frequency * (1 + s.chainMomentum.atkSpdBonus))
  const remaining = Math.max(1, Math.round((due - s.tick) * previous / s.config.frequency))
  s.beatOrigin = (s.beatOrigin ?? 0) + s.tick + remaining - nextMove(s).at
  if (s.windup) s.windup.at = s.tick + remaining
}

export function planChainAdvance(s: ArenaState, state: GameState) {
  if (s.status !== 'win' || s.chainTransition) throw new RangeError('此关尚未打通')
  return planOldDomainSpeedSkip(state, s.setup.floor, (s.tick - s.stageStartTick) / BATTLE_HZ)
}

export function advanceChainStage(s: ArenaState, nextSetup: InkSetup,
  options: { state?: GameState; isBossClear?: boolean; intrusion?: DemonIntrusionSpec | null } = {}) {
  const skip = options.state && nextSetup.floor > s.setup.floor + 1 ? planChainAdvance(s, options.state) : undefined
  if (s.status !== 'win' || s.chainTransition || nextSetup.floor !== (skip?.nextStage ?? s.setup.floor + 1))
    throw new RangeError('只能从已通关的战场续闯下一关')
  const boss = options.isBossClear ?? (s.setup.floor % 5 === 0)
  const p = s.player
  s.chainRun = chainSnapshot(s).summary
  const fromStage = s.setup.floor
  const event = options.intrusion === undefined ? nextSetup.demonIntrusion : options.intrusion
  const next = { ...nextSetup, demonIntrusion: event && { ...event },
    ...((nextSetup.grandStage || event) && { ecologyV2: true, wideArena: true }) }
  const due = nextMove(s).at
  const prior = s.config.frequency
  const sameForm = s.setup.form === next.form && s.setup.stance === next.stance
  s.setup = next
  s.config.floor = next.floor
  const base = condensedAttack(next)
  s.config.attack = base.attack
  s.config.magicPower = base.attack * next.ultimate
  s.chainMomentum = chainMomentumAt(s.chainMomentum.stacks + 1)
  s.config.frequency = Math.round(base.frequency * (1 + s.chainMomentum.atkSpdBonus))
  s.stageStartTick = s.tick + TRANSITION_TICKS
  if (sameForm) {
    const left = Math.max(1, Math.round((due - s.tick) * prior / s.config.frequency))
    s.beatOrigin = (s.beatOrigin ?? 0) + s.stageStartTick + left - nextMove(s).at
  } else {
    s.config.form = ({ sword: '御剑', blade: '斩岳', thunder: '引雷', gu: '千蛊', star: '周天' } as const)[next.form]
    s.config.stance = next.stance === 'A' ? '甲' : '乙'
    s.nextPart = 0
    s.beatOrigin = s.stageStartTick
  }
  p.maxHp = next.player.hp
  p.hp = Math.min(p.maxHp, p.hp + p.maxHp * (boss ? limits.bossClearHealRatio : limits.normalClearHealRatio))
  if (skip) {
    s.chainRun.clears += skip.skippedStages.length
    s.chainRun.lastCleared = next.floor - 1
  }
  s.chainTransition = { fromStage, ...(skip && { skippedStages: skip.skippedStages }), toStage: next.floor, remainingTicks: TRANSITION_TICKS,
    stampLabel: toGrandStageRef(fromStage).label + ' · 破' }
  s.status = 'running'
  s.hazards = []
  s.shots = []
  s.pendingQ = []
  s.windup = s.orbit = undefined
  if (!sameForm) s.sword = undefined
  s.living = next.living && newLanes(next.living)
  s.enemyLinks = []
  s.spriteEchoes = []
  s.echo = 0
  s.relay = false
  s.forecast = QUIET
  s.tally.enraged = false
  s.intrusionOutcome = s.demonBurstTick = s.treasureSlain = undefined
  s.demonTier = s.demonAffix = undefined
  if (s.mode === 'auto') p.destination = undefined
  return s
}

export function stepChainTransition(s: ArenaState) {
  const transition = s.chainTransition!
  const count = s.flow.picked
  gather(s, transition.remainingTicks === 1)
  s.chainRun!.picked += s.flow.picked - count
  for (const orb of s.pickups ?? []) {
    orb.x += (s.player.x - orb.x) / transition.remainingTicks
    orb.y += (s.player.y - orb.y) / transition.remainingTicks
    orb.until = Math.max(orb.until, s.stageStartTick + 1)
  }
  gatherStarOrbs(s)
  gatherDaoGold(s)
  if (--transition.remainingTicks) return
  const setup = s.setup
  const eco = setup.ecologyV2 || setup.grandStage || setup.demonIntrusion ? deployEcologyEncounter(setup) : null
  s.floor.domain = setup.enemy.domainId
  const { shield, shieldUntil } = s.flow
  s.flow = { ...newFlow(setup), shield, shieldUntil }
  if (eco) s.flow.waves = eco.waves
  s.enemies = eco?.enemies ?? tagLegacyEnemies(setup, deployTide(setup, muster(setup)))
  s.themeTitle = eco?.themeTitle
  s.themeSubtitle = eco?.themeSubtitle
  s.obstacles = setup.wideArena ? buildArenaObstacles(setup.floor, setup.enemy.boss) : undefined
  deployIntrusion(s)
  for (const e of s.enemies) {
    const delay = e.spawnTick
    const shift = s.tick - (setup.grandStage ? 0 : delay)
    e.spawnTick += shift
    e.nextCast += shift
    if (e.abilityCd) e.abilityCd += shift
    // Keep formation spacing. At an edge, project unsafe portals towards the open half.
    const candidate = boundedFor(s, { x: e.x + s.player.x, y: e.y + s.player.y })
    const crowded = s.enemies.some(other => other !== e && other.spawnTick === e.spawnTick &&
      distance(candidate, other) < e.radius + other.radius)
    if (!crowded && distance(candidate, s.player) >= 4) Object.assign(e, candidate)
    else {
      const angle = Math.atan2(-s.player.y, -s.player.x) + (e.id / s.enemies.length - .5) * 2
      Object.assign(e, boundedFor(s, { x: s.player.x + 6 * Math.cos(angle), y: s.player.y + 6 * Math.sin(angle) }))
    }
    if (e.spawnTick > s.tick) continue
    s.effects.push({ kind: '墨涡', start: s.tick, end: s.tick + 36, from: point(e), to: point(e),
      radius: e.radius + .55, q: false, windup: false })
  }
  s.nextDecision = s.tick + 1
  s.chainTransition = undefined
  announceExam(s)
}

// Round 2 entry points. The original ledger still owns eligibility, replay, cooldowns
// and the rolling six-minute ceiling. No combat frame can pay an award.
export function rollChainEncounter(s: GameState, stage: number, pressure: number, seed: number) {
  const base = rollStageDemonEncounter(s, stage, pressure, seed)
  if (!s.reincarnationArtifacts?.owned.demon_blood_gourd || !base.qualified || base.intrusion ||
      base.tier.id === 'clear' || readDemonPool(s).encounter?.stage === stage) return base
  const rate = stage % 5 === 4 ? base.tier.anomalyIntrusionRate : base.tier.baseIntrusionRate
  const extra = rate * (base.tier.id === 'calamity' ? .8 : 1)
  if (hashFurnace(seed, stage, 'gourd') / 2 ** 32 >= extra / (1 - rate)) return base
  // Select a single replayable native ticket. Never resample a locked encounter,
  // promote a pouch, or increase avatar probability.
  for (let i = 1; i <= 96; i++) {
    const event = rollStageDemonEncounter(s, stage, pressure, hashFurnace(seed, i, 'gourd-ticket'))
    if (event.intrusion === 'crimson_goblin' || event.intrusion === 'corrupted_general') return event
  }
  return base
}

export function settleChainClearPatch(s: GameState, clear: DemonClear): Partial<GameState> {
  if (!s.reincarnationArtifacts?.owned.demon_blood_gourd) return settleDemonStageClearPatch(s, clear)
  const pool = readDemonPool(s)
  const saved = pool.encounter?.stage === clear.stage ? pool.encounter : clear.encounter
  // Reconstruct the ledger's ticket. Never use a caller's claimed drop, pressure
  // share or stone rate to price the bonus.
  const ticket = rollStageDemonEncounter(saved ? { ...s, heartDemonGauge: saved.gauge } : s, clear.stage,
    saved?.pressureZ ?? clear.predictedPressureZ ?? 0, saved?.seed ?? clear.seed ?? 0)
  if (!ticket.qualified || !ticket.q || ticket.tier.id === 'clear') return settleDemonStageClearPatch(s, clear)
  const m = artifactCombatModifiers(s)
  const killed = clear.intrusionKilled === false ? null : ticket.intrusion
  const avatar = killed === 'demon_avatar'
  // The native lock multiplies a carried stake by 1.25, but a full-gauge
  // avatar's new stake is locked at face value. Preserve the rolling cap.
  const extra = m.poolBonus * ticket.q * (killed === 'corrupted_general' ? 9 : 1) /
    (avatar && ticket.gauge === 100 ? HEART_DEMON_LIMITS.slayBonusMult : 1)
  pool.unlockedMinutes = (pool.unlockedMinutes ?? pool.unlockedStones / ticket.rate) + extra
  pool.unlockedStones += extra * ticket.rate
  const patch = settleDemonStageClearPatch({ ...s, heartDemonPool: pool }, clear)
  if (patch.heartDemonPool && avatar && ticket.q >= HEART_DEMON_LIMITS.minPressureForCash && m.avatarReward && s.worldBoss) {
    patch.worldBoss = { ...s.worldBoss, crystals: s.worldBoss.crystals + 1 }
    const bank = s.idleChestBank ?? createIdleChestBank()
    const seq = bank.nextUnitSeq
    const box = grandLootBox(s, 'idle_fortune_box', clear.stage, 'idle-' + seq)
    patch.idleChestBank = { ...bank, nextUnitSeq: seq + 1,
      sealedUnits: [...bank.sealedUnits, { seq, crit: 'box', baseStones: 0, box }] }
  }
  return patch
}

export function cashOutChainPatch(s: GameState, reason: Parameters<typeof cashOutDemonPoolPatch>[1]) {
  if (reason !== 'defeat' || !s.reincarnationArtifacts?.owned.demon_blood_gourd) return cashOutDemonPoolPatch(s, reason)
  const pool = readDemonPool(s)
  // Adjust both units before the native half-share and rolling cap, never the final wallet.
  const factor = (1 - artifactCombatModifiers(s).loss) / .5
  pool.unlockedStones *= factor
  if (pool.unlockedMinutes !== undefined) pool.unlockedMinutes *= factor
  return cashOutDemonPoolPatch({ ...s, heartDemonPool: pool }, reason)
}
