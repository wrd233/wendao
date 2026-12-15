import { expect, it } from 'vitest'
import { auditHistory, inspect, propose, type Book, type Material, type Request } from '../assets'
import { decodeWorld, encodeWorld, ms, pieces, sequence, type BatchId } from '../contracts'
import { beginYard, build, dismantle, firingRecipe, type BuildMandate } from './index'

const actor = 'person:山中丹师'
const site = '山居'
const order: BuildMandate = { id: 'item:折扣坊', actor, site, at: ms(10n) }
const empty = (): Book => ({ world: beginYard().anchor, history: [] })

function stock(book: Book, subject: BatchId, name: string, count: bigint) {
  const material: Material = { name, nature: '常', unit: 'piece' }
  const lot = { subject, material, site, title: { kind: 'sole', owner: actor } as const, quantity: pieces(count) }
  const id = '来料' + subject
  const req: Request = {
    world: book.world.world, actor, seen: book.world.version, operation: `op:${id}`,
    position: { event: `event:${id}`, stage: 3, sequence: sequence(BigInt(book.world.version.value)), at: ms(1n) },
    action: { kind: 'receive', material, site, source: id, title: lot.title },
    reason: '有据实收', authority: { kind: 'direct', basis: '本人确认' },
    rules: book.world.cursor.rules, subject, quantity: lot.quantity,
  }
  const decision = propose(book, req, { permitted: true, source: { ...lot, id } })
  if (decision.kind !== 'proposed') throw Error('未验收入库')
  return decision.preview
}

it('G04 先实扣两批同料，按建筑唯一实付 150 合并向下整返 60；重建净耗 90', () => {
  const book = stock(stock(empty(), 'batch:甲', '灵石', 101n), 'batch:乙', '灵石', 199n)
  const charges = [{ source: 'batch:甲', count: 101 }, { source: 'batch:乙', count: 49 }] as const
  const done = build(book, order, [...charges], true)
  expect(inspect(done, 'batch:甲', actor).exists).toBe(false)
  expect(inspect(done, 'batch:乙', actor).free).toEqual(pieces(150n))
  const takeDown = { ...order, at: ms(11n) }
  const saved = { world: decodeWorld(encodeWorld(done.world)), history: JSON.parse(JSON.stringify(done.history)) }
  const { preview, returns } = dismantle(saved, takeDown, true)
  expect(returns).toMatchObject([{ paid: 150, refunded: 60 }])
  expect(inspect(preview, order.id, actor).exists).toBe(false)
  expect(() => dismantle(preview, takeDown, true)).toThrow('已拆')
  expect(() => build(preview, order, [], true)).toThrow()
  const rebuilt = build(preview, { ...order, at: ms(12n), id: 'item:新坊' }, [{ source: 'batch:乙', count: 150 }], true)
  const final = rebuilt.world.assets.filter(a => a.subject.startsWith('batch:')).reduce((n, a) => n + Number(a.quantity.value), 0)
  expect(final).toBe(60)
  expect(150 - final).toBe(90)
  expect(auditHistory(rebuilt.world, rebuilt.history).ok).toBe(true)
})

it('零实付不返、权限与不足材料原子拒绝，不可复用注销号', () => {
  const gift = build(empty(), order, [], true)
  const result = dismantle(gift, order, true)
  expect(result.returns).toEqual([])
  expect(result.preview.world.assets).toHaveLength(0)
  expect(() => build(result.preview, order, [], true)).toThrow('identity-already-issued')
  expect(() => dismantle(gift, order, false)).toThrow('forbidden')
  const original = stock(empty(), 'batch:少', '灵石', 149n)
  expect(() => build(original, order, [{ source: 'batch:少', count: 150 }], true)).toThrow()
  expect(inspect(original, 'batch:少', actor).free).toEqual(pieces(149n))
})

it('G04 炉方仅消费在地可处分实草，压火定品，预留和异地不得误用', () => {
  const subject = 'batch:青'
  const book = stock(empty(), subject, '青灵草', 2n)
  const plan = { fire: '武', press: 80, known: true } as const
  const recipe = firingRecipe(book, subject, actor, site, plan)
  expect(recipe.input.quantity).toEqual(pieces(2n))
  expect(recipe.output.material).toMatchObject({ name: '聚气丹', nature: '仙' })
  expect(firingRecipe(book, subject, actor, site, { fire: '魔' }).output.material.name).toBe('焦丹')
  expect(() => firingRecipe(book, subject, actor, site, { ...plan, strange: '紫霄' })).toThrow('不足')
  expect(() => firingRecipe(book, subject, actor, '异地', plan)).toThrow('不足')
  expect(() => firingRecipe(book, subject, 'person:访客', site, plan)).toThrow('不足')
  const reserved = propose(book, {
    ...book.history[0].request, operation: 'op:预留', seen: book.world.version,
    position: { event: 'event:预留', at: ms(2n), stage: 3, sequence: sequence(0n) },
    quantity: pieces(1n), action: { kind: 'reserve', demand: '别人之约', use: 'ship' },
  }, { permitted: true })
  if (reserved.kind !== 'proposed') throw Error('未预留')
  expect(() => firingRecipe(reserved.preview, subject, actor, site, plan)).toThrow('不足')
})
