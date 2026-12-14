// Executable C1 example for consumers, NOT the production inventory or recipe engine.
import {
  draw, ms, pieces, sequence, version,
  type Cursor, type Fact, type Millis, type Pieces, type Stage, type WorldRecord,
} from '../contracts'
import { workRate } from './attention'
import { begin } from './draft'
import type { Domain, Reaction } from './advance'
import { accumulate, untilWhole } from './exact'

const plot = 'batch:试验田'
const kiln = 'batch:试炉'
const actor = 'person:主人'
const period = ms(150_000n)
const cook = 250_000n
const one = pieces(1n)
const zero = pieces(0n)
const streams = [{ lineage: plot, purpose: '品相', triggered: draw(0n) }] as const

type Trial = Readonly<{
  herbs: Pieces
  pills: Pieces
  stones: Pieces
  fee: Pieces
  inProcess: Pieces
  due: Millis | null
  enabled: boolean
  harvested: Pieces
  ripe: Pieces
  samples: readonly string[] | null
  blocked: string | null
}>

function event(at: Millis, stage: Stage, action: string, serial: string, order = 0n) {
  return { at, stage, sequence: sequence(order), event: `event:${action}${serial}` as const, action }
}

export function trial(options: {
  seed?: string; sample?: boolean; stones?: Pieces; fee?: Pieces; cancelAt?: Millis
} = {}) {
  const anchor: WorldRecord = {
    schema: 1, world: 'world:试验田', version: version(0n), receipts: [], assets: [],
    cursor: {
      completed: null, rules: 'rule:C1.r1',
      random: { seed: options.seed ?? '17', streams },
      carries: [{ batch: plot, remainder: { unit: 'piece', numerator: '0', denominator: period.value } }],
    },
  }
  return begin<Trial>({
    anchor,
    command: {
      world: anchor.world, operation: 'op:试验田', seen: anchor.version, actor,
      authority: { kind: 'natural', basis: '已选作物自收，已许按方续炉' },
      input: { action: '推进', subject: plot, at: ms(0n), quantity: null },
    },
    state: {
      herbs: zero, pills: zero, stones: options.stones ?? zero, fee: options.fee ?? zero,
      inProcess: zero, due: null, enabled: true, harvested: zero, ripe: zero,
      samples: options.sample ? [] : null, blocked: null,
    },
    events: options.cancelAt ? [{
      ...event(options.cancelAt, 3, '撤令', '1'),
      participation: { kind: 'active', reason: 'accepted' },
    }] : [],
  })
}

function carry(cursor: Cursor) {
  const field = cursor.carries.find(c => c.batch === plot)
  if (!field) throw Error('missing field carry')
  return field.remainder
}

function note(kind: Fact['kind'], condition: string, effect: string, cost = '无', subject: Fact['subject'] = kiln): Reaction<Trial>['detail'] {
  return { kind, condition, effect, cost, subject, where: '试验田', knownBy: [actor] }
}

function release(state: Trial, detail: Reaction<Trial>['detail'], at: Millis): Reaction<Trial> {
  const check = state.due === null && state.enabled && BigInt(state.herbs.value) >= 2n
  return { state, detail, schedule: check ? [event(at, 5, '核炉', state.harvested.value)] : [] }
}

export const field: Domain<Trial> = {
  boundary({ cursor, through, attention, state }) {
    const wait = untilWhole(carry(cursor), one, period, workRate(attention, through))
    return wait && event(ms(BigInt(through.value) + BigInt(wait.value)), 1, '收草',
      String(BigInt(state.harvested.value) + 1n))
  },

  elapse({ state, cursor, through }, to, rate) {
    const delta = ms(BigInt(to.value) - BigInt(through.value))
    const { whole, remainder } = accumulate(carry(cursor), delta, one, period, rate)
    if (whole.unit !== 'piece') throw Error('field requires pieces')
    return { state: { ...state, ripe: whole }, carries: [{ batch: plot, remainder }] }
  },

  react({ state, attention }, { action, at }, trigger) {
    if (action === '收草') {
      if (state.ripe.value !== '1') throw Error('delivery without exactly one ripe herb')
      const samples = state.samples && [...state.samples, String(trigger(plot, '品相'))]
      return release({
        ...state, samples, ripe: zero,
        herbs: pieces(BigInt(state.herbs.value) + 1n), harvested: pieces(BigInt(state.harvested.value) + 1n),
      }, note('asset', '150 秒个人工时', '收一株', '无', plot), at)
    }
    if (action === '撤令') {
      return { state: { ...state, enabled: false }, detail: note('control', '本人确认', '只撤未开批') }
    }
    if (action === '出丹') {
      if (state.due?.value !== at.value || state.inProcess.value !== '2') throw Error('invalid commitment')
      return release({
        ...state, inProcess: zero, due: null, pills: pieces(BigInt(state.pills.value) + 1n),
      }, note('asset', '原炉满 250 秒', '出一丹', '在制二草'), at)
    }
    if (action !== '核炉') throw Error('unknown field event')
    const herbs = BigInt(state.herbs.value), stones = BigInt(state.stones.value), fee = BigInt(state.fee.value)
    const rate = workRate(attention, at)
    const blocked = !state.enabled ? '已撤令' : !rate ? '静养'
      : state.due ? '已有在制' : herbs < 2n ? '缺草' : stones < fee ? '缺石' : null
    if (blocked) return { state: { ...state, blocked }, detail: note('control', blocked, '本次未开炉') }
    // Once accepted, the committed deadline is absolute, not recalculated
    // at a later rate change, cancellation, or host checkpoint.
    const due = ms(BigInt(at.value) + cook * 4n / BigInt(rate))
    return {
      state: { ...state, due, herbs: pieces(herbs - 2n), stones: pieces(stones - fee), inProcess: pieces(2n), blocked },
      detail: note('asset', '续令有效，草石均足', '开炉', `二草、${fee} 石`),
      schedule: [event(due, 1, '出丹', String(BigInt(state.pills.value) + 1n), 1n)],
    }
  },
}
