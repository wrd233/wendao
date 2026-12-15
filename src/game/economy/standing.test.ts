import { describe, expect, it } from 'vitest'
import { propose, type Action, type Book, type SaleScope } from '../assets'
import { draw, ms, pieces, readWorld, sequence, version } from '../contracts'
import { assessOrder, standingSale, type StandingSale } from './index'

const scope: SaleScope = { owner: 'person:山主', site: '南岸', root: 'batch:一田',
  material: { name: '青灵草', nature: '普通', unit: 'piece' } }
const world = readWorld({ world: 'world:长期令', schema: 1, version: version(0n), receipts: [], assets: [],
  cursor: { rules: 'rule:长期令', completed: null, carries: [], random: { seed: '1', streams: [
    { lineage: scope.root, purpose: '本案不抽取', triggered: draw(0n) },
  ] } } })

function apply(book: Book, action: Action, count: bigint | null) {
  const n = BigInt(book.world.version.value) + 1n
  const quantity = count === null ? null : pieces(count)
  const result = propose(book, {
    action, world: world.world, seen: book.world.version, actor: scope.owner,
    operation: `op:${n}`, subject: scope.root, quantity, reason: '首炉备料', rules: world.cursor.rules,
    position: { event: `event:${n}`, at: ms(n), sequence: sequence(0n), stage: 3 },
    authority: { kind: 'direct', basis: '本人已确认' },
  }, action.kind === 'receive' && quantity ? { permitted: true, source: {
    id: action.source, subject: scope.root, quantity, material: scope.material, site: scope.site, title: action.title,
  } } : { permitted: true })
  if (result.kind !== 'proposed') throw Error(result.kind === 'rejected' ? result.reason : 'unexpected replay')
  return result.preview
}

const plan: StandingSale = {
  now: ms(1000n), fullHours: 24, category: { mode: '只卖余' },
  starts: Array.from({ length: 13 }, (_, i) => ({
    demand: '炉' + i, quantity: pieces(20n), at: ms(1000n + BigInt(i) * 3600000n),
  })),
}

describe('M3 · 长期令与 C2 共用真实 G04 备料', () => {
  it('默认十二小时含首炉，不再为同一预留扣第二份；首炉投料后也不双扣', () => {
    const stock = apply({ world, history: [] }, {
      kind: 'receive', source: '草收', material: scope.material, site: scope.site, title: { kind: 'sole', owner: scope.owner },
    }, 300n)
    expect(standingSale(stock, scope, plan).sellable).toEqual(pieces(0n))
    const permitted = apply(stock, { kind: 'consign', floor: pieces(10n) }, null)
    const first = apply(permitted, { kind: 'reserve', demand: '炉0', use: 'feed' }, 20n)
    expect(standingSale(first, scope, plan)).toMatchObject({ stock: pieces(300n), protected: pieces(240n),
      hard: pieces(20n), windowOnly: pieces(220n), sellable: pieces(50n) })
    const started = apply(first, {
      kind: 'feed', demand: '炉0', lock: 'op:3', site: '南岸',
      recipe: { id: '约方', input: { material: scope.material, quantity: pieces(20n) },
        output: { material: { name: '青丹', nature: '普通', unit: 'piece' }, quantity: pieces(1n) } },
      split: { subject: 'batch:已入炉', position: { at: ms(4n), sequence: sequence(1n), event: 'event:子批', stage: 3 } },
    }, 20n)
    expect(standingSale(started, scope, plan)).toMatchObject({
      stock: pieces(280n), protected: pieces(220n), sellable: pieces(50n),
    })
    expect(standingSale(first, scope, { ...plan, hours: 0 }).sellable).toEqual(pieces(270n))
    expect(standingSale(first, scope, { ...plan, override: { mode: '不卖' } }).sellable).toEqual(pieces(0n))
    expect(standingSale(first, scope, { ...plan, category: { mode: '定量', limit: pieces(8n) } }).sellable)
      .toEqual(pieces(8n))
    const partial = { mode: '定量', limit: pieces(8n), sold: pieces(6n) } as const
    expect(standingSale(first, scope, { ...plan, category: partial }).sellable).toEqual(pieces(2n))
    expect(() => standingSale(first, scope, { ...plan, hours: 25 })).toThrow('full-rate')
  })

  it('停新单不停自用炉或旧约；未收款不作保证，本轮不得卖了再买', () => {
    const input = { cash: 2000, income: 1100, purchases: 950, wages: 200 }
    expect(assessOrder(input)).toMatchObject({ net: -50, allowNew: false,
      reason: '预亏保护', keepPromises: true, keepOwnFurnace: true })
    expect(assessOrder({ ...input, allowedLoss: 50 }).allowNew).toBe(true)
    expect(assessOrder({ ...input, income: null }).reason).toBe('收入未定')
    expect(assessOrder({ ...input, income: 3000, cashFloor: 800, locked: 60 }).reason).toBe('余额底线')
    expect(assessOrder({ ...input, income: 1200, commission: 34, freight: 6, fuel: 10 }))
      .toMatchObject({ allowNew: true, net: 0, costs: 1200 })
  })

  it('采购限价、数量、实际合计各自约束', () => {
    const item = { good: '草', quantity: 10, price: 3, maxPrice: 3, maxQuantity: 10 }
    const base = { cash: 40, income: 50, purchases: 30 }
    expect(assessOrder({ ...base, lines: [item] }).allowNew).toBe(true)
    expect(assessOrder({ ...base, lines: [{ ...item, maxPrice: 2 }] }).reason).toBe('超出采购授权')
    expect(assessOrder({ ...base, lines: [{ ...item, maxQuantity: 9 }] }).reason).toBe('超出采购授权')
    const split = { ...item, quantity: 5, maxQuantity: 9 }
    expect(assessOrder({ ...base, lines: [split, split] }).reason).toBe('超出采购授权')
    expect(() => assessOrder({ ...base, purchases: 10, lines: [item] })).toThrow('total')
  })
})
