import { inspect, propose, type Action, type Book, type Material, type Supply } from '../assets'
import { pieces, sequence, type BatchId, type ItemId, type Millis, type PersonId, type Subject } from '../contracts'
import { demolish } from './grid'
import { integer } from './work'

export type BuildMandate = { id: ItemId; actor: PersonId; site: string; at: Millis }
export type ActualCharge = { source: BatchId; count: number }
const buildSource = (id: ItemId) => 'G13营造:' + id
const chargeSource = (id: ItemId, source: Subject) => 'G13实付:' + JSON.stringify([id, source])

// Private G04 proposal chain. The host must verify permission independently,
// then publish the entire chain (including the unique structure) or none.
function staging(initial: Book, mandate: BuildMandate, permitted: boolean) {
  const { id, site, actor, at } = mandate
  let book = initial
  const title = { kind: 'sole' as const, owner: actor }
  function move(subject: Subject, count: number, action: Action, source?: Supply) {
    const { world } = book
    const n = BigInt(world.cursor.completed?.sequence.value ?? '0') + 1n
    const key = id + '/' + world.version.value
    const decision = propose(book, {
      world: world.world, seen: world.version, rules: world.cursor.rules, subject, actor, action,
      position: { event: `event:营造-${key}`, sequence: sequence(n), at, stage: 3 },
      operation: `op:营造-${key}`, reason: '按本件实付营造或拆还', quantity: pieces(BigInt(count)),
      authority: { kind: 'direct', basis: '本次营造授权' },
    }, source ? { permitted, source } : { permitted })
    if (decision.kind !== 'proposed') throw Error(decision.kind === 'rejected' ? decision.reason : '重复营造')
    book = decision.preview
  }
  function receive(subject: Subject, count: number, material: Material, source: string) {
    const lot = { material, title, site }
    move(subject, count, { kind: 'receive', source, ...lot },
      { ...lot, subject, quantity: pieces(BigInt(count)), id: source })
  }
  return { move, receive, preview: () => book }
}

// Discount, waivers and the authorising quote precede payment. Gross prices
// are deliberately not an argument of the refund API.
export function build(initial: Book, order: BuildMandate, charges: ActualCharge[], permitted: boolean) {
  const stage = staging(initial, order, permitted)
  for (const { source, count } of charges) {
    const { lot, owner, holder, dispose } = inspect(stage.preview(), source, order.actor)
    if (!owner || !holder || !dispose || !lot || lot.site !== order.site || lot.material.unit !== 'piece') {
      throw Error('缺本地可处分的整料')
    }
    stage.move(source, integer(count, '实付', 1), { kind: 'consume', demand: chargeSource(order.id, source) })
  }
  stage.receive(order.id, 1, { name: '洞府建筑', nature: '营造', unit: 'piece' }, buildSource(order.id))
  return stage.preview()
}

export function dismantle(initial: Book, order: BuildMandate, permitted: boolean) {
  const part = inspect(initial, order.id, order.actor)
  if (!part.dispose || !part.holder || !part.owner || part.lot?.site !== order.site) throw Error('建筑已拆或无权')
  const origin = initial.history.find(m => m.request.subject === order.id && m.request.action.kind === 'receive')
  if (origin?.request.action.kind !== 'receive' || origin.request.action.source !== buildSource(order.id)) {
    throw Error('建筑原件缺据')
  }
  const grouped = new Map<string, { material: Material; count: number }>()
  for (const move of initial.history) {
    if (move === origin) break
    const { action, subject, quantity, position, actor } = move.request
    if (action.kind !== 'consume' || action.demand !== chargeSource(order.id, subject)) continue
    const material = move.legs[0].before?.material
    if (quantity?.unit !== 'piece' || !material || actor !== origin.request.actor ||
      position.at.value !== origin.request.position.at.value) throw Error('营造实付凭据不符')
    const key = JSON.stringify([material.name, material.nature])
    grouped.set(key, { material, count: integer((grouped.get(key)?.count ?? 0) + Number(quantity.value), '累计实付') })
  }
  const stage = staging(initial, order, permitted)
  stage.move(order.id, 1, { kind: 'destroy' })
  const returns = [...grouped.values()].map(({ material, count }, i) => {
    const amount = demolish({ paid: { count }, refunded: false }).refund.count
    const source = '拆还-' + order.id + '/' + i
    if (amount) stage.receive(`batch:${source}`, amount, material, source)
    return { material, paid: count, refunded: amount }
  })
  return { preview: stage.preview(), returns }
}
