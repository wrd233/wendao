import type { Origin } from './origin'
import type { Book } from '../assets'
import type { OperationId, PersonId, Remainder, Subject } from '../contracts'
import type { Attention, Cap } from '../time'

// D1 / model/results/params.csv. Integer hundredths are authoritative; the
// numeric .rate and .mindRate are for consumers displaying the design table.
function row(name: string, realm: Cap['realm'], rate100: number, q: number, mindGate: number,
  mind100: number, mindCap: number, external: number, fullHours: number, familiar: number, stones: number) {
  const segments = !q ? [] : mindGate ? [q / 5, q * 3 / 10, q / 2] : [q]
  return Object.freeze({
    name, realm, rate100, q, segments: Object.freeze(segments), mindGate, mind100, mindCap,
    external, fullHours, familiar, stones, rate: rate100 / 100, mindRate: mind100 / 100,
  })
}

export const REALMS = Object.freeze([
  row('炼气初', '炼气', 150, 150, 0, 30, 80, 0, 24, 4, 60),
  row('炼气圆满', '炼气', 225, 1_800, 120, 30, 300, 0, 24, 4, 60),
  row('筑基初', '筑基', 300, 34_560, 0, 32, 560, 16, 36, 20, 90),
  row('筑基圆满', '筑基', 500, 237_600, 720, 44, 1_100, 16, 36, 20, 100),
  row('金丹', '金丹', 900, 712_800, 1_850, 60, 2_400, 20, 48, 28, 150),
  row('元婴', '元婴', 1_400, 2_419_200, 3_600, 80, 4_800, 24, 72, 36, 210),
  row('化神', '化神', 2_400, 1_728_000, 0, 120, 8_000, 26, 96, 44, 290),
  row('化神圆满', '化神', 3_000, 6_048_000, 9_600, 140, 12_500, 26, 96, 52, 320),
  row('炼虚', '炼虚', 4_800, 12_787_200, 14_800, 200, 19_000, 30, 120, 60, 420),
  row('合体', '合体', 7_200, 20_736_000, 21_800, 280, 28_000, 32, 144, 72, 560),
  row('大乘', '大乘', 9_600, 25_574_400, 32_400, 400, 41_000, 36, 168, 84, 720),
  row('真仙', '上界', 12_000, 0, 0, 520, 52_000, 40, 168, 1, 900),
])

export type Route = '聚气' | '运剑' | '凝神'
export type Cycle = '剑脉' | '聚灵' | '霸体' | '雷神'
export type Pattern = '气' | '剑' | '识'
export type CircuitPlan = Pattern | '均引' | '亲引'
export type Outlet = '凝露' | '淬体'
export type SupplyPlan = Readonly<{
  environment: 0 | 4 | 8 | 12
  practice: 0 | 4 | 8 | 12
  guidance: number
  medicine: number
  fuel: '静修' | '普通' | '精炼'
  partial: boolean
  borrowed: number
  mindBonus: number
  capacityBonus: number
  meridianRank: number
}>
export const BASE_SUPPLY: SupplyPlan = Object.freeze({
  environment: 0, practice: 0, guidance: 0, medicine: 0, fuel: '静修', partial: false,
  borrowed: 0, mindBonus: 0, capacityBonus: 0, meridianRank: 0,
})

export type StoneLock = Readonly<{
  subject: Subject; operation: OperationId; demand: string; count: number
}>
export type FuelBatch = Readonly<{
  points: number; endsAt: number; burnt: number; locks: readonly StoneLock[]
}>

// All state stays JSON-safe through G05. Per-row balance strings hold the same
// sub-unit ticks as the exact current qi, never a rounded count of seconds.
export type Growth = Readonly<{
  r: number; s: number; elapsedMs: number; epochMs: string; attention: Attention
  qi: number; qiCarry: Remainder; mind: number; mindCarry: Remainder
  lockedQi: number; guard: number; insight: number
  foundation: number; foundationCarry: Remainder
  outlet: Outlet; dewResidue: readonly string[]; bodyResidue: readonly string[]
  natural: readonly string[]; voluntary: number
  actor: PersonId; book: Book; fate: string | null; origin: Origin
  supply: SupplyPlan; batch: FuelBatch | null; fragments: number
  opened: readonly string[]; circuitPlan: CircuitPlan; firstPath: Pattern | null
  route: Route | null; cycle: Cycle | null; depth: number; pattern: Pattern
}>

export function checkCount(n: number, minimum = 0): number {
  if (!Number.isSafeInteger(n) || n < minimum) throw new RangeError('须为安全整数，至少 ' + minimum)
  return n
}

// G03 rates are millionths per second. One tick = 1 / (10^6 * 1000 * 4),
// enough even on quarter-speed offline intervals and 1/8-point engravings.
export const TICKS = 4_000_000_000n
export function carry(amount: bigint): Remainder {
  if (amount < 0n) throw Error('余量不能为负')
  return { unit: 'micro', numerator: (amount % TICKS).toString(), denominator: TICKS.toString() }
}

export function ticks(n: number, remainder?: Remainder): bigint {
  const whole = BigInt(checkCount(n)) * TICKS
  if (!remainder) return whole
  const d = BigInt(remainder.denominator)
  const a = BigInt(remainder.numerator)
  if (remainder.unit !== 'micro' || d <= 0n || a < 0n || a >= d || a * TICKS % d) {
    throw Error('修炼余量量纲或精度无效')
  }
  return whole + a * TICKS / d
}

export const whole = (n: bigint) => checkCount(Number(n / TICKS))
export const least = (a: bigint, b: bigint) => a < b ? a : b
export function replaceRow(list: readonly string[], r: number, amount: bigint) {
  const next = list.slice()
  next[r] = amount.toString()
  return next
}
