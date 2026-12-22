import type { DaoCombatMoment } from '../daoLadderEngine'
import type { InkSetup } from '../towerFusion'
import type { BattlePart } from './moves'
import type { TowerForecast } from './phases'

export type Point = { x: number; y: number }
export type ArenaForm = '御剑' | '斩岳' | '引雷' | '千蛊' | '周天'
export type ArenaMode = 'auto' | 'manual'
export type ArenaInput =
  | ({ type: 'move' | 'point' | 'aim' } & Point)
  | { type: 'dash' | 'guard' | 'q' | 'art' }
  | { type: 'mode'; mode: ArenaMode }
  | { type: 'hold'; hold: boolean }
export type RecordedInput = { tick: number; input: ArenaInput }
export type Shot = Point & { vx: number; vy: number; until: number; source: number; damage: number }
export type ArenaLoadout = {
  floor: number; form: ArenaForm; stance: '甲' | '乙'; attack: number; magicPower: number; frequency: number
}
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
  /** Only a gear-borne ink cloud can spread to another body. */
  mireUntil?: number; wave?: number
  markUntil: number; nextCast: number; sequence: number; erosionUntil?: number
}
export type ArenaHazard = {
  source: number; shape: 'line' | 'circle' | 'cone'
  start: number; end: number; from: Point; to: Point; radius: number; white: boolean
  damage: number; sequence: number; name: string; barrage?: boolean
}
export type ArenaEffect = {
  kind: string; from: Point; to: Point; radius: number; start: number; end: number; q: boolean
  /** Wind-up has no independent hit. Its endpoint is a cue, not a second collision. */
  windup?: boolean
}
/** One native incoming contact after geometry, dash/dodge, brace and existing armour. A potential blow is not a hit credited to an original. */
export interface Intercept26 {
  objectId:string; originId:string; tick:number; enemy:number; kind:'hazard'|'shot'
  hp:number; shield:number; incoming:number; wouldDebit:number
}
export type ArenaHit = Point & {
  intercept26?: Readonly<Intercept26>
  tick: number; kind: string; source: number; target: number; damage: number
  actual: number; poise: number; phase: string; critical?: boolean; description: string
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
export type JadeBead = Point & {
  id: number; start: number; end: number; gold: boolean
  origin: Point; arcX: number; arcY: number
}
export type InkFlow = {
  momentum: number; streak: number; bestStreak: number; kills: number; picked: number
  wave: number; waves: number; beads: JadeBead[]
  opening: number; lastKill: number; earned: number; pickTone: number
  roots: ArenaHit[]; bursts: { origin: ArenaEnemy; depth: number }[]
  clouds: ArenaEffect[]; echoAt: number; splitAt: number; stormAt: number
  contactMistAt: number; triggerAt: number; fragmentCrit: number; burstAt: number
  bellAt: number; bladeUntil: number; bellPower: number
  shield: number; shieldUntil: number; leechAt: number
}
export type ArenaState = {
  /** Present only for the first traceable lethal interception in this arena, not a prediction. */
  rescue26?: Readonly<Intercept26>
  living?:import('./lifetime').LiveLane[];livePeak?:number
  mountainGuard?: { until: number; spent: boolean }
  flow: InkFlow
  config: ArenaLoadout
  setup: InkSetup; floor: { domain: number }; forecast: TowerForecast
  tick: number; mode: ArenaMode; hold: boolean; shots: Shot[]
  status: 'running' | 'win' | 'lose' | 'timeout'
  player: ArenaPlayer; enemies: ArenaEnemy[]; hazards: ArenaHazard[]; effects: ArenaEffect[]
  log: ArenaHit[]; inputs: RecordedInput[]; cursor: number
  decisions: ArenaDecision[]; nextDecision: number
  sword?: { from: Point; tip: Point }; witnesses: Set<string>
  moments: Set<DaoCombatMoment>; poisonBurst: boolean
  artHits: number; manualBreaks: number; bloodHealed: boolean; echo: number; dragonUntil: number
  voidCrits: number; thunderCount: number
  guardUsed: boolean; revived: boolean; frozenUntil: number; redDash: boolean
  /** Deterministic carried fractions, never an RNG. No reroll advantage. */
  fractions: { crit: number; dodge: number; incense: number; nova: number; red: number }
  tally: {
    dodges: number; counters: number; interrupts: number; casts: number; breaks: number
    guards: number; dashes: number; q: number; enraged: boolean; manual: boolean
    lastMove: string; lastHit: string
  }
  rings: number; relay: boolean
  orbit?: { center: Point; until: number }
  pendingQ: PendingQ[]; nextPart: number
  windup?: { at: number; kind: BattlePart; origin: Point; aim: Point }
}
