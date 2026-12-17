import type { ElementType } from '../../types/game.ts'

export type Element = ElementType
export type Pulse = Exclude<Element, 'none'>
export type Role = 'attack' | 'boost' | 'wonder' | 'core'
export type Foe = 'wolf' | 'stone' | 'shade' | 'general' | 'demon'
export type EffectKind = Pulse | 'vine' | 'blaze' | 'rift' | 'pierce' | 'tide' | 'thunder'
  | 'beam' | 'implosion' | 'charge' | 'bead' | 'breach'

export interface Device {
  key: string
  name: string
  element: Element
  role: Role
  size: 1 | 2
  description: string
  /** Cooldown in fixed steps, or charge needed for a lens. */
  period: number
  power: number
  home: string
  blueprint?: string
}
export interface Piece extends Device {
  id: number
  cell: number
  star: number
  charge: number
  capacity: number
  cooldown: number
}
export interface Link {
  /** Anchors, never indices into the pieces array. */
  from: number
  to: number
  kind: 'grow' | 'clash' | 'charge' | 'ring'
}
export interface Board {
  size: 5 | 6
  pieces: Piece[]
  links: Link[]
  ring: number[]
}
export interface Preview extends Board {
  valid: boolean
  action: 'place' | 'move' | 'swap' | 'merge' | 'blocked'
  hint: string
}
export interface Enemy {
  id: number
  kind: Foe
  progress: number
  gate: number
  hp: number
  maxHp: number
  arrival: number
  slow: number
  burn: number
  stun: number
  poison: number
  armor: number
  speed: number
  strength: number
  x: number
  y: number
}
export interface Effect {
  id: number
  tick: number
  from: number
  to: number
  gate: number
  progress: number
  kind: EffectKind
}
export interface Offer {
  key: string
  kind: 'piece' | 'seal' | 'upgrade'
  name: string
  description: string
  element: Element
}
export interface FormationBonus {
  size: 5 | 6
  /** Saved cave rank, distinct from this season's book titles. */
  tier: number
  wonders: string[]
  cores: number
  secondCores: number
}
export interface Stats {
  kills: number
  leaks: number
  thunder: number
  beams: number
  vines: number
  blazes: number
  rifts: number
  pierces: number
  tides: number
  charges: number
  damage: number
  detonations: number
  barrages: number
  bossKills: number
  peakChain: number
  coreBeams: number
}
export interface FormationState extends Board {
  seed: number
  bonus: FormationBonus
  wave: number
  /** Global clock and phase countdown, both in ticks of 50 ms. */
  tick: number
  remaining: number
  phase: 'arrange' | 'battle' | 'won' | 'lost'
  cleared: number
  hp: number
  maxHp: number
  beads: number
  offers: Offer[]
  picked: boolean
  rerolled: boolean
  pending: Piece | null
  enemies: Enemy[]
  effects: Effect[]
  seals: string[]
  stats: Stats
  drill: boolean
  serial: number
  spawned: number
}
export interface CaveBook {
  marks: number
  rank: number
  attempts: number
  wins: number
  best: Piece[]
  bestWave: number
  bestSize: 5 | 6
  acts: number[]
  error: string
}
export interface Settlement {
  book: CaveBook
  qi: number
  marks: number
  error: string
}
