import { fail, field, oneOf, shape, text, type Reader } from './read'

function tagged<K extends string>(raw: string, kind: K): raw is `${K}:${string}` {
  return raw.startsWith(kind + ':') && raw.length > kind.length + 1 && !/\s/u.test(raw)
}

function id<K extends string>(kind: K): Reader<`${K}:${string}`> {
  return (raw, path) => {
    const value = text(raw, path)
    if (!tagged(value, kind)) fail(path, 'expected ' + kind + ':<id> without whitespace')
    return value
  }
}

export const worldId = id('world')
export const personId = id('person')
export const itemId = id('item')
export const batchId = id('batch')
export const operationId = id('op')
export const eventId = id('event')
export const ruleVersion = id('rule')
export type WorldId = ReturnType<typeof worldId>
export type PersonId = ReturnType<typeof personId>
export type ItemId = ReturnType<typeof itemId>
export type BatchId = ReturnType<typeof batchId>
export type OperationId = ReturnType<typeof operationId>
export type EventId = ReturnType<typeof eventId>
export type RuleVersion = ReturnType<typeof ruleVersion>
export type Subject = ItemId | BatchId
export const subject: Reader<Subject> = (raw, path) => {
  const value = text(raw, path)
  if (!tagged(value, 'item') && !tagged(value, 'batch')) fail(path, 'expected item or batch identity')
  return value
}

export const decimal: Reader<string> = (raw, path) => {
  if (typeof raw !== 'string' || !/^(0|[1-9][0-9]*)$/.test(raw)) {
    fail(path, 'expected canonical unsigned decimal string')
  }
  return raw
}

export const positive: Reader<string> = (raw, path) => {
  const value = decimal(raw, path)
  if (value === '0') fail(path, 'must be positive')
  return value
}

type Unit = 'ms' | 'piece' | 'micro' | 'version' | 'sequence' | 'draw'
export type Measure<U extends Unit> = Readonly<{ unit: U; value: string }>
export type Millis = Measure<'ms'>
export type Pieces = Measure<'piece'>
export type Micros = Measure<'micro'>
export type Version = Measure<'version'>
export type Amount = Pieces | Micros

// No JS number input, even for small quantities. The wire always contains the unit and decimal.
function measured<U extends Unit>(unit: U) {
  return (input: string | bigint): Measure<U> => ({
    unit, value: decimal(typeof input === 'bigint' ? input.toString() : input, '$.value'),
  })
}
export const ms = measured('ms')
export const pieces = measured('piece')
export const micros = measured('micro')
export const version = measured('version')
export const sequence = measured('sequence')
export const draw = measured('draw')

export function measure<U extends Unit>(unit: U): Reader<Measure<U>> {
  return shape({ unit: oneOf(unit), value: decimal })
}
const pieceAmount = measure('piece')
const microAmount = measure('micro')
export const amount: Reader<Amount> = (raw, path) => {
  const unit = oneOf('piece', 'micro')(field(raw, 'unit', path), path + '.unit')
  return unit === 'piece' ? pieceAmount(raw, path) : microAmount(raw, path)
}

const fraction = shape({ unit: oneOf('piece', 'micro'), numerator: decimal, denominator: positive })
export type Remainder = ReturnType<typeof fraction>
export const remainder: Reader<Remainder> = (raw, path) => {
  const result = fraction(raw, path)
  if (BigInt(result.numerator) >= BigInt(result.denominator)) fail(path + '.numerator', 'must be below denominator')
  return result
}
