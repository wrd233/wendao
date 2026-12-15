import { ms, readCommand, readProposal, readWorld, sequence, version,
  type Command, type Fact, type OperationId, type WorldId } from '../../../game/contracts'
import { auditHistory, reconcile } from '../../../game/assets'
import { DAOS, tryLoadout, type Dao } from '../../../game/dao'
import {
  beginFund, beginLineage, canReturn, changeMaster, decade, decideRecognition, demoAccounts, makeOrder,
  planGrant, qingxuanChoice, transferSeal, treasuryView, type GrantOrder, type GrantPolicy, type Lineage, type Match,
  type QingxuanScene, type SectFund,
} from '../../../game/sect'
import { create, open, type Decision, type Domain, type Json, type Session, type Snapshot, type View } from '../../runtime'
import { ensure, equal } from '../../storage'
import {
  book, decimal, fields, flag, list, match, natural, nonempty, nullable, oneOf, operation, optional, person, record,
} from '../../runtime/domain-shape'

export const sectWorld = 'world:g14-lujin-study-v1'
const main = 'batch:g14-芦津别卷'
const actors = [demoAccounts.founder, demoAccounts.student, demoAccounts.office, demoAccounts.recipient]
const grantClaim = 'g14:东湾修堤:本季'
const rules = 'rule:G14'
export const policies = { council: '公议', autonomy: '自治', founder: '奉祖' } as const
export const scenes = { guard: '守阵', rescue: '离阵救人', handover: '交印再救' } as const
export const clues = {
  sword: { observation: '亮出候潮', origin: '候潮', public: true },
  stroke: { observation: '回锋先护左舷', origin: '回锋次序', public: true },
  groove: { observation: '补好舟底暗槽', origin: '旧舟底稿', public: false },
} as const satisfies Record<string, Match>
type Clue = keyof typeof clues

function recognition(seen: readonly Clue[]) {
  return decideRecognition({ oldFriend: '清玄', witnessedPrivate: true, willing: true, contrary: false,
    evidence: seen.map(key => clues[key]) })
}

function verdict(scene: QingxuanScene) {
  const { choice, reason, withoutOrder, breaches } = qingxuanChoice(scene)
  return { choice, reason, withoutOrder, breaches }
}
export interface RecordBook {
  format: 'G14/1'
  selected: Dao[]
  decision: ReturnType<typeof verdict> | null
  encounters: Clue[]
  friend: ReturnType<typeof recognition>
  lineage: Lineage
  fund: SectFund
  requests: Partial<Record<GrantPolicy, { text: string; balance: number; places: number; approved: boolean }>>
  lastPolicy: GrantPolicy | null
  note: string
}

const grantPolicy = oneOf('founder', 'autonomy', 'council')
const scene = oneOf('guard', 'rescue', 'handover', 'help')
const hearing = optional(fields({ text: nonempty, balance: natural, places: natural, approved: flag }))
const check = fields<RecordBook>({
  format: oneOf('G14/1'), selected: list(oneOf(...DAOS)), encounters: list(oneOf('sword', 'stroke', 'groove')),
  decision: nullable(fields({ choice: scene, reason: nonempty, withoutOrder: scene, breaches: flag })),
  friend: fields({ recognized: flag, reason: nonempty, speaker: nullable(nonempty) }),
  lineage: fields<Lineage>({
    branch: nonempty, founder: nonempty, master: nonempty, council: list(nonempty),
    released: flag, ancient: flag, year: natural, failedPeriods: natural,
    status: oneOf('standing', 'pending', 'remnant', 'ruins'), history: list(nonempty),
    branches: list(fields({ id: nonempty, cared: flag, lost: flag })),
  }),
  fund: fields<SectFund>({
    book, owner: person, purse: match(/^batch:\S+$/u), policy: grantPolicy, actor: person, delegated: flag,
    elders: list(person), yes: list(person), peak: nonempty, share: natural, promised: natural,
    beds: natural, spent: natural,
    orders: list(fields<GrantOrder>({
      operation, seen: decimal, actor: person, recipient: person, amount: natural, purpose: nonempty,
      until: natural, peak: nonempty,
    })),
  }),
  requests: fields({ council: hearing, autonomy: hearing, founder: hearing }),
  lastPolicy: nullable(grantPolicy), note: nonempty,
})

function assertSectRecord(v: unknown): asserts v is RecordBook {
  record(v, 'g14:domain')
  if (v.format !== 'G14/1') throw Error('无法辨认这份别卷：g14:domain.format')
  check(v, 'g14:domain')
}

export function returnProof(state: Lineage, publicNotice: boolean) {
  return {
    branch: state.branch, founder: state.founder, wants: true, alreadyLeads: null, sealHolder: state.master,
    council: state.council, privateSupport: ['王', '陈'], publicSupport: publicNotice ? ['王', '陈'] : [],
  }
}

export function seedSect(id: WorldId = sectWorld): Snapshot {
  // One owned fund. The opposing charters are hearings against its same opening
  // statement; only the authorized founder can actually spend this batch.
  const fund = beginFund('founder', { id })
  const data: RecordBook = {
    format: 'G14/1', selected: ['剑'], decision: null, encounters: [], friend: recognition([]),
    lineage: beginLineage(), fund, requests: {}, lastPolicy: null, note: '芦津开卷',
  }
  return { world: fund.book.world, claims: {}, domain: data as unknown as Json,
    sources: Object.fromEntries([main, ...actors, fund.purse].map(key => [key, '0'])) }
}

export function readSect(s: Snapshot): RecordBook {
  const data: unknown = s.domain
  assertSectRecord(data)
  return data
}

export function applyScene(before: RecordBook, action: string, op: OperationId): RecordBook {
  const [verb, arg, ...rest] = action.split(':')
  ensure(!rest.length && !!arg, '无此笔')
  if (verb === '试配') {
    const mark = DAOS.find(d => d === arg)
    ensure(mark, '无此道')
    const selected = before.selected.includes(mark) ? before.selected.filter(d => d !== mark) : [...before.selected, mark]
    const result = tryLoadout(selected)
    ensure(result.ok, '此身至多承 ' + result.budget + '，此配需 ' + result.used + '。先放下一道，再试。')
    return { ...before, selected, note: selected.length ? '当世试配：' + selected.join('、') : '暂放下七道权柄' }
  }
  if (verb === '南阵') {
    ensure(Object.hasOwn(scenes, arg), '并无此事')
    const decision = verdict(arg as QingxuanScene)
    return { ...before, decision, note: '清玄试演：' + decision.reason }
  }
  if (verb === '旧渡') {
    ensure(Object.hasOwn(clues, arg), '未见如此证物')
    const key = arg as Clue
    const encounters = [...new Set([...before.encounters, key])]
    const friend = recognition(encounters)
    return { ...before, encounters, friend, note: clues[key].observation + '。' + friend.reason }
  }
  if (verb === '议款') {
    ensure(Object.hasOwn(policies, arg), '无此门风')
    const policy = arg as GrantPolicy
    ensure(!before.requests[policy], '此议已有回执，不重复拨款。')
    // All three cases start with the same 1,000 stones. The comparison does
    // not reset, duplicate or replace the persistent treasury's physical lot.
    const hearing = policy === 'founder' ? before.fund : beginFund(policy, { id: before.fund.book.world.world })
    const plan = planGrant(hearing, makeOrder(hearing, 800, op))
    ensure(!plan.approved || policy === 'founder', '对照方案不得改库')
    const { balance, places } = treasuryView(plan.next)
    const row = { text: plan.reason, balance, places, approved: plan.approved }
    return { ...before, requests: { ...before.requests, [policy]: row }, lastPolicy: policy,
      fund: plan.approved ? plan.next : before.fund, note: policies[policy] + '：' + plan.reason }
  }
  const s = before.lineage
  if (verb === '记事') {
    let lineage: Lineage
    if (arg === '传印' && !s.history.length) lineage = transferSeal(s, s.founder, '李')
    else if (arg === '十载' && s.master === '李' && s.year < 20) {
      const next = s.year + 10
      lineage = decade(s, { year: next, heir: next === 20, land: false, provisions: true, teaching: next === 20 })
    } else if (arg === '复掌' && s.year === 20 && canReturn(s, returnProof(s, true))) {
      lineage = changeMaster(s, returnProof(s, true))
    } else throw Error('此时尚无此事可记')
    return { ...before, lineage, note: lineage.history.at(-1)! }
  }
  throw Error('无此笔')
}

function makeCommand(s: Snapshot, action: string, operation: OperationId) {
  return readCommand({ world: s.world.world, actor: demoAccounts.founder, operation, seen: s.world.version,
    authority: { kind: 'direct', basis: '沈砚亲阅·芦津别卷' },
    input: { subject: main, action, at: ms(BigInt(s.world.version.value) + 1n), quantity: null } })
}
function authorize(s: Snapshot, c: Command) {
  return equal(c, makeCommand(s, c.input.action, c.operation))
}
function plan(s: Snapshot, command: Command): Decision {
  const current = readSect(s)
  const source = command.operation
  let next: RecordBook
  try { next = applyScene(current, command.input.action, source) }
  catch (e) {
    return { assets: s.world.assets, cursor: s.world.cursor, domain: s.domain, touched: [],
      proposal: readProposal({ kind: 'proposal', command, result: {
        status: 'rejected', source, before: s.world.version, after: s.world.version, facts: [], changes: [],
        reason: e instanceof Error ? e.message : '此笔不合卷',
      } }) }
  }
  const { world } = next.fund.book
  const payment = world.receipts.slice(current.fund.book.world.receipts.length)
  const changes = payment.flatMap(p => p.result.changes)
  const at = command.input.at
  const stage = 3
  let seq = 0n
  // G04 retains its original private book. Bind both split legs to the same
  // public G05 receipt, preserving actual G04 identities, quantities and causes.
  const movements: Fact[] = payment.flatMap(p => p.result.facts.map(f => ({
    ...f, at, stage, sequence: sequence(++seq), source,
  })))
  const completed = { at, stage, sequence: sequence(++seq), event: ('event:g14:' + source) as Fact['event'] } as const
  const fact: Fact = { ...completed, source, rules, actor: command.actor, kind: 'control', where: '芦津',
    cause: movements.at(-1)?.event ?? s.world.cursor.completed?.event ?? null, action: command.input.action,
    condition: command.authority.basis, effect: next.note, subject: main, knownBy: [command.actor],
    cost: payment.length ? '公库依批件交割' : '仅记别卷，不动公库' }
  return {
    proposal: readProposal({ kind: 'proposal', command, result: {
      status: 'accepted', source, before: command.seen, after: version(BigInt(command.seen.value) + 1n),
      facts: [...movements, fact], changes, stop: null,
    } }),
    domain: next as unknown as Json, assets: world.assets,
    cursor: { ...s.world.cursor, rules, completed },
    touched: [...new Set([main, command.actor, ...changes.map(c => c.subject), ...movements.map(m => m.subject),
      ...(payment.length ? [demoAccounts.office, demoAccounts.recipient] : []),
      ...(/^(南阵|旧渡):/.test(command.input.action) ? [demoAccounts.student] : [])])],
    ...(payment.length ? { irreversible: true, claim: grantClaim } : {}),
  }
}

export function recoverSect(s: Snapshot): RecordBook {
  assertSectRecord(s.domain)
  const world = readWorld(s.world)
  let expected = seedSect(world.world)
  const opening = expected.world.receipts
  ensure(equal(world.receipts.slice(0, opening.length), opening), '开卷凭据不符')
  for (const { command, result } of world.receipts.slice(opening.length)) {
    if (result.status === 'rejected') continue
    ensure(authorize(expected, command), '别卷署名不符')
    const next = plan(expected, command)
    ensure(equal(next.proposal.result, result), '别卷与来历不符')
    if (next.claim) {
      ensure(!Object.hasOwn(expected.claims, next.claim), '同一批件重复领用')
      expected.claims[next.claim] = command.operation
    }
    for (const k of next.touched) expected.sources[k] = String(BigInt(expected.sources[k] ?? 0) + 1n)
    expected = { ...expected, domain: next.domain,
      world: { ...expected.world, assets: next.assets, cursor: next.cursor, version: result.after } }
  }
  ensure(equal(expected.domain, s.domain) && equal(expected.sources, s.sources) && equal(expected.claims, s.claims),
    '别卷与原账不符')
  ensure(equal(world.assets, expected.world.assets) && equal(world.cursor, expected.world.cursor), '公库或时间印不符')
  const data = readSect(expected)
  const book = data.fund.book
  ensure(auditHistory(book.world, book.history).ok && reconcile(book).ok, '公库溯源或守恒不符')
  return data
}

export const sectDomain: Domain = { authorize, plan, validate(s) { recoverSect(s) } }
export function observe(v: View, action: string, op: OperationId = `op:g14:${v.pointer}`) {
  return { command: makeCommand(v.snapshot, action, op), expectedSources: { ...v.snapshot.sources },
    sourceNames: Object.keys(v.snapshot.sources), observedBranch: v.branch }
}
export function submitSect(session: Session, intent: ReturnType<typeof observe>) {
  const { command, expectedSources, observedBranch, sourceNames } = intent
  ensure(observedBranch?.trim(), '未带原分支')
  const now = session.query()
  const keys = now && now.branch === observedBranch && command.seen.value === now.snapshot.world.version.value
    ? Object.keys(now.snapshot.sources) : sourceNames
  ensure(expectedSources && keys && Object.keys(expectedSources).length === keys.length &&
    [main, ...actors, demoAccounts.purse, ...keys].every(k =>
      Object.hasOwn(expectedSources, k) && typeof expectedSources[k] === 'string' && /^(0|[1-9][0-9]*)$/.test(expectedSources[k])),
  '观察版本不全')
  return session.submit(command, expectedSources, observedBranch)
}

export async function openSect(id: WorldId = sectWorld) {
  const previous = await open(id, sectDomain)
  if (previous.diagnostic !== 'not-found') return previous
  previous.close()
  try { return await create(seedSect(id), sectDomain) }
  catch (e) {
    if (e instanceof Error && e.message === 'already-exists') return open(id, sectDomain)
    throw e
  }
}
