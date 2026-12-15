import { inspect, propose, type Action, type Book, type Material, type Request, type Verdict } from '../assets'
import {
  draw, ms, pieces, readWorld, sequence, version,
  type BatchId, type ItemId, type OperationId, type PersonId, type Position, type Proposal,
  type Subject, type WorldId,
} from '../contracts'
import { distinct, name, natural } from './check'

export const demoAccounts = {
  office: 'person:芦津公库', founder: 'person:沈砚', student: 'person:清玄', steward: 'person:掌库人',
  recipient: 'person:东湾修堤工队', purse: 'batch:本季公库', sword: 'item:私剑', seal: 'item:药园职印',
} as const

// The organization is a distinct G02 legal identity; an office-holder is its
// delegate, never the owner. Only the isolated example seeds a new source.
function empty(id: WorldId): Book {
  return {
    world: readWorld({ schema: 1, world: id, version: version(0n), receipts: [], assets: [],
      cursor: { rules: 'rule:G14', completed: null, carries: [], random: { seed: '0', streams: [
        { lineage: demoAccounts.purse, purpose: '本账无掷签', triggered: draw(0n) },
      ] } } }),
    history: [],
  }
}

function position(book: Book, operation: OperationId, second = false): Position {
  const at = BigInt(book.world.cursor.completed?.at.value ?? '0') + 1n
  return { at: ms(at), stage: 3, sequence: sequence(second ? 1n : 0n),
    event: second ? 'event:分批:' + operation as Position['event'] : 'event:' + operation as Position['event'] }
}

function movement(book: Book, operation: OperationId, actor: PersonId, subject: Subject,
  amount: number, action: Action, reason: string, proof: Verdict) {
  const req: Request = {
    operation, actor, subject, world: book.world.world, seen: book.world.version, rules: book.world.cursor.rules,
    position: position(book, operation), quantity: pieces(BigInt(natural(amount, '交割量', 1))), action, reason,
    authority: { kind: proof.principal ? 'delegated' : 'direct', basis: reason },
  }
  const d = propose(book, req, proof)
  if (d.kind !== 'proposed') throw new Error(d.kind === 'replay' ? '本笔已落账' : d.reason)
  return d
}

function endowment(book: Book, subject: Subject, owner: PersonId, count: number, description: string) {
  const site = owner + '·原库'
  const material: Material = { name: description, nature: '原件', unit: 'piece' }
  const source = '开卷凭据:' + subject
  const title = { kind: 'sole', owner } as const
  return movement(book, 'op:初入:' + subject as OperationId, owner, subject, count,
    { kind: 'receive', source, site, title, material }, source,
    { permitted: true, source: { id: source, subject, site, title, material, quantity: pieces(BigInt(count)) } }).preview
}

export type GrantPolicy = 'council' | 'autonomy' | 'founder'
export interface GrantOrder {
  operation: OperationId
  seen: string
  actor: PersonId
  recipient: PersonId
  amount: number
  purpose: string
  until: number
  peak: string
}

/** Authority, votes and outstanding commitments come from the trusted term snapshot,
 * not from the request. promised excludes obligations already hard-locked in G04. */
export interface SectFund {
  book: Book
  owner: PersonId
  purse: BatchId
  policy: GrantPolicy
  actor: PersonId
  delegated: boolean
  elders: readonly PersonId[]
  yes: readonly PersonId[]
  peak: string
  share: number
  promised: number
  beds: number
  spent: number
  orders: readonly GrantOrder[]
}

export function beginFund(policy: GrantPolicy, options: {
  total?: number; promised?: number; locked?: number; beds?: number; id?: WorldId
} = {}): SectFund {
  const { office, founder, steward, purse } = demoAccounts
  const { total = 1000, locked = 0, promised = 0, beds = 20, id = 'world:g14-议事' } = options
  const elders: PersonId[] = ['person:王长老', 'person:李长老', 'person:江长老', 'person:何长老']
  let book = endowment(empty(id), purse, office, total, '灵石')
  if (natural(locked, '已锁')) {
    book = movement(book, 'op:早约', office, purse, locked, { kind: 'reserve', demand: '旧约', use: 'consume' },
      '先保已经签给药田的那一笔', { permitted: true }).preview
  }
  const fund: SectFund = {
    book, owner: office, purse, policy, actor: policy === 'founder' ? founder : steward, delegated: true,
    elders, yes: elders.slice(0, 3), peak: '东峰', share: 400, promised, beds, spent: 0, orders: [],
  }
  treasuryView(fund)
  return fund
}

export function makeOrder(fund: SectFund, amount = 800, operation: OperationId = 'op:东湾修堤'): GrantOrder {
  return { operation, actor: fund.actor, recipient: demoAccounts.recipient, seen: fund.book.world.version.value,
    amount, purpose: '东湾修堤', until: 3_600_000, peak: fund.peak }
}

function sameOrder(a: GrantOrder, b: GrantOrder) {
  return a.operation === b.operation && a.actor === b.actor && a.seen === b.seen && a.purpose === b.purpose &&
    a.recipient === b.recipient && a.peak === b.peak && a.until === b.until && a.amount === b.amount
}

/** The term has one dedicated batch. Do not renew the 50%/80% window by
 * splitting a single request or silently reconstituting a spent allowance. */
export function treasuryView(fund: SectFund) {
  const { book, owner, purse, orders, spent } = fund
  const view = inspect(book, purse, owner)
  const lastPayment = book.history.filter(m => m.request.subject === purse).at(-1)
  const exhausted = lastPayment?.request.action.kind === 'pay' && lastPayment.legs.length === 1 &&
    lastPayment.verdict.principal === owner && lastPayment.legs[0].before?.asset.holder === owner
  if ((!exhausted && (!view.owner || !view.holder || !view.dispose)) || !view.lot ||
      view.lot.material.name !== '灵石' || view.lot.material.unit !== 'piece') {
    throw new Error('须为本门有处分权的公库现石')
  }
  distinct(orders.map(o => o.operation))
  const payments = book.history.filter(m => m.request.subject === purse && m.request.action.kind === 'pay')
  if (orders.length !== payments.length || orders.some((o, i) => {
    const { request: req, verdict } = payments[i]
    return req.operation !== o.operation || req.actor !== o.actor || req.quantity?.value !== String(o.amount) ||
      req.seen.value !== o.seen || req.action.kind !== 'pay' || req.action.to !== o.recipient ||
      req.reason !== purpose(o, fund.policy) || verdict.principal !== owner
  }) || orders.reduce((n, o) => n + BigInt(natural(o.amount, '已拨', 1)), 0n) !== BigInt(natural(spent, '已拨'))) {
    throw new Error('门规批件与公库支付不符')
  }
  const total = exhausted ? 0 : natural(Number(view.lot.asset.quantity.value), '库存')
  const locked = exhausted ? 0 : natural(Number(view.reserved!.value), '锁定')
  const promised = natural(fund.promised, '已许')
  const balance = natural(total - locked - promised, '真余')
  const initial = BigInt(natural(balance + spent, '期内真余'))
  const places = Math.min(natural(fund.beds, '空床'), Math.floor(balance / 60))
  const reserve = Number((initial + 1n) / 2n)
  const ceiling = fund.policy === 'council' ? Number(initial) - reserve :
    fund.policy === 'autonomy' ? natural(fund.share, '峰份') : Number(initial * 4n / 5n)
  return { total, locked, promised, balance, places, reserve, limit: Math.max(0, Math.min(balance, ceiling - spent)) }
}

function purpose(o: GrantOrder, policy: GrantPolicy) {
  return JSON.stringify([policy, o.peak, o.purpose, o.until])
}

export function askGrant(fund: SectFund, order: GrantOrder) {
  const view = treasuryView(fund)
  distinct(fund.elders)
  const deny = (reason: string) => ({ ...view, approved: false, reason })
  if (order.seen !== fund.book.world.version.value) return deny('公库已变，请重读')
  if (!fund.delegated || order.actor !== fund.actor) return deny('本次授权不属于此人')
  if (!Number.isSafeInteger(order.amount) || order.amount <= 0 || order.recipient === fund.owner ||
      !order.purpose.trim() || !Number.isSafeInteger(order.until) ||
      BigInt(order.until) <= BigInt(fund.book.world.cursor.completed?.at.value ?? '0') + 1n) {
    return deny('请写清真实领用人、正数、用途与未到的期限')
  }
  switch (fund.policy) {
    case 'council': {
      if (order.amount > view.limit) return deny('公议须保 ' + view.reserve + ' 石公储，本笔不批')
      const yes = fund.elders.filter(id => fund.yes.includes(id)).length
      if (BigInt(order.amount) * 5n > BigInt(view.balance) && yes * 2 <= fund.elders.length) {
        return deny('超过真余两成，未获长老多数')
      }
      break
    }
    case 'autonomy':
      if (order.peak !== fund.peak || order.amount > view.limit) return deny('自治只支本峰之份，尚可支 ' + view.limit + ' 石')
      break
    case 'founder':
      if (order.amount > view.limit) return deny('奉祖仅授本期真余八成，尚可支 ' + view.limit + ' 石')
      break
    default: return deny('不明门风')
  }
  return { ...view, approved: true, reason: '所请在本门授权之内' }
}

export interface GrantPlan {
  kind: 'accepted' | 'rejected' | 'replay'
  approved: boolean
  reason: string
  next: SectFund
  proposal?: Proposal
}

export function planGrant(fund: SectFund, order: GrantOrder): GrantPlan {
  const prior = fund.orders.find(o => o.operation === order.operation)
  if (prior) {
    treasuryView(fund)
    return sameOrder(prior, order)
      ? { kind: 'replay', approved: true, reason: '旧批件已入账，不再拨款', next: fund }
      : { kind: 'rejected', approved: false, reason: '同号批件内容不同', next: fund }
  }
  const review = askGrant(fund, order)
  if (!review.approved) return { kind: 'rejected', approved: false, reason: review.reason, next: fund }
  const { actor, amount, recipient, operation } = order
  const split = { subject: 'batch:收讫:' + operation as BatchId, position: position(fund.book, operation, true) }
  const grant = movement(fund.book, operation, actor, fund.purse, amount,
    { kind: 'pay', to: recipient, site: order.purpose, ...(amount === review.total ? {} : { split }) }, purpose(order, fund.policy),
    { permitted: true, principal: fund.owner })
  const next = { ...fund, book: grant.preview, orders: [...fund.orders, { ...order }], spent: fund.spent + amount }
  const balance = treasuryView(next).balance
  return { kind: 'accepted', approved: true, proposal: grant.proposal, next,
    reason: order.purpose + '实拨 ' + amount + ' 石，真余 ' + balance + ' 石' }
}

export function grantExample(policy: GrantPolicy, request = 800) {
  const fund = beginFund(policy)
  const plan = planGrant(fund, makeOrder(fund, request))
  const { balance, places, reserve, limit } = treasuryView(plan.next)
  return { approved: plan.approved, reason: plan.reason, balance, places, reserve, limit,
    receipt: plan.proposal?.command.operation ?? null }
}

export interface HandOver {
  operation: OperationId
  item: ItemId
  kind: 'office' | 'loan' | 'gift'
  actor: PersonId
  to: PersonId
  purpose: string
  until: number
}
export interface Custody {
  book: Book
  office: PersonId
  authorizedOfficer: PersonId
  student: PersonId
  member: boolean
  apprentice: boolean
  methods: readonly string[]
  openPromises: number
  relief: boolean
  terms: readonly HandOver[]
}

export function custodyExample(): Custody {
  const { seal, office, sword, student, founder } = demoAccounts
  const armoury = endowment(empty('world:g14-交割'), seal, office, 1, '药园职印')
  const book = endowment(armoury, sword, founder, 1, '私剑')
  return { book, office, authorizedOfficer: founder, student, member: true, apprentice: true,
    methods: ['回潮甲', '独悟半式'], openPromises: 0, relief: true, terms: [] }
}

export function handItem(state: Custody, terms: HandOver): Custody {
  const { book, office } = state
  const { kind, actor, to, purpose, item, operation, until } = terms
  const duty = kind === 'office'
  if (duty && (!state.member || actor !== state.authorizedOfficer || to !== state.student)) {
    throw new Error('无人就任或未获职领授权')
  }
  if (!duty && actor === office) throw new Error('个人不能以公库名义送借')
  const owner = duty ? office : actor
  const rights = inspect(book, item, owner)
  if (!rights.dispose || !rights.owner) throw new Error('不是有权交割的原主')
  if (kind !== 'gift' && BigInt(natural(until, '期限')) <= BigInt(book.world.cursor.completed?.at.value ?? '0') + 1n) {
    throw new Error('领用期限已过')
  }
  const d = movement(book, operation, actor, item, 1, {
    kind: duty ? 'loan' : kind, to, site: to + '·随身',
  }, JSON.stringify([kind, name(purpose), kind === 'gift' ? null : until]),
  duty ? { permitted: true, principal: office } : { permitted: true })
  return { ...state, book: d.preview, terms: [...state.terms, { ...terms }] }
}

export function returnItem(state: Custody, item: ItemId, actor: PersonId, operation: OperationId): Custody {
  const { book } = state
  const current = inspect(book, item, actor)
  if (!current.holder || current.lot?.placement.kind !== 'loan') throw new Error('只有实持借物或职物可归，赠品需另赠')
  const d = movement(book, operation, actor, item, 1, { kind: 'return' }, '本人交还所持之物', { permitted: true })
  return { ...state, book: d.preview }
}

export function retireMember(state: Custody, intent: 'leave-sect' | 'expel-pupil'): Custody {
  if (intent === 'expel-pupil') return { ...state, apprentice: false }
  const pending = state.book.world.assets.some(a => a.holder === state.student && a.state === 'loan' &&
    a.title.kind === 'sole' && a.title.owner === state.office)
  if (pending || state.openPromises !== 0 || !state.relief) throw new Error('先交还职物、结批与交班')
  return { ...state, member: false }
}
