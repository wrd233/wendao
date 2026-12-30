import { WORLD_BOSS_BAR_MILESTONES, type WorldBossSpec } from '../../data/playerLoopContract'
import { trainingPrice24 } from '../natalCraft/growth/training'

// One grant per account, keyed to the existing first bar receipt. Never stack a second
// package on top of an already sufficient raid and never check current inventory.
export function raidEssence(order: WorldBossSpec['order'], reached: number, first: readonly number[]) {
  const ordinary = reached + first.length
  return order === 1 && first.includes(WORLD_BOSS_BAR_MILESTONES[0])
    ? Math.max(ordinary, trainingPrice24('star', 3).essence)
    : ordinary
}
