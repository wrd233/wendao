import { buildMarketDaoSyncPayload, type MarketDaoSyncPayload } from './worldBridge'
import { SAVE_KEY } from '../../saveKey'
import { saveSession } from '../../store/saveSession'
import { useWorldStore } from '../../store/worldStore'
import { grantCurio, reconcileCurios } from '../curioEngine'
import { serializeSave } from '../saveEngine'
import { blank, identity, marketKey, matchesMain, openPage, sealPage, stamp, type Gift, type Page } from './archive'
import type { GameState } from '../../types/game'

type World = ReturnType<typeof useWorldStore.getState>
type Reply<Book> = { ok: true; book: Book } | { ok: false; error: string }

const stale = '存档已更新，请重新进入。'
const blocked = '暂时护不住这册书，可先演练。'
const fail = (error: string) => ({ ok: false as const, error })

function finish(page: Page, gift: Gift) {
  const reward = page.night!.reward
  reward.stones += gift.stones
  if (gift.curio) reward.curios.push(gift.curio)
}

function read(s: World) {
  const raw = localStorage.getItem(marketKey)
  const page = openPage(s, identity(s, saveSession.beforeReplace()), raw)
  if (page.pending) {
    // A crashed writer already consumed this action. Confirm if the exact
    // new main scroll is still present. Even in doubt, never pay a second time.
    const main = localStorage.getItem(SAVE_KEY)
    if (main && stamp(main) === page.pending.imprint) finish(page, page.pending)
    else page.night!.reward.uncertain = true
    delete page.pending
  }
  return { raw, page }
}

function put(value: string) {
  localStorage.setItem(marketKey, value)
  return localStorage.getItem(marketKey) === value
}

// Two localStorage keys are not atomic. The first write spends the entitlement
// and pins the resulting night before V21 changes. A known failed write may
// undo that hold only if BOTH predecessor bytes are still exactly as expected.
function deliver(s: World, page: Page, gift: Gift, main: string, raw: string) {
  const spiritStones = s.spiritStones + gift.stones
  if (!Number.isFinite(spiritStones) || spiritStones > Number.MAX_SAFE_INTEGER || spiritStones <= s.spiritStones) return
  const item = gift.curio ? grantCurio(s, gift.curio) : {}
  const patch = { spiritStones, ...reconcileCurios({ ...s, ...item }) }
  const now = s.idleClock ? Math.max(s.lastSavedAt, Date.now()) : s.lastSavedAt
  const candidate = serializeSave({ ...s, ...patch }, now)
  const held = sealPage({ ...page, pending: { ...gift, imprint: stamp(candidate) } })
  finish(page, gift)
  const final = sealPage(page)
  if (!put(held)) return
  const status = saveSession.write(candidate)
  if (status !== 'ready') {
    if (localStorage.getItem(SAVE_KEY) === main && localStorage.getItem(marketKey) === held) put(raw)
    return
  }
  // A readback failure must not leave the live session able to autosave
  // pre-award resources over the durable credit.
  useWorldStore.setState({ ...patch, lastSavedAt: now, saveStatus: status })
  if (localStorage.getItem(SAVE_KEY) !== candidate || localStorage.getItem(marketKey) !== held) return
  return put(final) ? final : undefined
}

// A read in a read/write transaction also serialises across browsing
// contexts. This fallback stores no player data; the transaction itself is
// the mutex. If neither primitive is usable, practice is still independent.
function serialized<Book>(f: () => Reply<Book>) {
  if (navigator.locks) return navigator.locks.request(marketKey, f)
  return new Promise<Reply<Book>>((resolve, reject) => {
    const request = indexedDB.open(marketKey + ':guard', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('gate')
    request.onerror = reject
    request.onsuccess = () => {
      const db = request.result
      try {
        const tx = db.transaction('gate', 'readwrite')
        const start = tx.objectStore('gate').get(1)
        tx.onabort = reject
        start.onsuccess = () => {
          try { resolve(f()) } catch (error) { reject(error) }
        }
      } catch (error) { reject(error) } finally { db.close() }
    }
  })
}

/** The only entry point to the two-key commit protocol. An edition supplies a
 * deterministic ruleset, never its own lock, entitlement ledger, or payout. */
export function marketPort<Run, Book extends { owner: string }, Action extends { type: string }>(
  replay: (page: Page) => Run | null,
  describeBook: (s: GameState, page: Page, run: Run | null, error?: string) => Book,
  progress: (s: GameState, page: Page, action: Action) => { run: Run | null; gift?: Gift; sync?: boolean } | null,
) {
  const tickets = new WeakMap<Book, { raw: string | null; owner: string; epoch: number }>()

  function view(s: World, page: Page, run: Run | null, raw: string | null) {
    // Neither the previous hand nor the mutable display view is a capability
    // to mint a victory. Even the catalogue objects stay out of the view.
    const book = describeBook(s, page, run && structuredClone(run))
    tickets.set(book, { raw, owner: book.owner, epoch: s.saveEpoch })
    return book
  }

  function readMarketBook(): Book {
    const s = useWorldStore.getState()
    try {
      const { page, raw } = read(s)
      if (s.saveStatus !== 'ready') return describeBook(s, page, replay(page), stale)
      return view(s, page, replay(page), raw)
    } catch {
      return describeBook(s, blank(identity(s, null)), null, '商册校验失败，暂时只能演练。')
    }
  }

  function apply(prior: Book, action: Action): Reply<Book> {
    const s = useWorldStore.getState()
    const ticket = tickets.get(prior)
    if (!ticket || ticket.epoch !== s.saveEpoch || s.saveStatus !== 'ready') return fail(stale)
    const { page, raw } = read(s)
    if (ticket.raw !== raw || ticket.owner !== JSON.stringify(page.owner)) return fail(stale)
    const next = progress(s, page, action)
    if (!next) return fail('当前操作无效，请重新选择。')
    page.revision++
    if (!Number.isSafeInteger(page.revision)) return fail(blocked)
    let main = saveSession.original()
    // An immediate first real voyage can precede the first autosave. No such
    // initialisation on read, practice, or a rejected command.
    if (main === null && action.type === 'start') {
      if (saveSession.write(serializeSave(s, s.lastSavedAt)) !== 'ready') return fail(blocked)
      main = saveSession.original()
    }
    if (!main || !matchesMain(page.owner, main) || localStorage.getItem(SAVE_KEY) !== main ||
        localStorage.getItem(marketKey) !== raw || stamp(saveSession.beforeReplace() ?? '') !== page.owner.replaced) return fail(stale)
    let packed: string | undefined
    if (next.gift) {
      if (!raw) return fail(stale)
      packed = deliver(s, page, next.gift, main, raw)
    } else {
      packed = sealPage(page)
      if (!put(packed)) return fail(blocked)
    }
    if (!packed) return fail('请重开商册，以行囊所见为准。')
    if (next.sync && page.conquests) {
      // The book is durable. A missing or interrupted consumer can catch up
      // from the same milestone IDs on the next settlement.
      const payload = buildMarketDaoSyncPayload(page)
      try {
        (s as { syncMarketDaoProgress?: (p: MarketDaoSyncPayload) => void }).syncMarketDaoProgress?.(payload)
      } catch {
        return fail('商册已保存，主存档同步失败。下次结算会补发。')
      }
    }
    return { ok: true, book: view(useWorldStore.getState(), page, next.run, packed) }
  }

  async function writeMarketBook(prior: Book, action: Action): Promise<Reply<Book>> {
    try {
      const request = structuredClone(action)
      return await serialized(() => apply(prior, request))
    } catch { return fail(blocked) }
  }

  return { readMarketBook, writeMarketBook }
}
