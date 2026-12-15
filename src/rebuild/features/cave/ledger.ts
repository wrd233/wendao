import {
  available, draw, ms, pieces, readWorld, sequence, version,
  type BatchId, type PersonId, type Position, type Subject, type WorldId,
} from '../../../game/contracts'
import {
  propose, type Action, type Book, type Lot, type Material, type Request, type Target, type Verdict,
} from '../../../game/assets'
import { firingRecipe, type Brew } from '../../../game/cave'
import type { Town } from '../../../game/economy'

export const master = 'person:山居丹师'
export const rules = 'rule:G13-1'
const carrier = 'person:过江船主'
const broker = 'person:寄售行'
const buyer = (town: Town): PersonId => `person:${town}医馆`
const grass = '青灵草', pill = '聚气丹', stone = '灵石'
const material = (name: string, nature: string): Material => ({ name, nature, unit: 'piece' })

// An index of the *verified* latest G04 legs. A reservation, non-stock state,
// other holder or foreign title never counts as inventory ready to act on.
function lots(book: Book, name: string, who: PersonId = master, town?: Town) {
  const live = new Map<Subject, Lot>()
  for (const movement of book.history) for (const leg of movement.legs) {
    if (leg.after) live.set(leg.subject, leg.after)
    else live.delete(leg.subject)
  }
  return [...live.values()].flatMap(({ asset, material, site }) => {
    if (material.name !== name || (town && site !== town) || asset.state !== 'stock'
        || asset.holder !== who || asset.title.kind !== 'sole' || asset.title.owner !== who
        || !asset.disposers.includes(who)) return []
    const free = Number(available(asset).value)
    return free ? [{ subject: asset.subject, free, material }] : []
  })
}

export function stockOf(book: Book, focus: number) {
  function count(name: string, town?: Town) {
    return lots(book, name, master, town).reduce((sum, lot) => sum + lot.free, 0)
  }
  return {
    grass: count(grass), stones: count(stone), pills: count(pill), focus, burnt: count('焦丹'),
    local: { 南岸: count(pill, '南岸'), 北岸: count(pill, '北岸'), 西山: count(pill, '西山') },
  }
}

// Each instance is a private staging area for one G05 plan. Even the two
// sides of a sale, commission and ship fee use existing G04 money lots.
export class Ledger {
  book: Book
  now: number
  private order: bigint

  constructor(book: Book, now: number) {
    this.book = book
    this.now = now
    this.order = BigInt(book.world.cursor.completed?.sequence.value ?? 0)
  }

  private point(): Position {
    const n = ++this.order
    return { event: `event:g13-物-${n}`, at: ms(BigInt(this.now)), stage: 3, sequence: sequence(n) }
  }

  private target(): Target {
    const position = this.point()
    return { subject: `batch:g13-分-${this.order}`, position }
  }

  private move(actor: PersonId, subject: Subject, n: number | null, action: Action, reason: string,
    position = this.point(), verdict: Verdict = { permitted: true }) {
    const { world } = this.book
    const request: Request = {
      world: world.world, actor, operation: `op:${position.event}`, subject, position, action,
      quantity: n === null ? null : pieces(BigInt(n)), rules, reason, seen: world.version,
      authority: { kind: action.kind === 'arrive' || action.kind === 'finish' ? 'natural' : 'direct', basis: reason },
    }
    const decision = propose(this.book, request, verdict)
    if (decision.kind !== 'proposed') throw Error(decision.kind === 'rejected' ? decision.reason : '重复入账')
    this.book = decision.preview
  }

  seed(owner: PersonId, site: Town, kind: Material, n: number) {
    const position = this.point()
    const subject: BatchId = `batch:g13-原-${this.order}`
    const source = `山居试局:${subject}`
    const title = { kind: 'sole', owner } as const
    const lot = { material: kind, title, site }
    this.move(owner, subject, n, { kind: 'receive', source, ...lot }, '开局库签', position, {
      permitted: true, source: { id: source, subject, ...lot, quantity: pieces(BigInt(n)) },
    })
  }

  startBrew(n: number, plan: Brew) {
    const herb = lots(this.book, grass, master, '南岸').find(lot => lot.free >= n)
    if (!herb) throw Error('南岸青灵草不足')
    const position = this.point()
    const split = herb.free === n ? undefined : this.target()
    const recipe = firingRecipe(this.book, herb.subject, master, '南岸', plan)
    this.move(master, herb.subject, n, {
      kind: 'feed', demand: position.event, site: '山中丹炉', recipe, ...(split ? { split } : {}),
    }, '备草实投，焦丹不退料', position)
    return split?.subject ?? herb.subject
  }

  finishBrew(subject: Subject, n: number) {
    const position = this.point()
    const product = this.target()
    this.move(master, subject, n, { kind: 'finish', site: '南岸', product }, '压火定品，实物出炉', position)
    return product.subject
  }

  private pay(from: PersonId, to: PersonId, town: Town, n: number, reason: string) {
    for (const lot of lots(this.book, stone, from)) {
      if (!n) break
      const part = Math.min(n, lot.free)
      const position = this.point()
      this.move(from, lot.subject, part, {
        kind: 'pay', to, site: town, ...(part === lot.free ? {} : { split: this.target() }),
      }, reason, position)
      n -= part
    }
    if (n) throw Error('现石不足')
  }

  sell(town: Town, sold: number, net: number, commission: number) {
    const lot = lots(this.book, pill, master, town)[0]
    if (!lot || lot.free !== 1) throw Error('当地没有可寄售的单枚丹')
    this.move(master, lot.subject, null, { kind: 'consign', floor: pieces(0n) }, '本枚按现价寄售')
    if (sold === 1) {
      this.move(master, lot.subject, 1, { kind: 'pay', to: buyer(town), site: town }, '当地医馆验货')
      this.pay(buyer(town), master, town, net, '医馆实付净款')
      this.pay(buyer(town), broker, town, commission, '代扣寄售佣金')
    } else {
      this.move(master, lot.subject, 1, {
        kind: 'reserve', demand: `留驿:${lot.subject}`, use: 'ship',
      }, '未售仍属原主，留驿禁用')
    }
    return lot.subject
  }

  ship(fee: number) {
    const lot = lots(this.book, pill, master, '南岸')[0]
    if (!lot || lot.free !== 1) throw Error('先在南岸炼成一枚丹')
    this.pay(master, carrier, '南岸', fee, '预付过江船资')
    this.move(master, lot.subject, 1, {
      kind: 'ship', carrier, route: '南岸至北岸', to: master, destination: '北岸',
      terms: '到岸留驿，不自动卖出', demand: `过江:${lot.subject}`,
    }, '交承运者保管，待发即锁货')
    return lot.subject
  }

  arrive(subject: Subject) {
    this.move(carrier, subject, 1, { kind: 'arrive' }, '过江到北岸，原主验收')
  }
}

export function supply(world: WorldId, budgets: Record<Town, number>) {
  const ledger = new Ledger({
    world: readWorld({
      schema: 1, world, version: version(0n), assets: [], receipts: [],
      cursor: { completed: null, rules, carries: [], random: {
        seed: '17', streams: [{ lineage: 'batch:g13-炉', purpose: '常方', triggered: draw(0n) }],
      } },
    }), history: [],
  }, 0)
  ledger.seed(master, '南岸', material(grass, '普'), 20)
  ledger.seed(master, '南岸', material(stone, '通货'), 60)
  for (const town of ['南岸', '北岸', '西山'] as const) {
    if (town !== '南岸') ledger.seed(master, town, material(pill, '普'), 1)
    ledger.seed(buyer(town), town, material(stone, '通货'), budgets[town])
  }
  return ledger.book
}
