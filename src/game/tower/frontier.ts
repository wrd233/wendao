import {
  BATTLE_HZ, floorBattle, simulateBattle, type BattleBuild, type BattlePill, type BattleTrigger,
  type BattleReport,
} from './battle.ts'
import { LAST_TOWER_FLOOR, towerFloor, towerPrizes, type TowerPrize } from './floor.ts'

export const MOMENTUM_CAP = 1800
export const MOMENTUM_RATE = 4
export const TOWER_RULES = 'G12-I2-U2-r1'

export type TowerWin = Readonly<{
  floor: number
  life: number
  fingerprint: string
  consumed: boolean
  spentPills: readonly BattlePill[]
  ticks: number
}>

export type TowerStep = Readonly<{
  floor: number
  via: 'push' | 'enter' | 'repeat'
  outcome: 'win' | 'loss' | 'fast'
  ticks: number
  roadSeconds: number // actually travelled, excluding savedSeconds
  savedSeconds: number
  prizes: readonly TowerPrize[]
  triggers: readonly BattleTrigger[]
}>

export type Frontier = Readonly<{
  life: number
  cleared: number
  peak: number
  status: 'ready' | 'gate' | 'defeat' | 'paused' | 'complete'
  target: number // zero when no advance order is in force
  waitSeconds: number
  creditSeconds: number
  travelSeconds: number
  spentSeconds: number
  battleTicks: number
  met: readonly number[]
  pending: readonly number[]
  wins: readonly TowerWin[]
  prizes: readonly TowerPrize[]
  route: readonly TowerStep[] // this life: one passage, not one attempt, per layer
  last: TowerStep | null
  lastDefeat: ReturnType<typeof defeatTrace> | null
}>

const none: readonly never[] = Object.freeze([])

export function createFrontier(): Frontier {
  return Object.freeze({
    life: 1, cleared: 0, peak: 0, status: 'ready', target: 0,
    waitSeconds: 0, creditSeconds: 0, travelSeconds: 0, spentSeconds: 0, battleTicks: 0,
    met: none, pending: none, wins: none, prizes: none, route: none, last: null, lastDefeat: null,
  })
}

function plus(a: number, b: number) {
  if (!Number.isSafeInteger(a + b)) throw new RangeError('塔账累计超界')
  return a + b
}

export function nextTowerLife(state: Frontier): Frontier {
  return Object.freeze({
    ...createFrontier(), life: plus(state.life, 1), peak: state.peak, met: state.met,
    pending: state.pending, wins: state.wins, prizes: state.prizes,
  })
}

// A complete, comparable tuple, not an unstable object hash or a strength score.
// G05 sorts JSON keys; the key must survive a save/reload irrespective of input order.
export function towerFingerprint(n: number, build: BattleBuild): string {
  const site = towerFloor(n)
  const decision = {
    form: build.form, style: build.style, attack: build.attack, body: build.body,
    magicPower: build.magicPower ?? build.attack, speed: build.speed ?? 100, q: build.q ?? false,
    magic: build.magic ?? 'attack', magicAtTick: build.magicAtTick ?? 0,
    seed: build.seed ?? 0, guardPosition: build.guardPosition ?? false, targetId: build.targetId ?? null,
    returnPoint: build.returnPoint ? [build.returnPoint.x, build.returnPoint.y] : null,
    shield: build.shield ?? 0, mitigation: build.mitigation ?? 0, crit: build.crit ?? 0,
    critDamage: build.critDamage ?? 150, penetration: build.penetration ?? 0,
    trueShare: build.trueShare ?? 0, pills: (build.pills ?? []).map(p => [p.name, p.u]),
    pricing: build.pricing ? [build.pricing.base, build.pricing.effects.attack,
      build.pricing.effects.damage, build.pricing.effects.hp] : null,
  } satisfies Record<keyof BattleBuild, unknown>
  return JSON.stringify([
    TOWER_RULES, n, site.domain, site.pressure, site.hpPercent, site.enemy,
    site.formation, site.roles, site.squad, site.tempo, site.phase, Object.values(decision),
  ], (_key, value: unknown) => {
    if (typeof value === 'number' && !Number.isFinite(value)) throw new RangeError('构筑参数无效')
    return value
  })
}

// Only a real fight in this world supplies a proof. Arrival in this life
// (required separately for continuous suppression) is NOT implied by a proof.
export function canRush(state: Frontier, n: number, build: BattleBuild): boolean {
  const key = towerFingerprint(n, build)
  return state.met.includes(n) && state.wins.some(w =>
    w.floor === n && w.life > 0 && w.life <= state.life && !w.consumed && !w.spentPills.length &&
    w.ticks > 0 && w.fingerprint === key)
}

export function pauseFrontier(state: Frontier): Frontier {
  if (state.status === 'complete' || state.status === 'paused') return state
  return Object.freeze({ ...state, status: 'paused', target: 0 })
}

export function canWaitFrontier(state: Frontier): boolean {
  if (state.target <= state.cleared || !['gate', 'defeat'].includes(state.status)) return false
  const site = towerFloor(state.cleared + 1)
  // A patrol or ordinary roadblock is not a named main enemy.
  return site.gate || site.sample !== ''
}

export function waitFrontier(state: Frontier, seconds: number): Frontier {
  if (!Number.isSafeInteger(seconds) || seconds < 0) throw new RangeError('须传入非负整数有效秒')
  if (!seconds || !canWaitFrontier(state)) return state
  const room = MOMENTUM_CAP - state.creditSeconds
  const gain = Math.min(seconds, room / MOMENTUM_RATE) * MOMENTUM_RATE
  return Object.freeze({
    ...state, waitSeconds: plus(state.waitSeconds, seconds), creditSeconds: state.creditSeconds + gain,
  })
}

function include(floors: readonly number[], n: number) {
  return floors.includes(n) ? floors : Object.freeze([...floors, n])
}

// A compact G3 loss trace. Hit amounts are ten-thousandths; no fractional
// JSON numbers, narrative parsing or synthetic hits in the persistence layer.
function defeatTrace(floor: number, build: BattleBuild, result: BattleReport) {
  const from = Math.max(0, result.tick - 8 * BATTLE_HZ)
  const events = result.events.filter(e => e.tick >= from).map(e => Object.freeze({
    tick: e.tick, source: e.source, kind: e.kind, name: e.name, target: e.target, phase: e.phase,
    actual: Math.round(e.actual * 10000), hp: Math.round(e.hp * 10000),
    enemyHp: Math.round(e.enemyHp * 10000), shield: Math.round(e.shield * 10000),
  }))
  return Object.freeze({
    floor, fingerprint: towerFingerprint(floor, build), reason: result.hp > 0 ? '真超时' : '身倒',
    tick: result.tick, from, events: Object.freeze(events),
  })
}

function resolve(
  state: Frontier, n: number, build: BattleBuild, via: TowerStep['via'],
): Frontier {
  const site = towerFloor(n)
  const repeat = via === 'repeat'
  const fast = via === 'push' && canRush(state, n, build)
  const road = via === 'push' && !fast ? site.roadSeconds : 0
  const saved = Math.min(road, state.creditSeconds)
  const result = fast ? null : simulateBattle(floorBattle(build, site))
  const won = result === null || result.won
  const triggers = Object.freeze((result?.triggers ?? []).map(t => Object.freeze({ name: t.name, tick: t.tick })))
  const ticks = result?.tick ?? 0
  const prizes = result?.won && !repeat
    ? Object.freeze(towerPrizes(n).filter(p => !state.prizes.some(old => old.id === p.id))) : none
  const step: TowerStep = Object.freeze({
    via, floor: n, outcome: fast ? 'fast' : won ? 'win' : 'loss', ticks,
    roadSeconds: road - saved, savedSeconds: saved, prizes, triggers,
  })

  let wins = state.wins
  if (result?.won) {
    const fingerprint = towerFingerprint(n, build)
    if (!wins.some(w => w.fingerprint === fingerprint)) {
      const spentPills = Object.freeze(triggers.map(t => t.name))
      const proof = Object.freeze({
        floor: n, life: state.life, fingerprint, ticks, consumed: spentPills.length > 0, spentPills,
      })
      wins = Object.freeze([...wins, proof])
    }
  }

  const ledger = {
    ...state, wins, last: step,
    lastDefeat: result && !result.won ? defeatTrace(n, build, result) : state.lastDefeat,
    creditSeconds: state.creditSeconds - saved,
    spentSeconds: plus(state.spentSeconds, saved),
    travelSeconds: plus(state.travelSeconds, road - saved),
    battleTicks: plus(state.battleTicks, ticks),
  }
  // Re-fighting a passed floor is real but cannot change the frontier or its order.
  if (repeat) return Object.freeze(ledger)
  const met = result?.events.some(e => e.source !== 'pill') ? include(state.met, n) : state.met
  if (!won) {
    return Object.freeze({ ...ledger, met, status: 'defeat', pending: include(state.pending, n) })
  }
  return Object.freeze({
    ...ledger, met, cleared: n, peak: Math.max(state.peak, n),
    pending: Object.freeze(state.pending.filter(floor => floor !== n)),
    status: n === LAST_TOWER_FLOOR ? 'complete' : 'ready',
    target: n < state.target ? state.target : 0,
    route: Object.freeze([...state.route, step]),
    prizes: prizes.length ? Object.freeze([...state.prizes, ...prizes]) : state.prizes,
  })
}

export function pushFrontier(state: Frontier, build: BattleBuild, target = LAST_TOWER_FLOOR): Frontier {
  towerFloor(target) // reject invalid or out-of-domain orders before any attempt
  if (target <= state.cleared) return state
  if (build.pills?.length) throw new RangeError('自动推层不含战药，须亲自入关逐战授权')
  let current: Frontier = Object.freeze({ ...state, target })
  while (current.cleared < target) {
    const n = current.cleared + 1
    // I2: check admission BEFORE travel (cf. model/tower.py: 33..49,
    // then wait outside 50). Do not consume road credit on an unopened gate.
    if (current.pending.includes(n)) return Object.freeze({ ...current, status: 'defeat' })
    if (towerFloor(n).gate && !current.met.includes(n)) return Object.freeze({ ...current, status: 'gate' })
    current = resolve(current, n, build, 'push')
    if (current.status === 'defeat') break
  }
  return current
}

// The player's explicit decision is for one real battle. Never shortcut, never
// double-charge travel on retry, and never carry a pill lock into a second match.
export function enterFrontier(state: Frontier, build: BattleBuild): Frontier {
  if (state.cleared === LAST_TOWER_FLOOR) return state
  return resolve(state, state.cleared + 1, build, 'enter')
}

export function replayTowerFloor(state: Frontier, n: number, build: BattleBuild): Frontier {
  towerFloor(n)
  if (n > state.cleared) throw new RangeError('未过之层不能重战')
  return resolve(state, n, build, 'repeat')
}
