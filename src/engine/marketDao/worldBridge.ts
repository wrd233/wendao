import { CURIOS } from '../../data/curios.ts'
import { decks } from '../../data/marketDao/decks.ts'
import type { GameState } from '../../types/game.ts'
import { stamp, type Page } from './archive.ts'
import type { V3Session } from './pokerV3Types.ts'

export interface MarketDaoSyncPayload {
  totalWins: number;             // 完整 8 坊胜场
  maxStakeCleared: number;       // 0..8
  deckStamps: number;            // 0..64（牌匣×注码印章总数）
  uniqueDecksCleared: number;    // 0..8
  challengesCleared: number;     // 0..20
  bestEndlessAnte: number;       // 0 或 9+
  /** 本次新达成的里程碑（由 worldStore 幂等核销，重复传不重复发奖） */
  milestoneRewards?: readonly {
    id: string;                  // 例: 'poker_stake_2', 'poker_ch_5', 'poker_endless_10'
    relicEssence?: number;       // 器魄
    spiritStones?: number;       // 灵石
    curioId?: string;            // 奇珍 ID（未持有则入库+仙录，已持有转器魄）
  }[];
}

export interface Conquests {
  wins: number
  stamps: number[]
  trials: number[]
  endless: number
  clearedEndless: number
  best: number
  boxes: Record<string, string>
}
const essence = [35, 60, 0, 95, 130, 180, 240, 320]
const fixed = ['merchant_weights', undefined, 'jade_calculator', undefined, 'old_vault_key']
const gifts = [
  ['ch', 3, 65], ['ch', 8, 120], ['ch', 14, 210], ['ch', 20, 350],
  ['endless', 10, 100], ['endless', 12, 180], ['endless', 15, 300],
] as const
export const stampId = (deck: string, stake: number) => decks.findIndex(d => d.id === deck) * 8 + stake - 1
export const stakeOf = (id: number) => id % 8 + 1
export const emptyConquests = (): Conquests => ({ wins: 0, stamps: [], trials: [], endless: 0, clearedEndless: 0, best: 0, boxes: {} })

export function buildMarketDaoSyncPayload(page: Page): MarketDaoSyncPayload {
  const { wins, stamps, trials, endless, clearedEndless, boxes } = page.conquests ?? emptyConquests()
  const cleared = [...new Set(stamps.map(stakeOf))].sort((a, b) => a - b)
  const milestoneRewards: NonNullable<MarketDaoSyncPayload['milestoneRewards']>[number][] = []
  for (const n of cleared) {
    const curioId = fixed[n - 1]
    milestoneRewards.push({ id: 'poker_stake_' + n, ...(curioId && { curioId }),
      ...(essence[n - 1] && { relicEssence: essence[n - 1], spiritStones: 500 * n }) })
  }
  for (const [kind, threshold, relicEssence] of gifts) {
    if ((kind === 'ch' ? trials.length : clearedEndless) < threshold) continue
    const id = 'poker_' + kind + '_' + threshold
    milestoneRewards.push({ id, relicEssence, curioId: boxes[id] })
  }
  return { totalWins: wins, maxStakeCleared: Math.max(0, ...cleared), deckStamps: stamps.length,
    uniqueDecksCleared: new Set(stamps.map(id => Math.floor(id / 8))).size,
    challengesCleared: trials.length, bestEndlessAnte: endless, milestoneRewards }
}

// Pin a random unowned item on the same durable page as its first clear. Replaying
// the payload after a failed main-save write must never reroll a reward.
export function recordWin(p: Page, s: V3Session, owned: GameState['ownedCurios']) {
  const c = p.conquests ??= emptyConquests()
  c.best = Math.max(c.best, s.best)
  if (s.phase === 'won') {
    c.wins++
    if (s.challenge) {
      if (!c.trials.includes(s.challenge)) c.trials.push(s.challenge)
    } else {
      const id = stampId(s.deck, s.stake)
      if (!c.stamps.includes(id)) c.stamps.push(id)
    }
  }
  if (s.ante > 8) c.endless = Math.max(c.endless, s.ante)
  if (s.ante > 8 && s.market === 2 && s.score >= s.target && (s.phase === 'shop' || s.phase === 'box')) {
    c.clearedEndless = Math.max(c.clearedEndless, s.ante)
  }
  const taken = new Set<string>([...owned, ...Object.values(c.boxes)])
  for (const gift of buildMarketDaoSyncPayload(p).milestoneRewards ?? []) {
    if (gift.id.startsWith('poker_stake_') || c.boxes[gift.id]) continue
    const available = CURIOS.filter(item => !taken.has(item.id))
    const pool = available.length ? available : CURIOS
    const id = pool[stamp(s.seed + gift.id) % pool.length].id
    c.boxes[gift.id] = id
    taken.add(id)
  }
  p.conquestCheck = stamp(JSON.stringify(c))
}
