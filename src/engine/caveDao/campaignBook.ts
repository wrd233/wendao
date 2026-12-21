import { getRealmByIndex } from '../../data/realms'
import { SAVE_KEY } from '../../saveKey'
import { saveSession } from '../../store/saveSession'
import { useWorldStore } from '../../store/worldStore'
import { serializeSave } from '../saveEngine'
import {
  blank, caveBookKey, formationBonus, identity, lifetimeMarks, recover, stamp, visible,
  type Page, type World,
} from './archive'
import {
  chapter, firstMap, recordBest, remainingStars, talentKeys, type CampaignRecord,
} from './campaignRecord'
import { createDefense, verifiedDefense, type Defense, type TalentKind } from './defense'
import type { CaveBook } from './types'

export interface CampaignBook extends CaveBook, CampaignRecord {
  freeStars: number
  unlocked: number
  endless: boolean
  cores: number
  blueprints: number
}

export interface CampaignSettlement {
  book: CampaignBook
  qi: number
  marks: number
  error: string
  act?: number
}

interface Claim {
  owner: string
  raw: string | null
  epoch?: number
  cores: number
  blueprints: number
}

const claims = new WeakMap<CampaignBook, Claim>()
const matches = new WeakMap<Defense, CampaignBook>()
const stale = '山中卷页已变，请回洞府重新开阵。'
const unavailable = '阵谱暂难落笔，请回洞府查看。'
const stained = '阵谱字迹漫漶，暂不改写。'
const forbidden = '此阵未曾开卷，不能记功。'

function view(page: Page, cores = 0, blueprints = 0, error = ''): CampaignBook {
  const track = page.campaign ?? firstMap()
  const passed = track.stars.filter(Boolean).length
  return {
    ...visible(page, error), ...track, cores, blueprints, freeStars: remainingStars(track),
    unlocked: Math.min(5, passed + 1), endless: passed === 5,
  }
}

/** No migration-on-read. Opening the map, playing a lesson, inspecting the
 * talents or leaving a fight must preserve the old page byte for byte. */
export function readCampaignBook(world: World): CampaignBook {
  try {
    const owner = identity(world)
    const raw = localStorage.getItem(caveBookKey)
    const page = recover(raw, owner)
    if (!page) return view(blank(owner), 0, 0, stained)
    const { cores, wonders } = formationBonus(world)
    const book = view(page, cores, wonders.length, world.saveStatus === 'ready' ? '' : unavailable)
    if (!book.error && world === useWorldStore.getState()) {
      claims.set(book, { raw, owner, epoch: world.saveEpoch, cores, blueprints: wonders.length })
    }
    return book
  } catch { return view(blank(''), 0, 0, unavailable) }
}

/** Read level permissions and talents from the sealed snapshot, not from
 * mutable display properties. A missing or locked page permits practice only. */
export function beginCampaign(book: CampaignBook, stage: number, endless = false): Defense {
  const claim = claims.get(book)
  const page = claim && recover(claim.raw, claim.owner)
  const progress = page?.campaign ?? firstMap()
  const passed = progress.stars.filter(Boolean).length
  if (!claim || !page || !Number.isInteger(stage) || stage < 1 || stage > 5 || stage > passed + 1
    || (endless && (stage !== 5 || passed !== 5))) return createDefense({ stage: 1 })
  const game = createDefense({
    stage, endless, seed: stamp([claim.owner, page.attempts, stage, Number(endless)].join(':')) || 1,
    talents: { ...progress.talents }, cores: claim.cores, blueprints: claim.blueprints,
  })
  matches.set(game, book)
  return game
}

// IndexedDB is used only to serialize synchronous localStorage operations on
// older browsers. No resources or player data are copied into this database.
function serialized<T>(write: () => T): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks) return navigator.locks.request(caveBookKey, write)
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(caveBookKey + ':pen', 1)
    let cancelled = false
    open.onupgradeneeded = () => open.result.createObjectStore('pen')
    open.onerror = open.onblocked = () => { cancelled = true; reject() }
    open.onsuccess = () => {
      const db = open.result
      if (cancelled) { db.close(); return }
      try {
        const tx = db.transaction('pen', 'readwrite')
        tx.onabort = () => reject()
        tx.objectStore('pen').get('holder').onsuccess = () => {
          try { resolve(write()) } catch (e) { reject(e) }
        }
      } catch (e) { reject(e) }
      finally { db.close() }
    }
  })
}

const failure = (book: CampaignBook, error: string): CampaignSettlement => ({ book, error, marks: 0, qi: 0 })

type Write = (page: Page, record: CampaignRecord) => { points: number; starGain?: number; act?: number } | string

/** The two localStorage keys cannot commit atomically. Write the capped
 * achievement first to prevent duplicate payment, compensate on a refused
 * main save, and never claim success on an unreadable or contested write. */
async function record(book: CampaignBook, write: Write): Promise<CampaignSettlement> {
  const fail = (error: string) => failure(book, error)
  try {
    return await serialized(() => {
      const claim = claims.get(book)
      const world = useWorldStore.getState()
      if (!claim || claim.epoch !== world.saveEpoch || world.saveStatus !== 'ready') return fail(stale)
      const { owner, raw } = claim
      const main = saveSession.original()
      if (!main || identity(world) !== owner || main !== localStorage.getItem(SAVE_KEY)
        || raw !== localStorage.getItem(caveBookKey) || identity(JSON.parse(main)) !== owner) return fail(stale)
      const page = recover(raw, owner)
      if (!page) return fail(stained)
      page.version = 2
      const progress = page.campaign ??= firstMap()
      const change = write(page, progress)
      if (typeof change === 'string') return fail(change)
      const marks = Math.min(lifetimeMarks - page.marks, change.points)
      page.marks += marks
      const cap = getRealmByIndex(world.realmIndex).qiCap
      // Any achievement with headroom pays at least one even at the
      // starting 220-qi cap. Neither a full tank nor a repeat is banked.
      const earned = change.starGain === undefined
        ? Math.ceil(change.points * Math.min(cap / 2000, 500 * (world.realmIndex + 1) ** 2))
        : Math.ceil(cap * change.starGain / 200)
      const qi = Math.max(0, Math.min(Math.floor(cap - world.qi), earned))
      const packed = JSON.stringify({ ...page, check: stamp(JSON.stringify(page)) })
      if (!recover(packed, owner)) return fail(stained)
      // Until the first idle tick this timestamp is the owner's seed.
      const lastSavedAt = world.idleClock ? Math.max(world.lastSavedAt, Date.now()) : world.lastSavedAt
      const patch = { qi: world.qi + qi, lastSavedAt }
      const updated = qi ? serializeSave({ ...world, ...patch }, lastSavedAt) : ''
      if (useWorldStore.getState() !== world || raw !== localStorage.getItem(caveBookKey)
        || main !== localStorage.getItem(SAVE_KEY) || identity(world) !== owner) return fail(stale)
      localStorage.setItem(caveBookKey, packed)
      if (localStorage.getItem(caveBookKey) !== packed) return fail(unavailable)
      if (qi) {
        const status = saveSession.write(updated)
        if (status !== 'ready') {
          if (localStorage.getItem(caveBookKey) === packed) {
            if (raw === null) localStorage.removeItem(caveBookKey)
            else localStorage.setItem(caveBookKey, raw)
          }
          return fail(status === 'stale' ? stale : unavailable)
        }
      }
      claims.delete(book)
      if (qi) useWorldStore.setState(patch)
      return { book: readCampaignBook(useWorldStore.getState()), qi, marks, error: '', act: change.act }
    })
  } catch { return fail(unavailable) }
}

export async function settleCampaign(book: CampaignBook, game: Defense): Promise<CampaignSettlement> {
  try {
    const proof = matches.get(game) === book ? verifiedDefense(game) : null
    if (!proof) return failure(book, book.error || forbidden)
    // Never read the payout fields from the mutable display after verification.
    const { stage, status, endless, cleared, stars } = proof
    return await record(book, (page, track) => {
      page.attempts++
      if (endless) return { points: recordBest(track, stage, 0, cleared) }
      if (status !== 'won') return { points: 0 }
      const prior = track.stars[stage - 1]
      const first = !prior
      // Cumulative 2.5%, 3%, 4%. Pay only improvements, independently of marks.
      const units = [0, 5, 6, 8]
      const starGain = Math.max(0, units[stars] - units[prior])
      page.wins++
      const points = recordBest(track, stage, stars)
      page.act = Math.max(page.act, chapter(track))
      return { points, starGain, act: first && stage % 2 ? (stage + 1) / 2 : undefined }
    })
  } catch { return failure(book, forbidden) }
}

export async function updateTalent(book: CampaignBook, key: TalentKind | 'reset') {
  return record(book, (_page, track) => {
    if (key === 'reset') {
      if (!talentKeys.some(k => track.talents[k])) return '还没有点亮的星。'
      track.talents = firstMap().talents
    } else {
      if (!talentKeys.includes(key) || track.talents[key] >= 3) return '此脉星光已满。'
      if (remainingStars(track) < 1) return '守住更多心火，再添一星。'
      track.talents[key]++
    }
    return { points: 0 }
  })
}
