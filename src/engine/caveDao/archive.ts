import { CAVE_BUILDING_MAP, WONDER_IDS, canBuildCaveBuilding } from '../../data/buildings'
import { getRealmByIndex } from '../../data/realms'
import { DEVICE } from '../../data/caveDao/catalog'
import { SAVE_KEY } from '../../saveKey'
import { saveSession } from '../../store/saveSession'
import { useWorldStore } from '../../store/worldStore'
import type { GameState } from '../../types/game'
import { caveExpansionUnlocked } from '../progressionUnlocks'
import { serializeSave } from '../saveEngine'
import { isValidBoard, makePiece, topology } from './board'
import { verifiedFinish } from './formation'
import { earnedMarks, validProgress, type CampaignRecord } from './campaignRecord'
import type { CaveBook, FormationBonus, FormationState, Piece, Settlement } from './types'

export const caveBookKey = 'wendao:cave-book:v1'
export const RANKS = ['识石', '听泉', '辨脉', '点阵', '御雷', '封界', '化界阵祖']
export const RANK_THRESHOLDS = [0, 4, 10, 18, 30, 48, 72]
const maxBook = 16_384
export const lifetimeMarks = 999_999
const unavailable = '此处暂难落墨，阵谱与洞府未动。'
const stale = '卷中已是另一刻，请回洞府重新开阵。'
const stained = '旧阵谱字迹漫漶，此次不再添笔。'
export type World = GameState & { saveStatus?: string; saveEpoch?: number }
type Claim = { raw: string | null; owner: string; epoch?: number; bonus: FormationBonus }
const claims = new WeakMap<CaveBook, Claim>()
const sealed = new WeakSet<FormationState>()

/** Compact immutable diagram; never trust names, prices, power or combat
 * objects from an old page. Rebuild the preview from today's catalogue. */
export interface Page {
  version: 1 | 2
  campaign?: CampaignRecord
  owner: string
  marks: number
  attempts: number
  wins: number
  act: number
  bestWave: number
  score: number
  bestSize: 5 | 6
  layout: [string, number, number][]
}

export function formationBonus(s: GameState): FormationBonus {
  return {
    size: s.caveGrid.length >= 6 || caveExpansionUnlocked(s) ? 6 : 5,
    tier: s.daoTiers.cave_world ?? 0,
    wonders: WONDER_IDS.filter(id => (s.bazaar.blueprints[id] ?? 0) > 0),
    cores: s.pocketCores.length,
    secondCores: s.pocketCores.filter(c => c.generation >= 2).length,
  }
}

export function stamp(text: string) {
  let value = 2166136261
  for (let i = 0; i < text.length; ++i) value = Math.imul(value ^ text.charCodeAt(i), 16777619)
  return value >>> 0
}

export function identity(s: GameState) {
  return [s.reincarnationCount + 1, s.lives?.start ?? 1, s.ascensionCount,
    s.idleClock?.seed ?? s.lastSavedAt >>> 0, stamp(localStorage.getItem(SAVE_KEY + ':beforeReplace') ?? '')].join(':')
}

export function blank(owner: string): Page {
  return { version: 1, owner, marks: 0, wins: 0, attempts: 0, act: 0, bestWave: 0, score: 0, bestSize: 5, layout: [] }
}

function natural(n: unknown, max = Number.MAX_SAFE_INTEGER): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n <= max
}

function unpack(p: Page): Piece[] | undefined {
  if (!Array.isArray(p.layout) || p.layout.length > 36 || (p.bestSize !== 5 && p.bestSize !== 6)) return
  const pieces: Piece[] = []
  for (const slot of p.layout) {
    if (!Array.isArray(slot) || slot.length !== 3 || typeof slot[0] !== 'string' || !Object.hasOwn(DEVICE, slot[0])
      || !natural(slot[1], p.bestSize ** 2 - 1) || !natural(slot[2], 3) || slot[2] < 1) return
    pieces.push(makePiece(slot[0], pieces.length + 1, slot[1], slot[2]))
  }
  if (isValidBoard({ size: p.bestSize, pieces })) return pieces
}

export function recover(raw: string | null, owner: string): Page | null {
  if (raw === null) return blank(owner)
  if (!raw || raw.length > maxBook) return null
  const { check, ...p } = JSON.parse(raw) as Page & { check: number }
  if (check !== stamp(JSON.stringify(p)) || (p.version !== 1 && p.version !== 2) || typeof p.owner !== 'string'
    || !/^\d+:\d+:\d+:\d+:\d+$/.test(p.owner) || !natural(p.attempts)
    || !natural(p.wins, p.attempts)
    || (p.version === 1 ? p.campaign !== undefined : !validProgress(p.campaign, p.wins, p.act))
    || !natural(p.marks, Math.min(lifetimeMarks, p.attempts * 4 + (p.campaign ? earnedMarks(p.campaign) : 0)))
    || (p.campaign && p.marks < earnedMarks(p.campaign))
    || !natural(p.act, 3) || !natural(p.bestWave, 6) || !natural(p.score)
    || (p.act > 1 && p.wins === 0) || !unpack(p)) return null
  return p.owner === owner ? p : blank(owner)
}

export function visible(page: Page, error = ''): CaveBook {
  const { marks, attempts, wins, bestSize, bestWave, act } = page
  return { marks, rank: RANK_THRESHOLDS.filter(n => n <= marks).length, attempts, wins, best: unpack(page) ?? [],
    bestSize, bestWave, acts: [1, 2, 3].slice(0, act), error }
}

export function readCaveBook(s: World): CaveBook {
  try {
    const owner = identity(s)
    const raw = localStorage.getItem(caveBookKey)
    const page = recover(raw, owner)
    if (!page) return visible(blank(owner), stained)
    const book = visible(page)
    claims.set(book, { raw, owner, epoch: s.saveEpoch, bonus: formationBonus(s) })
    return book
  } catch { return visible(blank(''), unavailable) }
}

function evaluate(s: World, page: Page, run: FormationState) {
  const { cleared, stats } = run
  const marks = Math.min(lifetimeMarks - page.marks, Math.max(0, cleared - 2))
  // 0.05% per rewarded tide, never past realm headroom or a small absolute
  // ceiling. A full reservoir retains every point and still earns marks.
  const cap = getRealmByIndex(s.realmIndex).qiCap
  const qi = Math.max(0, Math.floor(Math.min(cap - s.qi, cap * Math.max(0, cleared - 2) / 2000,
    2_000 * (s.realmIndex + 1) ** 2)))
  page.attempts++
  page.marks += marks
  if (cleared >= 3) page.act = Math.max(1, page.act)
  if (cleared === 6) {
    page.wins++
    if (stats.thunder) page.act = Math.max(2, page.act)
    if (page.act >= 2 && stats.coreBeams) page.act = 3
  }
  const score = cleared * 1_000_000 + run.hp * 1000 + stats.kills + stats.peakChain
  if (cleared > 0 && score > page.score) {
    page.score = score
    page.bestWave = cleared
    page.bestSize = run.size
    page.layout = run.pieces.map(p => [p.key, p.cell, p.star])
  }
  return { qi, marks }
}

/** Compare the actual world, owner, last viewed page and pure replay before
 * accepting a single local award. The main document stays under the existing
 * save session's compare-and-write protocol. */
export function settleFormation(s: World, prior: CaveBook, state: FormationState): Settlement {
  const fail = (error: string) => ({ book: prior, qi: 0, marks: 0, error })
  if (state.drill || sealed.has(state)) return fail('此阵不再记功。')
  const claim = claims.get(prior)
  if (!claim || claim.epoch !== s.saveEpoch || s.saveStatus !== 'ready' || useWorldStore.getState() !== s) return fail(stale)
  try {
    const { raw, owner, bonus } = claim
    const main = saveSession.original()
    if (!main || main !== localStorage.getItem(SAVE_KEY) || raw !== localStorage.getItem(caveBookKey)
      || owner !== identity(s) || owner !== identity(JSON.parse(main) as GameState)) return fail(stale)
    const page = recover(raw, owner)
    if (!page) return fail(stained)
    const run = verifiedFinish(state, bonus)
    if (!run) return fail('阵势尚未落定。')
    const { qi, marks } = evaluate(s, page, run)
    const packed = JSON.stringify({ ...page, check: stamp(JSON.stringify(page)) })
    if (!recover(packed, owner)) return fail(stained)
    const lastSavedAt = Date.now()
    const patch = { qi: s.qi + qi, lastSavedAt }
    const world = qi ? serializeSave({ ...s, ...patch }, lastSavedAt) : ''
    if (s !== useWorldStore.getState() || raw !== localStorage.getItem(caveBookKey) || main !== localStorage.getItem(SAVE_KEY))
      return fail(stale)
    localStorage.setItem(caveBookKey, packed)
    if (localStorage.getItem(caveBookKey) !== packed) return fail(unavailable)
    if (qi) {
      const status = saveSession.write(world)
      if (status !== 'ready') {
        if (localStorage.getItem(caveBookKey) === packed) {
          if (raw === null) localStorage.removeItem(caveBookKey)
          else localStorage.setItem(caveBookKey, raw)
        }
        return fail(status === 'stale' ? stale : unavailable)
      }
    }
    sealed.add(state)
    claims.delete(prior)
    if (qi) useWorldStore.setState(patch)
    return { book: readCaveBook(useWorldStore.getState()), qi, marks, error: '' }
  } catch { return fail(unavailable) }
}

export function homeAdvice(s: GameState, book: CaveBook): string[] {
  const size = book.bestSize
  const pieces = book.best
  const { links, ring } = topology({ size, pieces })
  const tips: string[] = []
  const label = (p: Piece) => {
    const original = CAVE_BUILDING_MAP[p.home]
    return `第${Math.floor(p.cell / size) + 1}行${p.cell % size + 1}列的${original.name}`
  }
  if (size > s.caveGrid.length) tips.push('演阵比今日洞府宽一格，先取中间相生处，待拓府后再依全图。')
  if (ring.length) tips.push('照图依次接上水木火土金，十处正邻围合，两轮恰成一个大周天。')
  const seen = new Set<string>()
  for (const link of links) {
    if (link.kind === 'clash') continue
    const a = pieces.find(p => p.cell === link.from)!
    const b = pieces.find(p => p.cell === link.to)!
    if (!canBuildCaveBuilding(s, a.home) || !canBuildCaveBuilding(s, b.home) || a.size === 2 || b.size === 2) continue
    if (b.role === 'core' && !s.pocketCores.length) continue
    const pair = a.home + ':' + b.home
    if (seen.has(pair)) continue
    seen.add(pair)
    tips.push(`将${label(a)}与${label(b)}相邻。`)
    if (tips.length >= 4) break
  }
  if (!tips.length) tips.push('用玄阴灵泉贴近青木灵田，再以灵田连到赤炎丹台。')
  return tips
}
