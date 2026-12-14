import {
  decodeWorld, encodeWorld, readWorld, version, type OperationId, type WorldId, type WorldRecord,
} from '../../game/contracts'

export type Json = null | string | boolean | number | Json[] | { [key: string]: Json }
export interface Snapshot {
  world: WorldRecord
  domain: Json
  sources: Record<string, string>
  claims: Record<string, OperationId>
}

export const format = 'G05/1'
export interface Head {
  format: typeof format
  world: WorldId
  pointer: string
  branch: string
  checksum: string
  owner: string | null
  epoch: string
}

export interface Links {
  branch: string
  previous: string | null
  irreversible: string | null
  forkedFrom: string | null
  originalPointer: string | null
  originalHash: string | null
}

export interface Frame extends Links {
  pointer: string
  snapshot: Snapshot
  checksum: string
}

export function ensure(test: unknown, reason: string): asserts test {
  if (!test) throw new Error(reason)
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)
}

function exact(value: unknown, keys: string[]) {
  ensure(record(value) && keys.length === Object.keys(value).length
    && keys.every(k => Object.hasOwn(value, k)), 'invalid-fields')
}

// Extra domain state is deliberately plain JSON. Fractions, clocks and large
// quantities must be represented as decimal strings, not JS approximations.
function json(value: unknown): Json {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value
  if (typeof value === 'number' && Number.isSafeInteger(value) && !Object.is(value, -0)) return value
  if (Array.isArray(value)) {
    ensure(Reflect.ownKeys(value).length === value.length + 1, 'non-json-array')
    return Array.from(value, json)
  }
  ensure(record(value) && Reflect.ownKeys(value).length === Object.keys(value).length, 'non-json-value')
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, json(value[key])]))
}

export const canonical = (value: unknown) => JSON.stringify(json(value))
export const equal = (left: unknown, right: unknown) => canonical(left) === canonical(right)

export function checked(input: unknown): Snapshot {
  ensure(record(input), 'invalid-snapshot')
  exact(input, ['world', 'sources', 'claims', 'domain'])
  const world = readWorld(input.world)
  ensure(record(input.sources) && record(input.claims), 'invalid-metadata')
  const sources = Object.fromEntries(Object.entries(input.sources).map(([key, value]) => {
    ensure(key.trim() && typeof value === 'string', 'invalid-source')
    return [key, version(value).value]
  }))
  for (const asset of world.assets) ensure(Object.hasOwn(sources, asset.subject), 'missing-source:' + asset.subject)
  const accepted = new Map(world.receipts.filter(r => r.result.status === 'accepted')
    .map(r => [String(r.command.operation), r.command.operation]))
  const claims = Object.fromEntries(Object.entries(input.claims).map(([scope, op]) => {
    const id = typeof op === 'string' && accepted.get(op)
    ensure(scope.trim() && id, 'invalid-claim:' + scope)
    return [scope, id]
  }))
  return { world, sources, claims, domain: json(input.domain) }
}

const encoder = new TextEncoder()
export async function hash(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes))
  return Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('')
}

export async function seal(snapshot: Snapshot, links: Links, pointer: string = crypto.randomUUID()): Promise<Frame> {
  const body = { ...links, pointer, snapshot: checked(snapshot) }
  const checksum = await hash(encoder.encode(canonical(body)))
  return { ...body, checksum }
}

// Keep the G02 document as text through the outer parser. Parsing stage/schema
// as ordinary JS numbers first would undo G02's exact decimal-token checks.
export async function encodeSave(snapshot: Snapshot): Promise<Uint8Array> {
  const { world, ...rest } = checked(snapshot)
  const content = canonical({ ...rest, world: encodeWorld(world) })
  return encoder.encode(JSON.stringify({ format, content, checksum: await hash(encoder.encode(content)) }))
}

export async function decodeSave(bytes: Uint8Array): Promise<Snapshot> {
  const wire: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  ensure(record(wire) && wire.format === format, 'unknown-format')
  exact(wire, ['format', 'content', 'checksum'])
  ensure(typeof wire.content === 'string' && wire.checksum === await hash(encoder.encode(wire.content)), 'checksum')
  const body: unknown = JSON.parse(wire.content)
  ensure(record(body) && typeof body.world === 'string' && canonical(body) === wire.content, 'invalid-content')
  return checked({ ...body, world: decodeWorld(body.world) })
}

export function partition(frame: Frame) {
  const { snapshot, ...links } = frame
  const { world, ...metadata } = snapshot
  const { assets, ...records } = world
  return {
    records,
    facts: records.receipts.flatMap(r => r.result.facts.map(({ event, source }) => ({ event, source }))),
    debits: { ...metadata, assets },
    indexes: {
      ...links,
      operations: records.receipts.map(r => r.command.operation),
      changes: records.receipts.flatMap(r => r.result.changes),
    },
  }
}
export type Blocks = ReturnType<typeof partition>

export function checkHead(head: Head, id: WorldId) {
  ensure(head?.format === format, 'unknown-format')
  ensure(head.world === id && typeof head.pointer === 'string' && head.pointer
    && typeof head.branch === 'string' && head.branch && typeof head.epoch === 'string'
    && (head.owner === null || (typeof head.owner === 'string' && head.owner)), 'invalid-head')
  version(head.epoch)
}

export async function join(blocks: Blocks, id: WorldId, at: string, current?: Head): Promise<Frame> {
  const { indexes, records, debits } = blocks
  const { branch, previous, irreversible, forkedFrom, originalPointer, originalHash } = indexes
  const { assets, domain, sources, claims } = debits
  ensure(typeof branch === 'string' && branch && [previous, irreversible, forkedFrom, originalPointer, originalHash]
    .every(link => link === null || (typeof link === 'string' && link)), 'invalid-links')
  ensure((originalPointer === null) === (originalHash === null), 'invalid-import-link')
  const frame = await seal({ world: { ...records, assets }, domain, sources, claims },
    { branch, previous, irreversible, forkedFrom, originalPointer, originalHash }, at)
  ensure(frame.snapshot.world.world === id, 'wrong-world')
  ensure(frame.checksum === indexes.checksum
    && (!current || (current.checksum === frame.checksum && current.branch === branch && current.pointer === at)), 'checksum')
  ensure(equal(partition(frame), blocks), 'index-mismatch')
  return frame
}
