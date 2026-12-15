import type { Receipt } from '../../game/contracts'
import { ensure, hash } from './integrity'

// G02/1 is a *complete* ledger: a new fact can cite an old one and current
// assets can still belong to the first operation. Cut storage, not semantics.
// Pages are content-addressed by their predecessor and exact G02 receipt bytes.
// A fork shares its prefix, but cannot see receipts from the discarded suffix.
export interface Frontier { hash: string; count: number }
interface Page { parent: string | null; text: string }
interface Entry { digest: string; page: Page }
interface Plan { frontier: Frontier; additions: Entry[] }
interface Read { frontier: Frontier; stack: Entry[] }
export interface Prefix { frontier: Frontier; rows: readonly unknown[] }

export const threshold = 256
const width = 32
const key = (digest: string) => 'receipt-page:' + digest
const encoder = new TextEncoder()
const digestOf = (p: Page) => hash(encoder.encode(JSON.stringify([p.parent, p.text])))
const digestKey = (s: unknown): s is string => typeof s === 'string' && /^[a-f0-9]{64}$/.test(s)
const plans = new WeakMap<object, Plan>()

export function checkpoint(frame: object) {
  return plans.get(frame)?.frontier
}

export function attach(frame: object, frontier: Frontier, additions: Entry[] = []) {
  plans.set(frame, { frontier, additions })
}

// The optional base is used only by the verified, one-receipt append path.
// Imports, public seal() calls and first writes to legacy saves start at zero.
export async function planArchive(rows: readonly Receipt[], base?: object): Promise<Plan | undefined> {
  if (rows.length <= threshold) return
  const previous = base && checkpoint(base)
  const additions: Entry[] = []
  let count = previous?.count ?? 0
  let parent = previous?.hash ?? null
  // Leave at least the latest receipt in the hot record, even at a boundary.
  while (rows.length - count > width) {
    const page: Page = { parent, text: JSON.stringify(rows.slice(count, count + width)) }
    parent = await digestOf(page)
    additions.push({ digest: parent, page })
    count += width
  }
  ensure(parent && count < rows.length, 'invalid-archive-length')
  return { frontier: { hash: parent, count }, additions }
}

function request<T>(req: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function isPage(raw: unknown): raw is Page {
  return !!raw && typeof raw === 'object' && Object.keys(raw).length === 2
    && 'parent' in raw && (raw.parent === null || digestKey(raw.parent))
    && 'text' in raw && typeof raw.text === 'string'
}

function matches(raw: unknown, page: Page) {
  return isPage(raw) && raw.parent === page.parent && raw.text === page.text
}

// Cache only verified immutable page bytes, never untrusted mutable snapshots.
// New connections independently read and hash every page from the head back
// to genesis. Warm reads compare the actual stored bytes of every ancestor
// with that proof. Even a missing interior page must stop publication.
export class Archive {
  private readonly cache = new Map<string, { page: Page; rows: unknown[] }>()

  async read(tx: IDBTransaction, frontier?: Frontier): Promise<Read | undefined> {
    if (frontier === undefined) return
    ensure(frontier && digestKey(frontier.hash) && Number.isSafeInteger(frontier.count)
      && frontier.count >= threshold && frontier.count % width === 0
      && Object.keys(frontier).length === 2, 'invalid-archive')
    const meta = tx.objectStore('meta')
    const stack: Entry[] = []
    const visited = new Set<string>()
    let digest: string | null = frontier.hash
    const checks: Entry[] = []
    while (digest !== null) {
      ensure(!visited.has(digest) && stack.length * width < frontier.count, 'invalid-archive-chain')
      visited.add(digest)
      const prior = this.cache.get(digest)
      const page: unknown = prior ? prior.page : await request(meta.get(key(digest)))
      ensure(isPage(page), 'missing-archive-page')
      // Schedule cached ancestors together, not a transaction round trip per row.
      if (prior) checks.push({ digest, page })
      stack.push({ digest, page })
      digest = page.parent
    }
    await Promise.all(checks.map(async entry => {
      const raw: unknown = await request(meta.get(key(entry.digest)))
      ensure(isPage(raw), 'missing-archive-page')
      ensure(matches(raw, entry.page), 'archive-checksum')
    }))
    ensure(stack.length * width === frontier.count, 'invalid-archive-count')
    return { frontier, stack }
  }

  // Never wait for WebCrypto during an IDB transaction.
  async verify(read?: Read): Promise<Prefix | undefined> {
    if (!read) return
    const rows: unknown[] = []
    for (const { digest, page } of read.stack.reverse()) {
      let cached = this.cache.get(digest)
      if (!cached) {
        ensure(await digestOf(page) === digest, 'archive-checksum')
        const batch: unknown = JSON.parse(page.text)
        ensure(Array.isArray(batch) && batch.length === width && JSON.stringify(batch) === page.text, 'invalid-archive-page')
        cached = { page, rows: batch }
        this.cache.set(digest, cached)
      } else ensure(matches(page, cached.page), 'archive-checksum')
      rows.push(...cached.rows)
    }
    return { frontier: read.frontier, rows }
  }

  // All new pages are in the very same transaction as the head publication.
  async write(tx: IDBTransaction, next: object) {
    const plan = plans.get(next)
    if (!plan) return
    const meta = tx.objectStore('meta')
    const parent = plan.additions.length ? plan.additions[0].page.parent : plan.frontier.hash
    if (parent) {
      // Bind the planning proof to the actual pages in this writing transaction.
      const count = plan.frontier.count - width * plan.additions.length
      const prefix = await this.read(tx, { hash: parent, count })
      ensure(prefix?.stack.every(entry => this.cache.has(entry.digest)), 'unverified-archive')
    }
    for (const { digest, page } of plan.additions) {
      const id = key(digest)
      const existing: unknown = await request(meta.get(id))
      if (existing === undefined) await request(meta.add(page, id))
      else ensure(matches(existing, page), 'archive-checksum')
    }
  }
}
