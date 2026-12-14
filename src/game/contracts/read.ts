// Readers both validate and rebuild a fresh value. Shape declaration order is the wire key order.
export type Reader<T> = (raw: unknown, path: string) => T

export class ContractError extends Error {
  constructor(readonly path: string, readonly reason: string) {
    super(`${path}: ${reason}`)
    this.name = 'ContractError'
  }
}

export function fail(path: string, reason: string): never {
  throw new ContractError(path, reason)
}

export const text: Reader<string> = (raw, path) => {
  if (typeof raw !== 'string' || !raw.trim()) fail(path, 'expected non-blank text')
  return raw
}

export const flag: Reader<boolean> = (raw, path) => {
  if (typeof raw !== 'boolean') fail(path, 'expected boolean')
  return raw
}

export function oneOf<T extends string | number>(...allowed: T[]): Reader<T> {
  return (raw, path) => {
    for (const value of allowed) if (Object.is(raw, value)) return value
    return fail(path, 'expected ' + allowed.join(' | '))
  }
}

export function nullable<T>(reader: Reader<T>): Reader<T | null> {
  return (raw, path) => raw === null ? null : reader(raw, path)
}

function objectLike(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

export function field(raw: unknown, key: string, path: string): unknown {
  if (!objectLike(raw)) fail(path, 'expected plain record')
  const descriptor = Object.getOwnPropertyDescriptor(raw, key)
  if (!descriptor) fail(path + '.' + key, 'missing field')
  if (!descriptor.enumerable || !('value' in descriptor)) fail(path + '.' + key, 'expected data field')
  return descriptor.value
}

export function shape<T extends object>(fields: { [K in keyof T]: Reader<T[K]> }): Reader<Readonly<T>> {
  const complete = (out: Partial<T>): out is T => Object.keys(fields).every(key => Object.hasOwn(out, key))
  return (raw, path) => {
    if (!objectLike(raw)) fail(path, 'expected plain record')
    const out: Partial<T> = {}
    for (const key in fields) {
      out[key] = fields[key](field(raw, key, path), path + '.' + key)
    }
    for (const key of Reflect.ownKeys(raw)) {
      if (!Object.hasOwn(fields, key)) fail(path + '.' + String(key), 'unexpected field')
    }
    if (!complete(out)) fail(path, 'incomplete record')
    return out
  }
}

export function list<T>(item: Reader<T>, min = 0): Reader<readonly T[]> {
  return (raw, path) => {
    if (!Array.isArray(raw) || raw.length < min) fail(path, 'expected array, minimum length ' + min)
    const out: T[] = []
    for (let i = 0; i < raw.length; i++) {
      const descriptor = Object.getOwnPropertyDescriptor(raw, i)
      if (!descriptor?.enumerable || !('value' in descriptor)) fail(`${path}[${i}]`, 'expected data element')
      out.push(item(descriptor.value, `${path}[${i}]`))
    }
    if (Reflect.ownKeys(raw).length !== out.length + 1) fail(path, 'unexpected array property')
    return out
  }
}

export const empty: Reader<readonly []> = (raw, path) => {
  if (!Array.isArray(raw) || Reflect.ownKeys(raw).length !== 1 || raw.length) fail(path, 'expected empty array')
  return []
}

export function unique(seen: Set<string>, key: string, path: string) {
  if (seen.has(key)) fail(path, 'duplicate identity: ' + key)
  seen.add(key)
}
