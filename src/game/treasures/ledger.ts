import type { Book } from '../assets'
import { available, draw, readWorld, rightsOf, version, type Subject } from '../contracts'
import { requireGear, TREASURE_OWNER } from '../tower/lots'

export { consumeLot, moveLot, receiveLot, requireGear, TREASURE_OWNER } from '../tower/lots'
export const TREASURE_WORLD = 'world:G12'

export function emptyBook(): Book {
  return { history: [], world: readWorld({
    schema: 1, world: TREASURE_WORLD, version: version(0n), receipts: [], assets: [],
    cursor: { rules: 'rule:G12', completed: null, carries: [], random: { seed: '12',
      streams: [{ lineage: 'batch:G12', purpose: '器法无掷骰', triggered: draw(0n) }] } },
  }) }
}

export function stock(book: Book, subject: Subject) {
  const asset = book.world.assets.find(a => a.subject === subject)
  const rights = rightsOf(book.world.assets, subject, TREASURE_OWNER)
  if (asset?.state !== 'stock' || asset.title.kind !== 'sole' || !rights.owner || !rights.holder ||
      asset.quantity.unit !== 'piece' || !asset.users.includes(TREASURE_OWNER)) return { count: 0, locked: 0 }
  const count = Number(asset.quantity.value)
  requireGear(Number.isSafeInteger(count), '超出原型计量范围')
  return { count, locked: count - Number(available(asset).value) }
}
