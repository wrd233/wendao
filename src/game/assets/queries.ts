import {
  available, pieces, rightsOf, type Amount, type EventId, type PersonId, type Pieces, type Subject,
} from '../contracts'
import { verified } from './history'
import type { Book, Leg, Lot, Material, Movement } from './model'
import { policyKey } from './transition'
import { amount, checkMaterial, count, label, person, requireThat, same } from './values'

export function inspect(book: Book, subject: Subject, who: PersonId) {
  const lot = verified(book).lots.get(subject) ?? null
  const known = book.world.receipts.some(r => r.result.facts.some(f =>
    f.subject === subject && f.knownBy.includes(who)))
  const rights = rightsOf(book.world.assets, subject, who)
  const free = lot && available(lot.asset)
  const reserved = lot && amount(lot.material.unit,
    lot.asset.reservations.reduce((n, r) => n + BigInt(r.quantity.value), 0n))
  return { ...rights, known, lot, free, reserved }
}

export function provenance(book: Book, subject: Subject) {
  verified(book)
  const steps = new Map<EventId, { movement: Movement; leg: Leg }>()
  let end: EventId | null = null
  for (const movement of book.history) {
    for (const leg of movement.legs) {
      steps.set(leg.event, { movement, leg })
      if (leg.subject === subject) end = leg.event
    }
  }
  const facts = book.world.receipts.flatMap(r => r.result.facts)
  const byEvent = new Map(facts.map(f => [f.event, f]))
  const chain = []
  while (end !== null) {
    const fact = byEvent.get(end)!
    chain.push({ fact, ...steps.get(end)! })
    end = fact.cause
  }
  const knowledge = facts.filter(f => f.kind === 'knowledge' && f.subject === subject)
  return { knowledge, chain: chain.reverse() }
}

export type Stock = Readonly<{ owner: PersonId; site: string; material: Material }>
export type SaleScope = Stock & Readonly<{ root: Subject }>
export type Need = Readonly<{ demand: string; quantity: Amount }>

function matches(lot: Lot, scope: Stock) {
  return lot.asset.state === 'stock' && lot.asset.title.kind === 'sole' && lot.asset.title.owner === scope.owner &&
    lot.site === scope.site && same(lot.material, scope.material)
}

// The caller enumerates the starts in the chosen window. No clock or production scheduling here.
export function quoteSale(book: Book, scope: SaleScope, window: readonly Need[] = []) {
  const index = verified(book)
  const { owner, root, site, material } = scope
  checkMaterial(material)
  const policy = index.floors.get(policyKey(person(owner), root, label(site)))
  if (policy && policy.material.name === material.name && policy.material.nature === material.nature) {
    requireThat(policy.material.unit === material.unit, 'unit-mismatch')
  }
  const floor = policy && same(policy.material, material) ? policy.floor : undefined
  const eligible = (lot: Lot) => lot.root === root && matches(lot, scope)
  const needs = new Map<string, bigint>()
  for (const { demand, quantity } of window) {
    requireThat(!needs.has(label(demand)), 'duplicate-window-demand')
    const n = count(quantity, material.unit)
    const start = index.started.get(demand)
    if (start) {
      requireThat(start.request.action.kind === 'feed' && eligible(start.legs[0].before!) &&
        same(start.request.quantity, quantity), 'incompatible-window-demand')
    }
    needs.set(demand, start ? 0n : n)
  }
  let stock = 0n
  let hard = 0n
  for (const lot of index.lots.values()) {
    const local = eligible(lot)
    if (local) stock += BigInt(lot.asset.quantity.value)
    for (const lock of lot.locks) {
      const held = lot.asset.reservations.find(r => r.operation === lock.operation)!
      const n = BigInt(held.quantity.value)
      if (local) hard += n
      if (needs.has(lock.demand)) {
        requireThat(local && lock.use === 'feed' && needs.get(lock.demand) === n, 'incompatible-window-demand')
        needs.set(lock.demand, 0n)
      }
    }
  }
  const soft = Array.from(needs.values()).reduce((sum, n) => sum + n, 0n)
  const keep = floor ? count(floor, material.unit, true) : 0n
  const left = stock - hard - soft - keep
  const units = (n: bigint) => amount(material.unit, n)
  return { enabled: !!floor, stock: units(stock), hard: units(hard), windowOnly: units(soft),
    protected: units(hard + soft), floor: units(keep), sellable: units(floor && left > 0n ? left : 0n) }
}

// Multiple eligible sources can serve one order; never pool units, grades or another owner's supply.
export function planOrder(book: Book, scope: Stock, required: Pieces, guaranteed: Pieces | null) {
  person(scope.owner)
  label(scope.site)
  checkMaterial(scope.material)
  requireThat(scope.material.unit === 'piece', 'unit-mismatch')
  const target = count(required, 'piece')
  const output = guaranteed === null ? 0n : count(guaranteed, 'piece', true)
  let free = 0n
  for (const lot of verified(book).lots.values()) {
    if (matches(lot, scope)) free += BigInt(available(lot.asset).value)
  }
  const missing = target > free ? target - free : 0n
  const batches = missing === 0n ? pieces(0n) : output === 0n ? null : pieces((missing + output - 1n) / output)
  return { free: pieces(free), missing: pieces(missing), batches }
}
