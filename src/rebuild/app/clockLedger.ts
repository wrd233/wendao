import { type Book, type Recipe } from '../../game/assets'
import { cropWork, brew } from '../../game/cave'
import {
  ms, pieces, readReceipt, type BatchId, type Millis, type OperationId, type WorldId,
} from '../../game/contracts'
import { initial, order, production, productionTargets, readProduction, type Firing, type Intent } from '../../game/production'
import type { Growth } from '../../game/cultivation'
import type { Snapshot } from '../runtime'
import { ensure } from '../storage'
import { ActivityBook, lots, pharmacy } from './activitiesBook'

// Ask G07 for the actual automatic recipe, sites and empty seed. These two
// private forecast proposals are discarded: their actor, awarded inventory,
// operation numbers and receipts are NEVER published into the playable world.
function rehearsal(seed: Snapshot, action: Intent, at: Millis): Snapshot {
  const c = order(seed, action, at)
  ensure(production.authorize(seed, c), '播种凭据无效')
  const d = production.plan(seed, c)
  ensure(!('then' in d) && d.proposal.result.status === 'accepted', '原炉方不可用')
  const receipt = readReceipt({ ...d.proposal, kind: 'receipt' })
  const sources = { ...seed.sources }
  for (const k of d.touched) sources[k] = String(BigInt(sources[k] ?? 0) + 1n)
  return {
    domain: d.domain, sources, claims: {},
    world: { ...seed.world, version: receipt.result.after, cursor: d.cursor, assets: d.assets,
      receipts: [...seed.world.receipts, receipt] },
  }
}

export const farmWorld: WorldId = 'world:问鼎长生-r10'
const seed = initial(farmWorld)
export const emptyField = readProduction(seed)

function automaticRecipe() {
  const planted = rehearsal(seed, '确认播种续炉', ms(0n))
  const { firstPill } = productionTargets(planted)
  ensure(firstPill, '原炉方缺少交付点')
  const field = readProduction(rehearsal(planted, '推进', firstPill))
  const feed = field.state.journal.book.history.find(m => m.request.action.kind === 'feed')?.request
  ensure(feed && feed.action.kind === 'feed', '原炉方缺少原料契据')
  const base = brew({ fire: '文', pill: '聚气' })
  const { recipe } = feed.action
  const work = Number(BigInt(firstPill.value) - BigInt(feed.position.at.value))
  ensure(Number(recipe.input.quantity.value) === base.grass && Number(recipe.output.quantity.value) === base.output &&
    work === base.workSeconds * 1000, '聚气方与文火工时不合')
  return {
    recipe, kiln: feed.action.site, cost: base.grass, furnacePeriod: ms(BigInt(work) * 1000n),
    cropPeriod: ms(BigInt(cropWork.青草) * 1_000_000n),
  }
}

export const automatic = automaticRecipe()
const { recipe, cost } = automatic

// Count by actual material, location, title and unreserved availability,
// not a remembered production count, the G07 demonstration actor or the UI.
function ingredients(book: Book, actor: Growth['actor']) {
  return lots(book, actor, recipe.input.material.name, pharmacy)
    .filter(l => l.material.nature === recipe.input.material.nature)
}

export function freeGrass(g: Growth) {
  return ingredients(g.book, g.actor).reduce((n, l) => n + l.free, 0)
}

type BatchRun = {
  harvested: number; finished: number; prior: Firing | null; openDue: number | null
  finalDue: number; at: number; started: number
}

// One G04 batch per interchangeable, already-complete recipe group, plus
// one distinct batch for the last still-open promise. The G03 run determines
// every deadline; there is no opportunity to spend intermediate stock inside
// a single atomic G05 operation. The next command always sees real G04 lots.
export function applyFarmBook(g: Growth, run: BatchRun) {
  const ledger = new ActivityBook(g)
  const actor = g.actor
  const serial = () => ledger.book.world.version.value
  const firings: Firing[] = []
  function finish(f: Firing, n: number) {
    const product = { ...ledger.child(), subject: f.product }
    ledger.move(actor, f.batch, n * cost, { kind: 'finish', product, site: pharmacy }, '原炉到期 · 聚气方 ' + n + ' 炉')
    return { ...f, finished: product.position.event }
  }

  let pending = run.prior
  let complete = run.finished
  if (pending && complete) {
    firings.push(finish(pending, 1))
    complete--
    pending = null
  }
  if (run.harvested) {
    ledger.receive(actor, `batch:r10-采草-${serial()}`, pharmacy, recipe.input.material, run.harvested,
      '灵田自收 · 第 ' + run.at + ' 毫秒前实熟 ' + run.harvested + ' 株')
  }

  // G04 has no merge verb. As in G07, retire the exact unencumbered
  // parents, issue an equal bundle, and immediately put it into the furnace.
  function fire(n: number, due: number) {
    const batch: BatchId = `batch:r10-入炉-${serial()}`
    const product: BatchId = `batch:r10-聚气丹-${serial()}`
    const parents: BatchId[] = []
    let need = cost * n
    for (const l of ingredients(ledger.book, actor)) {
      if (!need) break
      const amount = Math.min(need, l.free)
      ensure(l.id.startsWith('batch:'), '单件不可并作原料')
      parents.push(l.id as BatchId)
      ledger.move(actor, l.id, amount, { kind: 'consume', demand: batch + ':' + l.id }, '归集投入同方原料束')
      need -= amount
    }
    ensure(!need, '实料不足，不可开炉')
    ledger.receive(actor, batch, pharmacy, recipe.input.material, cost * n, '等量换束 · ' + parents.join('、'))
    const grouped: Recipe = {
      ...recipe,
      input: { ...recipe.input, quantity: pieces(BigInt(cost * n)) },
      output: { ...recipe.output, quantity: pieces(BigInt(n) * BigInt(recipe.output.quantity.value)) },
    }
    ledger.move(actor, batch, cost * n, { kind: 'feed', site: automatic.kiln, demand: batch, recipe: grouped },
      '已许续炉 · 实投 ' + cost * n + ' 株')
    const start = ledger.book.history.at(-1)!.request.position.event
    return { batch, parents, product, due: ms(BigInt(due)), start, finished: null }
  }

  if (complete) firings.push(finish(fire(complete, run.finalDue), complete))
  if (run.openDue !== null && !pending) pending = fire(1, run.openDue)
  ensure(run.started === complete + Number(!!pending && pending !== run.prior), '炉册开结不符')
  return { growth: { ...g, book: ledger.book }, pending, firings }
}

export function plantOrder(id: WorldId, operation: OperationId) {
  const empty = initial(id)
  const command = order(empty, '确认播种续炉', ms(0n), operation)
  ensure(production.authorize(empty, command), '未获播种许可')
  const planned = production.plan(empty, command)
  ensure(!('then' in planned) && planned.proposal.result.status === 'accepted', '播种未成立')
  return planned.proposal.command.operation
}
