// Isolated controlled arena fixture for V13/V15 paired comparisons, never a saved route or reward.
import { toGrandStageRef } from '../../../../src/data/grandTowerContract'
import { GRAND_DOMAINS } from '../../../../src/data/grandTower'
import { MERIDIAN_NODES } from '../../../../src/data/meridians'
import { createInitialState } from '../../../../src/engine/saveEngine'
import { enhanceCapFor } from '../../../../src/engine/natalCraft/growth/training'
import { readLifetime, projectLifetime } from '../../../../src/engine/natalCraft/lifetime/core'
import type { GameState } from '../../../../src/types/game'
const SEED=14030001
export type CurveProbeProfile = 'entry'|'exit'
export function curveProbeLoadout(stage: number, profile: CurveProbeProfile) {
  const { domain } = toGrandStageRef(stage)
  const plan = GRAND_DOMAINS[domain-1], prev = GRAND_DOMAINS[domain-2]
  const level = profile === 'entry' ? plan?.startLevel ?? GRAND_DOMAINS.at(-1)!.endLevel :
    plan?.endLevel ?? GRAND_DOMAINS.at(-1)!.endLevel
  const stars = profile === 'entry' ? prev?.stars ?? (plan?1:GRAND_DOMAINS.at(-1)!.stars) : plan?.stars ?? GRAND_DOMAINS.at(-1)!.stars
  const weapon = 'relic_wooden_sword'
  const s: GameState = { ...createInitialState(SEED), grandTowerScale: 600,
    realmIndex: plan?.realmIndex ?? 11, domainSegment: plan?.domainSegment ?? 0, realmSubStage: profile==='entry'?0:2,
    minorSubStage: profile==='entry'?0:3, bestTowerWave: stage - 1, towerPeakWave: stage - 1,
    ascensionCount: plan?0:1, immortalRank: Math.max(0, domain - GRAND_DOMAINS.length - 1),
    heartDemonGauge: 0, unlockedMeridians: MERIDIAN_NODES.map(n=>n.id), meridianFlowFocus: 'sword',
    ownedRelics: [weapon], equippedRelics:[weapon], starterReplicaIds: [], relicLifetime: undefined,
    equippedBySlot:{weapon,artifact:null,armor:null,ornament:null,natal:null}, relicStars:{[weapon]:stars},
    equippedTechniques:['tech_qingyun_sword'], unlockedTechniques:['tech_qingyun_sword'],
  }
  const book = readLifetime(s)
  const main = book.items.find(o=>o.id===book.slots.weapon)!
  main.enhance = level
  return { s:{...s,...projectLifetime(s,book)}, stars, level, legalCap: enhanceCapFor(main,s) }
}
