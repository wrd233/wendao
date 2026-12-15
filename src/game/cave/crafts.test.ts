import { expect, it } from 'vitest'
import { ms } from '../contracts'
import {
  forge, forgeQuote, handSeal, inscription, recordWork, releaseSeal, sealSpell,
  type Core, type ForgePlan, type WorkBranch,
} from './index'

const core: Core = { id: 'item:昨夜', stars: 1, temper: 0, writing: '不忘来路' }
const materials = { 石: 1000, 矿: 30, 枝: 5, 寒铁: 2 }
const plan: ForgePlan = {
  frame: '精炼', tool: '兵形', earthFire: 2, trait: '冷持', material: '寒铁',
  condition: '遇水', redirect: '折返',
}

it('L2 两股地火实锻，过载只给试影；重炼同核但不继承材性', () => {
  expect(forgeQuote({ ...plan, earthFire: 1 })).toMatchObject({ trait: null, load: 4, lostCold: true })
  const full = forge(plan, materials, core)
  expect(full).toMatchObject({ item: { capacity: 6, trait: '冷持' }, stock: { 寒铁: 0, 矿: 26, 枝: 4, 石: 922 }, workSeconds: 420 })
  expect(() => forge(plan, full.stock, core)).toThrow('寒铁')
  const overloaded = { ...plan, intention: '护苔' }
  expect(forgeQuote(overloaded)).toMatchObject({ load: 8, previewOnly: true })
  expect(() => forge(overloaded, materials, core)).toThrow('超承')
  expect(forgeQuote({ ...overloaded, frame: '古法' })).toMatchObject({ capacity: 8, load: 8, previewOnly: false })
  const remake = forge({ frame: '凡胚', tool: '药锄', earthFire: 0 }, full.stock, full.item)
  expect(remake).toMatchObject({ item: { core, trait: null }, stock: { 石: 844, 矿: 24, 枝: 3 }, workSeconds: 420 })
})

it('九雷实付到失败为止，余识解锁；同炉旧铭未决不替换', () => {
  const blank = forge({ frame: '凡胚', tool: '炉', earthFire: 0 }, materials, core).item
  const wallet = { realm: 7, stones: 800, focus: 2000, sand: 30 }
  const fail = inscription(blank, '清霆', [1, 6, 7], wallet)
  expect(fail).toMatchObject({ resistance: 9, passed: 4, spent: 28, unlocked: 56, mayReplace: false,
    wallet: { stones: 620, focus: 1972, sand: 20 } })
  expect(inscription(blank, '清霆', [5, 6, 7, 8, 9], wallet).mayReplace).toBe(true)
  const strong = { ...blank, core: { ...core, stars: 5, temper: 10 } }
  expect(inscription(strong, '清霆', [], wallet).passed).toBe(9)
  expect(inscription(strong, '业火', [6, 7, 8, 9], wallet)).toMatchObject({ passed: 9, resistance: 18 })
})

const spell = {
  id: 'item:寒潭常符', maker: 'person:丹师', type: '常符', qualified: true, nested: false,
  power: 850, effect: 3000, castFocus: 20,
} as const
const paper = { paper: 2, sand: 2, lotus: 1, focus: 500 }
const request = { at: ms(17n), battle: '寒潭', channel: 280, ground: false, freeStreams: 1, triggered: true }

it('L3 施法资格与实料，1A/3A，转赠后 3F 释放且同战不得再用', () => {
  const common = sealSpell({ seals: [] }, spell, paper)
  expect(common).toMatchObject({ seal: { sealed: 850 }, materials: { paper: 1, sand: 1, lotus: 1, focus: 420 }, workSeconds: 60 })
  const id = 'item:重符'
  const heavy = sealSpell(common.book, { ...spell, type: '重符', id }, common.materials)
  expect(heavy).toMatchObject({ seal: { sealed: 2550 }, materials: { lotus: 0, focus: 160 }, workSeconds: 180 })
  const recipient = 'person:弟子'
  const book = handSeal(heavy.book, id, spell.maker, recipient)
  expect(releaseSeal(book, id, recipient, { ...request, triggered: false }).book).toEqual(book)
  const fired = releaseSeal(book, id, recipient, request)
  expect(fired.landed).toBe(840)
  expect(() => releaseSeal(fired.book, id, recipient, { ...request, battle: '寒潭再战' })).toThrow('已耗')
  expect(() => releaseSeal(fired.book, spell.id, spell.maker, request)).toThrow('每战')
  const missed = releaseSeal(book, id, recipient, { ...request, ground: true, missed: true })
  expect(missed).toMatchObject({ landed: 0, released: 1120, freeStreams: 0 })
  expect(missed.book.seals[1].fired).toMatchObject({ at: ms(17n), battle: '寒潭', missed: true })
  expect(() => releaseSeal(book, id, recipient, { ...request, ground: true, freeStreams: 0 })).toThrow('独占')
  expect(() => sealSpell({ seals: [] }, { ...spell, qualified: false }, paper)).toThrow('本人会使')
  expect(() => sealSpell({ seals: [] }, { ...spell, nested: true }, paper)).toThrow('套符')
  expect(() => sealSpell({ seals: [] }, spell, { ...paper, focus: 79 })).toThrow('余量')
})

it('L4 代际署名与试者分列，旧作不可改写', () => {
  const root: Omit<WorkBranch, 'root'> = { id: '初', parent: null, author: 'person:师父', change: '顺火',
    reason: '护补重合', invalidWhen: '炉冷一档', testedBy: ['person:病家'] }
  const tree = recordWork([], root)
  const next = recordWork(tree, { ...root, id: '再', parent: '初', author: 'person:弟子', change: '加引', invalidWhen: '炉冷二档' })
  expect(next.map(w => [w.root, w.author, w.change])).toEqual([['初', 'person:师父', '顺火'], ['初', 'person:弟子', '加引']])
  expect(tree).toHaveLength(1)
  expect(() => recordWork(tree, { ...root, parent: '缺', id: '别' })).toThrow('父本')
  expect(() => recordWork(tree, { ...root, invalidWhen: '', id: '另' })).toThrow('失效条件')
})
