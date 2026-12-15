// Adapter boundary only. Never coerce, fill defaults or replace the caller's
// object: recovery still checks the full replay, custody and balances.
import { readWorld } from '../../game/contracts'
import type { Book, Movement } from '../../game/assets'

export type Guard = (value: unknown, path: string) => void

function fail(path: string, expected: string): never {
  throw new Error(path + ': expected ' + expected)
}

export function record(v: unknown, p: string): asserts v is Record<string, unknown> {
  if (v === null || typeof v !== 'object' || Array.isArray(v) ||
    (Object.getPrototypeOf(v) !== Object.prototype && Object.getPrototypeOf(v) !== null)) fail(p, 'object')
}

export function array(v: unknown, p: string): asserts v is unknown[] {
  if (!Array.isArray(v)) fail(p, 'array')
}

export function text(v: unknown, p: string): asserts v is string {
  if (typeof v !== 'string') fail(p, 'string')
}

export function nonempty(v: unknown, p: string): asserts v is string {
  text(v, p)
  if (!v.trim()) fail(p, 'nonempty string')
}

export function flag(v: unknown, p: string): asserts v is boolean {
  if (typeof v !== 'boolean') fail(p, 'boolean')
}

export function integer(v: unknown, p: string): asserts v is number {
  if (!Number.isSafeInteger(v) || Object.is(v, -0)) fail(p, 'safe integer')
}

export function natural(v: unknown, p: string): asserts v is number {
  integer(v, p)
  if (v < 0) fail(p, 'nonnegative integer')
}

export const oneOf = (...choices: readonly (number | string | boolean)[]): Guard => (v, p) => {
  if (!choices.some(choice => Object.is(v, choice))) fail(p, choices.join(' | '))
}
export const nullable = (guard: Guard): Guard => (v, p) => { if (v !== null) guard(v, p) }
export const optional = (guard: Guard): Guard => (v, p) => { if (v !== undefined) guard(v, p) }
export const list = (guard: Guard, length?: number): Guard => (v, p) => {
  array(v, p)
  if (length !== undefined && v.length !== length) fail(p, 'length ' + length)
  for (let i = 0; i < v.length; i++) {
    if (!Object.hasOwn(v, i)) fail(p + '[' + i + ']', 'array entry')
    guard(v[i], p + '[' + i + ']')
  }
}

// At a fixed format version, reject both unknown keys and missing required
// keys. An absent optional key is different from an explicit undefined value.
export function fields<T extends object>(spec: { [K in keyof T]-?: Guard }): Guard {
  const entries = Object.entries<Guard>(spec)
  return (v, p) => {
    record(v, p)
    for (const [key, guard] of entries) {
      const path = p + '.' + key
      const own = Object.hasOwn(v, key)
      if (own && v[key] === undefined) fail(path, 'JSON value')
      guard(own ? v[key] : undefined, path)
    }
    for (const key of Object.keys(v)) if (!Object.hasOwn(spec, key)) fail(p + '.' + key, 'known field')
  }
}

export function variant(shapes: Record<string, Record<string, Guard>>): Guard {
  const choices = new Map(Object.entries(shapes).map(([kind, rest]) => [kind, fields({ kind: oneOf(kind), ...rest })]))
  return (v, p) => {
    record(v, p)
    const next = typeof v.kind === 'string' && choices.get(v.kind)
    if (!next) fail(p + '.kind', 'known variant')
    next(v, p)
  }
}

export function match(pattern: RegExp): Guard {
  return (v, p) => { if (typeof v !== 'string' || !pattern.test(v)) fail(p, pattern.source) }
}
export const decimal = match(/^(0|[1-9]\d*)$/u)
export const person = match(/^person:\S+$/u)
export const operation = match(/^op:\S+$/u)
export const subject = match(/^(item|batch):\S+$/u)
export const event = match(/^event:\S+$/u)
export const millis = fields({ unit: oneOf('ms'), value: decimal })
export const amount = fields({ unit: oneOf('piece', 'micro'), value: decimal })
export const position = fields({ at: millis, event, stage: oneOf(0, 1, 2, 3, 4, 5, 6),
  sequence: fields({ unit: oneOf('sequence'), value: decimal }) })

// G04 has no standalone decoder for a history sidecar. Check the shape
// before exposing a movement, not merely the fact that history is an array.
const title = variant({
  sole: { owner: person },
  shared: { shares: list(fields({ owner: person, numerator: decimal, denominator: decimal })) },
})
const material = fields({ name: nonempty, nature: nonempty, unit: oneOf('piece', 'micro') })
const portion = fields({ material, quantity: amount })
const recipe = fields({ id: nonempty, input: portion, output: portion })
const target = fields({ subject: match(/^batch:\S+$/u), position })
const use = oneOf('feed', 'ship', 'consume')
const move = { to: person, site: nonempty, split: optional(target) }
const demand = { demand: nonempty, lock: optional(operation) }
const action = variant({
  catalogue: { site: nonempty }, receive: { source: nonempty, material, title, site: nonempty },
  loan: move, gift: move, pay: move, return: {}, reserve: { demand: nonempty, use },
  release: { lock: operation }, feed: { ...demand, recipe, site: nonempty, split: optional(target) },
  finish: { product: target, site: nonempty },
  ship: { ...demand, carrier: person, route: nonempty, to: person, destination: nonempty,
    terms: nonempty, split: optional(target) },
  recall: {}, arrive: {}, back: {}, consume: demand, destroy: {}, consign: { floor: amount },
  withdraw: { consent: optional(operation) },
})
const home = { home: nonempty, custodian: person }
const lot = fields({
  asset: fields({
    subject, origin: event, custody: event, title, holder: person, state: oneOf('stock', 'loan', 'in-process', 'in-transit'),
    users: list(person), disposers: list(person), quantity: amount,
    reservations: list(fields({ operation, quantity: amount })),
  }),
  root: subject, material, site: nonempty, locks: list(fields({ operation, demand: nonempty, use })),
  placement: variant({
    stock: {}, loan: home, 'in-process': { recipe, demand: nonempty },
    'in-transit': { ...home, to: person, destination: nonempty, terms: nonempty, returning: flag, demand: nonempty },
  }),
})
export const history = list(fields<Movement>({
  request: fields({
    world: match(/^world:\S+$/u), seen: fields({ unit: oneOf('version'), value: decimal }),
    authority: fields({ kind: oneOf('natural', 'direct', 'delegated'), basis: nonempty }),
    operation, actor: person, position, rules: match(/^rule:\S+$/u), subject, quantity: nullable(amount), action, reason: nonempty,
  }),
  verdict: fields({
    permitted: flag, coSigners: optional(list(person)), principal: optional(person),
    source: optional(fields({ id: nonempty, subject, title, site: nonempty, material, quantity: amount })),
  }),
  legs: list(fields({ event, subject, before: nullable(lot), after: nullable(lot), quantity: amount })),
  legacy: optional(fields({ commandAction: nonempty, settledLoan: optional(person) })),
}))

export const book = fields<Book>({
  world(v, path) {
    try { readWorld(v) } catch (e) { fail(path, 'G02 world (' + (e instanceof Error ? e.message : 'invalid') + ')') }
  },
  history,
})
