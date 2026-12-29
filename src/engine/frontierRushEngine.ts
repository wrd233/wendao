import { RUSH_PERIODS, RUSH_STAGES } from '../data/balance'
import { grandCultivationBarView, grandIdleStonesPerMin } from '../data/grandTower'
import { GRAND_DOMAIN_ENEMY_REALMS, majorRealmTierOf } from '../data/fiveDomainsContract'
import { MORTAL_GRAND_CAP, toGrandStageRef } from '../data/grandTowerContract'
import { realmForState } from '../data/realms'
import type { GameState } from '../types/game'

// Four independent two-hour guarantees buy one opportunity. Only surplus can be spent.
// No backlog of charges, no countdown during a fight, no benefit from losing repeatedly.
export function readFrontierRushView(s: GameState) {
  const serial = s.idleClock?.cofferEvolution?.serial ?? 0
  const past = s.idleClock?.frontierRush
  const remaining = Math.max(0, (past?.through ?? 0) - s.bestTowerWave)
  const unlocked = s.grandTowerScale === 600 && s.bestTowerWave >= 5 && s.bestTowerWave < MORTAL_GRAND_CAP
  const periodsLeft = Math.max(0, RUSH_PERIODS - (serial - (past?.serial ?? 0)))
  const reserve = realmForState(s).breakthroughReq.spiritStones ?? 0
  const rate = grandIdleStonesPerMin(s.bestTowerWave)
  // Late breakthroughs can cost a full night. Reduce the price, never the protected reserve.
  const stones = Math.max(Math.ceil(rate * 30), Math.min(Math.ceil(rate * 180), Math.floor(rate * 480) - reserve))
  const target = grandCultivationBarView(s).target
  const qi = Math.ceil(target * 0.1)
  const next = toGrandStageRef(s.bestTowerWave + 1)
  const crossing =
    unlocked &&
    s.realmIndex >= 1 &&
    GRAND_DOMAIN_ENEMY_REALMS[next.domain - 1].enemyMajorTier === majorRealmTierOf(s.realmIndex) + 1
  const deployed = hasGuardian(s)
  const ready =
    crossing &&
    deployed &&
    !periodsLeft &&
    !remaining &&
    s.spiritStones >= reserve + stones &&
    s.qi >= target + qi &&
    !s.tribulation &&
    !s.ascensionTrial &&
    !s.refiningTrial
  return {
    unlocked,
    crossing,
    deployed,
    ready,
    remaining,
    periodsLeft,
    stones,
    qi,
    reserve,
    through: Math.min(MORTAL_GRAND_CAP, s.bestTowerWave + RUSH_STAGES),
  }
}

export function frontierRushPatch(s: GameState): Partial<GameState> | null {
  const v = readFrontierRushView(s)
  if (!v.ready) return null
  return {
    spiritStones: s.spiritStones - v.stones,
    qi: s.qi - v.qi,
    idleClock: {
      ...s.idleClock!,
      frontierRush: { through: v.through, serial: s.idleClock!.cofferEvolution!.serial },
    },
  }
}

type RushState = Partial<Pick<GameState, 'grandTowerScale' | 'bestTowerWave' | 'idleClock' | 'starGuardians'>>

function hasGuardian(s: RushState) {
  return !!s.starGuardians?.activeSquad.some((id) => s.starGuardians?.owned[id])
}

function rushActive(s: RushState) {
  return (
    s.grandTowerScale === 600 &&
    !!s.idleClock?.frontierRush &&
    s.bestTowerWave !== undefined &&
    s.bestTowerWave < s.idleClock?.frontierRush.through
  )
}

// Only a new stage fought with a deployed guardian can benefit. Never stack with the Chronicle.
export function rushRelief(s: RushState, stage: number) {
  if (!rushActive(s) || stage !== s.bestTowerWave! + 1 || !hasGuardian(s)) return 0
  return 1
}
