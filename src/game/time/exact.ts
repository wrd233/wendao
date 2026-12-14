import { micros, ms, pieces, type Amount, type Millis, type Remainder } from '../contracts'
import { checkedMillis } from './clock'

export type Quarters = 0 | 1 | 2 | 4

function gcd(a: bigint, b: bigint): bigint {
  while (b) [a, b] = [b, a % b]
  return a
}

function fraction(carry: Remainder, amount: Amount, period: Millis, rate: Quarters) {
  if (amount.unit !== carry.unit || !['piece', 'micro'].includes(amount.unit)) throw Error('rate unit mismatch')
  if (![0, 1, 2, 4].includes(rate)) throw Error('invalid work rate')
  const numerator = BigInt(pieces(carry.numerator).value)
  const denominator = BigInt(pieces(carry.denominator).value)
  const interval = checkedMillis(period)
  if (!interval || numerator >= denominator) throw Error('invalid period or remainder')
  const per = BigInt(pieces(amount.value).value)
  return { numerator, denominator, per: rate ? per : 0n, divisor: rate ? interval * (4n / BigInt(rate)) : interval }
}

// One integer division for arbitrarily many unobserved cycles. Use the common
// denominator, not one rounded millisecond or one rounding per host call.
export function accumulate(carry: Remainder, elapsed: Millis, amount: Amount, period: Millis, rate: Quarters = 4) {
  const { numerator, denominator, per, divisor } = fraction(carry, amount, period, rate)
  const duration = checkedMillis(elapsed)
  const scale = duration && per ? divisor / gcd(divisor, denominator) : 1n
  const base = denominator * scale
  const total = numerator * scale + duration * per * base / divisor
  const measure = amount.unit === 'piece' ? pieces : micros
  return {
    whole: measure(total / base),
    remainder: { unit: carry.unit, numerator: String(total % base), denominator: String(base) },
  }
}

// Earliest integer millisecond that can deliver an observable unit.
export function untilWhole(carry: Remainder, amount: Amount, period: Millis, rate: Quarters = 4): Millis | null {
  const { numerator, denominator, per, divisor } = fraction(carry, amount, period, rate)
  if (!per) return null
  const speed = per * denominator
  return ms(((denominator - numerator) * divisor + speed - 1n) / speed)
}
