import { ms, type Millis } from '../contracts'
import { checkedMillis } from './clock'

const hour = 3_600_000n
const period = 4n * hour
const base = {
  炼气: 24n, 筑基: 36n, 金丹: 48n, 元婴: 72n, 化神: 96n,
  炼虚: 120n, 合体: 144n, 大乘: 168n, 上界: 168n,
}

// 上游给出当下实际生效的完整权益，不是增量；旧档合法时长只取高，不叠加。
export type Cap = {
  realm: keyof typeof base
  naSuiLevels?: string
  traveler?: boolean
  stele?: boolean
  wheel?: boolean
  legacy?: Millis
}

export function capLimit(cap: Cap): Millis {
  if (typeof cap?.realm !== 'string' || !Object.hasOwn(base, cap.realm)) throw new TypeError('unknown realm')
  const keys = ['realm', 'naSuiLevels', 'traveler', 'stele', 'wheel', 'legacy']
  if (Object.keys(cap).some(k => !keys.includes(k))) throw new TypeError('unknown cap field')
  const { naSuiLevels = '0', traveler = false, stele = false, wheel = false, legacy } = cap
  if (typeof naSuiLevels !== 'string' || !/^(0|[1-9]\d*)$/.test(naSuiLevels)
    || [traveler, stele, wheel].some(flag => typeof flag !== 'boolean')) throw new TypeError('invalid cap')
  const hours = base[cap.realm] + BigInt(naSuiLevels) * 4n
    + (traveler ? 6n : 0n) + (stele ? 2n : 0n) + (wheel ? 12n : 0n)
  const old = legacy === undefined ? 0n : checkedMillis(legacy)
  return ms(old > hours * hour ? old : hours * hour)
}

export type Participation =
  | { kind: 'active'; reason: 'progress' | 'inspect' | 'accepted' }
  | { kind: 'passive'; reason: 'load' | 'reconnect' | 'foreground' | 'switch' | 'save' | 'summary' }
  | { kind: 'cap'; cap: Cap }

// 仅交付时间和分段依据。折后可拨实物及来源须由下游另核；静养段也有题签时间。
export type Overtime = {
  from: Millis
  to: Millis
  lastActive: Millis
  cap: Cap
  rate: 2 | 1 | 0
  carryIn: Millis // 本段开始前未满四小时的余时
}

export type Attention = {
  settledAt: Millis
  lastActive: Millis
  cap: Cap
  limit: Millis
  effective: Millis
  quarterRemainder: string // 未满 1ms 的 1/4ms 个数
  overtime: readonly Overtime[]
  overtimeRemainder: Millis
}

export function initialAttention(): Attention {
  const cap: Cap = { realm: '炼气' }
  return {
    settledAt: ms(0n), lastActive: ms(0n), cap, limit: capLimit(cap),
    effective: ms(0n), quarterRemainder: '0', overtime: [], overtimeRemainder: ms(0n),
  }
}

function atCursor(state: Attention, at: Millis) {
  const time = checkedMillis(at)
  if (time !== checkedMillis(state.settledAt)) throw new RangeError('expected settled attention cursor')
  return time
}

export function applyParticipation(state: Attention, at: Millis, record: Participation): Attention {
  atCursor(state, at)
  if (record.kind === 'cap') return { ...state, cap: { ...record.cap }, limit: capLimit(record.cap) }
  if (record.kind === 'active' && ['progress', 'inspect', 'accepted'].includes(record.reason)) {
    return { ...state, lastActive: at }
  }
  if (record.kind === 'passive'
    && ['load', 'reconnect', 'foreground', 'switch', 'save', 'summary'].includes(record.reason)) return state
  throw new TypeError('invalid participation')
}

// 返回 [at, next) 内私人新增工时的每毫秒四分数。世界和已开工承诺不取此率。
function band(start: bigint, p: bigint, at: bigint) {
  if (at < start || p === 0n) throw new RangeError('invalid attention interval')
  if (at < start + p) return { rate: 4, next: start + p } as const
  if (at < start + 3n * p) return { rate: 2, next: start + 3n * p } as const
  if (at < start + 7n * p) return { rate: 1, next: start + 7n * p } as const
  return { rate: 0, next: null } as const
}

function upcoming(state: Attention, at: Millis) {
  const time = checkedMillis(at)
  if (time < checkedMillis(state.settledAt)) throw new RangeError('cannot apply current cap to past work')
  return band(checkedMillis(state.lastActive), checkedMillis(state.limit), time)
}

export function workRate(state: Attention, at: Millis): 4 | 2 | 1 | 0 {
  return upcoming(state, at).rate
}

export function nextThreshold(state: Attention, at: Millis): Millis | null {
  const { next } = upcoming(state, at)
  return next === null ? null : ms(next)
}

function adjacent(a: Overtime, b: Overtime) {
  const x = a.cap, y = b.cap
  return a.to.value === b.from.value && a.lastActive.value === b.lastActive.value && a.rate === b.rate
    && x.realm === y.realm && x.naSuiLevels === y.naSuiLevels && x.traveler === y.traveler
    && x.stele === y.stele && x.wheel === y.wheel && x.legacy?.value === y.legacy?.value
}

function workQuarters(state: Attention) {
  const q = state.quarterRemainder
  if (typeof q !== 'string' || !/^[0-3]$/.test(q)) throw new RangeError('invalid quarter remainder')
  return 4n * checkedMillis(state.effective) + BigInt(q)
}

// 每次至多四段，不按小时、匣数或毫秒循环。加载与分帧不拆来源。
export function accrue(state: Attention, from: Millis, to: Millis): Attention {
  let cursor = atCursor(state, from)
  const end = checkedMillis(to)
  if (end < cursor) throw new RangeError('attention cannot go backwards')
  if (end === cursor) return state
  const start = checkedMillis(state.lastActive), p = checkedMillis(state.limit)
  let work = workQuarters(state), carry = checkedMillis(state.overtimeRemainder)
  let spans: Overtime[] | undefined
  while (cursor < end) {
    const { rate, next } = band(start, p, cursor)
    const stop = next === null || next > end ? end : next
    work += (stop - cursor) * BigInt(rate)
    if (rate !== 4) {
      spans ??= [...state.overtime]
      const span = { from: ms(cursor), to: ms(stop), lastActive: state.lastActive, cap: state.cap, rate, carryIn: ms(carry) }
      const last = spans.at(-1)
      if (last && adjacent(last, span)) spans[spans.length - 1] = { ...last, to: span.to }
      else spans.push(span)
      carry = (carry + stop - cursor) % period
    }
    cursor = stop
  }
  return {
    ...state, settledAt: to, effective: ms(work / 4n), quarterRemainder: (work % 4n).toString(),
    overtime: spans ?? state.overtime, overtimeRemainder: ms(carry),
  }
}

// 恢复时从全部超时段反推工时与余时。普通推进不反复扫描历史。
export function validateAttention(state: Attention): void {
  const end = checkedMillis(state.settledAt), active = checkedMillis(state.lastActive)
  if (active > end || checkedMillis(state.limit) !== checkedMillis(capLimit(state.cap))
    || !Array.isArray(state.overtime)) throw new RangeError('invalid attention snapshot')
  let work = end * 4n, carry = 0n, prior: Overtime | undefined
  for (const span of state.overtime) {
    const from = checkedMillis(span.from), to = checkedMillis(span.to), start = checkedMillis(span.lastActive)
    const { rate, next } = band(start, checkedMillis(capLimit(span.cap)), from)
    const overlaps = prior && (from < BigInt(prior.to.value)
      || (start !== BigInt(prior.lastActive.value) && start < BigInt(prior.to.value)))
    if (from >= to || to > end || start > active || (start < active && to > active)
      || rate === 4 || rate !== span.rate || (next !== null && to > next)
      || checkedMillis(span.carryIn) !== carry || overlaps || (prior && adjacent(prior, span))) {
      throw new RangeError('invalid overtime segment')
    }
    work -= (to - from) * BigInt(4 - rate)
    carry = (carry + to - from) % period
    prior = span
  }
  if (workQuarters(state) !== work || checkedMillis(state.overtimeRemainder) !== carry) {
    throw new RangeError('invalid attention totals')
  }
}
