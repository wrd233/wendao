import {
  ms, pieces, sequence, type Command, type Cursor, type Fact, type Millis, type Position,
} from '../contracts'
import {
  accumulate, untilWhole, workRate, type Attention, type Domain, type Reaction, type Scheduled,
} from '../time'
import { collect, finish, fire, freeHerbs, kiln, owner, plot, type Journal } from './materials'

// K3/K4: 300 工秒 × 一株，药坡 +25、两股水 +25，按 3 株/600 秒精确累计。
const period = ms(600_000n)
const yieldRate = pieces(3n)
export const emptyCarry = { batch: plot, remainder: { unit: 'piece', numerator: '0', denominator: period.value } } as const
export interface Garden {
  readonly journal: Journal
  readonly growing: boolean
  readonly automatic: boolean
  readonly harvested: string
  readonly ripe: boolean
}

export interface RecordState extends Garden {
  readonly format: 'G07/1'
  readonly attention: Attention
  readonly pending: readonly Scheduled[]
}

function event(at: Millis, stage: Position['stage'], action: string, order: bigint): Scheduled {
  return { at, stage, action, sequence: sequence(order), event: `event:${action}-${at.value}` }
}

export function eventsFor(c: Command, pending: readonly Scheduled[]) {
  const events = [...pending, event(c.input.at, 6, '记时', 0n)]
  if (c.input.action === '撤续炉' || c.input.action === '许续炉') {
    events.push({ ...event(c.input.at, 3, c.input.action, 0n), participation: { kind: 'active', reason: 'accepted' } })
  }
  return events
}

function carry(cursor: Cursor) {
  const item = cursor.carries.find(c => c.batch === plot)
  if (!item) throw Error('lost-field-carry')
  return item.remainder
}

function note(kind: Fact['kind'], subject: Fact['subject'], condition: string, effect: string, cost = '无'): Reaction<Garden>['detail'] {
  return { kind, subject, condition, effect, cost, where: '山居', knownBy: [owner] }
}

function due(state: Garden) {
  const last = state.journal.firings.at(-1)
  return last && !last.finished ? last.due : null
}

function dispatch(state: Garden, at: Millis) {
  return state.automatic && !due(state) && freeHerbs(state.journal.book).length >= 2
    ? [event(at, 5, '按方开炉', 0n)] : []
}

export function garden(command: Command): Domain<Garden> {
  return {
    boundary({ state, attention, cursor, through }) {
      if (!state.growing) return null
      const wait = untilWhole(carry(cursor), yieldRate, period, workRate(attention, through))
      return wait && event(ms(BigInt(through.value) + BigInt(wait.value)), 1, '采青灵草', 0n)
    },
    elapse({ state, cursor, through }, to, rate) {
      const elapsed = ms(BigInt(to.value) - BigInt(through.value))
      const { whole, remainder } = accumulate(carry(cursor), elapsed, yieldRate, period, rate)
      if (BigInt(whole.value) > 1n) throw Error('missed-harvest')
      return { state: { ...state, ripe: whole.value === '1' }, carries: [{ batch: plot, remainder }] }
    },
    react({ state, attention }, e) {
      const { journal } = state
      const { operation } = command
      switch (e.action) {
        case '记时': return { state, detail: note('checkpoint', plot, '区间完成', '保存余量与在制') }
        case '采青灵草': {
          if (!state.ripe) throw Error('early-harvest')
          const harvested = String(BigInt(state.harvested) + 1n)
          const next = { ...state, ripe: false, harvested, journal: collect(journal, e, operation, harvested) }
          return {
            state: next, detail: note('control', plot, '药坡与两股水，300 工秒', '青灵草入库一株'),
            schedule: dispatch(next, e.at),
          }
        }
        case '许续炉':
        case '撤续炉': {
          const automatic = e.action === '许续炉'
          const next = { ...state, automatic }
          return {
            state: next, detail: note('control', kiln, '本人确认', automatic ? '缺草待料' : '未开批停办'),
            // 已跑过阶段 1 的同刻订单不会因撤令取消旧承诺。
            schedule: automatic && !state.automatic ? dispatch(next, e.at) : [],
          }
        }
        case '按方开炉': {
          const rate = workRate(attention, e.at)
          if (!state.automatic || !rate || due(state) || freeHerbs(journal.book).length < 2) {
            return { state, detail: note('control', kiln, '不再符合开炉条件', '本次未扣料') }
          }
          const end = ms(BigInt(e.at.value) + 180_000n * 4n / BigInt(rate))
          return {
            state: { ...state, journal: fire(journal, e, operation, end) },
            detail: note('control', kiln, '已许续炉且实物可用', '开一炉聚气丹', '两株青灵草转在制'),
            schedule: [event(end, 1, '聚气丹入库', 10n)],
          }
        }
        case '聚气丹入库': {
          const next = { ...state, journal: finish(journal, e, operation) }
          return {
            state: next, detail: note('control', kiln, '原批到期', '一枚普品归本人', '在制两株用尽'),
            schedule: dispatch(next, e.at),
          }
        }
        default: throw Error('unknown-production-event')
      }
    },
  }
}
