import { DISCLOSURE_NODE_MAP } from '../data/fiveDomainsContract'
import { RELIC_MAP } from '../data/relicsAndTechniques'
import type { GameState } from '../types/game'
import { wornOriginals23 } from './natalCraft/growth/battle'
import { enhanceCapFor, enhanceMultiplierFor } from './natalCraft/growth/training'
import { applyLifetime } from './natalCraft/lifetime/actions'
import { body23 } from './natalCraft/lifetime/core'
import { isSectRelicGifted } from './sectLegacyEngine'

/** One real, idle weapon can lend its edge. Star, temper, ownership and refund rights never move. */
export function readResonanceView(s: GameState) {
  const unlocked =
    s.grandTowerScale === 600 && s.bestTowerWave >= DISCLOSURE_NODE_MAP.gear_form_compare.unlockStage
  const book = s.relicLifetime
  const main = unlocked && book ? wornOriginals23(s).find((o) => o.id === book.slots.weapon) : undefined
  const level = main?.enhance ?? 0
  let effective = level
  let donorId: string | undefined
  if (book && main && book.items.length > 1) {
    const seated = Object.values(book.slots)
    for (const o of book.items) {
      if (
        (o.enhance ?? 0) <= effective ||
        !body23(o) ||
        o.form !== o.species ||
        RELIC_MAP[o.species]?.slot !== 'weapon' ||
        seated.includes(o.id) ||
        !s.ownedRelics.includes(o.species) ||
        isSectRelicGifted(s, o.species)
      )
        continue
      // Same cap as the donor can actually wield now, including genuine Dao lifts.
      const floor = Math.floor(0.9 * Math.min(o.enhance!, enhanceCapFor(o, s)))
      if (floor > effective) {
        effective = floor
        donorId = o.id
      }
    }
  }
  return {
    unlocked,
    weaponId: main?.id,
    donorId,
    level,
    effective,
    extraEdge: enhanceMultiplierFor(effective) - enhanceMultiplierFor(level),
  }
}

/** Reversible equip. Normal equipment rules still check rites, trials and pending operations. */
export function resonancePatch(s: GameState, id: string): Partial<GameState> | null {
  if (!readResonanceView(s).unlocked) return null
  const result = applyLifetime(s, { kind: 'equip', slot: 'weapon', id, inheritEnhance: false })
  return result.ok ? result.patch : null
}
