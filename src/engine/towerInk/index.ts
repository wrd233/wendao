import type { InkResult, InkSetup } from '../towerFusion'
import { muster } from './encounters'
import { deployTide, gather, newFlow, waveCleared } from './tide'
import { stepSeals } from './seals'
import { advanceSupport, receive } from './exchange'
import { playForm } from './forms'
import { intent, moveEnemies, movePlayer, think } from './motion'
import { domainForecast, QUIET } from './phases'
import { castArt, executeQ, prepareQ } from './skills'
import type { ArenaForm, ArenaInput, ArenaState, RecordedInput } from './types'

export type * from './types'
export { nextMove } from './forms'
export const ARENA_HZ = 120
export const ARENA_LIMIT = 120 * ARENA_HZ
const forms: Record<InkSetup['form'], ArenaForm> = {
  sword: '御剑', blade: '斩岳', thunder: '引雷', gu: '千蛊', star: '周天',
}

/** The same pure fight is used on the mountain, in an authorized retry, and to verify a terminal outcome.
 *  Time, storage, equipment, real consumptions and reward authority stay with the caller. */
export function createArena(setup: InkSetup): ArenaState {
  const { floor, player, enemy } = setup
  if (!Number.isSafeInteger(floor) || floor < 1 ||
    !Number.isSafeInteger(enemy.domainId) || enemy.domainId < 1 || enemy.domainId > 14 ||
    !Object.hasOwn(forms, setup.form) || !['A', 'B'].includes(setup.stance)) throw new RangeError('此阵无从寻起')
  for (const n of [player.hp, player.attack, player.speed, enemy.hp, enemy.attack, enemy.speed]) {
    if (!Number.isFinite(n) || n <= 0) throw new RangeError('此阵真元有异')
  }
  // Preserve original DPS. At high speed condense the remaining strikes into a heavier hit,
  // instead of scheduling several indivisible move beats onto the same frame.
  const frequency = Math.max(60, Math.min(200, Math.round(100 * player.speed)))
  const attack = player.attack * player.speed * 100 / frequency
  const flow = newFlow(setup)
  const carry = setup.mechanisms && floor % 5 !== 1 ? setup.carryCharge : undefined
  const charge = setup.focus ? 100 : (carry ?? 71)
  const mode = setup.auto ? 'auto' : 'manual'
  return {
    setup, config: {
      floor, form: forms[setup.form], stance: setup.stance === 'A' ? '甲' : '乙',
      frequency, attack, magicPower: attack * setup.ultimate,
    },
    floor: { domain: enemy.domainId }, forecast: QUIET, tick: 0, status: 'running', mode, hold: false,
    player: {
      x: enemy.boss ? -1.6 : 0, y: 0, radius: .28, hp: player.hp, maxHp: player.hp,
      charge, charge12: charge * 12, shield: player.shield, shieldUntil: ARENA_LIMIT + 1,
      dashUntil: 0, guardUntil: 0, dashDir: { x: 1, y: 0 },
      perfectSpent: false, lastMove: 0, blows: 0, facing: { x: 1, y: 0 }, move: { x: 0, y: 0 },
      ready: { dash: 0, guard: 0, q: 0, art: 0 },
    },
    flow, enemies: deployTide(setup, muster(setup)), hazards: [], effects: [], shots: [], log: [], inputs: [], cursor: 0,
    decisions: [], nextDecision: 1, rings: 0, relay: false, pendingQ: [], nextPart: 0,
    artHits: 0, manualBreaks: 0, bloodHealed: false, echo: 0, dragonUntil: 0, voidCrits: 0, thunderCount: 0,
    witnesses: new Set(), moments: new Set(), poisonBurst: false, guardUsed: false, revived: false, frozenUntil: 0, redDash: false,
    fractions: { crit: 0, dodge: 0, incense: 0, red: 0, nova: 0 },
    tally: {
      dodges: 0, counters: 0, interrupts: 0, casts: 0, breaks: 0, guards: 0, dashes: 0, q: 0,
      enraged: false, manual: false, lastMove: '', lastHit: '',
    },
  }
}

function clean(input: ArenaInput): ArenaInput {
  switch (input.type) {
    case 'move': case 'point': case 'aim': {
      const { x, y } = input
      if (!Number.isFinite(x) || !Number.isFinite(y) || Math.max(Math.abs(x), Math.abs(y)) > 20) break
      return { type: input.type, x: x || 0, y: y || 0 }
    }
    case 'mode': if (input.mode === 'auto' || input.mode === 'manual') return { type: 'mode', mode: input.mode }; break
    case 'hold': if (typeof input.hold === 'boolean') return { type: 'hold', hold: input.hold }; break
    case 'dash': case 'guard': case 'q': case 'art': return { type: input.type }
  }
  throw new RangeError('出招无效')
}

function append(s: ArenaState, tick: number, input: ArenaInput) {
  if (!Number.isSafeInteger(tick) || tick <= 0 || tick > ARENA_LIMIT ||
    s.inputs.length >= 200000 || (s.inputs.at(-1)?.tick ?? 0) > tick) throw new RangeError('出招次序有误')
  s.inputs.push({ tick, input: clean(input) })
}

export function queueInput(s: ArenaState, input: ArenaInput) {
  if (s.status === 'running') append(s, s.tick + 1, input)
}

function advance(s: ArenaState) {
  const p = s.player
  s.tick++
  if (s.setup.enemy.boss && s.setup.floor !== 5) s.forecast = domainForecast(s.floor.domain, s.tick)
  if (s.orbit && s.orbit.until <= s.tick) s.orbit = undefined
  if (s.effects.length) {
    let keep = 0
    for (const f of s.effects) if (f.end > s.tick) s.effects[keep++] = f
    s.effects.length = keep
  }
  if (s.flow.shield && s.tick >= s.flow.shieldUntil) {
    p.shield = Math.max(0, p.shield - s.flow.shield)
    s.flow.shield = 0
  }
  p.charge12 = Math.min(1200, p.charge12 + 1 + s.setup.player.cdr)
  p.charge = p.charge12 / 12
  p.hp = Math.min(p.maxHp, p.hp + s.setup.player.regen / ARENA_HZ)
  let q = false, art = false
  while (s.inputs[s.cursor]?.tick === s.tick) {
    const { input } = s.inputs[s.cursor++]
    intent(s, input)
    if (input.type === 'q') q = true
    if (input.type === 'art') art = true
  }
  think(s)
  const previous = movePlayer(s)
  moveEnemies(s)
  if (q || s.mode === 'auto') prepareQ(s, q)
  playForm(s)
  executeQ(s)
  castArt(s, art)
  advanceSupport(s)
  if (s.setup.mechanisms) stepSeals(s, previous)
  receive(s, previous)
  if (p.hp > 0 && s.flow.roots.length) stepSeals(s, previous, true)
  // The player resolves before the locked strike; an owner who fell cannot deal a final ghost blow.
  const clear = waveCleared(s)
  if (s.flow.waves > 1) gather(s, clear)
  if (clear) s.status = 'win'
  else if (p.hp <= 0) s.status = 'lose'
  else if (s.tick >= ARENA_LIMIT) s.status = 'timeout'
}

export function stepArena(s: ArenaState, ticks = 1) {
  if (!Number.isSafeInteger(ticks) || ticks < 0 || ticks > ARENA_LIMIT) throw new RangeError('时辰有误')
  for (let i = 0; i < ticks && s.status === 'running'; i++) advance(s)
  return s
}

export function inkResult(s: ArenaState): InkResult {
  if (s.status === 'running' || s.cursor !== s.inputs.length) throw new Error('胜负未分或出招已过终局')
  const carry = s.status === 'win' && s.flow.waves > 1
  const { dodges, counters, interrupts, casts, breaks, enraged, manual, lastMove, lastHit } = s.tally
  return {
    won: s.status === 'win', ticks: s.tick, hp: s.player.hp, enemyHp: s.enemies.reduce((n, e) => n + e.hp, 0),
    dodges, counters, interrupts, casts, breaks, enraged, manual, lastMove, lastHit,
    reason: s.status === 'win' ? 'won' : s.status === 'lose' ? 'slain' : 'timeout',
    lawWitnesses: [...s.witnesses], combatMoments: [...s.moments], poisonBurst: s.poisonBurst, combo: s.artHits > 0,
    doubleBreak: s.manualBreaks === 3,
    ...(s.setup.mechanisms ? {
      carryMomentum: carry ? s.flow.momentum : 0, carryCharge: carry ? s.player.charge : 0,
    } : {}),
    tape: s.inputs.map(({tick, input}) => ({ tick, input: { ...input } })),
  }
}

export function runInkDuel(setup: InkSetup, tape: readonly RecordedInput[] = []): InkResult {
  const s = createArena(setup)
  for (const { tick, input } of tape) append(s, tick, input)
  return inkResult(stepArena(s, ARENA_LIMIT))
}
