import { auditHistory, inspect, propose, type Action, type Book, type Material, type Verdict } from '../assets'
import {
  available, draw, ms, pieces, readWorld, rightsOf, sequence, version,
  type ItemId, type PersonId, type Position, type Subject, type WorldId,
} from '../contracts'

const money = { name: '灵石', nature: '通货', unit: 'piece' } as const
const steward = 'person:留世守业人'

/** The G04 candidate is an append-only subledger. Only the G05 parent
 * transaction can publish any of its receipts or their matching assets. */
function write(book: Book, actor: PersonId, subject: Subject, n: bigint, action: Action,
  reason: string, verdict: Verdict = { permitted: true }): Book {
  const { world } = book
  const key = 'G15-交割-' + world.version.value
  const position: Position = { at: ms(BigInt(world.cursor.completed?.at.value ?? 0) + 1n),
    stage: 3, event: `event:${key}`, sequence: sequence(0n) }
  if (action.kind === 'gift' && world.assets.find(a => a.subject === subject)?.quantity.value !== String(n)) {
    action = { ...action, split: { subject: `batch:${key}-携`,
      position: { ...position, event: `event:${key}-携`, sequence: sequence(1n) } } }
  }
  const d = propose(book, {
    actor, world: world.world, seen: world.version, rules: world.cursor.rules,
    position, operation: `op:${key}`, subject, quantity: pieces(n), action, reason,
    authority: { kind: 'direct', basis: '本人核定归属与去向' },
  }, verdict)
  if (d.kind !== 'proposed') throw Error(d.kind === 'rejected' ? d.reason : '重复交割')
  return d.preview
}

export function receive(book: Book, actor: PersonId, subject: Subject, n: number, material: Material, source: string) {
  if (!Number.isSafeInteger(n) || n <= 0) throw Error('不合法的入账数')
  const title = { kind: 'sole', owner: actor } as const
  const site = '随身'
  return write(book, actor, subject, BigInt(n), { kind: 'receive', material, title, site, source }, source,
    { permitted: true, source: { id: source, quantity: pieces(BigInt(n)), material, title, site, subject } })
}

export function trialBook(id: WorldId, actor: PersonId): Book {
  let book: Book = { world: readWorld({ schema: 1, world: id, version: version(0n), receipts: [], assets: [],
    cursor: { completed: null, rules: 'rule:G15-R2', carries: [],
      random: { seed: '17', streams: [{ lineage: 'batch:G15', purpose: '物账', triggered: draw(0n) }] } },
  }), history: [] }
  book = receive(book, actor, 'batch:凡间私财', 7200, money, '药船结余')
  book = receive(book, actor, 'item:二代空核', 1, { name: '二代空核', nature: '洞天原核', unit: 'piece' }, '洞天卸阵')
  book = receive(book, actor, 'item:归云', 1, { name: '归云', nature: '玄天真器', unit: 'piece' }, '归云题铭')
  book = receive(book, actor, 'item:候潮', 1, { name: '候潮', nature: '玄天真器', unit: 'piece' }, '旧剑入囊')
  return write(book, actor, 'item:候潮', 1n, { kind: 'gift', to: 'person:清玄', site: '清玄行囊' }, '候潮已赠清玄')
}

export function canCarry(book: Book, actor: PersonId, subject: ItemId, nature: string) {
  const x = inspect(book, subject, actor)
  return x.owner && x.holder && x.dispose && x.use && x.lot?.asset.title.kind === 'sole'
    && x.free?.value === '1' && x.lot.site === '随身' && x.lot.placement.kind === 'stock'
    && x.lot.material.nature === nature && x.lot.material.unit === 'piece'
}

function privateLots(book: Book, actor: PersonId) {
  const result = auditHistory(book.world, book.history)
  if (!result.ok) throw Error('物账失配：' + result.field)
  const lots = new Map<Subject, { material: Material; site: string }>()
  for (const m of book.history) for (const leg of m.legs) {
    if (leg.after) lots.set(leg.subject, leg.after)
    else lots.delete(leg.subject)
  }
  return book.world.assets.flatMap(asset => {
    const right = rightsOf(book.world.assets, asset.subject, actor)
    const lot = lots.get(asset.subject)
    if (!right.owner || !right.holder || !right.dispose || asset.title.kind !== 'sole' ||
      asset.state !== 'stock' || lot?.site !== '随身') return []
    const { name, nature, unit } = lot.material
    const stone = name === money.name && nature === money.nature && unit === 'piece'
      && asset.subject.startsWith('batch:')
    return [{ subject: asset.subject, n: BigInt(available(asset).value), stone, nature }]
  })
}

export function wallet(book: Book, actor: PersonId) {
  const total = privateLots(book, actor).reduce((sum, lot) => sum + (lot.stone ? lot.n : 0n), 0n)
  if (total > BigInt(Number.MAX_SAFE_INTEGER)) throw Error('钱袋超出本域演算范围')
  return Number(total)
}

// Every split has its own G04 trace. A transfer never creates a second core,
// and a former owner cannot volunteer stock currently loaned or promised away.
export function handover(before: Book, from: PersonId, to: PersonId, selected: ItemId | null,
  carryStones: number, ascending: boolean) {
  if (to === from || to === steward || before.world.assets.some(a => a.holder === to ||
    rightsOf(before.world.assets, a.subject, to).owner)) throw Error('新身已有他账')
  let book = before, remaining = BigInt(carryStones)
  const carried: Subject[] = [], retained: Subject[] = []
  for (const { subject, n, stone, nature } of privateLots(before, from)) {
    const auto = ascending && ['星核', '奇珍', '火种'].includes(nature)
    const take = subject === selected || auto ? n : stone && remaining > 0n ? (remaining < n ? remaining : n) : 0n
    if (take > 0n) {
      book = write(book, from, subject, take, { kind: 'gift', to, site: '随身' },
        ascending ? '随身登临' : '因果镜实带')
      if (stone) remaining -= take
      carried.push(book.history.at(-1)!.legs.at(-1)!.subject)
    }
    if (take < n) {
      book = write(book, from, subject, n - take, { kind: 'gift', to: steward, site: '留世' }, '按约原地留业')
      retained.push(subject)
    }
  }
  if (remaining !== 0n || (selected !== null && !carried.includes(selected))) throw Error('实带未交足')
  if (selected && !ascending) {
    book = write(book, to, selected, 1n, { kind: 'reserve', use: 'consume', demand: '主传封护-' + to },
      '未复境不许流通')
  }
  if (ascending) {
    book = receive(book, to, `batch:太初-${to}`, 30000, money, '登临钱袋-' + to)
  }
  return { book, carried, retained }
}
