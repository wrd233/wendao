import { inspect, propose, type Action, type Book } from '../../game/assets'
import { ms, sequence, type PersonId, type Subject } from '../../game/contracts'
import { grantStones, type Growth } from '../../game/cultivation'
import { grant, purse, shen, sword, type Settlement } from '../../game/relationships'
import type { Rebirth } from '../../game/rebirth'

// A movement at an existing instant is not an extra instant of work.
// Translate G11's local origin when G04 has just folded a later submovement.
// Every attention timestamp is translated together; effective work differences,
// the elapsed time since participation, and all overtime spans are unchanged.
export function alignGrowth(g: Growth): Growth {
  const last = g.book.world.cursor.completed
  if (!last) return g
  const a = g.attention
  const delta = BigInt(last.at.value) + (last.stage > 3 ? 1n : 0n) - BigInt(a.settledAt.value)
  if (delta <= 0n) return g
  const shift = (t: typeof a.settledAt) => ms(BigInt(t.value) + delta)
  return {
    ...g, epochMs: String(BigInt(g.epochMs) + delta),
    attention: {
      ...a, settledAt: shift(a.settledAt), lastActive: shift(a.lastActive), effective: shift(a.effective),
      overtime: a.overtime.map(s => ({ ...s, from: shift(s.from), to: shift(s.to), lastActive: shift(s.lastActive) })),
    },
  }
}

function move(book: Book, actor: PersonId, subject: Subject, action: Action, reason: string) {
  const { world } = book
  const source = inspect(book, subject, actor)
  if (!source.owner || !source.holder || !source.free || !source.dispose) throw Error('物不在本人手中，或已封护')
  const last = world.cursor.completed
  const id = 'r10-折账:' + world.version.value
  const result = propose(book, {
    actor, subject, action, reason, world: world.world, seen: world.version, operation: `op:${id}`,
    rules: world.cursor.rules, quantity: source.free, authority: { kind: 'direct', basis: reason },
    position: {
      at: last?.at ?? ms(0n), stage: last?.stage ?? 3,
      sequence: sequence(BigInt(last?.sequence.value ?? '0') + 1n), event: `event:${id}`,
    },
  }, { permitted: true })
  if (result.kind !== 'proposed') throw Error(result.kind === 'rejected' ? result.reason : '此笔已折')
  return { book: result.preview, lock: result.movement.request.operation }
}

// G08 settles once in micro-units, G11 uses whole pieces. The G08 allowance
// is redeemed against the single 75 already issued by G11 for the new body.
// The carried tranche alone is converted to additional spendable pieces.
export function exchangePurse(self: Rebirth, settlement: Settlement): Rebirth {
  const { carried, allowance } = settlement
  let book = self.growth.book
  if (allowance !== 75 || (carried !== 300 && carried !== 0)) throw Error('芦津旧约与新身初资不符')
  for (const [id, count] of [[grant, allowance], [purse, carried]] as const) {
    if (!count) continue
    const amount = inspect(book, id, shen).free
    if (amount?.unit !== 'micro' || BigInt(amount.value) !== BigInt(count) * 1_000_000n) throw Error('芦津原钱袋已变')
    book = move(book, shen, id, { kind: 'consume', demand: '新身兑石:' + id }, '芦津微额折整，原额封讫').book
  }
  const g = alignGrowth({ ...self.growth, book })
  return { ...self, growth: carried ? grantStones(g, carried, '芦津实携折整:' + settlement.operation) : g }
}

// G08 keeps the sword in 沈砚行囊, not in the general G11 随身 site.
// Transfer the very same G04 item, then let G11 E2 release its real lock.
export function carrySword(self: Rebirth, old: Growth): Rebirth {
  const { actor, book } = self.growth
  const carried = move(book, old.actor, sword, { kind: 'gift', to: actor, site: '随身' }, '候潮随身，旧主交割')
  const held = move(carried.book, actor, sword, {
    kind: 'reserve', demand: '候潮复境:' + actor, use: 'consume',
  }, '未复旧境，原剑封护')
  return {
    ...self, growth: alignGrowth({ ...self.growth, book: held.book }),
    seal: { subject: sword, lock: held.lock, atRank: old.r },
  }
}
