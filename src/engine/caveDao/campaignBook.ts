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
  chapter, costs, firstMap, heroOpen, recordBest, remainingStars, talentKeys, type CampaignRecord,
} from './campaignRecord'
import { createDefense, verifiedDefense, type Defense, type TalentKind } from './defense'
import { buildCaveDaoSyncPayload, type CaveDaoSyncPayload } from './worldBridge'
import type { HeroKind, Mode } from './defenseTypes'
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
  syncFailed?: boolean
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
const stale = '存档已变化，请回洞府重新开始。'
const unavailable = '保存失败，请回洞府检查存档。'
const stained = '阵谱损坏，已停止写入。'
const forbidden = '战斗记录无效，本局没有奖励。'

function view(page: Page & { campaign?: CampaignRecord }, cores = 0, blueprints = 0, error = ''): CampaignBook {
  const track = page.campaign ?? firstMap()
  const passed = track.stars.filter(Boolean).length
  return {
    ...visible(page, error), ...track, cores, blueprints, freeStars: remainingStars(track),
    unlocked: Math.min(25, passed + 1), endless: passed >= 5,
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
export function beginCampaign(book: CampaignBook, stage: number, endless = false, mode: Mode = 'normal'): Defense {
  const claim = claims.get(book)
  const page = claim && recover(claim.raw, claim.owner)
  const progress = page?.campaign ?? firstMap()
  const passed = progress.stars.filter(Boolean).length
  if (!claim || !page || !Number.isInteger(stage) || stage < 1 || stage > 25 || stage > passed + 1
    || (endless && (stage % 5 !== 0 || stage > passed || mode !== 'normal'))
    || (mode !== 'normal' && (stage > passed || (mode !== 'iron' && mode !== 'heroic')))) return createDefense({ stage: 1 })
  const game = createDefense({
    stage, endless, mode, hero: progress.hero, mastery: progress.mastery, seed: stamp([claim.owner, page.attempts, stage, Number(endless)].join(':')) || 1,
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
async function record(book: CampaignBook, write: Write, sync = false): Promise<CampaignSettlement> {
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
      page.version = 3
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
      let syncFailed = false
      if (sync) {
        // Dispatch only after both writes have committed. A broken receiver
        // cannot roll back a recorded win. The next settlement retries all IDs.
        try {
          const payload = buildCaveDaoSyncPayload(progress)
          ;(world as { syncCaveDaoProgress?: (p: CaveDaoSyncPayload) => void }).syncCaveDaoProgress?.(payload)
        } catch { syncFailed = true }
      }
      return { book: readCampaignBook(useWorldStore.getState()), qi, marks, error: '', act: change.act, syncFailed }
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
      // The boss can die before the last escort gets through. A verified
      // kill counts once even if the gate subsequently falls.
      if (proof.stats.bossKills > 0) track.bossKills[proof.map.chapter - 1] = true
      if (endless) return { points: recordBest(track, stage, 0, cleared) }
      if (status !== 'won') return { points: 0 }
      if (proof.options.mode !== 'normal') {
        page.wins++
        track[proof.options.mode][stage - 1] = true
        return { points: 0 }
      }
      const prior = track.stars[stage - 1]
      const first = !prior
      // Cumulative 2.5%, 3%, 4%. Pay only improvements, independently of marks.
      const units = [0, 5, 6, 8]
      const starGain = Math.max(0, units[stars] - units[prior])
      page.wins++
      const points = recordBest(track, stage, stars)
      page.act = Math.max(page.act, chapter(track))
      return { points, starGain, act: first && stage <= 5 && stage % 2 ? (stage + 1) / 2 : undefined }
    }, true)
  } catch { return failure(book, forbidden) }
}

export async function updateTalent(book: CampaignBook, key: TalentKind | 'reset') {
  return record(book, (_page, track) => {
    if (key === 'reset') {
      if (!talentKeys.some(k => track.talents[k])) return '还没学过天赋。'
      track.talents = firstMap().talents
      track.mastery = []
      track.legacyDiscount = []
    } else {
      if (!talentKeys.includes(key) || track.mastery.includes(key)) return '这条支脉已学满。'
      const tier = track.talents[key]
      if (remainingStars(track) < (costs[tier] ?? 1)) return '星数不够，守关拿星后再来。'
      if (tier === 5) track.mastery.push(key)
      else track.talents[key]++
    }
    return { points: 0 }
  })
}

export function selectHero(book: CampaignBook, hero: HeroKind) {
  return record(book, (_page, track) => {
    if (!heroOpen(track, hero)) return '先打通对应章节，再选这位阵主。'
    track.hero = hero
    return { points: 0 }
  })
}
