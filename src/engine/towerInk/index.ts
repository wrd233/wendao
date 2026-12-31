import { announceExam } from './examStage'
import { afterExamActions, beforeExamInput, closeExam, guideExam, requestExamResponse, currentExamResponse } from './examDirector'
export { currentExamResponse }
export type { ExamResponse, ExamHud, RedCircle } from './examStage'
import { advanceTactics, endTactics, tactics } from './tactics'
import { trackCasts } from './primitives'
export { configureCombat, type CombatPlan } from './tactics'
import { finishAttempt } from './observation'
import * as builtins from '../../data/natalCraft/builtinRules'
const { Math_abs, Math_max, Math_min, Math_round, Number_isFinite, Number_isSafeInteger, Object_hasOwn } = builtins
import * as fields from '../../data/natalCraft/compactKeys'
const { K_attack, K_carryCharge, K_carryMomentum, K_charge, K_charge12, K_config, K_dashUntil, K_domainId, K_effects, K_enemies, K_enemy, K_every, K_facing, K_floor, K_guard, K_guardUntil, K_hazards, K_includes, K_lastHit, K_lastMove, K_length, K_manual, K_maxHp, K_mechanisms, K_moments, K_momentum, K_nextDecision, K_orbit, K_pendingQ, K_perfectSpent, K_player, K_poisonBurst, K_radius, K_ready, K_setup, K_shield, K_stance, K_status, K_sword, K_tally, K_thunder, K_witnesses, V_boolean, V_guard, V_manual } = fields
import type { InkResult, InkSetup } from '../towerFusion'
import { chainMomentumAt, grandStageTimeLimitSec } from '../../data/grandTowerContract'
import { condensedAttack, stepChainTransition } from './chainPush'
import { stepArtifactCombat } from './artifactCombat'
import { deployIntrusion } from './demonIntrusion'
export { advanceChainStage, chainSnapshot, setChainMomentum, planChainAdvance, rollChainEncounter,
  settleChainClearPatch, cashOutChainPatch, type ChainRunSummary } from './chainPush'
export type { DemonIntrusionSpec, IntrusionOutcome } from './demonIntrusion'
import {driveRelics,newLanes} from './lifetime'
import { muster } from './encounters'
import { deployTide, gather, newFlow, waveCleared } from './tide'
import { stepSeals } from './seals'
import { advanceSupport, receive } from './exchange'
import { playForm } from './forms'
import { intent, moveEnemies, movePlayer, think } from './motion'
import { domainForecast, QUIET } from './phases'
import { castArt, executeQ, prepareQ } from './skills'
import { buildArenaObstacles, towerRole, spawnArenaGuardians, stepGuardiansAndField, triggerStarShift } from './guardians'
import { applyDaoOpening, computeDaoGoldBonus, initDaoAspect, stepDaoAspect } from './daoAspect'
import { deployEcologyEncounter, stepEcologyEnemies, tagLegacyEnemies } from './ecology'
import type { ArenaForm, ArenaInput, ArenaState, RecordedInput } from './types'

export type * from './types'
export { nextMove } from './forms'
export const ARENA_HZ = 120
export const ARENA_LIMIT = 120 * ARENA_HZ
const forms: Record<InkSetup['form'], ArenaForm> = {
  [K_sword]: '御剑', blade: '斩岳', [K_thunder]: '引雷', gu: '千蛊', star: '周天',
}

/** The same pure fight is used on the mountain, in an authorized retry, and to verify a terminal outcome.
 *  Time, storage, equipment, real consumptions and reward authority stay with the caller. */
export function createArena(setup: InkSetup): ArenaState {
  if (setup.grandStage || setup.demonIntrusion || setup.heartDemonGauge !== undefined)
    setup = { ...setup, ecologyV2: true, wideArena: true,
      ...(setup.demonIntrusion && { demonIntrusion: { ...setup.demonIntrusion } }) }
  const { [K_floor]: floor, [K_player]: player, [K_enemy]: enemy } = setup
  if (!Number_isSafeInteger(floor) || floor < 1 ||
    !Number_isSafeInteger(enemy[K_domainId]) || enemy[K_domainId] < 1 || enemy[K_domainId] > 14 ||
    !Object_hasOwn(forms, setup.form) || !['A', 'B'][K_includes](setup[K_stance])) throw new RangeError('此阵无从寻起')
  for (const n of [player.hp, player[K_attack], player.speed, enemy.hp, enemy[K_attack], enemy.speed]) {
    if (!Number_isFinite(n) || n <= 0) throw new RangeError('此阵真元有异')
  }
  // Preserve original DPS. At high speed condense the remaining strikes into a heavier hit,
  // instead of scheduling several indivisible move beats onto the same frame.
  const chainMomentum = chainMomentumAt(setup.chainStacks ?? 0)
  const { attack, frequency: baseFrequency } = condensedAttack(setup)
  const frequency = Math_round(baseFrequency * (1 + chainMomentum.atkSpdBonus))
  const flow = newFlow(setup)
  const carry = setup[K_mechanisms] && floor % 5 !== 1 ? setup[K_carryCharge] : undefined
  const openingStarCharge = setup.starSquad?.aura.openingCharge ?? 0
  const charge = setup.focus ? 100 : Math_min(100, (carry ?? 71) + openingStarCharge)
  const mode = setup.auto ? 'auto' : V_manual
  const startPlayer = { x: enemy.boss ? -1.6 : 0, y: 0 }
  const wide = !!setup.wideArena
  const auraShield = setup.starSquad?.aura.shieldBonus ?? 0
  const tower = !('bossId' in setup)
  const shielded = !tower || auraShield > 0 || setup.starSquad?.members.some(g => towerRole(g) === 'tank')
  const shield = wide && setup.ecologyV2 ? player.hp * ((shielded ? .25 : .10) + auraShield) : 0
  const blueMax = setup.grandStage ? shield : Math_round(shield)
  const guardians = setup.starSquad?.members.length ? spawnArenaGuardians(tower && setup.grandStage ? {
    ...setup.starSquad, members:setup.starSquad.members.map(m=>({...m,guLevel:0,apertureCount:0,engraveLevel:0})),
  } : setup.starSquad, startPlayer, tower) : undefined
  const obstacles = wide && (setup.starSquad || setup.ecologyV2) ? buildArenaObstacles(floor, enemy.boss) : undefined
  const eco = setup.ecologyV2 ? deployEcologyEncounter(setup) : null
  if (eco) flow.waves = eco.waves
  const enemies = eco ? eco.enemies : tagLegacyEnemies(setup, deployTide(setup, muster(setup)))
  const daoState = initDaoAspect(setup, startPlayer)
  const arena: ArenaState = {
    ...(setup.living?.[K_length] && {living:newLanes(setup.living)}),
    [K_setup]: setup, [K_config]: {
      [K_floor]: floor, form: forms[setup.form], [K_stance]: setup[K_stance] === 'A' ? '甲' : '乙',
      frequency, [K_attack]: attack, magicPower: attack * setup.ultimate,
    },
    [K_floor]: { domain: enemy[K_domainId] }, forecast: QUIET, tick: 0, stageStartTick: 0, chainMomentum, [K_status]: 'running', mode, hold: false,
    [K_player]: {
      ...startPlayer, [K_radius]: .28, hp: player.hp, [K_maxHp]: player.hp,
      [K_charge]: charge, [K_charge12]: charge * 12, [K_shield]: player[K_shield], shieldUntil: ARENA_LIMIT + 1,
      [K_dashUntil]: 0, [K_guardUntil]: 0, dashDir: { x: 1, y: 0 },
      [K_perfectSpent]: false, [K_lastMove]: 0, blows: 0, [K_facing]: { x: 1, y: 0 }, move: { x: 0, y: 0 },
      [K_ready]: { dash: 0, [K_guard]: 0, q: 0, art: 0 },
    },
    flow, [K_enemies]: enemies, [K_hazards]: [], [K_effects]: [], shots: [], log: [], inputs: [], cursor: 0,
    decisions: [], [K_nextDecision]: 1, rings: 0, relay: false, [K_pendingQ]: [], nextPart: 0,
    artHits: 0, manualBreaks: 0, bloodHealed: false, echo: 0, dragonUntil: 0, voidCrits: 0, thunderCount: 0,
    [K_witnesses]: new Set(), [K_moments]: new Set(), [K_poisonBurst]: false, guardUsed: false, revived: false, frozenUntil: 0, redDash: false,
    fractions: { crit: 0, dodge: 0, incense: 0, red: 0, nova: 0 },
    [K_tally]: {
      dodges: 0, counters: 0, interrupts: 0, casts: 0, breaks: 0, guards: 0, dashes: 0, q: 0,
      enraged: false, [K_manual]: false, [K_lastMove]: '', [K_lastHit]: '',
    },
    ...(guardians ? { guardians } : {}),
    ...(obstacles ? { obstacles } : {}),
    ...(daoState ? { daoState } : {}),
    zones: [],
    pickups: [],
    tethers: [],
    guardianBanners: [],
    guardianOrder: 'focus',
    starShiftReady: 0,
    enemyLinks: [],
    spriteEchoes: [],
    ...(eco ? { themeTitle: eco.themeTitle, themeSubtitle: eco.themeSubtitle } : {}),
    nextZoneId: 1000,
    blueShield: blueMax,
    blueShieldMax: blueMax,
    lastDamageTick: -999,
    breakInvulnUntil: 0,
    dashCharges: 2,
    dashRechargeTick: 0,
    hitstopTicks: 0,
    playerHistory: [],
  }
  if (setup.artifacts?.fullRage) for (const g of guardians ?? []) g.energy = 100
  deployIntrusion(arena)
  applyDaoOpening(arena)
  announceExam(arena)
  return arena
}

export function cleanArenaInput(input: ArenaInput): ArenaInput {
  switch (input.type) {
    case 'move': case 'point': case 'aim': {
      const { x, y } = input
      if (!Number_isFinite(x) || !Number_isFinite(y) || Math_max(Math_abs(x), Math_abs(y)) > 26) break
      return { type: input.type, x: x || 0, y: y || 0 }
    }
    case 'examRespond': {
      const {attemptID,waveID,phaseID,rootEventID,castUID,partUID,targetUID,windowId}=input
      if(Number.isSafeInteger(waveID) && waveID>=0 && (partUID===null||typeof partUID==='string') &&
        [attemptID,phaseID,rootEventID,castUID,targetUID,windowId].every(v=>typeof v==='string'&&v.length>0))
        return {type:'examRespond',attemptID,waveID,phaseID,rootEventID,castUID,partUID,targetUID,windowId}
      break
    }
    case 'mode': if (input.mode === 'auto' || input.mode === V_manual) return { type: 'mode', mode: input.mode }; break
    case 'hold': if (typeof input.hold === V_boolean) return { type: 'hold', hold: input.hold }; break
    case 'order': if (input.order === 'focus' || input.order === 'protect') return { type: 'order', order: input.order }; break
    case 'dash': case V_guard: case 'q': case 'art': case 'starShift': case 'switchForm': return { type: input.type }
  }
  throw new RangeError('出招无效')
}

function append(s: ArenaState, tick: number, input: ArenaInput) {
  if (!Number_isSafeInteger(tick) || tick <= 0 || tick > s.stageStartTick + ARENA_LIMIT ||
    s.inputs[K_length] >= 200000 || (s.inputs.at(-1)?.tick ?? 0) > tick) throw new RangeError('出招次序有误')
  s.inputs.push({ tick, input: cleanArenaInput(input) })
}

export function appendArenaTape(s: ArenaState, tape: readonly RecordedInput[]) {
  for (const { tick, input } of tape) append(s, tick, input)
}

export function queueInput(s: ArenaState, input: ArenaInput) {
  if (s[K_status] === 'running') append(s, s.tick + 1, input)
}

function advance(s: ArenaState) {
  const p = s[K_player]
  const openingLog=s.log[K_length]
  s.tick++
  if (!s.raid && !s.chainTransition && s.setup.enemy.boss && (s.setup.grandStage || s.setup.floor !== 5))
    s.forecast = domainForecast(s.floor.domain, s.tick - s.stageStartTick)
  if (s[K_orbit] && s[K_orbit].until <= s.tick) s[K_orbit] = undefined
  if (s[K_effects][K_length]) {
    let keep = 0
    for (const f of s[K_effects]) if (f.end > s.tick) s[K_effects][keep++] = f
    s[K_effects][K_length] = keep
  }
  if (s.flow[K_shield] && s.tick >= s.flow.shieldUntil) {
    p[K_shield] = Math_max(0, p[K_shield] - s.flow[K_shield])
    s.flow[K_shield] = 0
  }
  p[K_charge12] = Math_min(1200, p[K_charge12] + (1 + s.setup.player.cdr) * (1 + s.chainMomentum.chargeGainBonus))
  p[K_charge] = p[K_charge12] / 12
  p.hp = Math_min(p[K_maxHp], p.hp + s[K_setup][K_player].regen / ARENA_HZ)
  if(s.exam&&!s.chainTransition) beforeExamInput(s)
  let q = false, art = false
  while (s.inputs[s.cursor]?.tick === s.tick) {
    const { input } = s.inputs[s.cursor++]
    if(input.type==='examRespond') requestExamResponse(s,input)
    else intent(s, input)
    if (s.setup.grandStage && input.type==='order') tactics(s).orderTick=s.tick
    if (input.type === 'q') q = true
    if (input.type === 'art') art = true
    if (input.type === 'starShift') triggerStarShift(s)
    if (input.type === 'order') s.guardianOrder = input.order
    if (input.type === 'switchForm' && s.setup.altForm) {
      const alt = forms[s.setup.altForm]
      const main = forms[s.setup.form]
      s.config.form = s.config.form === main ? alt : main
      if (s.raid) {
        s.nextPart = 0
        s.beatOrigin = s.tick
        s.windup = s.sword = undefined
      }
      s.tally.manual = true
    }
  }
  if (s.chainTransition) {
    movePlayer(s)
    stepChainTransition(s)
    return
  }
  if (!s.raid && s.setup.grandStage && s.guardians?.length) advanceTactics(s)
  think(s)
  if(s.exam) guideExam(s)
  const previous = movePlayer(s)
  if (s.raid) s.raid.advanceEnemies(s)
  else if (s[K_setup].ecologyV2) stepEcologyEnemies(s)
  else moveEnemies(s)
  if(!s.raid && s.setup.grandStage && s.guardians?.length) trackCasts(s)
  if (q || s.mode === 'auto') prepareQ(s, q)
  playForm(s)
  executeQ(s)
  castArt(s, art)
  advanceSupport(s)
  stepArtifactCombat(s)
  if (s.setup.wideArena || s.setup.ecologyV2 || s.guardians?.length) stepGuardiansAndField(s)
  if (s.daoState) stepDaoAspect(s)
  if (s[K_setup][K_mechanisms]) stepSeals(s, previous)
  if(s.exam) afterExamActions(s)
  receive(s, previous)
  if (p.hp > 0 && s.flow.roots[K_length]) stepSeals(s, previous, true)
  // The player resolves before the locked strike; an owner who fell cannot deal a final ghost blow.
  if (s.raid) {
    gather(s, false)
    if (s.living) driveRelics(s, openingLog)
    return
  }
  const clear = waveCleared(s)
  if (s.flow.waves > 1 || s.setup.grandStage) gather(s, clear && !s.setup.grandStage)
  if (clear) s[K_status] = 'win'
  else if (p.hp <= 0) s[K_status] = 'lose'
  else if (s.tick - s.stageStartTick >= (s.setup.grandStage
    ? grandStageTimeLimitSec(s.setup.grandStage.slot) * ARENA_HZ : ARENA_LIMIT)) s[K_status] = 'timeout'
  if(s.living){
    driveRelics(s,openingLog)
    if(s[K_status]==='running' && s[K_enemies][K_every](e=>!e.hp)){
      if(s.flow.waves>1)gather(s,true)
      s[K_status]='win';driveRelics(s,s.log[K_length])
    }
  }
}

export function stepArena(s: ArenaState, ticks = 1) {
  if (!Number_isSafeInteger(ticks) || ticks < 0 || ticks > ARENA_LIMIT) throw new RangeError('时辰有误')
  for (let i = 0; i < ticks && s[K_status] === 'running'; i++) advance(s)
  if (s.status !== 'running') { if(s.exam) closeExam(s); finishAttempt(s); endTactics(s) }
  return s
}

type TowerResult = InkResult & { suppression?: NonNullable<InkSetup['barrier']>['suppression'] }

export function inkResult(s: ArenaState): TowerResult {
  if (s[K_status] === 'running' || s.cursor !== s.inputs[K_length]) throw new Error('胜负未分或出招已过终局')
  const carry = s[K_status] === 'win' && s.flow.waves > 1
  const { dodges, counters, interrupts, casts, breaks, enraged, [K_manual]: manual, [K_lastMove]: lastMove, [K_lastHit]: lastHit } = s[K_tally]
  return {
    ...(s.setup.barrier && { suppression: s.setup.barrier.suppression }),
    ...(s.intrusionOutcome && { intrusionOutcome: s.intrusionOutcome }),
    ...(s.demonBurstTick !== undefined && { demonBurstTick: s.demonBurstTick }),
    ...(s.treasureSlain && { treasureSlain: true }),
    won: s[K_status] === 'win', ticks: s.tick, hp: s[K_player].hp, enemyHp: s[K_enemies].reduce((n, e) => n + e.hp, 0),
    dodges, counters, interrupts, casts, breaks, enraged, [K_manual]: manual, [K_lastMove]: lastMove, [K_lastHit]: lastHit,
    reason: s[K_status] === 'win' ? 'won' : s[K_status] === 'lose' ? 'slain' : 'timeout',
    lawWitnesses: [...s[K_witnesses]], combatMoments: [...s[K_moments]], [K_poisonBurst]: s[K_poisonBurst], combo: s.artHits > 0,
    doubleBreak: s.manualBreaks === 3,
    ...(computeDaoGoldBonus(s) > 0 ? { daoGoldBonus: computeDaoGoldBonus(s) } : {}),
    ...(s[K_setup][K_mechanisms] ? {
      [K_carryMomentum]: carry ? s.flow[K_momentum] : 0, [K_carryCharge]: carry ? s[K_player][K_charge] : 0,
    } : {}),
    tape: s.inputs.map(({tick, input}) => ({ tick, input: { ...input } })),
  }
}

// Optional read-only observer after the complete replay passes inkResult's terminal/tape checks.
// A caller-created simulation is not itself authority to grant anything; the Store compares its own ticket.
export function runInkDuel(setup: InkSetup, tape: readonly RecordedInput[] = [], observe?: (s:ArenaState)=>void): TowerResult {
  const s = createArena(setup)
  appendArenaTape(s, tape)
  const result=inkResult(stepArena(s, ARENA_LIMIT))
  observe?.(s)
  return result
}
