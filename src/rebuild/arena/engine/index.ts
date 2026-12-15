import { towerFloor, towerForecast } from '../../../game/content/atlas.ts'
import { receive } from './exchange.ts'
import { playForm } from './forms.ts'
import { intent, moveEnemies, movePlayer, think } from './motion.ts'
import { castArt, executeQ, prepareQ } from './skills.ts'
import type { ArenaConfig, ArenaInput, ArenaReplay, ArenaState, RecordedInput } from './types.ts'

export type * from './types.ts'
export { nextMove } from './forms.ts'
export const ARENA_HZ = 120
export const ARENA_LIMIT = 120 * ARENA_HZ

function integer(n: number, min: number, max: number) {
  if (!Number.isSafeInteger(n) || n < min || n > max) throw new RangeError('战场整数超出范围')
  return n
}

function oneOf<T extends string>(value: T, list: readonly string[]): T {
  if (!list.includes(value)) throw new RangeError('不识战局选项')
  return value
}

/** Trials and verified runs share this simulation. Neither owns a store. */
export function createArena(options: ArenaConfig): ArenaState {
  const floor = towerFloor(options.floor)
  if (options.tactics !== undefined && typeof options.tactics !== 'boolean') throw new RangeError('战技权限无效')
  const config = Object.freeze({
    floor: floor.floor,
    form: oneOf(options.form, ['御剑', '斩岳', '引雷', '千蛊', '周天']),
    stance: oneOf(options.stance, ['甲', '乙']),
    mode: oneOf(options.mode ?? 'auto', ['auto', 'manual']),
    art: oneOf(options.art ?? 'attack', ['attack', 'shield']),
    attack: integer(options.attack ?? floor.pressure, 1, 10000000),
    body: integer(options.body ?? floor.pressure, 1, 10000000),
    magicPower: integer(options.magicPower ?? floor.pressure, 1, 10000000),
    frequency: integer(options.frequency ?? 100, 50, 200),
    ...(options.tactics === false ? { tactics: false } : {}),
  })
  const hp = config.body * 10
  return {
    config, floor, forecast: towerForecast(config.floor, 0), tick: 0, status: 'running',
    mode: config.mode, art: config.art, hold: 'none',
    player: {
      x: 0, y: 0, radius: .28, hp, maxHp: hp, charge: 71, charge12: 71 * 12,
      shield: 0, shieldUntil: 0, dashUntil: 0, guardUntil: 0, dashDir: { x: 1, y: 0 },
      perfectSpent: false, lastMove: 0, blows: 0, facing: { x: 1, y: 0 }, move: { x: 0, y: 0 },
      ready: { dash: 0, guard: 0, q: 0, art: 0 },
    },
    enemies: floor.enemies.map(e => ({
      id: e.id, role: e.role, name: e.name, x: e.x, y: e.y, spawnTick: e.spawnTick,
      radius: e.role === '王' ? .58 : .30,
      hp: e.hp4 / 10000, maxHp: e.hp4 / 10000, poise: floor.poise10 / 10, maxPoise: floor.poise10 / 10,
      openUntil: 0, venomUntil: 0, markUntil: 0,
    })),
    hazards: [], effects: [], log: [], inputs: [], cursor: 0, decisions: [], nextDecision: 1,
    rings: 0, relay: false, pendingQ: [], nextPart: 0,
  }
}

function clean(input: ArenaInput): ArenaInput {
  switch (input.type) {
    case 'move': case 'point': case 'aim': {
      const { x, y } = input
      if (!Number.isFinite(x) || !Number.isFinite(y) || Math.max(Math.abs(x), Math.abs(y)) > 1000000) {
        throw new RangeError('指向无效')
      }
      return { type: input.type, x: x || 0, y: y || 0 }
    }
    case 'mode': return { type: 'mode', mode: oneOf(input.mode, ['auto', 'manual']) }
    case 'artMode': return { type: 'artMode', art: oneOf(input.art, ['attack', 'shield']) }
    case 'hold': return { type: 'hold', until: oneOf(input.until, ['none', 'manual', 'ice', 'open']) }
    case 'dash': case 'guard': case 'q': case 'art': return { type: input.type }
    default: throw new RangeError('录像含未知指令')
  }
}

function append(s: ArenaState, tick: number, input: ArenaInput) {
  if (s.inputs.length >= 200000 || (s.inputs.at(-1)?.tick ?? 0) > tick) throw new RangeError('录像过长或乱序')
  if (s.config.tactics === false && input.type === 'q') throw new RangeError('未获准使用战技')
  s.inputs.push(Object.freeze({ tick, input: Object.freeze(clean(input)) }))
}

/** UI events between frames keep their insertion order and only affect the next logical tick. */
export function queueInput(s: ArenaState, input: ArenaInput) {
  if (s.status === 'running') append(s, s.tick + 1, input)
}

function advance(s: ArenaState) {
  const p = s.player
  s.tick++
  s.forecast = towerForecast(s.config.floor, s.tick)
  if (s.orbit && s.orbit.until <= s.tick) s.orbit = undefined
  if (s.effects.length) s.effects = s.effects.filter(f => f.end > s.tick)
  if (p.shieldUntil <= s.tick) p.shield = 0
  p.charge12 = Math.min(1200, p.charge12 + 1)
  p.charge = p.charge12 / 12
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
  if (q || s.mode === 'auto') prepareQ(s)
  playForm(s)
  executeQ(s)
  castArt(s, art)
  receive(s, previous)
  // Count unspawned members as uncleared. This also prevents a free late-entry victory.
  if (s.enemies.every(e => e.hp === 0)) s.status = 'win'
  else if (!p.hp) s.status = 'lose'
  else if (s.tick >= ARENA_LIMIT) s.status = 'timeout'
}

/** Only this function drives simulation time. Rendering, pauses, speed and sound have no authority here. */
export function stepArena(s: ArenaState, ticks = 1) {
  integer(ticks, 0, ARENA_LIMIT)
  for (let i = 0; i < ticks && s.status === 'running'; i++) advance(s)
  return s
}

const copy = ({ tick, input }: RecordedInput): RecordedInput => ({ tick, input: { ...input } })

export function exportReplay(s: ArenaState): ArenaReplay {
  return { version: 1, config: { ...s.config }, tick: s.tick, inputs: s.inputs.filter(v => v.tick <= s.tick + 1).map(copy) }
}

export function createReplay(tape: ArenaReplay) {
  if (tape.version !== 1 || !Array.isArray(tape.inputs) || tape.inputs.length > 200000) throw new RangeError('录像格式错误')
  integer(tape.tick, 0, ARENA_LIMIT)
  const s = createArena(tape.config)
  for (const frame of tape.inputs) append(s, integer(frame.tick, 1, Math.min(ARENA_LIMIT, tape.tick + 1)), frame.input)
  return s
}

export function replayArena(tape: ArenaReplay) {
  const s = stepArena(createReplay(tape), tape.tick)
  if (s.tick !== tape.tick || (s.status !== 'running' && s.cursor < s.inputs.length)) throw new RangeError('录像越过战斗结束刻')
  return s
}

/** Snapshot for comparison or download. Never re-ingested as authoritative effects. */
export function arenaResult(s: ArenaState) {
  const { hp, charge, shield, x, y } = s.player
  return {
    tick: s.tick, status: s.status, hp, charge, shield, x, y,
    enemies: s.enemies.map(({ id, hp, poise, openUntil, x, y }) => ({ id, hp, poise, openUntil, x, y })),
    log: s.log.map(hit => ({ ...hit })),
  }
}

/** Results are claimed outputs only. Rebuild the expected config and compare
 * arenaResult(replayArena(packet.replay)) before committing any world effect. */
export type ArenaPacket = { replay: ArenaReplay; result: ReturnType<typeof arenaResult> }
