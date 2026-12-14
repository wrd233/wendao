// Handwritten inputs. Constructors only assemble records; nothing here advances time or transfers an asset.
import {
  draw, micros, ms, pieces, sequence, version,
  type Asset, type BatchId, type Change, type Command, type EventId, type Fact,
  type OperationId, type PersonId, type Position, type Receipt, type Stage, type Subject, type WorldRecord,
} from './index'

export const me = 'person:主人'
export const qing = 'person:清玄'
export const sword = 'item:青锋-7'
const world = 'world:景和'
const rules = 'rule:C1-C4.r1'
const pot = 'batch:二炉投料'
const field = 'batch:田收'
const pill = 'batch:聚气丹'
const purse = 'batch:首赏'
const first = 'batch:首炉投料'

function request(operation: OperationId, seen: bigint, at: bigint, action: string, subject: Subject): Command {
  return {
    world, operation, seen: version(seen), actor: me,
    authority: { kind: 'direct', basis: '本人明确确认' },
    input: { action, subject, at: ms(at), quantity: null },
  }
}

function position(event: EventId, at: bigint, stage: Stage, order = 0n): Position {
  return { event, at: ms(at), stage, sequence: sequence(order) }
}

type Detail = Pick<Fact, 'kind' | 'subject' | 'action' | 'condition' | 'effect' | 'cost' | 'cause'>
function fact(command: Command, point: Position, detail: Detail): Fact {
  return {
    ...point, ...detail, source: command.operation, rules, actor: me,
    where: '洞府', knownBy: [me, qing],
  }
}

function receipt(command: Command, after: bigint, facts: Fact[], changes: Change[], stop: string | null = null): Receipt {
  return {
    kind: 'receipt', command, result: {
      source: command.operation, before: command.seen, after: version(after),
      status: 'accepted', facts, changes, stop,
    },
  }
}

function book(revision: bigint, completed: Position, receipts: Receipt[], assets: Asset[], carry = '0'): WorldRecord {
  return {
    schema: 1, world, version: version(revision), assets, receipts,
    cursor: {
      completed, rules,
      random: { seed: '17', streams: [{ lineage: field, purpose: '作物品相', triggered: draw(0n) }] },
      carries: [{ batch: field, remainder: { unit: 'piece', numerator: carry, denominator: '150000' } }],
    },
  }
}

// C2 / C4: a mention, a physical origin, and distinct custody facts. Names and amounts are synthetic.
const know = request('op:图录', 0n, 1000n, '查图', sword)
const buy = request('op:入手', 1n, 2000n, '入库', sword)
const lend = request('op:交借', 2n, 3000n, '借持', sword)
const give = request('op:实赠', 3n, 4000n, '确认赠与', sword)
const heard = position('event:见图', 1000n, 3)
const acquired = position('event:入库', 2000n, 3)
const loaned = position('event:交借', 3000n, 3)
const donated = position('event:赠与', 4000n, 3)

const note = receipt(know, 1n, [fact(know, heard, {
  kind: 'knowledge', subject: sword, action: '查阅图录', condition: '已见图样',
  effect: '只知其名', cost: '无', cause: null,
})], [])
const obtain = receipt(buy, 2n, [fact(buy, acquired, {
  kind: 'asset', subject: sword, action: '入库', condition: '原器已交割',
  effect: '主人取得一柄', cost: '无', cause: null,
})], [
  { event: acquired.event, subject: sword, field: 'owner', before: null, after: me },
  { event: acquired.event, subject: sword, field: 'holder', before: null, after: me },
])
const borrow = receipt(lend, 3n, [fact(lend, loaned, {
  kind: 'asset', subject: sword, action: '限期交借', condition: '主人明许使用，不许再赠',
  effect: '清玄实持，原主不变', cost: '原主持有权暂止', cause: acquired.event,
})], [{ event: loaned.event, subject: sword, field: 'holder', before: me, after: qing }])
const gift = receipt(give, 4n, [fact(give, donated, {
  kind: 'asset', subject: sword, action: '原主明许改约为赠', condition: '借战已结，清玄接受',
  effect: '持有不变，物归清玄', cost: '原主永久失去处分权', cause: loaned.event,
})], [{ event: donated.event, subject: sword, field: 'owner', before: me, after: qing }])

function sole(subject: Subject, origin: EventId, owner: PersonId): Asset {
  return {
    subject, origin, custody: origin, title: { kind: 'sole', owner }, state: 'stock',
    holder: owner, users: [owner], disposers: [owner], quantity: pieces(1n), reservations: [],
  }
}
const owned = sole(sword, acquired.event, me)
const borrowed: Asset = {
  ...owned, custody: loaned.event, state: 'loan', holder: qing, users: [qing], disposers: [],
}
const afterGift: Asset = { ...sole(sword, acquired.event, qing), custody: donated.event }
const chain = [note, obtain, borrow]
const coBuy = request('op:共购', 1n, 2000n, '共同入库', sword)
const coTitle = position('event:共购', 2000n, 3)
const coOwned: Asset = {
  ...sole(sword, coTitle.event, me), users: [me, qing], disposers: [],
  title: { kind: 'shared', shares: [
    { owner: me, numerator: '1', denominator: '3' },
    { owner: qing, numerator: '4', denominator: '6' },
  ] },
}
const joint = receipt(coBuy, 2n, [fact(coBuy, coTitle, {
  kind: 'asset', subject: sword, action: '合购交割', condition: '双方约定共持，主人保管',
  effect: '主人占三分之一，清玄占三分之二', cost: '均不能单方转赠', cause: null,
})], [{ event: coTitle.event, subject: sword, field: 'holder', before: null, after: me }])
export const swords = {
  joint: book(2n, coTitle, [note, joint], [coOwned]),
  catalogue: book(1n, heard, [note], []),
  owner: book(2n, acquired, [note, obtain], [owned]),
  loan: book(3n, loaned, chain, [borrowed]),
  gift: book(4n, donated, [...chain, gift], [afterGift]),
}

// C4: the reward, authority and proof are in one operation, not derived from opening the report.
const reward = micros('9007199254740993')
export const claim: Command = {
  ...request('op:发赏', 3n, 10000n, '领首赏', purse),
  input: { action: '领首赏', subject: purse, at: ms(10000n), quantity: reward },
  authority: { kind: 'direct', basis: '本世:过关-1:首赏' },
}
const paid = position('event:首赏', 10000n, 1)
export const claimed = receipt(claim, 4n, [fact(claim, paid, {
  kind: 'asset', subject: purse, action: '首赏入账', condition: '本世过关-1首次',
  effect: '按许可记账', cost: '消耗本次领取资格', cause: null,
})], [
  { event: paid.event, subject: purse, field: 'quantity', before: micros(0n), after: reward },
  { event: paid.event, subject: purse, field: 'claimed', before: false, after: true },
])
const prize: Asset = { ...sole(purse, paid.event, me), quantity: reward }

// C1 special field. Each row is fixed observed evidence, not a recipe interpreter.
const natural = { kind: 'natural', basis: '已批准续炉' } as const
const advance = { ...request('op:至550', 4n, 550000n, '推进', field), authority: natural }
const again = { ...request('op:至600', 5n, 600000n, '推进', field), authority: natural }
const onTime = request('op:同刻撤', 5n, 600000n, '撤续炉', field)
const late = request('op:事后撤', 6n, 600001n, '撤续炉', field)

const harvest = (when: Position, op: Command) => fact(op, when, {
  kind: 'asset', subject: field, action: '收草', condition: '完成150秒工时',
  effect: '收一株', cost: '无', cause: null,
})
const ignite = (point: Position, op: Command, subject: BatchId, cause: EventId) => fact(op, point, {
  kind: 'asset', subject, action: '投料', condition: '两株已到，允许续炉',
  effect: '开炉，尚无已过工时', cost: '出库两株转在制', cause,
})
function quantity(event: EventId, subject: BatchId, before: bigint, after: bigint): Change {
  return { event, subject, field: 'quantity', before: pieces(before), after: pieces(after) }
}

const until550 = receipt(advance, 5n, [
  harvest(position('event:收1', 150000n, 1), advance),
  harvest(position('event:收2', 300000n, 1), advance),
  ignite(position('event:开1', 300000n, 5), advance, first, 'event:收2'),
  harvest(position('event:收3', 450000n, 1), advance),
  fact(advance, position('event:成丹', 550000n, 1), {
    kind: 'asset', subject: pill, action: '出丹', condition: '首炉工时250秒',
    effect: '得一丹', cost: '耗首炉两株', cause: 'event:开1',
  }),
], [
  quantity('event:收1', field, 0n, 1n), quantity('event:收2', field, 1n, 2n),
  quantity('event:开1', field, 2n, 0n), quantity('event:开1', first, 0n, 2n),
  quantity('event:收3', field, 0n, 1n),
  quantity('event:成丹', first, 2n, 0n), quantity('event:成丹', pill, 0n, 1n),
])

const land = position('event:收4', 600000n, 1)
const restart = position('event:开2', 600000n, 5)
const saved = position('event:存600', 600000n, 6)
const revoke = position('event:同刻撤', 600000n, 3)
const next = position('event:事后撤', 600001n, 3)
const savedLater = position('event:存600001', 600001n, 6)
const save = (point: Position, op: Command, cause: EventId) => fact(op, point, {
  kind: 'checkpoint', subject: field, action: '落档', condition: '本次结算已完',
  effect: '保存末点和序号', cost: '无', cause,
})
const cancel = (point: Position, op: Command, cause: EventId) => fact(op, point, {
  kind: 'control', subject: field, action: '撤令', condition: '本人确认',
  effect: '停止新批，不追讨既成批', cost: '无', cause,
})
const enabledOff = (event: EventId): Change => ({ event, subject: field, field: 'enabled', before: true, after: false })
const started = receipt(again, 6n, [
  harvest(land, again), ignite(restart, again, pot, land.event), save(saved, again, restart.event),
], [quantity(land.event, field, 1n, 2n), quantity(restart.event, field, 2n, 0n), quantity(restart.event, pot, 0n, 2n)])
const cancelled = receipt(onTime, 6n, [
  harvest(land, onTime), cancel(revoke, onTime, land.event), save(saved, onTime, revoke.event),
], [quantity(land.event, field, 1n, 2n), enabledOff(revoke.event)], '已撤令，未开二炉')
const afterwards = receipt(late, 7n, [
  cancel(next, late, restart.event), save(savedLater, late, next.event),
], [enabledOff(next.event)], '停止以后新批，不撤回第二炉')

const before600 = [...chain, claimed, until550]
const common = [borrowed, prize, sole(pill, 'event:成丹', me)]
const herbs: Asset = { ...sole(field, 'event:收1', me), custody: land.event, quantity: pieces(0n) }
const second: Asset = { ...sole(pot, restart.event, me), quantity: pieces(2n), state: 'in-process', users: [], disposers: [] }
export const fieldRecords = {
  normal: book(6n, saved, [...before600, started], [...common, herbs, second]),
  onTime: book(6n, saved, [...before600, cancelled], [...common, { ...herbs, quantity: pieces(2n) }]),
  late: book(7n, savedLater, [...before600, started, afterwards], [...common, herbs, second], '1'),
}
