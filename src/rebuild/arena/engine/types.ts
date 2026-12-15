import type { towerFloor, towerForecast } from '../../../game/content/atlas.ts'
import type { BattlePart } from '../../../game/tower/battle-model.ts'

export type Point = { x: number; y: number }
export type ArenaForm = '御剑' | '斩岳' | '引雷' | '千蛊' | '周天'
export type ArenaMode = 'auto' | 'manual'
export type ArenaArt = 'attack' | 'shield'
export type HoldUntil = 'none' | 'manual' | 'ice' | 'open'

/** A/T/G are effective values (no inventory, random crit, consumables or rewards). Omit to match floor pressure. */
export type ArenaConfig = {
  floor: number; form: ArenaForm; stance: '甲' | '乙'
  mode?: ArenaMode; art?: ArenaArt
  attack?: number; body?: number; magicPower?: number; frequency?: number
  /** G2: Q is unavailable before 筑基. Absence preserves the G18 trial format. */
  tactics?: boolean
}
export type ArenaLoadout = Required<Omit<ArenaConfig, 'tactics'>> & Pick<ArenaConfig, 'tactics'>
export type ArenaInput =
  | ({ type: 'move' | 'point' | 'aim' } & Point)
  | { type: 'dash' | 'guard' | 'q' | 'art' }
  | { type: 'mode'; mode: ArenaMode }
  | { type: 'hold'; until: HoldUntil }
  | { type: 'artMode'; art: ArenaArt }
export type RecordedInput = { tick: number; input: ArenaInput }
export type ArenaReplay = { version: 1; config: ArenaConfig; tick: number; inputs: RecordedInput[] }

export type ArenaPlayer = Point & {
  radius: number; hp: number; maxHp: number
  /** Charge in points for rendering; charge12 is the exact accumulated numerator. */
  charge: number; charge12: number; shield: number; shieldUntil: number
  dashUntil: number; guardUntil: number; dashDir: Point; perfectSpent: boolean
  ready: { dash: number; guard: number; q: number; art: number }
  facing: Point; move: Point; destination?: Point; aim?: Point
  lastMove: number; blows: number
}
export type ArenaEnemy = Point & {
  id: number; name: string; role: '王' | '追' | '挡' | '射'; radius: number
  hp: number; maxHp: number; poise: number; maxPoise: number; openUntil: number
  spawnTick: number; venomUntil: number; venomPoint?: Point
  markUntil: number
}
export type ArenaHazard = {
  source: number; shape: 'line' | 'circle' | 'cone'
  start: number; end: number; from: Point; to: Point; radius: number; white: boolean
  damage: number; sequence: number
}
export type ArenaEffect = {
  kind: string; from: Point; to: Point; radius: number; start: number; end: number; q: boolean
  /** Wind-up has no independent hit. Its endpoint is a cue, not a second collision. */
  windup?: boolean
}
export type ArenaHit = Point & {
  tick: number; kind: string; source: number; target: number; damage: number
  actual: number; poise: number; phase: string; description: string
  hp: number; enemyHp: number; shield: number; broken: boolean; q: boolean
}
export type ArenaDecision = {
  tick: number; candidates: number; selected: number; target: Point; risk: number
  action: 'step' | 'guard' | 'dash' | 'wait'
}
export type PendingQ = {
  at: number; origin: Point; aim: Point; center: Point; targetId: number
  pulse: number; touched: number[]
}
export type ArenaState = {
  config: ArenaLoadout
  floor: ReturnType<typeof towerFloor>; forecast: ReturnType<typeof towerForecast>
  tick: number; mode: ArenaMode; art: ArenaArt; hold: HoldUntil
  status: 'running' | 'win' | 'lose' | 'timeout'
  player: ArenaPlayer; enemies: ArenaEnemy[]; hazards: ArenaHazard[]; effects: ArenaEffect[]
  log: ArenaHit[]; inputs: RecordedInput[]; cursor: number
  decisions: ArenaDecision[]; nextDecision: number
  sword?: { from: Point; tip: Point }; rings: number; relay: boolean
  orbit?: { center: Point; until: number }
  pendingQ: PendingQ[]; nextPart: number
  windup?: { at: number; kind: BattlePart; origin: Point; aim: Point }
}
