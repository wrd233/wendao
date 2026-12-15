import { inspect, provenance, type Book } from '../../game/assets'
import {
  draw, ms, readCommand, readProposal, readReceipt, readWorld, rightsOf, sequence, version,
  type Change, type Command, type Fact, type OperationId, type Position, type Receipt, type Subject,
} from '../../game/contracts'
import { beginGift, commandForGift, describeGift, planGift, purse, qing, shen, sword } from '../../game/relationships'
import type { ChronicleEvent } from '../../game/world'
import type { Decision, Domain, Json, Snapshot } from '../runtime'
import { checked, ensure, equal } from '../storage'
import { canonical } from '../storage/format'
import { actActivities, attachActivities, newActivities, resetActivityLife } from './activities'
import { advanceGrand, attendGrand, createClock } from './clock'
import { actField, asEveningField, fieldView, newField } from './clockField'
import { firstTrial, frostOrder, play, reports, type Trial } from './frost'
import type { Grand, Move, Start } from './grand'
import { inheritBook, reportOf, sealed, summitProfile, type Seal } from './grandMigration'
import { checkCredits, postCredits } from './grandBalances'
import { readGrandEvidence } from './grandEvidence'
import { arenaWire, openArena, settleArena, syncArena, type ArenaPurpose } from './g20-arena'
import { applyForge, forgeBusy } from './g20-forge'
import { appendAt, enter } from './ledger'
import { actPersonal, newPersonal, observePersonal, personalCap, personalView, settlePersonal } from './personal'
import { actVoyage, inscription, newVoyage } from './voyage'
import type { Game, Order } from './world'

export const grandWorld = 'world:问鼎长生-r10'
const rules = 'rule:R10-1'
const desk = 'batch:R10-卷印'
const format = 'G17/1'
const opening = 'G17/未开卷'
const zero = ms(0n)
const genesis = beginGift(grandWorld)

function empty(seed = '17'): Book {
  return { history: [], world: readWorld({
    world: grandWorld, schema: 1, version: version(0n), receipts: [], assets: [],
    cursor: { completed: null, rules, carries: [],
      random: { seed, streams: [{ lineage: desk, purpose: '世界', triggered: draw(0n) }] } },
  }) }
}

export function unopened(): Snapshot {
  return { domain: opening, world: empty().world, sources: {}, claims: {} }
}

type Model = {
  root: Snapshot
  game: Grand
  startedAt: number
  seal: Seal | null
  trial: Trial
}
type Gift = Game['gift']
type StampedMove = Move & { sampledWall?: number }
type Intent = Extract<Order, { kind: 'gift' }>['action']

function title(book: Book, settlement: Gift['settlement']): Gift {
  if (book.world.assets.some(a => a.subject === sword)) return describeGift({ book, settlement })
  // Missing in an imported biography means "not issued", never a replacement
  // sword. The G10 display contract needs labels even in this locked state.
  const absent = 'person:未入卷'
  return {
    subject: sword, owner: absent, holder: absent, site: '未领此器', self: inspect(book, sword, shen),
    friend: rightsOf(book.world.assets, sword, qing), borrowed: false, canLend: false,
    canChoose: false, canReturn: false, history: provenance(book, sword), settlement: null, stones: 0,
    abilities: { equip: false, refine: false, transfer: false }, givenNow: false,
  }
}

function project(data: Omit<Grand, 'evening'>, trial: Trial, settlement: Gift['settlement']): Grand {
  const { growth } = data.personal.self
  const gift = title(growth.book, settlement)
  const game = { ...data, evening: { ...asEveningField(data), gift, combat: reports(trial) } }
  const { stones } = personalView(game)
  // G08's signed figures remain in gift.settlement; today's balance is G11's
  // actual spendable quantity, not the opening purse or a second wallet.
  game.evening.gift = { ...gift, stones,
    canLend: gift.canLend && growth.actor === shen,
    canChoose: gift.canChoose && growth.actor === shen }
  return game
}

// Domain payloads are *evidence*, not input to replay. G05 permits only safe
// integers; text also preserves upstream presentation decimals exactly. No
// duplicated book of receipts or embedded private sessions in these summaries.
function evidence(game: Grand, trial: Trial, startedAt: number, seal: Seal | null): Json {
  const { life, epoch, qi, mind, stones, availableStones, sealedStones, source, fruit, realm } = personalView(game)
  const { gift, production: field } = game.evening
  const { book, ...growth } = game.personal.self.growth
  const player = { ...game.personal, self: { ...game.personal.self, growth } }
  const { start, wall, time, theme, summary, latest, activities, clock, voyage } = game
  const write = (value: unknown) => JSON.stringify(value, (_, v) => typeof v === 'bigint' ? v.toString() : v)
  const present = book.world.assets.some(a => a.subject === sword)
  const extensions: Record<string, Json> = {}
  if (game.arena) extensions.arena = write(game.arena)
  if (game.forge) extensions.forge = write(game.forge)
  return {
    ...extensions, format, start, startedAt, actor: growth.actor, wall, time, theme, summary, latest,
    sha256: seal?.sha256 ?? null, fingerprint: seal?.fingerprint ?? null,
    original: seal?.original ?? null, migration: seal?.migration ?? null,
    reading: { life, epoch, realm, qi: String(qi), mind: String(mind), stones: String(stones),
      availableStones: String(availableStones), sealedStones: String(sealedStones),
      source: String(source), fruit: String(fruit), owner: present ? gift.owner : null, holder: present ? gift.holder : null,
      pills: field.pills, herbs: field.herbs, inProcess: field.inProcess, at: field.at.value,
      mark: { ...trial.mark }, win: !!trial.win },
    personal: write(player), activities: write(activities), field: write(game.field), voyage: write(voyage),
    clock: write(clock), trial: write(trial), settlement: write(gift.settlement), ledger: write(book.history),
  }
}

function seed(start: Start, startedAt: number, seal: Seal | null): Model {
  ensure(Number.isSafeInteger(startedAt) && startedAt >= 0 && (start === 'legacy') === !!seal, '开卷依据不符')
  ensure(start === 'lujin' || start === 'fresh' || start === 'legacy', '未知开卷方式')
  const migration = seal && reportOf(seal)
  const summit = !!seal && summitProfile(seal)
  const blank = empty(migration?.boundary.seed)
  const openingBook = seal ? inheritBook(seal, grandWorld, blank) : {
    book: enter(blank, genesis.book.history.filter(m => start === 'lujin' ||
      (m.request.subject !== purse && m.request.operation !== 'op:fifth')), zero),
    claims: {},
  }
  const personal = attachActivities(newPersonal(start, openingBook.book, migration, summit))
  const { book } = personal.self.growth
  checkCredits(book, personal.self.fruit, personal.source)
  const game = project({
    start, migration, summit, personal, theme: 'ink', time: 0, wall: startedAt,
    clock: createClock(startedAt, personalCap({ personal, migration })), field: newField(),
    activities: newActivities(start, personal, migration), voyage: newVoyage(),
    latest: personal.note, summary: '',
  }, firstTrial, null)
  const sources: Record<string, string> = { [desk]: '0' }
  for (const m of book.history) for (const leg of m.legs) sources[leg.subject] = m.request.seen.value
  // Supplementary teaching items can have private +1/+2 ms G04 positions.
  // Publish opening movements in document order at R10 zero, not in the future.
  const opened = book.world.cursor.completed?.at.value === '0'
    ? book : enter(blank, book.history, zero)
  const root = checked({ world: opened.world, sources, claims: openingBook.claims,
    domain: evidence(game, firstTrial, startedAt, seal) })
  return { root, game, startedAt, seal, trial: firstTrial }
}

export function initialGrand(start: Start, wall: number, seal: Seal | null = null) {
  const model = seed(start, wall, seal)
  remember(model)
  return structuredClone(model.root)
}

function transfer(game: Grand, intent: Intent, operation: OperationId): Grand {
  const g = game.personal.self.growth
  const ledger = { book: g.book, settlement: game.evening.gift.settlement }
  ensure(!forgeBusy(game, sword), '候潮仍在公砧，暂不可转交')
  ensure(game.start !== 'legacy' && g.actor === shen && !ledger.settlement, '此身没有候潮处分权')
  if (intent === 'gift' || intent === 'carry') {
    ensure(game.start === 'lujin' && g.r >= 5 && g.r < 11, '镜中交割须有芦津首世原契')
  }
  const plan = planGift(ledger, commandForGift(ledger, intent, operation))
  ensure(plan, '候潮未在手，或此身无处分权')
  const moves = plan.next.book.history.slice(g.book.history.length)
  const at = ms(BigInt(g.epochMs) + BigInt(g.elapsedMs))
  const book = enter(g.book, moves, at)
  const self = { ...game.personal.self, growth: { ...g, book } }
  const gift = title(book, plan.next.settlement)
  const next = { ...game, personal: { ...game.personal, self }, evening: { ...game.evening, gift } }
  return plan.next.settlement ? settlePersonal(next) : next
}

function caption(action: Move, before: Grand, game: Grand) {
  switch (action.kind) {
    case 'arena': return [action.challenge.purpose === 'frost' ? '寒潭实战' : '锁妖塔实战', game.latest]
    case 'forge': return ['物篇 · ' + action.intent.craft, game.latest]
    case 'personal': return ['修行与天门', game.personal.note]
    case 'activities': return ['山中万事', game.activities.note]
    case 'theme': return ['卷印', action.theme === 'paper' ? '已换昼间宣纸。' : '已换暗黑墨玉。']
    case 'voyage': case 'exercise': return [action.kind === 'voyage' ? '启程' : '玉壶宗演阵', game.voyage.note]
    case 'combat': return ['寒潭试影', action.mark.style + ' · 第 ' + action.mark.step + ' 击，试影不发实赏。']
    case 'gift': return ['候潮', {
      gift: '候潮赠清玄，三百石随身，另得初资七十五石。',
      carry: '候潮随身封护，九百石留药庐。', give: '候潮已赠清玄，原主不可强收。',
      loan: '清玄借持候潮，所有权未变。', return: '清玄依约归还候潮。', reclaim: '无权收回。',
    }[action.action]]
    case 'field': return ['山居炉田', game.latest]
    case 'production':
      if (action.action !== '推进') return [action.action, action.action === '确认播种续炉' ? game.latest : action.action + '。']
      break
  }
  const harvested = game.field.harvested - before.field.harvested
  const finished = game.field.completed - before.field.completed
  const label = finished ? '聚气丹入库' : game.field.pending && !before.field.pending ? '按方开炉'
    : harvested ? '采青灵草' : action.kind === 'resume' ? '归山' : '时光流逝'
  return [label, game.summary]
}

function transition(model: Model, move: StampedMove, op: OperationId) {
  const before = model.game
  // Bind the host sample to this immutable command. Time BEFORE consent
  // belongs to the previous authorisations; neither a new crop nor a new
  // journey may be credited with it. A rejected intent publishes neither.
  const sampled = move.sampledWall
  // Entering a battle is an ephemeral preview. The *same* final publication
  // settles the pre-battle interval (including gate wait), then real battle time
  // (I2: no gate credit). Powers are frozen at the opening, never at the win.
  let opening = before
  if (move.kind === 'arena') {
    const at = move.challenge.openedWall
    ensure(Number.isSafeInteger(at) && at >= before.wall && at <= (sampled ?? before.wall), '开战时刻不符')
    if (at > before.wall) opening = advanceGrand(before, at)
  }
  const elapsed = sampled !== undefined && move.kind !== 'resume' && sampled !== opening.wall
    ? advanceGrand(opening, sampled, 0, undefined, move.kind === 'arena') : opening
  const old = move.kind === 'gift' && elapsed !== before
    ? project(elapsed, model.trial, before.evening.gift.settlement) : elapsed
  let trial = model.trial
  let next: Grand
  let active = true
  switch (move.kind) {
    case 'advance':
      ensure(move.ms > 0 && Number.isSafeInteger(move.ms), '须指定向前推进的整毫秒数')
      next = advanceGrand(old, old.wall, move.ms)
      active = false
      break
    case 'resume':
      next = advanceGrand(old, move.wall, 0)
      active = false
      break
    case 'theme':
      ensure(move.theme === 'ink' || move.theme === 'paper', '主题未知')
      next = { ...old, theme: move.theme }
      active = false
      break
    case 'arena': next = settleArena(opening, old, move, model.root.world.version.value, op); break
    case 'forge': next = applyForge(old, move, op); break
    case 'personal': next = actPersonal(old, move.action, op); break
    case 'activities': next = actActivities(old, move, op); break
    case 'voyage': case 'exercise': next = actVoyage(old, move, op); break
    case 'field': next = actField(old, move, op); break
    case 'production': {
      ensure(move.at.unit === 'ms' && ms(move.at.value).value === move.at.value, '非整毫秒')
      if (move.action === '确认播种续炉') {
        ensure(move.at.value === '0', '须从播种时点起')
        next = actField(old, { kind: 'field', mode: 'plant' }, op)
      } else {
        ensure(move.action === '推进' || move.action === '撤续炉' || move.action === '许续炉', '无此炉令')
        const delta = Number(move.at.value) - fieldView(old).atMs
        ensure(old.field.plantedAt !== null && delta > 0, '未种或已过此刻，不能重复结算')
        const terminal = move.action === '撤续炉' ? 'stop' : move.action === '许续炉' ? 'resume' : undefined
        next = advanceGrand(old, old.wall, delta, terminal)
        active = !!terminal
      }
      break
    }
    case 'gift': next = transfer(old, move.action, op); break
    case 'combat': {
      const command = frostOrder(model.root, move.mark, op)
      trial = play(model.root, command, trial).next
      next = old
      active = false
      break
    }
    default: throw Error('未识别安排')
  }
  const changed = old.personal.self.growth.actor !== next.personal.self.growth.actor
  if (changed || (old.personal.self.growth.r !== 11 && next.personal.self.growth.r === 11)) {
    ensure(!forgeBusy(old), '请先结清公砧工单及待选器物')
  }
  const irreversible = changed || move.kind === 'arena' || move.kind === 'forge' ||
    (!!before.forge?.job && !next.forge?.job) || (move.kind === 'personal' && next.personal.irreversible)
    || (move.kind === 'gift' && ['give', 'carry', 'gift'].includes(move.action))
    || (!!next.field.pending && !before.field.pending)
    || (move.kind === 'activities' && next.personal.self.growth.book !== old.personal.self.growth.book)
  if (changed) {
    ensure(!old.field.pending && !old.activities.manual && !old.voyage.body.trip, '请先结清在制炉与本次行程')
    next = resetActivityLife({ ...next, field: newField(), voyage: {
      ...next.voyage, body: { nowMs: next.time, at: '仙山' },
    } })
  }
  next = syncArena(next, changed)
  next = postCredits(before, next, op)
  next = observePersonal(before, next, op)
  if (active) next = attendGrand(next)
  const [title, text] = caption(move, old, next)
  const category: ChronicleEvent['category'] = next.personal.epoch > old.personal.epoch ? 'ascension'
    : changed && old.personal.self.growth.r === 11 ? 'return' : changed ? 'rebirth'
    : move.kind === 'gift' ? 'gift' : move.kind === 'voyage' ? 'news' : 'work'
  const event = ('event:r10:' + op) as Fact['event']
  const latest = move.kind === 'theme' ? old.latest : text
  const written = inscription(before, { ...next, latest }, move, event, title, category, op, elapsed)
  const game = project(written, trial, next.evening.gift.settlement)
  return { game, title, text, event, trial, irreversible, prior: old.evening.gift }
}

function commandFor(s: Snapshot, move: StampedMove, operation: OperationId): Command {
  const d = readGrandEvidence(s)
  const actor = move.kind === 'gift' && move.action === 'return' ? qing : d.actor
  ensure(move.sampledWall === undefined || (move.kind !== 'resume' &&
    Number.isSafeInteger(move.sampledWall) && move.sampledWall >= 0), '墙钟采样不符')
  const action = move.kind === 'arena' ? canonical({ ...move, packet: arenaWire(move.packet) }) : canonical(move)
  const subject = move.kind === 'gift' ? sword : desk
  return readCommand({ world: grandWorld, operation, seen: s.world.version, actor,
    authority: { kind: move.kind === 'resume' ? 'natural' : 'direct',
      basis: move.kind === 'resume' ? '按原授权结算' : '本人在卷中核准' },
    input: { action, subject, quantity: null, at: ms(BigInt(d.time)) } })
}

export function grandOrder(s: Snapshot, move: Move, operation: OperationId, sampledWall?: number) {
  return commandFor(s, sampledWall === undefined || move.kind === 'resume' ? move : { ...move, sampledWall }, operation)
}

function decode(s: Snapshot, c: Command): StampedMove {
  const move: StampedMove = JSON.parse(c.input.action)
  ensure(move && typeof move === 'object' && !Array.isArray(move), '指令格式无效')
  if (move.kind === 'arena') {
    const wire: unknown = move.packet
    ensure(typeof wire === 'string' && wire.length <= 16_000_000 &&
      Object.keys(move).every(k => ['kind', 'challenge', 'packet', 'sampledWall'].includes(k)), '录像封包无效')
    move.packet = JSON.parse(wire)
  }
  ensure(equal(commandFor(s, move, c.operation), c), '所见与当前不符')
  return move
}

function authorize(s: Snapshot, c: Command) {
  try { return c.world === s.world.world && !!decode(s, c) }
  catch { return false }
}

function fold(model: Model, command: Command) {
  const move = decode(model.root, command)
  const { operation } = command
  const { game, trial, title, text, event, irreversible } = transition(model, move, operation)
  const { root } = model
  const { world } = root
  const old = model.game.personal.self.growth.book
  const book = game.personal.self.growth.book
  ensure(book.world.world === grandWorld && old.history.length <= book.history.length &&
    (book === old || equal(old.history, book.history.slice(0, old.history.length))), '旧物账不可覆写')
  const facts: Fact[] = []
  const changes: Change[] = []
  const touched = new Set<string>([desk])
  let latest = world.cursor.completed
  const now = ms(BigInt(game.time))
  for (const item of book.world.receipts.slice(old.world.receipts.length)) {
    ensure(item.result.status === 'accepted', '物账含未核准的分录')
    for (const fact of item.result.facts) {
      latest = appendAt(fact, now, latest)
      touched.add(fact.subject)
      facts.push({ ...fact, ...latest, source: operation })
    }
    changes.push(...item.result.changes)
  }
  const position: Position = { at: now, stage: 6, sequence: sequence(0n), event }
  const completed = appendAt(position, now, latest)
  const subject: Subject = command.input.subject
  facts.push({ ...completed, kind: 'control', rules, actor: command.actor, knownBy: [command.actor],
    source: operation, cause: latest?.event ?? null, where: game.voyage.body.at ?? '途中', subject,
    action: title, condition: title, effect: text, cost: changes.length ? '见同笔物账' : '无实物扣用' })
  const proposal = readProposal({ kind: 'proposal', command, result: {
    status: 'accepted', source: operation, before: world.version, after: version(BigInt(world.version.value) + 1n),
    facts, changes, stop: null,
  } })
  const claim = move.kind === 'arena' && game.arena?.last.first ? 'G20:first:' + game.arena.last.floor : undefined
  ensure(!claim || !Object.hasOwn(root.claims, claim), '首功已领')
  const decision: Decision = {
    ...(claim ? { claim } : {}), proposal, assets: book.world.assets, irreversible, touched: [...touched],
    cursor: { ...book.world.cursor, completed, rules, carries: [
      { batch: 'batch:R10-药田', remainder: game.field.carry },
      { batch: 'batch:R10-凝石', remainder: game.field.stoneCarry },
    ] },
    domain: evidence(game, trial, model.startedAt, model.seal),
  }
  const receipt = readReceipt({ ...proposal, kind: 'receipt' })
  const sources = { ...root.sources }
  for (const id of touched) sources[id] = String(BigInt(sources[id] ?? 0) + 1n)
  const claims = claim ? { ...root.claims, [claim]: operation } : root.claims
  const next = { ...root, sources, claims, domain: decision.domain, world: { ...world, assets: decision.assets,
    version: receipt.result.after, receipts: [...world.receipts, receipt], cursor: decision.cursor } }
  return { decision, next: { ...model, root: next, game, trial } }
}

// Two fully checked prefixes keep repeated rendering and G05 preflight cheap.
// A version number, checksum or pointer alone is never an integrity proof.
// On cold open all accepted operations are derived from the original genesis.
let cache: Model[] = []
function remember(m: Model) { cache = [m, ...cache.filter(k => k !== m)].slice(0, 3) }
function prefix(a: readonly Receipt[], b: readonly Receipt[]) {
  return a.length <= b.length && equal(a, b.slice(0, a.length))
}

function recover(s: Snapshot, cold = false): Model {
  const d = readGrandEvidence(s)
  const seal = sealed(s)
  const journal = s.world.receipts
  let model = (!cold && cache.find(m => m.startedAt === d.startedAt && m.game.start === d.start &&
    equal(m.seal, seal) && prefix(m.root.world.receipts, journal))) || seed(d.start, d.startedAt, seal)
  ensure(prefix(model.root.world.receipts, journal), '卷首与原始账目不同')
  for (const receipt of journal.slice(model.root.world.receipts.length)) {
    if (receipt.result.status === 'rejected') {
      const { root } = model
      model = { ...model, root: { ...root, world: { ...root.world, receipts: [...root.world.receipts, receipt] } } }
    } else {
      const projected = fold(model, receipt.command)
      ensure(equal(projected.decision.proposal.result, receipt.result), '回执复算不符')
      model = projected.next
    }
  }
  ensure(equal(model.root, s), '世界、游标或物权与卷中记录不符')
  if (!cold) remember(model)
  return model
}

export function inspectGrand(s: Snapshot) {
  if (s.domain === opening) { ensure(equal(s, unopened()), '空卷不符'); return null }
  return structuredClone(recover(s).game)
}
export function readGrandBook(s: Snapshot) { return structuredClone(recover(s, true).game.personal.self.growth.book) }

export function arenaChallenge(s: Snapshot, purpose: ArenaPurpose, id: OperationId, wall?: number) {
  const { game } = recover(s)
  const opening = wall !== undefined && wall > game.wall ? advanceGrand(game, wall) : game
  return openArena(opening, s.world.version.value, purpose, id)
}

export function previewGift(s: Snapshot, action: 'gift' | 'carry' | 'give', op: OperationId, wall?: number) {
  const model = recover(s)
  const command = grandOrder(s, { kind: 'gift', action }, op, wall)
  const { game, prior } = transition(model, decode(s, command), op)
  return structuredClone({ command, action, before: prior, after: game.evening.gift })
}

export const grandDomain: Domain = {
  authorize,
  validate(s) {
    if (s.domain === opening) ensure(equal(s, unopened()), '空卷不符')
    else recover(s)
  },
  plan(s, command) {
    const model = recover(s)
    try {
      const { decision, next } = fold(model, command)
      remember(next)
      return structuredClone(decision)
    } catch (error) {
      const proposal = readProposal({ kind: 'proposal', command, result: {
        source: command.operation, status: 'rejected', before: s.world.version, after: s.world.version,
        facts: [], changes: [], reason: error instanceof Error ? error.message : '当前不可落笔',
      } })
      return { proposal, assets: s.world.assets, cursor: s.world.cursor, domain: s.domain, touched: [] }
    }
  },
}
