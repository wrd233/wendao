import { chaptersCleared, type CampaignRecord } from './campaignRecord'

export interface CaveDaoSyncPayload {
  stars: number;                 // 0..75
  chaptersCleared: number;       // 0..5
  heroicClears: number;          // 0..25
  ironClears: number;            // 0..25
  bestEndlessWave: number;       // >= 0
  bossIds?: readonly number[];
  bossesCleared: number;         // 0..5
  /** 本次新达成的里程碑（由 worldStore 幂等核销，重复传不重复发奖） */
  milestoneRewards?: readonly {
    id: string;                  // 例: 'cave_ch1', 'cave_ch2', 'cave_heroic_5', 'cave_endless_20'
    relicEssence?: number;       // 器魄（直通藏剑升星）
    spiritStones?: number;       // 灵石
    blueprintId?: string;        // 首通章节定向赠送洞府奇观图纸（若未持有）
  }[];
}

const blueprints = [undefined, 'wind_bell_pavilion', 'sword_corridor', 'thunder_hall', undefined]

// Re-send all earned IDs. Only the main save owns the redemption ledger and
// can determine whether a blueprint should be converted to essence.
export function buildCaveDaoSyncPayload(track: CampaignRecord): CaveDaoSyncPayload {
  const bossIds = track.bossKills.flatMap((killed, i) => killed || track.stars[i * 5 + 4] > 0 ? [i + 1] : [])
  const chapters = chaptersCleared(track)
  const heroic = track.heroic.filter(Boolean).length
  const iron = track.iron.filter(Boolean).length
  const endless = Math.max(...track.endlessWaves)
  const rewards: NonNullable<CaveDaoSyncPayload['milestoneRewards']>[number][] = []
  for (let i = 0; i < chapters; i++) {
    const blueprintId = blueprints[i]
    rewards.push({ id: 'cave_ch' + (i + 1), relicEssence: [40, 70, 110, 160, 240][i],
      spiritStones: [55, 235, 730, 1320, 2200][i], ...(blueprintId ? { blueprintId } : {}) })
  }
  for (const [key, count] of [['heroic', heroic], ['iron', iron], ['endless', endless]] as const) {
    const goals = key === 'endless' ? [20, 35, 50] : [5, 10, 20]
    goals.forEach((n, i) => {
      if (count >= n) rewards.push({ id: 'cave_' + key + '_' + n, relicEssence: [50, 100, 180][i] })
    })
  }
  return {
    stars: track.stars.reduce((sum, n) => sum + n, 0), chaptersCleared: chapters,
    heroicClears: heroic, ironClears: iron, bestEndlessWave: endless,
    bossIds, bossesCleared: bossIds.length,
    milestoneRewards: rewards,
  }
}
