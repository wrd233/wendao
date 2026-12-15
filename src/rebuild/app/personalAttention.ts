import { ms } from '../../game/contracts'
import { REALMS, growthAttention, type Growth } from '../../game/cultivation'
import type { MigrationReport } from '../../game/migration'
import { advanceRebirth, type Rebirth } from '../../game/rebirth'
import { train } from '../../game/cultivation'
import {
  accrue, applyParticipation, initialAttention, nextThreshold, workRate, type Attention, type Cap,
} from '../../game/time'

export function growthCap(g: Growth, report: MigrationReport | null): Cap {
  const level = report?.daoUpgrades.dao_offline_extend ?? 0
  return {
    realm: REALMS[g.r].realm, traveler: g.fate === '岁华行者',
    ...(level ? { naSuiLevels: String(level) } : {}),
  }
}

export function withRights(g: Growth, report: MigrationReport | null): Growth {
  const a = g.attention
  return { ...g, attention: applyParticipation(a, a.settledAt, { kind: 'cap', cap: growthCap(g, report) }) }
}

function advance(self: Rebirth, elapsed: number) {
  return self.road && self.road.status !== 'recovered'
    ? advanceRebirth(self, elapsed) : { ...self, growth: train(self.growth, elapsed) }
}

// G11's growthAttention() derives a base realm cap and doesn't know W2.
// Keep a real G03 attention ledger. For each extended C1 band, lend G11 a
// throwaway rate-equivalent cursor at the same absolute instant. This keeps
// all four fractional rates exact (including 1/4 ms), never changes the G04
// timestamp, and preserves wall-time fuel costs rather than discounting twice.
export function projectedRate(g: Growth, ledger: Attention): Growth {
  const base = growthAttention(g)
  const rate = workRate(ledger, ledger.settledAt)
  const offset = rate === 4 ? 0n : rate === 2 ? 1n : rate === 1 ? 3n : 7n
  const at = ledger.settledAt
  const lastActive = ms(BigInt(at.value) - offset * BigInt(base.limit.value))
  return { ...g, attention: {
    ...initialAttention(), cap: base.cap, limit: base.limit,
    settledAt: at, effective: at, lastActive,
  } }
}

export function advanceWithRights(self: Rebirth, elapsed: number, report: MigrationReport | null): Rebirth {
  if (!report?.daoUpgrades.dao_offline_extend) return advance(self, elapsed)
  let current = self
  let left = elapsed
  while (left > 0) {
    const growth = withRights(current.growth, report)
    const a = growth.attention
    const start = BigInt(a.settledAt.value)
    const scoped = projectedRate(growth, a)
    const until = (ledger: Attention) => {
      const end = nextThreshold(ledger, ledger.settledAt)
      return end ? Number(BigInt(end.value) - start) : Infinity
    }
    const dt = Math.min(left, until(a), until(scoped.attention))
    const after = advance({ ...current, growth: scoped }, dt)
    const settled = accrue(a, a.settledAt, ms(start + BigInt(dt)))
    current = { ...after, growth: withRights({ ...after.growth, attention: settled }, report) }
    left -= dt
  }
  return current
}
