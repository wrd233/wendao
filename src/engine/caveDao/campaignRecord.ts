import type { TalentKind } from './defenseTypes'

export const talentKeys: readonly TalentKind[] = ['camp', 'sword', 'cannon', 'rune', 'seal']
export const ENDLESS_REWARD_LIMIT = 32

/** Only bests are transferable to the next run. Never load a world resource
 * delta, an unfinished fight, or a claim token from the companion record. */
export interface CampaignRecord {
  stars: number[]
  talents: Record<TalentKind, number>
  endlessBest: number
}

export const firstMap = (): CampaignRecord => ({
  stars: [0, 0, 0, 0, 0],
  talents: { camp: 0, sword: 0, cannon: 0, rune: 0, seal: 0 },
  endlessBest: 0,
})

export const remainingStars = (r: CampaignRecord) =>
  r.stars.reduce((a, n) => a + n, 0) - talentKeys.reduce((a, k) => a + r.talents[k], 0)

export const chapter = (r: CampaignRecord) => r.stars[4] ? 3 : r.stars[2] ? 2 : r.stars[0] ? 1 : 0
export const earnedMarks = (r: CampaignRecord) => Math.min(ENDLESS_REWARD_LIMIT, r.endlessBest)
  + r.stars.reduce((sum, n) => sum + (n > 0 ? 5 : 0) + (n === 3 ? 3 : 0), 0)

function bounded(n: unknown, high = 3) {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n <= high
}

export function validProgress(r: CampaignRecord | undefined, wins: number, act: number): r is CampaignRecord {
  if (!r || !Array.isArray(r.stars) || r.stars.length !== 5
    || !r.stars.every((n, i) => bounded(n) && (i === 0 || !n || r.stars[i - 1] !== 0))
    || r.stars.filter(Boolean).length > wins || chapter(r) > act
    || !bounded(r.endlessBest, Number.MAX_SAFE_INTEGER) || (r.endlessBest > 0 && !r.stars[4])) return false
  const talents = r.talents
  return !!talents && Object.keys(talents).length === talentKeys.length
    && talentKeys.every(k => bounded(talents[k])) && remainingStars(r) >= 0
}

/** Awards are differences of capped monotone achievements, independent of
 * the number of attempts. A repeat or a downgrade cannot pay a second time. */
export function recordBest(record: CampaignRecord, stage: number, stars: number, endlessClear?: number) {
  const before = earnedMarks(record)
  if (endlessClear !== undefined) record.endlessBest = Math.max(record.endlessBest, endlessClear)
  else record.stars[stage - 1] = Math.max(record.stars[stage - 1], stars)
  return earnedMarks(record) - before
}
