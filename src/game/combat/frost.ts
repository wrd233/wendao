// 06-combat G1–G4: a closed, central-guard trial. No world, inventory, wall clock or UI.
export const FROST_HZ = 120
const BEAT = FROST_HZ / 10
const UNIT = 10_000 // HP and damage stay integral up to the public projection.
const LIMIT = 120 * FROST_HZ
const PRESSURE = 480
const CHARGE_CAP = 100 * BEAT // one twelfth of an energy point per tick
const NO_REWARDS: readonly never[] = Object.freeze([])

export type SwordStyle = '照水' | '迟归'
type Outgoing = '去' | '回' | '神'
type Contact = '常' | '冰' | '露'

export interface FrostOptions {
  /** Replay identity; the fixed encounter has no random rolls or signed draws. */
  readonly seed?: string
  readonly style?: SwordStyle
  readonly attack?: number
  readonly body?: number
  readonly wardPercent?: number
  /** Earliest permitted first release, in 0.1 s beats. Insufficient charge still delays it. */
  readonly holdBeat?: number
  readonly speed?: number
  readonly icePercent?: number
  readonly foeHpPercent?: number
  readonly incomingPercent?: number
}

export interface FrostEvent {
  readonly tick: number
  readonly seconds: number
  readonly move: Outgoing | '来'
  readonly contact: Contact | '护' | '中'
  /** Before clamping overkill or subtracting the absorbed portion. */
  readonly amount: number
  readonly foeHp: number
  readonly selfHp: number
  readonly ward: number
  readonly poise: number
  readonly weakUntil: number | null
}

export interface FrostReport {
  readonly options: Readonly<Required<FrostOptions>>
  readonly tick: number
  readonly seconds: number
  readonly energy: number
  readonly foeHp: number
  readonly selfHp: number
  readonly ward: number
  readonly poise: number
  readonly weakUntil: number | null
  readonly outcome: '进行中' | '胜' | '败' | '僵持'
  readonly canContinue: boolean
  readonly events: readonly FrostEvent[]
  readonly rewards: readonly never[]
}

interface Strike {
  readonly move: Outgoing
  readonly percent: number
  readonly stagger: number // tenths
}
const SWORDS = {
  照水: [
    { move: '去', beat: 3, percent: 120, stagger: 10 },
    { move: '回', beat: 9, percent: 80, stagger: 10 },
  ],
  迟归: [
    { move: '去', beat: 3, percent: 70, stagger: 8 },
    { move: '回', beat: 16, percent: 130, stagger: 12 },
  ],
} as const
const SPELL: Strike = { move: '神', percent: 250, stagger: 20 }

function integer(value: number, min: number, max: number, field: string) {
  if (!Number.isSafeInteger(value) || value < min || value > max) throw new RangeError(field)
  return value
}

function settings({
  seed = '0', style = '照水', attack = PRESSURE, body = PRESSURE, wardPercent = 0, holdBeat = 0,
  speed = 100, icePercent = 24, foeHpPercent = 100, incomingPercent = 100,
}: FrostOptions): Required<FrostOptions> {
  if (typeof seed !== 'string' || !/^(0|[1-9][0-9]*)$/.test(seed)) throw new RangeError('seed')
  if (style !== '照水' && style !== '迟归') throw new RangeError('style')
  // Limits of this trial, not a character stat cap. All intermediate products fit safe integers.
  return Object.freeze({
    seed, style,
    attack: integer(attack, 1, 1_000_000, 'attack'),
    body: integer(body, 1, 1_000_000, 'body'),
    wardPercent: integer(wardPercent, 0, 60, 'wardPercent'),
    holdBeat: integer(holdBeat, 0, 2400, 'holdBeat'),
    speed: integer(speed, 1, 200, 'speed'),
    icePercent: integer(icePercent, 0, 100, 'icePercent'),
    foeHpPercent: integer(foeHpPercent, 1, 1000, 'foeHpPercent'),
    incomingPercent: integer(incomingPercent, 1, 1000, 'incomingPercent'),
  })
}

/** Telegraphed changes and actual contact share one clock. Tells never move a hit. */
function windowAt(tick: number) {
  const t = integer(tick, 0, Number.MAX_SAFE_INTEGER, 'tick') % (6 * FROST_HZ)
  for (const start of [6, 26]) {
    const local = t - start * BEAT
    if (local >= -6 * BEAT && local < 0) return ['常', '冰纹将合'] as const
    if (local >= 0 && local < 8 * BEAT) return ['冰', local < 2 * BEAT ? '玄冰合甲' : '冰心渐裂'] as const
    if (local >= 8 * BEAT && local < 13 * BEAT) return ['露', '冰散露白'] as const
  }
  return ['常', '常势'] as const
}

export function frostPhase(tick: number): Contact {
  return windowAt(tick)[0]
}

export function frostSignal(tick: number) {
  return windowAt(tick)[1]
}

/**
 * One simulation cursor, one timebase. A strike step may stop between two same-tick
 * contacts. The pending suffix is processed before the next tick, never recharged.
 * Snapshots contain no reference to the mutable cursor or its queue.
 */
export class FrostBattle {
  readonly #options: Required<FrostOptions>
  #tick = 0
  #deadline = LIMIT
  #energy = 71 * BEAT
  #swing = 0
  #nextSword: number
  #foe: number
  #self: number
  #ward: number
  #poise = 0
  #weakUntil = 0
  #outcome: FrostReport['outcome'] = '进行中'
  readonly #pending: (Strike | '来')[] = []
  readonly #events: FrostEvent[] = []

  constructor(options: FrostOptions = {}) {
    this.#options = settings(options)
    this.#self = this.#options.body * 10 * UNIT
    this.#ward = this.#self * this.#options.wardPercent / 100
    this.#foe = 6576 * UNIT * this.#options.foeHpPercent / 100
    this.#nextSword = this.#swordTick()
  }

  #swordTick() {
    const segment = SWORDS[this.#options.style][this.#swing % 2]
    const baseBeat = 20 * Math.floor(this.#swing / 2) + segment.beat
    return Math.ceil(baseBeat * 100 / this.#options.speed) * BEAT
  }

  #beginTick() {
    this.#tick++
    this.#energy = Math.min(CHARGE_CAP, this.#energy + 1)
    if (this.#tick === this.#nextSword) {
      this.#pending.push(SWORDS[this.#options.style][this.#swing % 2])
      this.#swing++
      this.#nextSword = this.#swordTick()
    }
    if (this.#energy === CHARGE_CAP && this.#tick >= this.#options.holdBeat * BEAT) {
      this.#pending.push(SPELL)
    }
    const elapsed = this.#tick - 24 * BEAT
    if (elapsed >= 0 && elapsed % (20 * BEAT) === 0) this.#pending.push('来')
  }

  #resolve(strike: Strike | '来') {
    const opts = this.#options
    const exposed = this.#tick < this.#weakUntil
    let amount: number
    let contact: FrostEvent['contact']
    if (strike === '来') {
      amount = PRESSURE * 150 * opts.incomingPercent
      if (exposed) amount = Math.floor(amount * 3 / 4)
      const absorbed = Math.min(this.#ward, amount)
      contact = absorbed ? '护' : '中'
      this.#ward -= absorbed
      this.#self = Math.max(0, this.#self - (amount - absorbed))
    } else {
      if (strike.move === '神') this.#energy = 0
      contact = frostPhase(this.#tick)
      const phase = contact === '冰' ? opts.icePercent : contact === '露' ? 132 : 100
      const factor = exposed ? Math.floor(phase * 125 / 100) : phase
      amount = opts.attack * strike.percent * factor
      this.#foe = Math.max(0, this.#foe - amount)
      // The breaking hit does not itself benefit. No stagger accrues within the opening.
      if (!exposed) {
        this.#poise += strike.stagger
        if (this.#poise >= 200) {
          this.#poise = 0
          this.#weakUntil = this.#tick + 3 * FROST_HZ
        }
      }
    }
    this.#events.push(Object.freeze({
      ...this.#reading(), move: strike === '来' ? strike : strike.move, contact, amount: amount / UNIT,
    }))
    if (this.#foe === 0 || this.#self === 0) {
      this.#outcome = this.#foe === 0 ? '胜' : '败'
      this.#pending.length = 0
    }
  }

  #reading() {
    return {
      tick: this.#tick, seconds: this.#tick / FROST_HZ,
      foeHp: this.#foe / UNIT, selfHp: this.#self / UNIT, ward: this.#ward / UNIT,
      poise: this.#poise / 10,
      weakUntil: this.#tick < this.#weakUntil ? this.#weakUntil / FROST_HZ : null,
    }
  }

  #run(untilTick: number, eventLimit: number): FrostReport {
    while (this.#outcome === '进行中' && this.#events.length < eventLimit) {
      if (!this.#pending.length) {
        if (this.#tick >= untilTick) break
        this.#beginTick()
      }
      const strike = this.#pending.shift()
      if (strike) this.#resolve(strike)
      if (this.#tick === this.#deadline && !this.#pending.length && this.#outcome === '进行中') {
        this.#outcome = '僵持'
      }
    }
    return this.view()
  }

  view(): FrostReport {
    return Object.freeze({
      ...this.#reading(),
      options: this.#options, energy: this.#energy / BEAT, outcome: this.#outcome,
      canContinue: this.#outcome === '僵持' && this.#deadline === LIMIT,
      events: Object.freeze(this.#events.slice()), rewards: NO_REWARDS,
    })
  }

  advanceTicks(count = 1): FrostReport {
    const ticks = integer(count, 0, Number.MAX_SAFE_INTEGER, 'ticks')
    if (!ticks) return this.view()
    return this.#run(this.#tick + Math.min(ticks, this.#deadline - this.#tick), Infinity)
  }

  stepHit(count = 1): FrostReport {
    const hits = integer(count, 0, Number.MAX_SAFE_INTEGER, 'hits')
    return this.#run(this.#deadline, this.#events.length + hits)
  }

  finish(): FrostReport {
    return this.#run(this.#deadline, Infinity)
  }

  /** G3 permits one extension without resetting energy, intervals, ward or HP. */
  continueBattle(): FrostReport {
    if (this.#outcome !== '僵持' || this.#deadline !== LIMIT) throw new Error('不能续战')
    this.#deadline += LIMIT
    this.#outcome = '进行中'
    return this.view()
  }
}

export function simulateFrost(options: FrostOptions = {}): FrostReport {
  return new FrostBattle(options).finish()
}
