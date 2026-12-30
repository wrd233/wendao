import { COFFER_PERIOD_SEC, RUSH_STAGES } from '../balance'
import { grandIdleStonesPerMin } from '../grandTower'
import { MORTAL_GRAND_CAP } from '../grandTowerContract'

// A player may gain only a few stages before breaking through naturally.
// Price at most five early clears over one coffer cycle, not the whole 11-stage licence.
export const RUSH_PRICE = { lead: 5, floorMinutes: 10, ceilingMinutes: 90, nightMinutes: 480 } as const
export function rushPrice(wave: number, reserve: number) {
  const rate = grandIdleStonesPerMin(wave)
  const lead = Math.min(MORTAL_GRAND_CAP, wave + Math.min(RUSH_PRICE.lead, RUSH_STAGES))
  const marginal = grandIdleStonesPerMin(lead) - rate
  const stones = Math.max(
    Math.ceil(rate * RUSH_PRICE.floorMinutes),
    Math.min(
      Math.ceil((marginal * COFFER_PERIOD_SEC) / 60),
      Math.ceil(rate * RUSH_PRICE.ceilingMinutes),
      Math.floor(rate * RUSH_PRICE.nightMinutes) - reserve,
    ),
  )
  return { stones, lead, marginal }
}
