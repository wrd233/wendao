import { HEROES } from '../../data/caveDao/defenseData'
import type { HeroKind, TalentKind } from './defenseTypes'

export const talentKeys: readonly TalentKind[] = ['camp', 'sword', 'cannon', 'rune', 'array', 'seal']
export const costs = [1, 1, 2, 2, 3]
export const ENDLESS_REWARD_LIMIT = 32

export interface LegacyRecord {
  stars: number[]
  talents: Record<Exclude<TalentKind, 'array'>, number>
  endlessBest: number
}
export interface CampaignRecord extends LegacyRecord {
  talents: Record<TalentKind, number>
  heroic: boolean[]
  iron: boolean[]
  bossKills: boolean[]
  endlessWaves: number[]
  hero: HeroKind
  mastery: TalentKind[]
  legacyDiscount: TalentKind[]
}

export const firstMap = (): CampaignRecord => ({
  stars: Array(25).fill(0), heroic: Array(25).fill(false), iron: Array(25).fill(false),
  talents: { camp: 0, sword: 0, cannon: 0, rune: 0, array: 0, seal: 0 },
  bossKills: Array(5).fill(false), endlessBest: 0, endlessWaves: [0, 0, 0, 0, 0], hero: 'sword_master', mastery: [], legacyDiscount: [],
})

export const remainingStars = (r: CampaignRecord) =>
  r.stars.reduce((a, n) => a + n, 0) - r.mastery.length + r.legacyDiscount.length
  - talentKeys.reduce((a, k) => a + costs.slice(0, r.talents[k]).reduce((b, n) => b + n, 0), 0)

// The original three story scenes remain attached to the first five wins.
export const chapter = (r: LegacyRecord) => r.stars[4] ? 3 : r.stars[2] ? 2 : r.stars[0] ? 1 : 0
export const earnedMarks = (r: LegacyRecord) => Math.min(ENDLESS_REWARD_LIMIT, r.endlessBest)
  + r.stars.reduce((sum, n) => sum + (n > 0 ? 5 : 0) + (n === 3 ? 3 : 0), 0)

export const chaptersCleared = (r: CampaignRecord) => Math.floor(r.stars.filter(Boolean).length / 5)
export const heroOpen = (r: CampaignRecord, hero: HeroKind) =>
  typeof hero === 'string' && Object.hasOwn(HEROES, hero) && chaptersCleared(r) >= HEROES[hero].chapter

function bounded(n: unknown, high = 3) {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n <= high
}
function validStars(r: LegacyRecord, wins: number, act: number, size: number) {
  return Array.isArray(r.stars) && r.stars.length === size
    && r.stars.every((n, i) => bounded(n) && (i === 0 || !n || r.stars[i - 1] !== 0))
    && r.stars.filter(Boolean).length <= wins && chapter(r) <= act
    && bounded(r.endlessBest, Number.MAX_SAFE_INTEGER) && (!r.endlessBest || !!r.stars[4])
}

// Validate with the V2 price list before copying any fields. V2 wins keep
// their original indices, with no automatic medals or extra star payments.
export function migrateLegacy(r: LegacyRecord | undefined, wins: number, act: number) {
  if (!r || !validStars(r, wins, act, 5) || !r.talents || Object.keys(r.talents).length !== 5) return
  const next = firstMap()
  next.stars.splice(0, 5, ...r.stars)
  next.bossKills[0] = !!r.stars[4]
  next.endlessBest = next.endlessWaves[0] = r.endlessBest
  for (const k of talentKeys) {
    if (k === 'array') continue
    if (!bounded(r.talents[k])) return
    next.talents[k] = r.talents[k]
    if (r.talents[k] === 3) next.legacyDiscount.push(k)
  }
  if (remainingStars(next) >= 0) return next
}

export function validProgress(r: CampaignRecord | undefined, wins: number, act: number): r is CampaignRecord {
  if (!r || !validStars(r, wins, act, 25) || !heroOpen(r, r.hero)) return false
  if (!Array.isArray(r.bossKills) || r.bossKills.length !== 5 ||
    !r.bossKills.every((v, i) => typeof v === 'boolean' && (!v || r.stars[i * 5 + 3]))) return false
  const medals = [r.heroic, r.iron]
  if (!medals.every(list => Array.isArray(list) && list.length === 25
    && list.every((m, i) => typeof m === 'boolean' && (!m || r.stars[i])))
    || r.stars.filter(Boolean).length + medals.flat().filter(Boolean).length > wins) return false
  if (!Array.isArray(r.endlessWaves) || r.endlessWaves.length !== 5 ||
    !r.endlessWaves.every((n, i) => bounded(n, Number.MAX_SAFE_INTEGER) && (!n || r.stars[i * 5 + 4]))
    || r.endlessBest !== Math.max(...r.endlessWaves)) return false
  const talents = r.talents
  return !!talents && Object.keys(talents).length === talentKeys.length
    && talentKeys.every(k => bounded(talents[k], 5))
    && [r.mastery, r.legacyDiscount].every(list => Array.isArray(list) && new Set(list).size === list.length
      && list.every(k => talentKeys.includes(k)))
    && r.mastery.every(k => talents[k] === 5)
    && r.legacyDiscount.every(k => k !== 'array' && talents[k] >= 3)
    && remainingStars(r) >= 0
}

export function recordBest(record: CampaignRecord, stage: number, stars: number, endlessClear?: number) {
  const before = earnedMarks(record)
  if (endlessClear !== undefined) {
    const index = stage / 5 - 1
    record.endlessWaves[index] = Math.max(record.endlessWaves[index], endlessClear)
    record.endlessBest = Math.max(record.endlessBest, endlessClear)
  } else {
    record.stars[stage - 1] = Math.max(record.stars[stage - 1], stars)
    if (stage % 5 === 0 && stars) record.bossKills[stage / 5 - 1] = true
  }
  return earnedMarks(record) - before
}
