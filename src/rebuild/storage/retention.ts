import { derived, ensure, equal, type Blocks, type Frame } from './format'

const manifest = 'g19:retention'
const anchor = (pointer: string) => 'g19:anchor:' + pointer
const stores = ['records', 'facts', 'debits', 'indexes'] as const

export function request<T>(r: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
}

// Old branch tips, their irreversible ancestors and the original import frames
// are addressable after leaving the hot set. Keep only the source fields, the
// signed page reference and the short receipt tail, never four duplicate rows.
// Validate the redundant data before dropping it: GC must not repair corruption.
function pack({ records, facts, debits, indexes }: Blocks) {
  const { operations, changes, ...links } = indexes
  ensure(equal({ facts, operations, changes }, derived(records.receipts)), 'index-mismatch')
  return { records, debits, links }
}

async function cold(tx: IDBTransaction, pointer: string): Promise<Blocks> {
  const row: ReturnType<typeof pack> | undefined = await request(tx.objectStore('meta').get(anchor(pointer)))
  ensure(row, 'missing-block:records')
  const { records, debits, links } = row
  const { facts, operations, changes } = derived(records.receipts)
  return { records, debits, facts, indexes: { ...links, operations, changes } }
}

export async function readBlocks(tx: IDBTransaction, pointer: string, allowCold = false): Promise<Blocks> {
  const rows = await Promise.all(stores.map(key => request(tx.objectStore(key).get(pointer))))
  if (allowCold && rows.every(value => value === undefined)) return cold(tx, pointer)
  rows.forEach((value, i) => ensure(value !== undefined, 'missing-block:' + stores[i]))
  const [records, facts, debits, indexes] = rows
  return { records, facts, debits, indexes }
}

interface Retention {
  recent: string[] // by actual commit order, not UUID order or the restored version
  pinned: string[] // only pinned members still in the hot tables
}
type Edges = Pick<Frame, 'pointer' | 'previous' | 'irreversible' | 'forkedFrom' | 'originalPointer'>

function milestones(row: Edges) {
  return [row.irreversible, row.forkedFrom, row.originalPointer].filter((p): p is string => p !== null)
}

// Every restore points to the abandoned branch tip; an irreversible action
// points to its immediate pre-action frame. A milestone's older milestones
// therefore stay reachable when it leaves the window. Its own one-step backup
// is protected too. Ordinary previous links are sliding undo, not an unbounded
// mandate to keep every historical snapshot back to genesis.
export function planRetention(
  state: Retention, base: Edges | undefined, next: Edges, keepRecent: number, present?: ReadonlySet<IDBValidKey>,
) {
  const recent = [next.pointer, ...state.recent].slice(0, keepRecent + 1)
  const roots = milestones(next)
  const hot = new Set([...recent, ...roots])
  if (next.previous) hot.add(next.previous)
  const pins = new Set([...state.pinned, ...roots])
  if (base?.previous && roots.includes(base.pointer)) pins.add(base.previous)
  // A promoted cold frame was pinned before it left the hot tables. Its
  // original referrer can itself be cold, even when only previous promotes
  // it now. Carry that pin forward so later eviction restores its cold row.
  if (present) for (const pointer of hot) if (!present.has(pointer)) pins.add(pointer)
  const updated = { recent, pinned: [...pins].filter(p => hot.has(p)) }
  return { hot, pins, updated }
}

// Old G05 worlds have no window manifest. Bootstrap once, on the first
// successful write only; opening an old world remains read-only. A restore's
// logical previous can predate its actual parent by many commits.
async function bootstrap(tx: IDBTransaction, previous: Frame, keepRecent: number): Promise<Retention> {
  const entries: Blocks['indexes'][] = await request(tx.objectStore('indexes').getAll())
  const byPointer = new Map(entries.map(row => [row.pointer, row]))
  const pinned = new Set<string>()
  for (const row of entries) {
    for (const ptr of milestones(row)) {
      pinned.add(ptr)
      const earlier = byPointer.get(ptr)?.previous
      if (earlier) pinned.add(earlier)
    }
  }
  const recent: string[] = []
  let at = byPointer.get(previous.pointer)
  while (at && recent.length < keepRecent) {
    ensure(!recent.includes(at.pointer), 'invalid-retention-chain')
    recent.push(at.pointer)
    const prior = at.previous && byPointer.get(at.previous)
    at = prior && prior.branch === at.branch ? prior : at.forkedFrom ? byPointer.get(at.forkedFrom) : undefined
  }
  return { recent, pinned: [...pinned].filter(p => byPointer.has(p)) }
}

// All requests below use the caller's transaction. No asynchronous digest,
// timer, or cross-session coordination is allowed inside the write fence.
export async function collect(tx: IDBTransaction, base: Frame | undefined, next: Frame, keepRecent: number) {
  const meta = tx.objectStore('meta')
  ensure(await request(meta.getKey(anchor(next.pointer))) === undefined, 'duplicate-pointer')
  const durable: Retention | undefined = await request(meta.get(manifest))
  const state = durable ?? (base ? await bootstrap(tx, base, keepRecent) : { recent: [], pinned: [] })
  const keys = await Promise.all(stores.map(name => request(tx.objectStore(name).getAllKeys())))
  ensure(keys[0].every(key => typeof key === 'string')
    && keys.every(table => table.length === keys[0].length && table.every((key, i) => key === keys[0][i])),
    'inconsistent-block-keys')
  const present = new Set(keys[0])
  ensure(Array.isArray(state.recent) && Array.isArray(state.pinned)
    && state.recent[0] === base?.pointer
    && (!base || milestones(base).every(key => state.pinned.includes(key)))
    && [state.recent, state.pinned].every(list => new Set(list).size === list.length
      && list.every(key => typeof key === 'string' && present.has(key))), 'invalid-retention')
  const { hot, pins, updated } = planRetention(state, base, next, keepRecent, present)
  for (const pointer of hot) {
    if (present.has(pointer)) continue
    // A rollback can make an older sealed milestone an immediate target again.
    const blocks = await cold(tx, pointer)
    await Promise.all(stores.map(name => request(tx.objectStore(name).add(blocks[name], pointer))))
    await request(meta.delete(anchor(pointer)))
  }
  for (const pointer of present) {
    if (typeof pointer !== 'string' || hot.has(pointer)) continue
    if (pins.has(pointer)) {
      const packed = pack(await readBlocks(tx, pointer))
      await request(meta.add(packed, anchor(pointer)))
    }
    await Promise.all(stores.map(name => request(tx.objectStore(name).delete(pointer))))
  }
  // Original migration bytes have their own integrity path. They are never
  // collected by the snapshot sweep, even across nested imports/rollbacks.
  await request(meta.put(updated, manifest))
}
