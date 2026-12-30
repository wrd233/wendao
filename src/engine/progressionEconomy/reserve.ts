import { MAX_ITEM_STARS } from '../../data/gacha'
import type { GameState } from '../../types/game'
import { readLifetime } from '../natalCraft/lifetime/core'
import { trainingPrice24 } from '../natalCraft/growth/training'

// From three stars onwards the next two purchases compete with sword vault I.
// This is advice, not an engine lock. Existing star credits are voluntary.
export function weaponReserve(s: GameState) {
  const book = readLifetime(s)
  const item = book.items.find((row) => row.id === book.slots.weapon)
  if (!item || s.grandTowerScale !== 600) return 0
  let essence = 0
  for (let next = item.stars + 1; next <= MAX_ITEM_STARS; next++)
    essence += trainingPrice24('star', next).essence
  return essence
}
