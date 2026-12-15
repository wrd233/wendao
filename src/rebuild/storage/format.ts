import {
  decodeWorld, encodeWorld, readWorld, version, type OperationId, type Receipt, type WorldId, type WorldRecord,
} from '../../game/contracts'
import { attach, checkpoint, planArchive, threshold, type Frontier, type Prefix } from './archive'
import { ensure, hash } from './integrity'

export { ensure, hash } from './integrity'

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
// The storage commitment authenticates a short tail and the digest of its
// exact prefix. Never change the G02 document used by callers or save files.
function physical(snapshot: Snapshot, archive?: Frontier) {
  if (!archive) return snapshot
  const world = snapshot.world
  return { ...snapshot, world: { ...world, receipts: world.receipts.slice(archive.count) } }
}

function freeze(value: unknown) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const item of Object.values(value)) freeze(item)
    Object.freeze(value)
  }
}

const archived = new WeakSet<Snapshot>()
const settled = new WeakSet<readonly Receipt[]>()

// Domain inputs have their own mutable shell and metadata. Once sealed,
// Receipt and its children are already deeply readonly per G02. Share only
// those immutable values internally. Session.query()/notifications still clone.
export function forDomain(snapshot: Snapshot): Snapshot {
  const receipts = snapshot.world.receipts
  if (!settled.has(receipts)) return structuredClone(snapshot)
  const copy = structuredClone({ ...snapshot, world: { ...snapshot.world, receipts: [] } })
  return { ...copy, world: { ...copy.world, receipts: receipts.slice() } }
}

// Admission has checked this precise prefix before. Retain identical,
// immutable entries after a full readWorld proof instead of freezing N rows.
export function checkedAppend(base: Snapshot, raw: Snapshot): Snapshot {
  const snapshot = checked(raw)
  if (!archived.has(base)) return snapshot
  const before = base.world.receipts
  ensure(raw.world.receipts.length === before.length + 1
    && before.every((receipt, i) => receipt === raw.world.receipts[i]), 'invalid-prefix')
  const receipts = [...before, snapshot.world.receipts[before.length]]
  freeze(receipts)
  settled.add(receipts)
  return { ...snapshot, world: { ...snapshot.world, receipts } }
}

async function build(snapshot: Snapshot, links: Links, pointer: string, archive?: Frontier): Promise<Frame> {
  const body = { ...links, pointer, snapshot: physical(snapshot, archive), ...(archive ? { archive } : {}) }
  const checksum = await hash(encoder.encode(canonical(body)))
  const frame = { ...links, pointer, snapshot, checksum }
  if (archive) {
    freeze(frame)
    archived.add(snapshot)
    settled.add(snapshot.world.receipts)
    attach(frame, archive)
  }
  return frame
}

// Only used for Session's private, checked prepare() result. Reuse a sealed
// prefix iff the appended elements are the exact same immutable receipts.
export async function sealAppend(snapshot: Snapshot, links: Links, base: Frame): Promise<Frame> {
  const rows = snapshot.world.receipts
  if (checkpoint(base)) {
    ensure(archived.has(base.snapshot) && rows.length === base.snapshot.world.receipts.length + 1
      && base.snapshot.world.receipts.every((r, i) => rows[i] === r), 'invalid-prefix')
  }
  const plan = await planArchive(rows, base)
  const frame = await build(snapshot, links, crypto.randomUUID(), plan?.frontier)
  if (plan) attach(frame, plan.frontier, plan.additions)
  return frame
}

export async function seal(snapshot: Snapshot, links: Links, pointer: string = crypto.randomUUID()): Promise<Frame> {
  const value = checked(snapshot)
  const plan = await planArchive(value.world.receipts)
  const frame = await build(value, links, pointer, plan?.frontier)
  if (plan) attach(frame, plan.frontier, plan.additions)
  return frame
}

// Structured cloning a public Frame strips its private materialization plan.
// Re-derive and authenticate the exact projection before opening a transaction.
// A legacy long frame can have a perfectly valid *uncompacted* G05/1 checksum.
export async function normalizeFrame(frame: Frame) {
  if (checkpoint(frame) || frame.snapshot.world.receipts.length <= threshold) return frame
  const { snapshot, pointer, checksum, ...links } = frame
  const compact = await seal(snapshot, links, pointer)
  if (compact.checksum === checksum) return compact
  const legacy = await build(compact.snapshot, links, pointer)
  ensure(legacy.checksum === checksum, 'checksum')
  return legacy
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

export function derived(receipts: readonly Receipt[]) {
  return {
    facts: receipts.flatMap(r => r.result.facts.map(({ event, source }) => ({ event, source }))),
    operations: receipts.map(r => r.command.operation),
    changes: receipts.flatMap(r => r.result.changes),
  }
}

export function partition(frame: Frame) {
  const { snapshot, ...links } = frame
  const archive = checkpoint(frame)
  const { world, ...metadata } = physical(snapshot, archive)
  const { assets, ...records } = world
  const { facts, operations, changes } = derived(records.receipts)
  return {
    records, facts, debits: { ...metadata, assets },
    indexes: { ...links, operations, changes, ...(archive ? { archive } : {}) },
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

export async function join(
  blocks: Blocks, id: WorldId, at: string, current?: Head, prefix?: Prefix, cached?: Frame,
): Promise<Frame> {
  const { indexes, records, debits } = blocks
  const { branch, previous, irreversible, forkedFrom, originalPointer, originalHash } = indexes
  const { assets, domain, sources, claims } = debits
  ensure(typeof branch === 'string' && branch && [previous, irreversible, forkedFrom, originalPointer, originalHash]
    .every(link => link === null || (typeof link === 'string' && link)), 'invalid-links')
  ensure((originalPointer === null) === (originalHash === null), 'invalid-import-link')
  const archive = indexes.archive
  ensure(archive ? prefix && equal(archive, prefix.frontier) && prefix.rows.length === archive.count
    : !prefix && !Object.hasOwn(indexes, 'archive'), 'invalid-archive-prefix')
  // Reuse only our own deeply frozen, verified frame. A matching version or
  // digest alone is not enough: compare every hot block and its archive root.
  const warm = archive && cached && checkpoint(cached) && cached.pointer === at
    && cached.checksum === indexes.checksum && equal(partition(cached), blocks)
  const receipts = prefix ? [...prefix.rows, ...records.receipts] : records.receipts
  const frame = warm ? cached : await build(
    checked({ world: { ...records, receipts, assets }, domain, sources, claims }),
    { branch, previous, irreversible, forkedFrom, originalPointer, originalHash }, at, archive,
  )
  ensure(frame.snapshot.world.world === id, 'wrong-world')
  ensure(frame.checksum === indexes.checksum
    && (!current || (current.checksum === frame.checksum && current.branch === branch && current.pointer === at)), 'checksum')
  if (!warm) ensure(equal(partition(frame), blocks), 'index-mismatch')
  return frame
}
