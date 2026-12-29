import { DISCLOSURE_NODE_MAP as nodes } from '../data/fiveDomainsContract'
import type { GameState, IdleClock } from '../types/game'
import { hashFurnace } from './natalCraft/growth/furnaceKey'
import { cofferGuaranteedTokens, gateCofferLoot, isResourceSinkUnlocked } from './resourceDisclosure'

import { COFFER_PERIOD_SEC, OFFLINE_ECONOMY } from '../data/balance'
import { grandIdleStonesPerMin } from '../data/grandTower'

export function productionClock(s: GameState): IdleClock {
  return s.idleClock
    ? { ...s.idleClock }
    : {
        seed: s.lastSavedAt >>> 0,
        farms: 0,
        furnace: 0,
        bountySec: 0,
        sweepRuns: s.sweepSerial,
        dropSec: (s.sweepSerial * OFFLINE_ECONOMY.sweepSeconds) % OFFLINE_ECONOMY.referenceSeconds,
        drops: 0,
      }
}

const vessels = [
  { node: nodes.tower_auto_push, name: '青木匣', essence: 1 },
  { node: nodes.coffer_jade, name: '灵玉鼎', essence: 2 },
  { node: nodes.coffer_golden, name: '紫金聚宝盆', essence: 3 },
  { node: nodes.coffer_creation, name: '太初造化鼎', essence: 4 },
] as const

function clock(s: GameState) {
  return s.idleClock?.cofferEvolution ?? { serial: 0, carrySec: 0, starterStage: 0 }
}

export function readCofferEvolutionView(s: GameState) {
  const tier = s.grandTowerScale === 600 ? vessels.filter((v) => s.bestTowerWave >= v.node.unlockStage).length : 0
  const vessel = vessels[tier - 1]
  const { serial, carrySec, starterStage } = clock(s)
  const next = vessels[tier]
  const forge = !!tier && isResourceSinkUnlocked(s, 'relicEssence')
  return {
    stonesPerMin: s.grandTowerScale === 600 ? grandIdleStonesPerMin(s.bestTowerWave) : 0,
    nextStonesPerMin: s.grandTowerScale === 600 ? grandIdleStonesPerMin(s.bestTowerWave + 1) : 0,
    tier,
    name: vessel?.name,
    serial,
    remainingSec: COFFER_PERIOD_SEC - carrySec,
    nextStage: next?.node.unlockStage,
    nextName: next?.name,
    essenceRoll: vessel ? gateCofferLoot(s, { token: 0, essence: vessel.essence }) : null,
    guaranteed: vessel ? gateCofferLoot(s, { token: cofferGuaranteedTokens(s) }) : null,
    starterEssence: forge && !starterStage ? 6 : 0,
    starterReforge:
      forge &&
      isResourceSinkUnlocked(s, 'reforgeStones') &&
      starterStage < nodes.gear_affix_reforge.unlockStage &&
      s.bestTowerWave >= nodes.gear_affix_reforge.unlockStage
        ? 1
        : 0,
  }
}

// One claim per newly opened craft, independent of claim order and of the 5-minute gold rolls.
export function claimCofferStarterPatch(s: GameState): Partial<GameState> | null {
  const { starterEssence, starterReforge } = readCofferEvolutionView(s)
  if (!starterEssence && !starterReforge) return null
  const paid = gateCofferLoot(s, { token: 0, essence: starterEssence, reforge: starterReforge })
  return {
    idleClock: {
      ...productionClock(s),
      cofferEvolution: {
        ...clock(s),
        starterStage: starterReforge ? nodes.gear_affix_reforge.unlockStage : nodes.gear_forge_star.unlockStage,
      },
    },
    relicEssence: s.relicEssence + paid.essence,
    reforgeStones: s.reforgeStones + paid.reforge,
    spiritStones: s.spiritStones + paid.stones,
  }
}

/** Advance once per effective interval from produce(). No reroll at claim, refresh or tier change. */
export function cofferEvolutionPatch(s: GameState, effectiveSec: number): Partial<GameState> {
  if (
    s.grandTowerScale !== 600 ||
    s.bestTowerWave < nodes.tower_auto_push.unlockStage ||
    !Number.isFinite(effectiveSec) ||
    effectiveSec <= 0
  )
    return {}
  const prev = clock(s)
  const total = prev.carrySec + effectiveSec
  const count = Math.floor((total + 1e-8) / COFFER_PERIOD_SEC)
  if (!Number.isSafeInteger(prev.serial + count)) return {}
  const cofferEvolution = {
    ...prev,
    carrySec: Math.max(0, total - count * COFFER_PERIOD_SEC),
    serial: prev.serial + count,
  }
  const idleClock = { ...productionClock(s), cofferEvolution }
  if (!count) return { idleClock }
  const vessel = vessels[readCofferEvolutionView(s).tier - 1]
  let essence = 0,
    reforge = 0,
    token = count * cofferGuaranteedTokens(s)
  for (let i = prev.serial; i < cofferEvolution.serial; i++) {
    const roll = hashFurnace(idleClock.seed, i, 'coffer') % 10
    if (roll < 5) essence += vessel.essence
    else if (roll < 8) token++
    else reforge++
  }
  const paid = gateCofferLoot(s, { token, essence, reforge })
  return {
    idleClock,
    spiritStones: s.spiritStones + paid.stones,
    relicEssence: s.relicEssence + paid.essence,
    reforgeStones: s.reforgeStones + paid.reforge,
    immortalSeekTokens: s.immortalSeekTokens + paid.token,
  }
}
