/** World units occupy 1000 × 750. Durations in data are seconds, combat timers are ticks. */
export type Point = { x: number; y: number }
export type MonsterKind = 'imp' | 'wolf' | 'mist' | 'golem' | 'crow' | 'bone' | 'summoner' | 'bomber' | 'guard' | 'chief' | 'lord'
export type TowerKind = 'camp' | 'sword' | 'cannon' | 'rune'
export type TalentKind = TowerKind | 'seal'
export type MonsterSpec = {
  name: string; hp: number; speed: number; damage: number; armor: number; resist: number; leak: number; bounty: number
}
export type TowerSpec = {
  name: string; desc: string; cost: number; range: number; damage: number; interval: number; hp?: number
}
export type Wave = {
  gap: number
  groups: { path: number; kind: MonsterKind; count: number; interval: number; delay?: number }[]
}
export type Valley = {
  id: number; name: string; paths: Point[][]; pads: Point[]; links: [number, number][]; waves: Wave[]; qi: number
}
export type Link = { a: number; b: number; kind: 'frost' | 'blaze' | 'tide' | 'blade' }
export type Tower = Point & {
  pad: number; kind: TowerKind; level: number; branch: 0 | 1 | null
  rally: Point; sealed: number; spent: number; attack: number; skill: number
}
export type Ally = Point & {
  id: number; kind: 'hero' | 'guard' | 'clone'; pad: number; slot: number; home: Point
  hp: number; maxHp: number; shield: number; respawn: number; life: number; target: number | null
  charge: number; attack: number; idle: number
}
export type Enemy = Point & {
  id: number; kind: MonsterKind; path: number; wave: number; progress: number; distance: number
  hp: number; maxHp: number; slow: number; poison: number; burn: number; hex: number; exposed: number
  blockedBy: number | null; attack: number; skill: number; warpLock: number; hidden: number; minion: boolean
}
export type Fire = Point & { radius: number; life: number; damage: number }
export type Effect = {
  from: Point; to: Point; tick: number; value: number; id: number
  kind: 'move' | 'clone' | 'meteor' | 'coreFall' | 'slash' | 'hit' | 'sword' | 'cannon' | 'rune' | 'chain'
    | 'warp' | 'hex' | 'death' | 'seal' | 'summon' | 'build' | 'leak' | 'wave'
}
export type Command =
  | { type: 'build'; pad: number; kind: TowerKind }
  | { type: 'upgrade'; pad: number; branch?: 0 | 1 }
  | { type: 'sell'; pad: number }
  | { type: 'rally'; pad: number; at: Point }
  | { type: 'hero' | 'clone' | 'meteor'; at: Point }
  | { type: 'early' }
export type DefenseOptions = {
  stage: number; seed?: number; endless?: boolean; lesson?: boolean
  talents?: Partial<Record<TalentKind, number>>; cores?: number; blueprints?: number
}
export type DefenseStats = {
  kills: number; leaks: number; blocks: number; shots: number; airKills: number; armorHits: number
  warps: number; heroMoves: number; slashes: number; clones: number; meteors: number; early: number
  bonus: number; links: number; rallies: number; seals: number; summons: number; burns: number
  chains: number; hexes: number; resurrections: number; branches: number; cloneBlocks: number
}
export type Defense = {
  options: Required<DefenseOptions>; stage: number; endless: boolean; lesson: boolean
  talents: Record<TalentKind, number>; map: Valley; tick: number; wave: number; cleared: number
  status: 'playing' | 'won' | 'lost'; hearts: number; stars: number; qi: number
  nextWave: number; early: boolean; bounty: number; cloneCd: number; meteorCd: number
  hero: Ally; enemies: Enemy[]; allies: Ally[]; towers: Tower[]; fires: Fire[]; links: Link[]; effects: Effect[]
  stats: DefenseStats; serial: number; rand: number
  arrivals: { at: number; kind: MonsterKind; path: number }[]
  impacts: (Point & { at: number; power: number; radius: number })[]
}
