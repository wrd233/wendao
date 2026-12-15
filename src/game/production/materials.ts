import {
  available, pieces, rightsOf, sequence, type BatchId, type EventId, type OperationId, type Position,
} from '../contracts'
import { propose, type Action, type Book, type Recipe, type Request, type Verdict } from '../assets'

export const owner = 'person:山居主人'
export const plot = 'batch:山居药田'
export const kiln = 'batch:山居丹台'
const title = { kind: 'sole', owner } as const
const site = '山居药库'
const herb = { name: '青灵草', nature: '普通', unit: 'piece' } as const
const one = pieces(1n)
const recipe: Recipe = {
  id: '聚气方·普品',
  input: { material: herb, quantity: pieces(2n) },
  output: { material: { name: '聚气丹', nature: '普品', unit: 'piece' }, quantity: one },
}

export interface Firing {
  readonly batch: BatchId
  readonly parents: readonly BatchId[]
  readonly start: EventId
  readonly due: Position['at']
  readonly product: BatchId
  readonly finished: EventId | null
}

export interface Journal {
  readonly book: Book
  readonly links: readonly {
    transaction: OperationId
    trigger: EventId
    movement: OperationId
  }[]
  readonly firings: readonly Firing[]
}

export function gathered(id: string): BatchId { return `batch:青灵草-${id}` }

export function freeHerbs(book: Book) {
  return book.world.assets.filter(a => {
    const rights = rightsOf(book.world.assets, a.subject, owner)
    return a.state === 'stock'
      && rights.owner && rights.holder && rights.dispose && available(a).value === '1'
  }).map(a => a.subject).filter((id): id is BatchId => id.startsWith('batch:青灵草-'))
}

// G04 私有预演账逐笔复算；未完成外围 G05 提交前不发布任何预演结果。
function staging(journal: Journal, trigger: Position, transaction: OperationId) {
  let { book } = journal
  const links = [...journal.links]
  let order = BigInt(trigger.sequence.value)
  function point(): Position {
    ++order
    return { at: trigger.at, stage: trigger.stage, event: `event:物账-${trigger.event}-${order}`, sequence: sequence(order) }
  }
  function move(subject: Request['subject'], quantity: Request['quantity'], action: Action,
    reason: string, verdict: Verdict = { permitted: true }, position = point()) {
    const operation: OperationId = `op:物账-${position.event}`
    const request: Request = {
      position, operation, subject, quantity, action, reason, actor: owner,
      world: book.world.world, seen: book.world.version, rules: book.world.cursor.rules,
      authority: action.kind === 'finish'
        ? { kind: 'natural', basis: '已投料的原炉承诺' }
        : { kind: 'direct', basis: '本人确认的自收与按方续炉' },
    }
    const result = propose(book, request, verdict)
    if (result.kind !== 'proposed') throw Error('G04:' + (result.kind === 'rejected' ? result.reason : 'duplicate'))
    book = result.preview
    links.push({ transaction, trigger: trigger.event, movement: operation })
  }
  function receive(subject: BatchId, source: string, amount: bigint, reason: string) {
    const quantity = pieces(amount)
    move(subject, quantity, { kind: 'receive', source, site, title, material: herb }, reason, {
      permitted: true, source: { id: source, subject, site, title, quantity, material: herb },
    })
  }
  return { move, point, receive, done: (firings = journal.firings): Journal => ({ book, links, firings }) }
}

export function collect(journal: Journal, trigger: Position, operation: OperationId, id: string) {
  const preview = staging(journal, trigger, operation)
  preview.receive(gathered(id), trigger.event, 1n, '药田累计工量恰满一株')
  return preview.done()
}

export function fire(journal: Journal, trigger: Position, operation: OperationId, due: Position['at']) {
  const preview = staging(journal, trigger, operation)
  const parents = freeHerbs(journal.book).slice(0, 2)
  if (parents.length !== 2 || parents[0] === parents[1]) throw Error('need-two-distinct-free-herbs')
  const serial = journal.firings.length + 1
  const batch: BatchId = `batch:入炉-${serial}`
  const product: BatchId = `batch:聚气丹-${serial}`
  // G04 没有合批原语。先注销两份独立实物，再用本次唯一的双亲凭据
  // 原量换号。仅在此未发布的预演内短暂成束；任一动作失败整组作废。
  for (const subject of parents) {
    preview.move(subject, one, { kind: 'consume', demand: `归集:${batch}:${subject}` }, '归入同炉原料束')
  }
  preview.receive(batch, '合批:' + parents.join('/'), BigInt(parents.length), '两株换号，净增零')
  preview.move(batch, recipe.input.quantity, { kind: 'feed', recipe, demand: batch, site: '山居丹台' }, '按方投入两株')
  return preview.done([...journal.firings, { batch, product, parents, due, start: trigger.event, finished: null }])
}

export function finish(journal: Journal, trigger: Position, operation: OperationId) {
  const firing = journal.firings.at(-1)
  if (!firing || firing.finished || firing.due.value !== trigger.at.value) throw Error('no-due-firing')
  const preview = staging(journal, trigger, operation)
  const position = preview.point()
  preview.move(firing.batch, recipe.input.quantity, {
    kind: 'finish', site, product: { subject: firing.product, position: preview.point() },
  }, '原炉满 180 工秒', { permitted: true }, position)
  return preview.done([...journal.firings.slice(0, -1), { ...firing, finished: trigger.event }])
}
