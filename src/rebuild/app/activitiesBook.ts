import { propose, type Action, type Book, type Lot, type Material, type Movement, type Target, type Verdict } from '../../game/assets'
import { available, ms, pieces, sequence, type PersonId, type Position, type Subject } from '../../game/contracts'
import type { Growth } from '../../game/cultivation'
import { ensure } from '../storage'

export const pharmacy = '山居药库'
export const wallet = '随身'
export const stones: Material = { name: '灵石', nature: '通货', unit: 'piece' }

// Only a disposable index. The signed G04 book, not this projection or a
// remembered tally, is consulted again for each debit by propose().
export function lots(book: Book, owner: PersonId, name: string, site: string) {
  const current = new Map<Subject, Lot>()
  for (const move of book.history) for (const leg of move.legs) {
    if (leg.after) current.set(leg.subject, leg.after)
    else current.delete(leg.subject)
  }
  return [...current.values()].flatMap(({ material, site: place, asset }) => {
    if (asset.state !== 'stock' || asset.title.kind !== 'sole' || asset.title.owner !== owner ||
      asset.holder !== owner || !asset.disposers.includes(owner) || !asset.users.includes(owner) ||
      material.name !== name || material.unit !== 'piece' || place !== site ||
      (name === '灵石' && material.nature !== '通货')) return []
    const free = Number(available(asset).value)
    ensure(Number.isSafeInteger(free), '批量超出可核算范围')
    return free ? [{ id: asset.subject, material, free, total: Number(asset.quantity.value) }] : []
  })
}

export function count(book: Book, owner: PersonId, name: string, site: string) {
  return lots(book, owner, name, site).reduce((sum, item) => sum + item.free, 0)
}

// One private staging object per action, never saved. Tower and council use
// their own +1 logical ticks; re-propose their *new* legs at the shared
// growth instant, preserving the issued identities and each custody event.
// This avoids moving G11's physical cursor ahead of its own elapsed time.
export class ActivityBook {
  book: Book
  readonly actor: PersonId
  private readonly at: Position['at']

  constructor(g: Growth) {
    this.book = g.book
    this.actor = g.actor
    const current = BigInt(g.epochMs) + BigInt(g.elapsedMs)
    const cursor = g.book.world.cursor.completed
    // G04 accepts stages 1–5 only. A closed stage-6 endpoint therefore
    // starts a new logical slot, never a backwards transition to stage 5.
    const earliest = cursor ? BigInt(cursor.at.value) + (cursor.stage === 6 ? 1n : 0n) : 0n
    this.at = ms(current < earliest ? earliest : current)
  }

  private point(extra = 0): Position {
    const cursor = this.book.world.cursor.completed
    const same = cursor?.at.value === this.at.value
    const ordinal = (same ? BigInt(cursor.sequence.value) + 1n : 0n) + BigInt(extra)
    return { at: this.at, stage: same && cursor.stage > 3 ? cursor.stage : 3, sequence: sequence(ordinal),
      event: `event:r10-物-${this.book.world.version.value}-${extra}` }
  }

  child(): Target {
    return { subject: `batch:r10-分-${this.book.world.version.value}`, position: this.point(1) }
  }

  append(movement: Movement) {
    const { request, verdict } = movement
    const { world } = this.book
    const position = { ...this.point(), event: request.position.event }
    const split = 'split' in request.action && request.action.split
    const action = split ? { ...request.action, split: { ...split,
      position: { ...this.point(1), event: split.position.event } } } : request.action
    ensure(action.kind !== 'finish', '完工须由本地炉册结转')
    const result = propose(this.book, { ...request, position, action, world: world.world,
      seen: world.version, rules: world.cursor.rules }, verdict)
    ensure(result.kind === 'proposed', result.kind === 'rejected' ? result.reason : '物证重复')
    this.book = result.preview
  }

  move(actor: PersonId, subject: Subject, quantity: number | null, action: Action, reason: string,
    verdict: Verdict = { permitted: true }) {
    const { world } = this.book
    const position = this.point()
    const natural = action.kind === 'finish' || action.kind === 'arrive'
    const result = propose(this.book, {
      position, actor, subject, action, reason, seen: world.version, world: world.world,
      rules: world.cursor.rules, operation: `op:${position.event}`,
      quantity: quantity === null ? null : pieces(BigInt(quantity)),
      authority: { kind: natural ? 'natural' : 'direct', basis: reason },
    }, verdict)
    ensure(result.kind === 'proposed', result.kind === 'rejected' ? result.reason : '本笔已入账')
    this.book = result.preview
  }

  receive(owner: PersonId, subject: Subject, site: string, material: Material, quantity: number, reason: string) {
    const title = { kind: 'sole', owner } as const
    const source = 'r10-实交:' + subject
    this.move(owner, subject, quantity, { kind: 'receive', site, source, title, material }, reason,
      { permitted: true, source: { subject, id: source, site, title, material, quantity: pieces(BigInt(quantity)) } })
  }

  pay(from: PersonId, to: PersonId, quantity: number, reason: string) {
    ensure(Number.isSafeInteger(quantity) && quantity >= 0, '石数不合')
    for (const lot of lots(this.book, from, '灵石', wallet)) {
      if (!quantity) break
      const n = Math.min(quantity, lot.free)
      this.move(from, lot.id, n, { kind: 'pay', to, site: wallet, ...(lot.total > n ? { split: this.child() } : {}) }, reason)
      quantity -= n
    }
    ensure(!quantity, '现石不足，预留不可挪用')
  }
}
