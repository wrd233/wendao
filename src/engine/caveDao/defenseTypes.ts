/** World units occupy 1000 × 750. Durations in data are seconds, combat timers are ticks. */
export type Point = { x: number; y: number }
export type MonsterKind = 'imp' | 'wolf' | 'mist' | 'golem' | 'crow' | 'bone' | 'summoner' | 'bomber' | 'guard' | 'chief' | 'lord'
  | 'burrower' | 'splitter' | 'mite' | 'shaman' | 'thief' | 'thunder_hawk' | 'frost_wraith'
  | 'armored_rhino' | 'venom_toad' | 'banner_demon' | 'mirror_fiend' | 'bulwark'
  | 'boss_wolf' | 'boss_ember' | 'boss_frost' | 'boss_venom'
export type HeroKind = 'sword_master' | 'array_elder' | 'iron_warden'
export type Mode = 'normal' | 'heroic' | 'iron'
export type Terrain = { kind: 'bamboo'; pads: number[] }
  | { kind: 'caldera' | 'frost'; sites: Point[] }
  | { kind: 'marsh'; entrance: Point; exit: Point; from: number; to: number; distance: number }
  | { kind: 'dragon'; eye: Point }
export type TowerKind = 'camp' | 'sword' | 'cannon' | 'rune' | 'array'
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
export type Layout = {
  id: number; name: string; paths: Point[][]; pads: Point[]; links: [number, number][]; waves: Wave[]; qi: number
}
export type Valley = Layout & {
  chapter: number; terrain: Terrain
  heroic: { waves: Wave[]; qi: number }
  iron: { waves: Wave[]; qi: number; allowed: [TowerKind, TowerKind] }
}
export type Link = { a: number; b: number; kind: 'frost' | 'blaze' | 'tide' | 'blade' | 'wall' | 'split' | 'overload' | 'bind' }
export type Tower = Point & {
  pad: number; kind: TowerKind; level: number; branch: 0 | 1 | null
  rally: Point; frozen: number; boost: number; shots: number; sealed: number; spent: number; attack: number; skill: number
}
export type Ally = Point & {
  id: number; kind: 'hero' | 'guard' | 'clone'; pad: number; slot: number; home: Point
  hp: number; maxHp: number; shield: number; respawn: number; life: number; target: number | null
  corrosion: number; charge: number; attack: number; idle: number
}
export type Enemy = Point & {
  id: number; kind: MonsterKind; path: number; wave: number; progress: number; distance: number
  hp: number; maxHp: number; slow: number; poison: number; burn: number; hex: number; exposed: number
  shield: number; root: number; stun: number; arcSlow: number; haste: number; banner: boolean
  dug: boolean; stolen: number; phase: number; mirror: number; jumped: boolean
  blockedBy: number | null; attack: number; skill: number; warpLock: number; hidden: number; minion: boolean
}
export type Fire = Point & { radius: number; life: number; damage: number; hazard?: 'lava' | 'ember' | 'venom' }
export type Effect = {
  from: Point; to: Point; tick: number; value: number; id: number
  kind: 'move' | 'clone' | 'meteor' | 'coreFall' | 'slash' | 'hit' | 'sword' | 'cannon' | 'rune' | 'chain'
    | 'warp' | 'hex' | 'death' | 'seal' | 'summon' | 'build' | 'leak' | 'wave' | 'pulse' | 'thunder' | 'heal' | 'freeze' | 'shock'
}
export type Command =
  | { type: 'build'; pad: number; kind: TowerKind }
  | { type: 'upgrade'; pad: number; branch?: 0 | 1 }
  | { type: 'sell'; pad: number }
  | { type: 'rally'; pad: number; at: Point }
  | { type: 'hero' | 'clone' | 'meteor'; at: Point }
  | { type: 'early' | 'thunder' }
export type DefenseOptions = {
  stage: number; mode?: Mode; hero?: HeroKind; mastery?: TalentKind[]; seed?: number; endless?: boolean; lesson?: boolean
  talents?: Partial<Record<TalentKind, number>>; cores?: number; blueprints?: number
}
export type DefenseStats = {
  kills: number; bossKills: number; leaks: number; blocks: number; shots: number; airKills: number; armorHits: number
  warps: number; heroMoves: number; slashes: number; clones: number; meteors: number; early: number
  bonus: number; links: number; rallies: number; seals: number; summons: number; burns: number
  chains: number; hexes: number; resurrections: number; branches: number; cloneBlocks: number
}
export type Defense = {
  options: Required<DefenseOptions>; stage: number; endless: boolean; lesson: boolean
  talents: Record<TalentKind, number>; map: Valley; tick: number; wave: number; cleared: number
  status: 'playing' | 'won' | 'lost'; hearts: number; stars: number; qi: number
  thunderCd: number; heroCd: number; nextWave: number; early: boolean; bounty: number; cloneCd: number; meteorCd: number
  hero: Ally; enemies: Enemy[]; allies: Ally[]; towers: Tower[]; fires: Fire[]; links: Link[]; effects: Effect[]
  stats: DefenseStats; serial: number; rand: number
  arrivals: { at: number; kind: MonsterKind; path: number }[]
  impacts: (Point & { at: number; power: number; radius: number })[]
}
