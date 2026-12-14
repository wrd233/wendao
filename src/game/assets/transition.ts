import {
  available, type Amount, type Asset, type EventId, type OperationId, type PersonId, type Subject, type Title,
} from '../contracts'
import type { Action, Leg, LegacyBinding, Lot, Material, Movement, Placement, Request, Target, Verdict } from './model'
import { amount, canonical, checkMaterial, count, label, owners, person, Refusal, requireThat, same } from './values'

type Policy = Readonly<{
  operation: OperationId
  event: EventId
  owner: PersonId
  subject: Subject
  root: Subject
  site: string
  material: Material
  floor: Amount
}>

// A private, disposable replay index. Every public call starts with a fresh one.
export function emptyIndex() {
  return {
    lots: new Map<Subject, Lot>(),
    issued: new Set<Subject>(),
    sources: new Set<string>(),
    units: new Map<string, Amount['unit']>(),
    started: new Map<string, Movement>(),
    floors: new Map<string, Policy>(),
  }
}
export type Index = ReturnType<typeof emptyIndex>
export const policyKey = (owner: PersonId, root: Subject, site: string) => canonical([owner, root, site])

function checkUnit(index: Index, material: Material) {
  const key = canonical([material.name, material.nature])
  requireThat(!index.units.has(key) || index.units.get(key) === material.unit, 'unit-mismatch')
  return key
}

// A consent can be withdrawn by its original reference even while all stock is away.
export function control(index: Index, req: Request, verdict: Verdict) {
  const { subject, action } = req
  const owner = req.authority.kind === 'delegated' ? person(verdict.principal!) : req.actor
  if (action.kind === 'withdraw' && action.consent !== undefined) {
    const prior = Array.from(index.floors.values()).find(p => p.operation === action.consent)
    requireThat(prior && prior.owner === owner && prior.subject === subject, 'not-consigned')
    return { key: policyKey(owner, prior.root, prior.site), prior, site: prior.site, cause: prior.event }
  }
  const lot = index.lots.get(subject)
  requireThat(lot?.asset.title.kind === 'sole' && lot.asset.title.owner === owner &&
    lot.asset.state === 'stock', 'no-sole-stock')
  const key = policyKey(owner, lot.root, lot.site)
  const prior = index.floors.get(key)
  if (action.kind === 'withdraw') requireThat(prior, 'not-consigned')
  return { key, prior, site: lot.site, cause: prior?.event ?? lot.asset.custody }
}

export function record(index: Index, movement: Movement) {
  const { subject, action } = movement.request
  if (action.kind === 'receive') index.sources.add(action.source)
  if (action.kind === 'feed' || action.kind === 'ship' || action.kind === 'consume') {
    index.started.set(action.demand, movement)
  }
  if (action.kind === 'feed') {
    const { material } = action.recipe.output
    index.units.set(checkUnit(index, material), material.unit)
  }
  if (action.kind === 'consign' || action.kind === 'withdraw') {
    const { key } = control(index, movement.request, movement.verdict)
    if (action.kind === 'withdraw') index.floors.delete(key)
    else {
      const lot = index.lots.get(subject)!
      requireThat(lot.asset.title.kind === 'sole', 'no-sole-title')
      index.floors.set(key, {
        subject, operation: movement.request.operation, event: movement.request.position.event,
        owner: lot.asset.title.owner, root: lot.root, site: lot.site, material: lot.material, floor: action.floor,
      })
    }
  }
  for (const leg of movement.legs) {
    index.issued.add(leg.subject)
    if (leg.after) {
      const material = leg.after.material
      index.units.set(checkUnit(index, material), material.unit)
      index.lots.set(leg.subject, leg.after)
    } else index.lots.delete(leg.subject)
  }
}

function authorize(title: Title, principal: PersonId, verdict: Verdict) {
  const group = owners(title)
  requireThat(group.includes(principal), 'not-owner')
  requireThat(group.every(p => p === principal || verdict.coSigners?.includes(p)), 'joint-consent-required')
}

function place(lot: Lot, site: string, holder: PersonId, placement: Placement, title = lot.asset.title): Lot {
  const stock = placement.kind === 'stock'
  const users = stock ? owners(title) : placement.kind === 'loan' ? [holder] : []
  const disposers = stock && title.kind === 'sole' ? [title.owner] : []
  return {
    ...lot, site: label(site), placement, locks: [],
    asset: { ...lot.asset, state: placement.kind, title, holder: person(holder), users, disposers, reservations: [] },
  }
}

function newLot(req: Request, proof: Verdict, index: Index, principal: PersonId, quantity: Amount): Lot {
  const { action, subject, position } = req
  requireThat(action.kind === 'receive', 'expected-supply')
  const { source, material, title, site } = action
  checkMaterial(material)
  count(quantity, material.unit)
  requireThat(!index.issued.has(subject), 'identity-already-issued')
  requireThat(!index.sources.has(label(source)), 'source-already-used')
  requireThat(proof.source && same(proof.source, { id: source, subject, material, title, site, quantity }),
    'unverified-source')
  authorize(title, principal, proof)
  const asset: Asset = {
    subject, origin: position.event, custody: position.event, quantity, title, holder: principal,
    state: 'stock', users: owners(title), disposers: title.kind === 'sole' ? [title.owner] : [], reservations: [],
  }
  return { asset, root: subject, material, site: label(site), placement: { kind: 'stock' }, locks: [] }
}

// A split is a new G02 subject. It needs its own origin fact, never a synthetic event number.
function child(index: Index, req: Request, target: Target, lot: Lot): Leg {
  const { subject, position } = target
  requireThat(subject.startsWith('batch:') && subject !== req.subject && !index.issued.has(subject),
    'invalid-child-identity')
  requireThat(position.at.value === req.position.at.value && position.stage === req.position.stage,
    'different-event-boundary')
  const asset = { ...lot.asset, subject, origin: position.event, custody: position.event }
  return { subject, event: position.event, before: null, after: { ...lot, asset }, quantity: asset.quantity }
}

function freeDemand(index: Index, demand: string) {
  requireThat(!index.started.has(label(demand)), 'demand-already-started')
  for (const lot of index.lots.values()) {
    requireThat(!lot.locks.some(l => l.demand === demand), 'demand-already-reserved')
  }
}

function unlock(lot: Lot, lock: string, quantity: Amount): Lot {
  const held = lot.asset.reservations.find(r => r.operation === lock)
  requireThat(held && same(held.quantity, quantity), 'lock-mismatch')
  const locks = lot.locks.filter(l => l.operation !== lock)
  const reservations = lot.asset.reservations.filter(r => r.operation !== lock)
  return { ...lot, locks, asset: { ...lot.asset, reservations } }
}

function allocate(index: Index, lot: Lot, action: Action, quantity: Amount): Lot {
  if (action.kind === 'feed' || action.kind === 'ship' || action.kind === 'consume') {
    if (action.lock !== undefined) {
      const lock = lot.locks.find(l => l.operation === action.lock)
      requireThat(lock && lock.demand === action.demand && lock.use === action.kind, 'wrong-purpose')
      return unlock(lot, action.lock, quantity)
    }
    freeDemand(index, action.demand)
  }
  requireThat(BigInt(available(lot.asset).value) >= BigInt(quantity.value), 'insufficient-free-stock')
  return lot
}

function outgoing(lot: Lot, action: Action): Lot | null {
  const { asset, site } = lot
  const home = { home: site, custodian: asset.holder }
  switch (action.kind) {
    case 'loan':
    case 'gift':
    case 'pay':
      requireThat(!owners(asset.title).includes(action.to), 'already-owner')
      return action.kind === 'loan'
        ? place(lot, action.site, action.to, { kind: 'loan', ...home })
        : place(lot, action.site, action.to, { kind: 'stock' }, { kind: 'sole', owner: action.to })
    case 'feed': {
      const { recipe, demand } = action
      requireThat(asset.subject.startsWith('batch:'), 'unique-not-ingredient')
      label(recipe.id)
      requireThat(same(recipe.input, { material: lot.material, quantity: asset.quantity }), 'recipe-input-mismatch')
      checkMaterial(recipe.output.material)
      count(recipe.output.quantity, recipe.output.material.unit)
      return place(lot, action.site, asset.holder, { kind: 'in-process', recipe, demand })
    }
    case 'ship':
      return place(lot, action.route, action.carrier, {
        kind: 'in-transit', ...home, to: person(action.to), destination: label(action.destination),
        terms: label(action.terms), returning: false, demand: action.demand,
      })
    case 'destroy':
    case 'consume':
      return null
    default:
      throw new Refusal('unknown-action')
  }
}

export function transition(index: Index, request: Request, verdict: Verdict, legacy?: LegacyBinding): Movement {
  const { subject, quantity, position, action, actor, authority } = request
  requireThat(verdict.permitted === true, 'forbidden')
  requireThat(!verdict.coSigners || (Array.isArray(verdict.coSigners) && verdict.coSigners.every(person)), 'invalid-consent')
  const natural = authority.kind === 'natural'
  const principal = authority.kind === 'delegated' ? person(verdict.principal!) : actor
  requireThat(!natural || ['arrive', 'back', 'finish'].includes(action.kind), 'natural-not-permitted')
  requireThat(position.stage >= 1 && position.stage <= 5, 'invalid-stage')
  label(request.reason)
  const movement = (...legs: Leg[]): Movement => ({ request, verdict, legs })
  const before = index.lots.get(subject) ?? null
  if (action.kind === 'catalogue') {
    label(action.site)
    requireThat(quantity === null, 'knowledge-has-no-quantity')
    return movement()
  }
  if (action.kind === 'consign' || action.kind === 'withdraw') {
    requireThat(quantity === null, 'control-has-no-quantity')
    control(index, request, verdict)
    if (action.kind === 'consign') count(action.floor, before!.material.unit, true)
    return movement()
  }
  requireThat(quantity, 'quantity-required')
  const leg = (after: Lot | null): Leg => ({
    subject, event: position.event, before, quantity,
    after: after && { ...after, asset: { ...after.asset, custody: position.event } },
  })
  if (action.kind === 'receive') return movement(leg(newLot(request, verdict, index, principal, quantity)))
  requireThat(before, 'no-physical-asset')
  const { asset, placement } = before
  const n = count(quantity, asset.quantity.unit)
  const left = BigInt(asset.quantity.value) - n
  requireThat(left >= 0n, 'amount-exceeded')
  if (placement.kind !== 'stock') requireThat(left === 0n, 'whole-placement-required')

  if (action.kind === 'return') {
    requireThat(placement.kind === 'loan' && principal === asset.holder, 'not-borrower')
    return movement(leg(place(before, placement.home, placement.custodian, { kind: 'stock' })))
  }
  if (action.kind === 'arrive' || action.kind === 'back') {
    requireThat(placement.kind === 'in-transit' && placement.returning === (action.kind === 'back'),
      'wrong-route-state')
    requireThat(principal === asset.holder, 'not-carrier')
    const returning = placement.returning
    const holder = returning ? placement.custodian : placement.to
    const title: Title = returning ? asset.title : { kind: 'sole', owner: holder }
    return movement(leg(place(before, returning ? placement.home : placement.destination, holder,
      { kind: 'stock' }, title)))
  }

  authorize(asset.title, principal, verdict)
  // An old loan may have ended in a documented transfer to the same custodian.
  // This is not a new action: only replay accepts an explicit, countersigned settlement.
  if (legacy?.settledLoan !== undefined) {
    requireThat(placement.kind === 'loan' && action.kind === 'gift' && action.to === asset.holder &&
      legacy.settledLoan === asset.holder && verdict.coSigners?.includes(asset.holder) &&
      before.site === action.site && !action.split, 'unverified-settlement')
    return movement(leg(place(before, action.site, action.to, { kind: 'stock' }, { kind: 'sole', owner: action.to })))
  }
  switch (action.kind) {
    case 'recall':
      requireThat(placement.kind === 'in-transit' && !placement.returning, 'wrong-route-state')
      return movement(leg({ ...before, placement: { ...placement, returning: true } }))
    case 'finish': {
      requireThat(placement.kind === 'in-process', 'not-in-process')
      const { material, quantity: product } = placement.recipe.output
      const made = place({ ...before, root: action.product.subject, material,
        asset: { ...asset, quantity: product } }, action.site, asset.holder, { kind: 'stock' })
      return movement(leg(null), child(index, request, action.product, made))
    }
    case 'destroy':
      if (placement.kind === 'in-process') return movement(leg(null))
  }

  requireThat(placement.kind === 'stock', 'not-in-stock')
  if (action.kind === 'reserve') {
    freeDemand(index, action.demand)
    requireThat(['feed', 'ship', 'consume'].includes(action.use), 'invalid-purpose')
    requireThat(n <= BigInt(available(asset).value), 'insufficient-free-stock')
    const operation = request.operation
    const reservations = [...asset.reservations, { operation, quantity }]
    const locks = [...before.locks, { operation, demand: action.demand, use: action.use }]
    return movement(leg({ ...before, locks, asset: { ...asset, reservations } }))
  }
  if (action.kind === 'release') return movement(leg(unlock(before, action.lock, quantity)))

  const free = allocate(index, before, action, quantity)
  const moved = outgoing({ ...free, asset: { ...free.asset, quantity } }, action)
  const split = 'split' in action ? action.split : undefined
  if (left === 0n) {
    requireThat(!split, 'unneeded-split')
    return movement(leg(moved))
  }
  requireThat(subject.startsWith('batch:'), 'unique-cannot-split')
  const rest = leg({ ...free, asset: { ...free.asset, quantity: amount(asset.quantity.unit, left) } })
  if (!moved) return movement(rest)
  requireThat(split, 'split-required')
  return movement(rest, child(index, request, split, moved))
}
