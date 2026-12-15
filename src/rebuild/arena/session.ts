import {
  arenaResult, createArena, createReplay, exportReplay, nextMove, queueInput, stepArena,
  type ArenaConfig, type ArenaForm, type ArenaInput, type ArenaState,
} from './engine'
import { ArenaClock, FrameTrace } from './clock'

export const FORMS: ArenaForm[] = ['御剑', '斩岳', '引雷', '千蛊', '周天']
export const START: ArenaConfig = { floor: 1, form: '御剑', stance: '甲' }
export type StageState = 'paused' | 'playing' | 'replay' | 'ended'

/** UI-only projections for the next tick. A paused choice shows its intent
 * immediately without mutating an already-resolved combat tick. */
function intentOf(s: ArenaState) {
  let { mode, art, hold } = s
  for (let i = s.cursor; i < s.inputs.length && s.inputs[i].tick === s.tick + 1; i++) {
    const input = s.inputs[i].input
    if (input.type === 'mode') mode = input.mode
    if (input.type === 'artMode') art = input.art
    if (input.type === 'hold') hold = input.until
  }
  return { mode, art, hold }
}

/** One component, one clock, one simulation. No global key store or save slot. */
export class ArenaSession {
  board: ArenaState
  trace = new FrameTrace()
  playing = false
  rate: 1 | .5 = 1
  private clock = new ArenaClock()
  private target?: number
  private setup: ArenaConfig

  constructor(options: ArenaConfig = START) {
    this.setup = { ...options }
    this.board = createArena(options)
  }

  get state(): StageState {
    return this.board.status !== 'running' ? 'ended' : !this.playing ? 'paused' : this.reviewing ? 'replay' : 'playing'
  }

  get reviewing() { return this.target !== undefined }

  reset(patch: Partial<ArenaConfig> = {}) {
    this.setup = { ...this.setup, ...patch }
    this.board = createArena(this.setup)
    this.trace = new FrameTrace()
    this.clock = new ArenaClock()
    this.playing = false
    this.target = undefined
  }

  input(command: ArenaInput) {
    if (!this.reviewing) queueInput(this.board, command)
  }

  pause() {
    this.playing = false
    this.clock.freeze()
    this.trace.breakInterval()
  }

  toggle() {
    if (this.playing) this.pause()
    else {
      if (this.board.status !== 'running') this.reset()
      this.playing = true
    }
  }

  replay() {
    if (this.reviewing || !this.board.tick) return
    const tape = exportReplay(this.board)
    this.board = createReplay(tape)
    this.target = tape.tick
    this.clock = new ArenaClock()
    this.trace = new FrameTrace()
    this.playing = true
  }

  frame(time: number) {
    if (!this.playing) return false
    const { ticks, draw } = this.clock.sample(time, this.rate)
    const count = this.target === undefined ? ticks : Math.min(ticks, this.target - this.board.tick)
    if (count) stepArena(this.board, count)
    if (this.board.tick === this.target || this.board.status !== 'running') {
      this.target = undefined
      this.pause()
      return true
    }
    return draw
  }

  packet() { return { replay: exportReplay(this.board), result: arenaResult(this.board) } }

  telemetry() {
    const t = this.trace
    return {
      state: this.state, tick: this.board.tick, mode: this.board.mode, inputs: this.board.inputs.length,
      peak: { ...t.peak }, frameCount: t.frameCount, drawMs: [...t.drawMs], intervalMs: [...t.intervalMs],
    }
  }

  snapshot() {
    const s = this.board
    const hp = s.enemies.reduce((sum, e) => sum + Math.round(e.hp * 10000), 0) / 10000
    const danger = s.hazards.find(h => h.white) ?? s.hazards[0]
    const open = s.enemies.find(e => e.hp > 0 && e.openUntil > s.tick)
    return {
      config: s.config, floor: s.floor, tick: s.tick, status: s.status, next: nextMove(s),
      ...intentOf(s), playing: this.playing, state: this.state, reviewing: this.reviewing,
      rate: this.rate, forecast: s.forecast, hits: s.log.length, latest: s.log.slice(-8).reverse(),
      player: { ...s.player, ready: { ...s.player.ready } }, hp, danger, openUntil: open?.openUntil,
      living: s.enemies.filter(e => e.hp > 0).length,
      poise: s.enemies.length === 1 ? s.enemies[0].poise : undefined,
    }
  }
}
export type StageView = ReturnType<ArenaSession['snapshot']>
