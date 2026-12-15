import { describe, expect, it } from 'vitest'
import { auditHistory, inspect, propose, reconcile } from '../assets'
import { decodeWorld, encodeWorld, ms, pieces, sequence } from '../contracts'
import {
  attemptGate, grantRelic, growthView, newGateBook, newGrowth, openMeridian, recordGateProof,
  originView, setBodyExtension, SMALL_CIRCUIT, spendOrigin, train, type Growth,
} from '../cultivation'
import {
  advanceRebirth, cancelRebirth, chooseRebirthFate, confirmRebirth, eligibility, emptyFruitLedger, fruitReward,
  inspectHeirloom, newRebirth, previewRebirth, rerollRebirthFate, specifyRebirthFate, stoneLimit,
  type FruitFacts, type Rebirth,
} from './index'

const sword = 'item:候潮'
const friend = 'person:清玄'

function yuanYing(stones = 900) {
  const start = grantRelic(newGrowth({ stones }), sword)
  const ready = SMALL_CIRCUIT.reduce(openMeridian, train(start, 146_667))
  const base = attemptGate(train(ready, 800_000), newGateBook(), {})
  const golden = attemptGate(train(base.growth, 59_040_000), base.gates, { mirror: '中留', aspect: '守一' })
  const peak = attemptGate(train(golden.growth, 79_200_000), golden.gates, { mirror: '分用' })
  if (!peak.success || peak.growth.r !== 5) throw Error('首世未至元婴')
  return newRebirth(peak.growth, peak.gates)
}

function offer(g: Growth, kind: 'gift' | 'loan') {
  const { world } = g.book
  const response = propose(g.book, {
    world: world.world, rules: world.cursor.rules, actor: g.actor, operation: 'op:旧身交剑',
    seen: world.version, authority: { kind: 'direct', basis: '本人' },
    position: { at: ms(BigInt(g.elapsedMs)), stage: 3, sequence: sequence(1n), event: 'event:旧身交剑' },
    subject: sword, quantity: pieces(1n), reason: '清玄试剑', action: { kind, to: friend, site: '渡口' },
  }, { permitted: true })
  if (response.kind !== 'proposed') throw Error('交剑未遂')
  return { ...g, book: response.preview }
}

describe('E1 · 四页都是只读的，只有本人落笔能增世', () => {
  it.each([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])('r%i 资格边界', r => {
    const state = newRebirth({ ...newGrowth(), r }, newGateBook())
    expect(eligibility(state).eligible).toBe(r >= 5 && r <= 10)
    expect(previewRebirth(state).canConfirm).toBe(r >= 5 && r <= 10)
  })

  it('在镜中可先查看雷、祭、战和待本人安排的承诺，不能代签放弃', () => {
    const busy: Rebirth = { ...yuanYing(), current: {
      busy: ['雷劫', '大祭', '战局'], unresolvedPromises: ['守渡'], notes: ['清玄赠鞘'],
    } }
    const view = previewRebirth(busy)
    expect(eligibility(busy).visible).toBe(true)
    expect(view.blockers).toHaveLength(4)
    expect(view.pages[0].lines).toContain('清玄赠鞘')
    expect(() => confirmRebirth(busy, view)).toThrow(/守渡/)
  })

  it('反复换行囊、合镜、序列化均不预扣或提前抽签；过时的重点落点挡回', () => {
    const original = yuanYing()
    const bytes = JSON.stringify(original)
    const view = previewRebirth(original, { carryItem: sword })
    expect(view.pages.map(p => p.title)).toEqual(['镜中此身', '继续或重来', '置行囊，留身后', '最后一页'])
    expect(view.gain).toBe(28)
    expect(view.maxStones).toBe(533)
    expect(view).not.toHaveProperty('seats')
    expect(previewRebirth(original, { carryStones: 300 }).gain).toBe(28)
    expect(cancelRebirth(original)).toBe(original)
    expect(previewRebirth(JSON.parse(bytes), { carryItem: sword })).toEqual(view)
    expect(original.fate).toBeNull()
    expect(original.fruit).toBe(0)
    expect(JSON.stringify(original)).toBe(bytes)
    const transferred = { ...original, growth: offer(original.growth, 'gift') }
    expect(() => confirmRebirth(transferred, view)).toThrow(/实物/)
    expect(() => confirmRebirth({ ...original, growth: { ...original.growth, s: 1 } }, view)).toThrow(/重读/)
    expect(() => confirmRebirth(original, { ...view, gain: 900 })).toThrow(/重读/)
    expect(() => confirmRebirth(original, { ...view, plan: { carryStones: 300 } })).toThrow(/重读/)
  })

  it('一笔落下前世结句、道果、原三席和初刻，重复提交不能再领', () => {
    const state = yuanYing()
    const view = previewRebirth(state, { startEarly: true })
    const reborn = confirmRebirth(state, view)
    expect(reborn).toMatchObject({
      life: 2, fruit: 28, irreversible: true, road: { status: 'running', elapsedMs: 0 },
      growth: { r: 0, s: 0, mind: 10, qi: 20, fate: null },
    })
    expect(reborn.archive).toHaveLength(1)
    expect(reborn.archive[0]).toMatchObject({ atMs: state.growth.elapsedMs, gain: 28, irreversible: true })
    expect(reborn.fate?.seats.map(s => s.kind)).toEqual(['余韵', '天生', '宿缘'])
    expect(reborn.gates.learned).toContain('守一')
    expect(reborn.gates.aspect).toBeNull()
    const current = JSON.parse(JSON.stringify(reborn))
    expect(current).toStrictEqual(reborn)
    expect(confirmRebirth(state, view)).toStrictEqual(reborn)
    expect(() => confirmRebirth(current, view)).toThrow()
    expect(state.archive).toHaveLength(0)
    expect(state.growth.r).toBe(5)
  })

  it('当世实证及未了之缘只在落笔后影响抽取，已选天命不传给又一世', () => {
    const first = yuanYing()
    const state: Rebirth = { ...first, current: {
      evidence: [{ fate: '天生剑胎', problem: '回锋' }],
      bonds: [{ fate: '万象老祖', relation: '清玄', unresolved: true, reachable: true }],
    } }
    const second = confirmRebirth(state, previewRebirth(state, { startEarly: true }))
    expect(second.fate?.seats[0].fate).toBe('天生剑胎')
    expect(second.fate?.seats.some(s => s.fate === '万象老祖')).toBe(true)
    const retoss = rerollRebirthFate(second, 0)
    expect(retoss.fruit).toBe(23)
    expect(retoss.fate?.fruit).toBe(retoss.fruit)
    const returned = advanceRebirth(retoss, 6_017_240)
    expect(returned.gates.aspect).toBe('守一')
    expect(eligibility(returned).blockers).toContain('此身天命尚未择定')
    const selected = chooseRebirthFate(returned, '天生剑胎')
    expect(selected.growth.fate).toBe('天生剑胎')
    expect(() => chooseRebirthFate(selected, '天生剑胎')).toThrow()
    const third = confirmRebirth(selected, previewRebirth(selected))
    expect(third).toMatchObject({ life: 3, fruit: 23, growth: { fate: null }, fate: { chosen: null, rerolls: 0 } })
    expect(third.archive.map(x => x.gain)).toEqual([28, 0])
    expect(third.fate?.seen).toEqual(expect.arrayContaining([...selected.fate!.seen]))
    expect(third.fate?.evidence).toEqual([])
  })

  it('普通镜案不充当实证；真实 GateProof 进入当世结算，不能重复发放', () => {
    const state = yuanYing()
    const first = recordGateProof(state.growth, state.gates, {
      actor: state.growth.actor, event: 'event:河湾', mode: '实事', kind: '合流', before: [3, 1, 4], after: [2, 2, 4],
    })
    const gates = recordGateProof(state.growth, first, {
      actor: state.growth.actor, event: 'event:渡口', mode: '实事', kind: '分念', give: [[4, 0], [0, 3], [0, 1]],
    })
    const signed: Rebirth = { ...state, gates, current: { claims: { depth: 2 } } }
    const view = previewRebirth(signed)
    expect(view.gain).toBe(38)
    expect(() => confirmRebirth(signed, previewRebirth(state))).toThrow(/重读/)
    expect(confirmRebirth(signed, view).paid.proofs).toHaveLength(2)
  })

  it('D4 真灵只续未复亏损及不足两小时的实修，不继身体上限、旧伤或熟路虚功', () => {
    const first = yuanYing()
    const spent = spendOrigin(setBodyExtension(first.growth, 20), {
      kind: '借脉', channel: '温剑', event: 'event:临转借脉', understood: true, optional: true, blocked: true,
    })
    const old = { ...first, growth: train(spent, 1_200_000) }
    expect(old.growth.origin.wounds).toHaveLength(1)
    const plan = previewRebirth(old, { startEarly: true })
    expect(plan.pages[3].lines.join('')).toContain('新身本源 80')
    expect(() => confirmRebirth(old, previewRebirth(first, { startEarly: true }))).toThrow(/重读/)
    const next = confirmRebirth(old, plan)
    expect(next.growth.origin).toMatchObject({ debt: 20, work: 4_800_000, wounds: [], extension: 0 })
    expect(originView(next.growth)).toMatchObject({ age: 18, available: 80 })
    const before = advanceRebirth(next, 5_999_999)
    expect(originView(before.growth).available).toBe(80)
    const recovered = advanceRebirth(before, 1)
    expect(originView(recovered.growth).available).toBe(81)
    expect(advanceRebirth(recovered, 17_240).road?.recoveredAtMs).toBe(6_017_240)
    expect(next.fruit).toBe(28)
  })
})

describe('E3 · 同一份 G04 证据，三种去处', () => {
  it.each([[0, 0], [900, 533], [7200, 2400], [72_000, 4363], [720_000, 4752]])('私财 %i → 携带上限 %i',
    (stones, limit) => expect(stoneLimit(stones)).toBe(limit))

  it('大数不经过浮点，负数与已丢精度的数字不能入账', () => {
    expect(stoneLimit(10n ** 36n)).toBe(4799)
    expect(() => stoneLimit(-1)).toThrow()
    expect(() => stoneLimit(Number.MAX_SAFE_INTEGER + 1)).toThrow()
  })

  it('携 300、赠候潮，余 600 留药庐，世界只创本世 75，旧剑只一柄', () => {
    const old = yuanYing()
    const preview = previewRebirth(old, { carryStones: 300, gift: { subject: sword, to: friend } })
    const next = confirmRebirth(old, preview)
    expect(next.archive[0].estate.moves.filter(m => m.stone).map(m => [m.to, m.quantity.value]))
      .toEqual([[next.growth.actor, '300'], ['person:药庐', '600']])
    const book = next.growth.book
    const world = decodeWorld(encodeWorld(book.world))
    expect(auditHistory(world, book.history).ok).toBe(true)
    expect(growthView(next.growth).stoneCount).toBe(375)
    expect(inspect(book, sword, friend)).toMatchObject({ owner: true, holder: true, use: true, dispose: true })
    expect(inspect(book, sword, old.growth.actor).dispose).toBe(false)
    expect(inspect(book, sword, next.growth.actor).dispose).toBe(false)
    expect(world.assets.filter(a => a.subject === sword)).toHaveLength(1)
    const ledger = reconcile(book, 'world', old.growth.book.world.version)
    if (!ledger.ok) throw Error(ledger.field)
    const currency = ledger.rows.find(row => row.material.name === '灵石')
    expect(currency?.opening.stock.value).toBe('900')
    expect(currency?.flows.created.value).toBe('75')
    expect(currency?.closing.stock.value).toBe('975')
    const estate = reconcile(book, { kind: 'sole', owner: 'person:药庐' })
    if (!estate.ok) throw Error(estate.field)
    expect(estate.rows.find(row => row.material.name === '灵石')?.closing.stock.value).toBe('600')
  })

  it('主传真身先封护，至真实元婴才放行，不可以同携、借持或旧影替代', () => {
    const old = yuanYing()
    const plan = { carryItem: sword, startEarly: true } as const
    const invalid = [
      previewRebirth(old, { ...plan, carryStones: 1 }),
      previewRebirth(old, { ...plan, gift: { subject: sword, to: friend } }),
      previewRebirth(old, { carryStones: 534 }),
      previewRebirth(old, { carryItem: 'item:图录' }),
      previewRebirth({ ...old, growth: offer(old.growth, 'loan') }, plan),
    ]
    expect(invalid.every(p => !p.canConfirm)).toBe(true)
    const next = confirmRebirth(old, previewRebirth(old, plan))
    expect(growthView(next.growth).stoneCount).toBe(75)
    const before = advanceRebirth(next, 6_017_239)
    expect(inspectHeirloom(before, sword)).toMatchObject({
      inPlaceTrial: true, sealUntilRank: 5, freeUse: false, dispose: false,
    })
    expect(inspect(before.growth.book, sword, next.growth.actor)).toMatchObject({ owner: true, dispose: false })
    const after = advanceRebirth(before, 1)
    expect(inspectHeirloom(after, sword)).toMatchObject({
      inPlaceTrial: false, sealUntilRank: null, freeUse: true, dispose: true,
    })
    expect(after.seal).toBeNull()
    expect(inspect(after.growth.book, sword, next.growth.actor).dispose).toBe(true)
    expect(after).toStrictEqual(advanceRebirth(next, 6_017_240))
  })

  it('旧约硬留和封库的整批钱既不折作在手私财也不强转，两笔均可回查', () => {
    const old = yuanYing()
    const g = old.growth
    const base = {
      world: g.book.world.world, rules: g.book.world.cursor.rules, actor: g.actor,
      authority: { kind: 'direct', basis: '本人已许' } as const,
    }
    const held = propose(g.book, {
      ...base, operation: 'op:旧约', seen: g.book.world.version,
      position: { at: ms(BigInt(g.elapsedMs)), stage: 3, sequence: sequence(1n), event: 'event:旧约' },
      subject: g.book.world.assets[0].subject, quantity: pieces(300n), reason: '留给供灯',
      action: { kind: 'reserve', demand: '供灯', use: 'consume' },
    }, { permitted: true })
    if (held.kind !== 'proposed') throw Error('旧约未立')
    const lot = {
      title: { kind: 'sole', owner: g.actor }, material: { name: '灵石', nature: '通货', unit: 'piece' }, site: '封库',
    } as const
    const stored = propose(held.preview, {
      ...base, operation: 'op:封库', seen: held.preview.world.version,
      position: { at: ms(BigInt(g.elapsedMs)), stage: 3, sequence: sequence(2n), event: 'event:封库' },
      subject: 'batch:封库', quantity: pieces(7200n), reason: '封库旧业',
      action: { kind: 'receive', ...lot, source: '封库旧业' },
    }, { permitted: true, source: { ...lot, id: '封库旧业', subject: 'batch:封库', quantity: pieces(7200n) } })
    if (stored.kind !== 'proposed') throw Error('封库未立')
    const original = { ...old, growth: { ...g, book: stored.preview } }
    const plan = previewRebirth(original, { carryStones: 300 })
    expect(plan.estate).toMatchObject({ privateStones: '600', maxStones: 369 })
    const result = confirmRebirth(original, plan)
    expect(growthView(result.growth).stoneCount).toBe(375)
    const book = result.growth.book
    expect(inspect(book, 'batch:封库', g.actor)).toMatchObject({ owner: true, free: pieces(7200n) })
    expect(inspect(book, g.book.world.assets[0].subject, g.actor)).toMatchObject({
      owner: true, reserved: pieces(300n), free: pieces(0n),
    })
    expect(reconcile(book).ok).toBe(true)
  })
})

describe('E4 · 只按事实差额给果', () => {
  it('首转 43，再转同境零，至炼虚只新增 28+3；每类反证只加一次', () => {
    const facts: FruitFacts = {
      proofs: [
        { problem: '合流', kind: '新证', event: 'event:甲' },
        { problem: '分念', kind: '新证', event: 'event:乙' },
      ],
      firsts: ['塔域:芦津', '塔域:芦津'], depth: 4,
    }
    const first = fruitReward(5, emptyFruitLedger(), facts)
    expect(first).toMatchObject({ rank: 28, proof: 8, first: 3, depth: 4, gain: 43 })
    expect(fruitReward(5, first.next, facts).gain).toBe(0)
    const high = fruitReward(8, first.next, { ...facts, depth: 7 })
    expect(high).toMatchObject({ rank: 28, depth: 3, gain: 31 })
    const inverse = fruitReward(8, high.next, { proofs: [
      { problem: '合流', kind: '反证', event: 'event:断水' },
      { problem: '合流', kind: '反证', event: 'event:再断' },
    ] })
    expect(inverse.gain).toBe(2)
    expect(() => fruitReward(8, high.next, { proofs: [
      { problem: '守渡', kind: '新证', event: 'event:甲' },
    ] })).toThrow()
    expect(() => fruitReward(8, high.next, { challenge: 2 })).toThrow()
    expect(fruitReward(8, high.next, { challenge: 1 }).gain).toBe(3)
  })

  it('历世只增阶位差额，无新增领零；可指定席外命格，不凭空增加实物', () => {
    let ledger = emptyFruitLedger()
    const gains = [5, 6, 7, 8, 9, 10, 10].map(r => {
      const reward = fruitReward(r, ledger)
      ledger = reward.next
      return reward.gain
    })
    expect(gains).toEqual([28, 11, 9, 8, 7, 7, 0])
    expect(gains.reduce((n, v) => n + v, 0)).toBe(70)
    const initial = yuanYing()
    const next = confirmRebirth(initial, previewRebirth(initial))
    const other = ['天生剑胎', '万毒圣体', '丹道宗师', '雷劫道体'] as const
    const name = other.find(n => !next.fate?.seats.some(s => s.fate === n))!
    const selected = specifyRebirthFate(next, name)
    expect(selected.fruit).toBe(13)
    expect(selected.growth.fate).toBe(name)
    expect(selected.growth.book).toEqual(next.growth.book)
  })
})
