import { ContractError, micros, pieces, type Amount, type PersonId, type Title } from '../contracts'
import type { Material } from './model'

export class Refusal extends Error {}

export function requireThat(condition: unknown, reason: string): asserts condition {
  if (!condition) throw new Refusal(reason)
}

export function explain(error: unknown): string {
  if (error instanceof ContractError) return error.path + ': ' + error.reason
  if (error instanceof Refusal) return error.message
  return 'invalid-input'
}

export function label(value: string) {
  requireThat(typeof value === 'string' && value.trim(), 'missing-label')
  return value
}

export function person(value: PersonId) {
  requireThat(typeof value === 'string' && /^person:\S+$/u.test(value), 'invalid-person')
  return value
}

export function amount(unit: Amount['unit'], n: bigint | string): Amount {
  requireThat(unit === 'piece' || unit === 'micro', 'invalid-unit')
  return unit === 'piece' ? pieces(n) : micros(n)
}

export function count(value: Amount, unit: Amount['unit'], allowZero = false): bigint {
  requireThat(value.unit === unit, 'unit-mismatch')
  requireThat(typeof value.value === 'string' && Object.keys(value).length === 2, 'invalid-amount')
  const n = BigInt(amount(unit, value.value).value)
  requireThat(allowZero || n > 0n, 'zero-quantity')
  return n
}

export function checkMaterial(value: Material) {
  label(value.name)
  label(value.nature)
  requireThat(Object.keys(value).length === 3, 'invalid-material')
  amount(value.unit, 0n)
}

// Stable command identity includes the target, terms, split positions, rule and reason.
// It is not a hash or an authorization token. Never decode narrative text to recover rights.
export function canonical(value: unknown): string {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return JSON.stringify(value)
  if (typeof value === 'number') {
    requireThat(Number.isSafeInteger(value) && !Object.is(value, -0), 'invalid-number')
    return String(value)
  }
  requireThat(typeof value === 'object', 'invalid-record')
  const array = Array.isArray(value)
  const proto = Object.getPrototypeOf(value)
  requireThat(array || proto === Object.prototype || proto === null, 'invalid-record')
  const keys = Object.keys(value)
  requireThat(Reflect.ownKeys(value).length === keys.length + (array ? 1 : 0), 'invalid-record')
  const data = (key: string) => {
    const field = Object.getOwnPropertyDescriptor(value, key)
    requireThat(field?.enumerable && 'value' in field, 'invalid-record')
    return canonical(field.value)
  }
  if (array) {
    requireThat(keys.length === value.length && keys.every((k, i) => k === String(i)), 'invalid-array')
    return '[' + keys.map(data).join(',') + ']'
  }
  return '{' + keys.sort().map(k => JSON.stringify(k) + ':' + data(k)).join(',') + '}'
}

export const same = (a: unknown, b: unknown) => canonical(a) === canonical(b)

export function owners(title: Title): readonly PersonId[] {
  return title.kind === 'sole' ? [title.owner] : title.shares.map(s => s.owner)
}

// A scope is one complete title, not a sum of per-person positions. Rational comparison is exact.
export function sameTitle(a: Title, b: Title) {
  if (a.kind === 'sole') return b.kind === 'sole' && a.owner === b.owner
  if (b.kind !== 'shared' || a.shares.length !== b.shares.length) return false
  return a.shares.every(x => b.shares.some(y => x.owner === y.owner &&
    BigInt(x.numerator) * BigInt(y.denominator) === BigInt(y.numerator) * BigInt(x.denominator)))
}
