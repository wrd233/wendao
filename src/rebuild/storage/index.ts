import type { WorldId } from '../../game/contracts'
import {
  checkHead, ensure, equal, format, hash, join, partition,
  type Blocks, type Frame, type Head, type Snapshot,
} from './format'

export { checked, decodeSave, encodeSave, ensure, equal, hash, seal } from './format'
export type { Frame, Head, Json, Links, Snapshot } from './format'

export type Fault = 'before-facts' | 'after-facts' | 'before-debit' | 'after-debit'
  | 'before-index' | 'after-index' | 'before-pointer' | 'after-pointer' | 'after-commit'

export interface Slot { head: Head; frame: Frame }
export interface Write {
  base: Slot | null
  next: Frame
  owner: string
  original?: Uint8Array
  active: () => boolean
  review?: (actual: Snapshot) => void
  fault?: (point: Fault) => void
}
export interface Repository {
  load(): Promise<Slot>
  at(pointer: string): Promise<Frame>
  transfer(base: Head, owner: string | null): Promise<boolean>
  write(change: Write): Promise<void>
  original(pointer: string): Promise<Uint8Array>
  raw(): Promise<Uint8Array>
  close(): void
}

// A database per world avoids both cross-world object-store locks and any
// dependency on the classic game's storage or profile.
export function dbName(id: WorldId) {
  ensure(typeof id === 'string' && /^world:\S+$/u.test(id), 'invalid-world')
  return 'wendao.rebuild.g05:' + id
}

const tables = ['meta', 'records', 'facts', 'debits', 'indexes', 'originals']
function request<T>(r: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
}

// Only await requests scheduled in this transaction. No hash, plan, network
// or cross-tab round trip is allowed to make the IDB transaction inactive.
async function atomic<T>(
  db: IDBDatabase, mode: IDBTransactionMode, run: (tx: IDBTransaction) => Promise<T>, names = tables,
): Promise<T> {
  const tx = db.transaction(names, mode, { durability: 'strict' })
  const done = new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error ?? new Error('aborted'))
  })
  try {
    const result = await run(tx)
    await done
    return result
  } catch (error) {
    try { tx.abort() } catch { /* already aborted */ }
    await done.catch(() => undefined)
    throw error
  }
}

const header = async (tx: IDBTransaction): Promise<Head | undefined> =>
  request(tx.objectStore('meta').get('head'))

async function readBlocks(tx: IDBTransaction, ptr: string): Promise<Blocks> {
  const get = async (name: keyof Blocks) => {
    const value = await request(tx.objectStore(name).get(ptr))
    ensure(value !== undefined, 'missing-block:' + name)
    return value
  }
  const [records, facts, debits, indexes] = await Promise.all([
    get('records'), get('facts'), get('debits'), get('indexes'),
  ])
  return { records, facts, debits, indexes }
}

async function empty(tx: IDBTransaction) {
  const sizes = await Promise.all(tables.map(table => request(tx.objectStore(table).count())))
  return sizes.every(n => n === 0)
}

function recheck(current: Head | undefined, base: Slot, owner: string, blocks: Blocks, change: Write) {
  const { head, frame } = base
  ensure(current && current.owner === owner && current.epoch === head.epoch, 'lost-writer')
  checkHead(current, head.world)
  ensure(equal(current, head), 'head-moved')
  // Re-read the *actual* ledger and entity versions, not the page's preview.
  const { assets, sources, claims, domain } = blocks.debits
  const world = { ...blocks.records, assets }
  ensure(world.world === head.world && world.version.value === frame.snapshot.world.version.value, 'stale')
  ensure(equal(sources, frame.snapshot.sources), 'source-changed')
  change.review?.({ world, sources, claims, domain })
  // SHA was verified before planning. Compare every persisted field against
  // those verified bytes, including indexes, even on an equal-version refusal.
  ensure(equal(partition(frame), blocks), 'index-mismatch')
}

export async function connect(id: WorldId): Promise<Repository> {
  const opening = indexedDB.open(dbName(id))
  opening.onupgradeneeded = () => {
    for (const table of tables) opening.result.createObjectStore(table)
  }
  const db = await request(opening)
  db.onversionchange = () => db.close()
  function layout() {
    ensure(db.version === 1 && tables.every(table => db.objectStoreNames.contains(table)), 'unknown-format')
  }
  return {
    async load() {
      layout()
      const { head, blocks } = await atomic(db, 'readonly', async tx => {
        const head = await header(tx)
        if (!head) throw new Error(await empty(tx) ? 'not-found' : 'missing-pointer')
        checkHead(head, id)
        return { head, blocks: await readBlocks(tx, head.pointer) }
      })
      return { head, frame: await join(blocks, id, head.pointer, head) }
    },
    async at(pointer) {
      layout()
      const blocks = await atomic(db, 'readonly', tx => readBlocks(tx, pointer))
      return join(blocks, id, pointer)
    },
    async transfer(base, owner) {
      layout()
      return atomic(db, 'readwrite', async tx => {
        const current = await header(tx)
        if (!current || !equal(current, base)) return false
        checkHead(current, id)
        const epoch = (BigInt(current.epoch) + 1n).toString()
        await request(tx.objectStore('meta').put({ ...current, owner, epoch }, 'head'))
        return true
      }, ['meta'])
    },
    async write(change) {
      layout()
      const { next, base, owner, original, active, fault } = change
      const { pointer, branch, checksum } = next
      ensure(next.snapshot.world.world === id, 'wrong-world')
      const blocks = partition(next)
      await atomic(db, 'readwrite', async tx => {
        const current = await header(tx)
        if (!base) ensure(!current && await empty(tx), 'already-exists')
        else recheck(current, base, owner, await readBlocks(tx, base.head.pointer), change)
        const head: Head = { format, world: id, pointer, branch, checksum, owner, epoch: current?.epoch ?? '1' }
        const checkpoint = (point: Fault) => {
          ensure(active(), 'lost-writer')
          fault?.(point)
        }
        const add = (table: keyof Blocks) => request(tx.objectStore(table).add(blocks[table], pointer))
        checkpoint('before-facts')
        await add('records')
        await add('facts')
        checkpoint('after-facts')
        checkpoint('before-debit')
        await add('debits')
        checkpoint('after-debit')
        if (original) await request(tx.objectStore('originals').add(original, pointer))
        checkpoint('before-index')
        await add('indexes')
        checkpoint('after-index')
        checkpoint('before-pointer')
        await request(tx.objectStore('meta').put(head, 'head'))
        checkpoint('after-pointer')
        ensure(active(), 'lost-writer')
      })
    },
    async original(this: Repository, pointer) {
      const frame = await this.at(pointer)
      const key = frame.originalPointer
      ensure(key && frame.originalHash, 'no-original')
      const bytes: unknown = await atomic(db, 'readonly', tx =>
        request(tx.objectStore('originals').get(key)), ['originals'])
      ensure(bytes instanceof Uint8Array && await hash(bytes) === frame.originalHash, 'original-checksum')
      return bytes
    },
    async raw() {
      // No parsers on this path: a future format or broken record must be
      // inspectable. This diagnostic export is never treated as a playable save.
      const names = Array.from(db.objectStoreNames)
      const dump = names.length ? await atomic(db, 'readonly', tx => Promise.all(names.map(async name => {
        const store = tx.objectStore(name)
        const [keys, values] = await Promise.all([request(store.getAllKeys()), request(store.getAll())])
        return { name, keys, values }
      })), names) : []
      return new TextEncoder().encode(JSON.stringify({ databaseVersion: db.version, dump },
        (_, v) => v instanceof Uint8Array ? { bytes: [...v] } : typeof v === 'bigint' ? String(v) : v))
    },
    close: () => db.close(),
  }
}
