import type { DaoCombatMoment } from '../daoLadderEngine'
import type { InkSetup } from '../towerFusion'
import type { BattlePart } from './moves'
import type { TowerForecast } from './phases'

export type Point = { x: number; y: number }
export type ArenaForm = '御剑' | '斩岳' | '引雷' | '千蛊' | '周天'
export type ArenaMode = 'auto' | 'manual'
export type ArenaInput =
  | import('./examStage').ExamResponse
  | ({ type: 'move' | 'point' | 'aim' } & Point)
  | { type: 'dash' | 'guard' | 'q' | 'art' }
  | { type: 'starShift' | 'switchForm' }
  | { type: 'order'; order: 'focus' | 'protect' }
  | { type: 'mode'; mode: ArenaMode }
  | { type: 'hold'; hold: boolean }
export type RecordedInput = { tick: number; input: ArenaInput }
export type Shot = Point & { blocked?:boolean; blockable?:boolean; frozenUntil?:number; vx: number; vy: number; until: number; source: number; damage: number }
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
  lastAttackTick?: number; lastCastTick?: number
}
export type ArenaEnemy = Point & {
  raidKind?: 'boss' | 'furnace' | 'bone' | 'gold' | 'pillar' | 'spirit' | 'calf'
  intrusion?: import('../../data/grandTowerContract').HeartDemonIntrusionKind
  treasure?: boolean
  affix?: import('./demonIntrusion').DemonAffix
  wardHp?: number
  scalesUntil?: number
  scaleGuard?: boolean
  escaped?: boolean
  id: number; name: string; role: '王' | '追' | '挡' | '射'; radius: number
  hp: number; maxHp: number; poise: number; maxPoise: number; openUntil: number
  spawnTick: number; venomUntil: number; venomPoint?: Point
  /** Only a gear-borne ink cloud can spread to another body. */
  mireUntil?: number; wave?: number
  markUntil: number; nextCast: number; sequence: number; erosionUntil?: number
  /** 物理击退速度与冰冻/减速状态 */
  kx?: number; ky?: number; slowUntil?: number
  /** 锁妖塔 2.0 生态原型、妖王立绘 ID 与专属机制状态 */
  archetype?: import('../../data/towerEcology').EnemyArchetypeId
  bossId?: import('../../data/towerEcology').TowerBossId
  visualScale?: number
  facing?: number
  flashUntil?: number
  fuseUntil?: number
  chargeDir?: Point
  chargeUntil?: number
  stunUntil?: number
  abilityCd?: number
  beamAngle?: number
  beamUntil?: number
  summoned?: boolean
  lastAttackTick?: number
  lastCastTick?: number
}

export type ArenaGuardian = Point & {
  id: import('../../data/starGuardians').GuardianId
  name: string
  sigil: string
  faction: import('../../data/starGuardians').GuardianFaction
  role: import('../../data/starGuardians').GuardianRole
  rank: number
  guLevel: number
  apertureCount: number
  engraveLevel: number
  isGuest: boolean
  hp: number
  maxHp: number
  shield: number
  maxShield: number
  energy: number
  alive: boolean
  lanternTick: number
  reviveProgress: number
  facing: Point
  cdBasic: number
  cdSkill: number
  color: string
  accent: string
  anchorDistance: number
  attackRange: number
  speedScale: number
  basicInterval: number
  skillCooldown: number
  blocksProjectiles: boolean
  specialUsed: boolean
  firstBurstUsed: boolean
  stacks: number
  plantedUntil?:number
  holdUntil?:number
  blockedShots: number
  invulnUntil: number
  lastHitTick: number
  lastAttackTick?: number
  lastCastTick?: number
  moving?: boolean
  history: Point[]
}

export type ArenaObstacle = Point & {
  id: number
  kind: 'pillar' | 'earth_wall' | 'spring' | 'dao_pillar'
  radius: number
  hp: number
  maxHp: number
  until: number
  ownerId?: string
  color: string
}

export type ArenaZone = Point & {
  cells?: Point[]
  id: number
  kind: 'heal_tree' | 'tornado' | 'black_hole' | 'frost' | 'star_chess' | 'time_slow' | 'quake' | 'dao_array' | 'dao_rain' | 'dao_flame' | 'dao_star'
  radius: number
  until: number
  ownerId: string
  color: string
  power: number
  swallowedShots: number
}

export type ArenaDaoState = {
  dao: import('../../types/game').SingularityId
  stage: 1 | 2 | 3
  stacks: number
  goldCollected: number
  hitCounter: number
  killCounter: number
  poisonBursts: number
  arrayCenter: Point
  arrayOutTicks: number
  domainUntil: number
  bastionUntil: number
  guestPos: Point
  starCd: number
  starBarrageLeft: number
  starBarrageNext: number
  elderIndex: number
  stanceMode: 'offense' | 'balanced' | 'iron'
  regenPool: number
  lastBannerTick: number
}

export type ArenaPickup = Point & {
  id: number
  kind: 'star_orb' | 'gold_drop'
  until: number
  power: number
  color: string
}

export type ArenaTether = {
  fromX: number; fromY: number; toX: number; toY: number; color: string
}

export type GuardianBanner = {
  name: string; move: string; color: string; start: number; end: number; guardianId?: import('../../data/starGuardians').GuardianId
}

export type EnemyLink = {
  fromX: number; fromY: number; toX: number; toY: number; color: string; kind: 'heal' | 'laser'
}

export type SpriteEcho = {
  x: number; y: number; facing: number; start: number; until: number
  kind: 'guardian' | 'enemy'; id: string; color: string; scale: number; awakened?: boolean
}
export type ArenaHazard = {
  backline?: ArenaGuardian['id']
  previousTarget?: Point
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
  derived?: boolean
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
  exam?: import('./examStage').ExamHud
  raid?: import('./worldBossArena').RaidState
  swordKills?: number
  demonTier?: import('../../data/grandTowerContract').HeartDemonTierId
  demonAffix?: import('./demonIntrusion').DemonAffix
  intrusionOutcome?: import('./demonIntrusion').IntrusionOutcome
  demonBurstTick?: number
  treasureSlain?: boolean
  stageStartTick: number
  chainMomentum: import('../../data/grandTowerContract').ChainMomentumState
  chainTransition?: import('./chainPush').ChainTransition
  chainRun?: import('./chainPush').ChainRunSummary
  beatOrigin?: number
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
  /** 大战场、元气骑士手感与星道护道人实时状态 */
  guardians?: ArenaGuardian[]
  obstacles?: ArenaObstacle[]
  zones?: ArenaZone[]
  pickups?: ArenaPickup[]
  tethers?: ArenaTether[]
  guardianBanners?: GuardianBanner[]
  guardianOrder?: 'focus' | 'protect'
  starShiftReady?: number
  enemyLinks?: EnemyLink[]
  spriteEchoes?: SpriteEcho[]
  themeTitle?: string
  themeSubtitle?: string
  nextZoneId: number
  blueShield?: number
  blueShieldMax?: number
  lastDamageTick?: number
  breakInvulnUntil?: number
  dashCharges?: number
  dashRechargeTick?: number
  hitstopTicks?: number
  playerHistory?: Point[]
  lastSwordSyncTick?: number
  daoState?: ArenaDaoState
  starBuffs?: {
    fengSongUntil?: number
    fengBiasUntil?: number
    baiFrostUntil?: number
    hongTimeUntil?: number
    orbHasteUntil?: number
    heiRampageUntil?: number
  }
}
