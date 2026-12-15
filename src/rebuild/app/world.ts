import type { Book } from '../../game/assets'
import {
  readCommand, readProposal, readReceipt, readWorld, version,
  type Change, type Command, type Fact, type Millis, type OperationId, type Receipt,
} from '../../game/contracts'
import {
  initial, order, production, productionTargets, readProduction, type Intent as FieldIntent,
} from '../../game/production'
import {
  allowedIntent, beginGift, commandForGift, deposit, describeGift, grant, house, planGift, purse, qing, shen, sword,
  type Intent as GiftIntent, type Ledger,
} from '../../game/relationships'
import type { Decision, Domain, Json, Snapshot } from '../runtime'
import { checked, ensure, equal } from '../storage'
import { archive, bookmark, firstTrial, frostOrder, play, readMark, reports, type Mark, type Trial } from './frost'
import { appendAt, enter, openLedger } from './ledger'

export const eveningWorld = 'world:芦津一夜-r2'
const mirror = 'r2:因果镜'
const claim = 'r2:第一世落笔'
type Field = ReturnType<typeof readProduction>

export type Order =
  | { kind: 'production'; action: FieldIntent; at: Millis }
  | { kind: 'gift'; action: Exclude<GiftIntent, 'equip' | 'refine'> }
  | { kind: 'combat'; mark: Mark }

// The three upstream projections are private, reproducible working data. They
// never get their own G05 sessions, databases, revision heads or reward claims.
interface Model {
  root: Snapshot
  garden: Snapshot
  field: Field
  gift: Ledger
  trial: Trial
  book: Book
}

function isEvidence(v: unknown): v is Json {
  if (v === null || typeof v === 'string' || typeof v === 'boolean') return true
  if (typeof v === 'number') return Number.isSafeInteger(v) && !Object.is(v, -0)
  if (Array.isArray(v)) return v.every(isEvidence)
  return typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype && Object.values(v).every(isEvidence)
}

function evidence(field: Field, gift: Ledger, trial: Trial, book: Book): Json {
  const { journal, ...state } = field.state
  const detached: unknown = structuredClone({
    format: 'R2/1',
    production: { ...state, journal: { links: journal.links, firings: journal.firings } },
    gift: { settlement: gift.settlement }, combat: archive(trial), ledger: book.history,
  })
  ensure(isEvidence(detached), 'r2:invalid-evidence')
  return detached
}

function seed(): Model {
  const garden = initial(eveningWorld)
  const field = readProduction(garden)
  const gift = beginGift(eveningWorld)
  const { cursor } = garden.world
  const book = openLedger(gift.book, {
    ...garden.world, cursor: { ...cursor, rules: 'rule:r2-ledger-1', random: {
      seed: cursor.random.seed, streams: [...cursor.random.streams, ...gift.book.world.cursor.random.streams],
    } },
  })
  const sources = {
    ...garden.sources, [sword]: '1', [purse]: '1', [shen]: '0', [qing]: '0', [house]: '0', [deposit]: '0',
    [grant]: '0', [mirror]: '0', [bookmark]: '0',
  }
  const root = checked({
    world: book.world, sources, claims: {}, domain: evidence(field, gift, firstTrial, book),
  })
  return { root, garden, field, gift, trial: firstTrial, book }
}

const start = seed()
export function initialEvening() { return structuredClone(start.root) }

// Replay a proposal privately. Only G05 can publish anything, including
// rejections and the expanded G04 evidence, after transaction completion.
function project(s: Snapshot, d: Decision): Snapshot {
  const receipt = readReceipt({ ...d.proposal, kind: 'receipt' })
  const sources = { ...s.sources }
  for (const key of d.touched) sources[key] = String(BigInt(sources[key] ?? '0') + 1n)
  const claims = d.claim ? { ...s.claims, [d.claim]: receipt.command.operation } : s.claims
  return {
    sources, claims, domain: d.domain,
    world: { ...s.world, version: receipt.result.after, receipts: [...s.world.receipts, receipt],
      assets: d.assets, cursor: d.cursor },
  }
}

function publishOrder(model: Model, action: Order, operation: OperationId): Command {
  const { root, gift, field } = model
  if (action.kind === 'production') return order(root, action.action, action.at, operation)
  if (action.kind === 'combat') return frostOrder(root, action.mark, operation)
  const c = commandForGift(gift, action.action, operation)
  return readCommand({ ...c, seen: root.world.version, input: { ...c.input, at: field.at } })
}

function authorize(s: Snapshot, c: Command) {
  if (c.world !== eveningWorld || c.seen.value !== s.world.version.value) return false
  if (c.input.subject === bookmark) return readMark(s, c) !== null
  if (c.input.subject !== sword) return production.authorize(s, c)
  // G08 checks actor, holder, title and disposition on the actual G05 assets.
  // A seal is a root claim, not an editable permission in a button or preview.
  const intent = allowedIntent({ book: { world: s.world, history: [] }, settlement: null }, c)
  // A gift is refused on physical rights first. Carrying the sword keeps
  // ownership but the already-exercised mirror claim still seals disposal.
  return intent !== null && !Object.hasOwn(s.claims, claim) && c.input.action === 'G08/2:' + intent &&
    c.input.at.value === (s.world.cursor.completed?.at.value ?? '0')
}

function fold(model: Model, command: Command) {
  const { root } = model
  const { world } = root
  const { operation, input } = command
  let { garden, field, gift, trial, book } = model
  let entries: readonly Fact[]
  let changes: readonly Change[] = []
  let touched: string[]
  let irreversible = false
  let seal: string | undefined

  if (input.subject === sword) {
    const intent = allowedIntent(gift, command)
    ensure(intent && equal(publishOrder(model, { kind: 'gift', action: intent }, operation), command), 'r2:gift-terms')
    const plan = planGift(gift, commandForGift(gift, intent, operation))
    ensure(plan, 'r2:invalid-gift')
    const moves = plan.next.book.history.slice(gift.book.history.length)
    book = enter(book, moves, field.at)
    gift = plan.next
    entries = plan.proposal.result.facts
    changes = plan.proposal.result.changes
    touched = [sword, shen, qing]
    if (gift.settlement) {
      seal = claim
      touched.push(purse, house, grant, mirror)
      if (gift.settlement.carried) touched.push(deposit)
    }
    irreversible = Boolean(gift.settlement) || intent === 'give'
  } else if (input.subject === bookmark) {
    const { next, fact } = play(root, command, trial)
    trial = next
    entries = [fact]
    touched = [bookmark]
  } else {
    const local = readCommand({ ...command, seen: garden.world.version })
    ensure(production.authorize(garden, local), 'r2:field-terms')
    const planned = production.plan(garden, local)
    // G05 validation is synchronous. Reject a changed upstream contract rather
    // than treating a pending calculation as a decision.
    ensure(!('then' in planned), 'r2:async-garden')
    const { result } = planned.proposal
    if (result.status === 'rejected') {
      const proposal = readProposal({ kind: 'proposal', command, result: {
        ...result, before: world.version, after: world.version,
      } })
      return { decision: { proposal, assets: world.assets, cursor: world.cursor, domain: root.domain, touched: [] }, model }
    }
    garden = project(garden, planned)
    const next = readProduction(garden)
    const moves = next.state.journal.book.history.slice(field.state.journal.book.history.length)
    if (moves.length) book = enter(book, moves)
    field = next
    entries = result.facts
    changes = result.changes
    touched = planned.touched
    irreversible = planned.irreversible === true
  }

  // Preserve native farm times (including intermediate harvests). Non-farm
  // actions append at the settled instant, after an existing phase-6 endpoint
  // if present. This never advances cultivation or rewinds the global cursor.
  let completed = world.cursor.completed
  const facts: Fact[] = []
  for (const item of entries) {
    completed = appendAt(item, input.subject === sword ? field.at : item.at, completed)
    facts.push({ ...item, ...completed })
  }
  const proposal = readProposal({ kind: 'proposal', command, result: {
    status: 'accepted', source: operation, before: world.version, after: version(BigInt(world.version.value) + 1n),
    changes, facts, stop: null,
  } })
  const decision: Decision = {
    proposal, touched, irreversible, claim: seal, assets: book.world.assets,
    cursor: {
      ...garden.world.cursor, completed, rules: facts.at(-1)!.rules, random: {
        seed: garden.world.cursor.random.seed,
        streams: [...garden.world.cursor.random.streams, ...gift.book.world.cursor.random.streams],
      },
    },
    domain: evidence(field, gift, trial, book),
  }
  return { decision, model: { root: project(root, decision), garden, field, gift, trial, book } }
}

function prior(a: readonly Receipt[], b: readonly Receipt[]) {
  return a.length <= b.length && equal(a, b.slice(0, a.length))
}

// A single private, verified prefix bounds repeated UI reads. A pointer, version
// or browser-supplied checksum alone is NOT a cache key: compare the entire log,
// then every resulting field. A fresh tab always starts from the trusted seed.
let verified = start
function recover(snapshot: Snapshot, cold = false): Model {
  const world = readWorld(snapshot.world)
  const log = world.receipts
  let model = !cold && prior(verified.root.world.receipts, log) ? verified : start
  ensure(world.world === eveningWorld && prior(start.root.world.receipts, log), 'r2:invalid-genesis')
  for (const entry of log.slice(model.root.world.receipts.length)) {
    const { command, result } = entry
    if (result.status === 'rejected') {
      // G05 records refused requests for idempotence; they have no effects.
      const { root } = model
      model = { ...model, root: { ...root, world: { ...root.world, receipts: [...root.world.receipts, entry] } } }
      continue
    }
    ensure(authorize(model.root, command), 'r2:invalid-authority')
    const projected = fold(model, command)
    ensure(projected.decision.proposal.result.status === 'accepted' &&
      equal(projected.decision.proposal.result, result), 'r2:invalid-receipt:' + command.operation)
    model = projected.model
  }
  ensure(equal(model.root, snapshot), 'r2:inconsistent-world')
  if (!cold) verified = model
  return model
}

export const eveningDomain: Domain = {
  authorize,
  plan(s, c) {
    ensure(authorize(s, c), 'r2:unauthorized')
    return structuredClone(fold(recover(s), c).decision)
  },
  validate(s) { recover(s) },
}

// Independent, cold expansion for reconciliation and audit, never a second save.
export function readLedger(snapshot: Snapshot) {
  return structuredClone(recover(snapshot, true).book)
}

// Combat bookmarks never require recomputing farm forecasts or G04
// provenance. Keys are private, verified immutable projections, not versions.
const forecasts = new WeakMap<Snapshot, ReturnType<typeof productionTargets>>()
const titles = new WeakMap<Book, ReturnType<typeof describeGift>>()
function currentTitle({ gift, book }: Model) {
  const cached = titles.get(book)
  if (cached) return cached
  const title = describeGift({ book, settlement: gift.settlement })
  titles.set(book, title)
  return title
}

export function inspectEvening(snapshot: Snapshot) {
  const model = recover(snapshot)
  const { garden, field, trial } = model
  const targets = forecasts.get(garden) ?? productionTargets(garden)
  forecasts.set(garden, targets)
  return structuredClone({
    production: field, targets, gift: currentTitle(model), combat: reports(trial),
  })
}

export type Game = ReturnType<typeof inspectEvening>
export function eveningOrder(snapshot: Snapshot, action: Order, operation: OperationId) {
  return publishOrder(recover(snapshot), action, operation)
}

export function mirrorTerms(snapshot: Snapshot, action: 'gift' | 'carry' | 'give', operation: OperationId) {
  const model = recover(snapshot)
  const command = publishOrder(model, { kind: 'gift', action }, operation)
  const next = authorize(snapshot, command) ? fold(model, command).model : null
  return structuredClone({
    action, command, before: currentTitle(model), after: next ? currentTitle(next) : null,
  })
}
