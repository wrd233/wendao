import { describe, expect, it } from 'vitest'
import { inscription, type ToolPiece } from '../cave'
import { REPRESENTATIVES, slotOpen } from '../treasures'
import {
  AFFIXES, BOOKS, BOOK_COMBOS, GEAR_SETS, RELIC_TRAITS, RELIC_TYPES, THUNDER_INSCRIPTIONS,
  affixEffect, assertCraftUse, bookLoadout, combineInscriptions, decideFinish, inscribe, inscriptionEffect,
  orderAffixes, pillIntent, previewThunder, resolveGearSets, thunderResistance, wash, washGrade, washQuote, workOnAffixes,
  type CraftAuthority, type CraftUse, type CustomPattern, type ThunderTier, type Workshop, type WornType,
} from './index'

const positions = ['兵器', '护甲', '法器', '佩饰'] as const
const main = { actor: '沈砚', realm: 7, swordRank: 1, soulLockedId: '候潮' }
const wild = { name: '万象', tier: '清霆' } as const
function outfit(n: number): WornType[] {
  return GEAR_SETS[n].pieces.map((type, i) => ({ id: '真品' + i, type, slot: positions[i], stage: '真身' }))
}
const old: Workshop = {
  item: { id: '候潮', owner: '沈砚', capacity: 4, trueStars: 1, trueTemper: 0, mark: { name: '回元', tier: '清霆' },
    pending: null, passedNine: true, revision: 7, pair: [{ name: '归元', grade: '玄' }, { name: '行云', grade: '灵' }] },
  stock: { stones: 1000, focus: 2000, sand: 30, residue: 1, washStones: 20 },
}

describe('H1 · 原件、有效件、借位与附性分账', () => {
  it('54 型、16 附性与 G12 五个代表实物同号同形，空白不是赠物', () => {
    expect(new Set(RELIC_TYPES.map(r => r.id)).size).toBe(54)
    expect(['兵', '器', '衣', '饰'].map(slot => RELIC_TYPES.filter(r => r.slot === slot).length)).toEqual([19, 13, 11, 11])
    expect(Object.keys(RELIC_TRAITS)).toHaveLength(16)
    expect(RELIC_TYPES.filter(r => !r.previousName).map(r => r.name)).toEqual(['引雷珠', '翠雾葫', '缺月规', '临川折扇', '凝霜'])
    for (const r of REPRESENTATIVES) {
      expect(RELIC_TYPES.find(t => t.id === r.type)).toMatchObject({ name: r.name, slot: '兵', form: r.form })
    }
    expect(Object.isFrozen(RELIC_TYPES[0]) && Object.isFrozen(GEAR_SETS[0].pieces)).toBe(true)
    expect(resolveGearSets([], { realm: 6 }).actualTypes).toEqual([])
  })

  it('九套每套遍历全部十六种佩戴子集，二件和四件只计不同型', () => {
    expect(GEAR_SETS).toHaveLength(9)
    for (const [n, set] of GEAR_SETS.entries()) {
      const pieces = outfit(n)
      for (let mask = 0; mask < 16; mask++) {
        const worn = pieces.filter((_, i) => mask & (1 << i))
        const found = resolveGearSets(worn, { realm: 6 }).sets
        if (!mask) { expect(found).toHaveLength(0); continue }
        expect(found).toHaveLength(1)
        expect(found[0]).toMatchObject({ id: set.id, two: worn.length >= 2, four: worn.length === 4 })
        expect(found[0].twoHooks.length > 0).toBe(worn.length >= 2)
        expect(found[0].fourHooks.length > 0).toBe(worn.length === 4)
        expect(found[0].missing.length).toBe(4 - worn.length)
      }
    }
  })

  it('G12 开位与第五位同检；一件、同型、冲突、未开原位均拒绝', () => {
    const [sword, coat, device, charm] = outfit(0)
    const check = (items: WornType[]) => resolveGearSets(items, { realm: 6 })
    expect(() => check([sword, { ...device, id: sword.id }])).toThrow(/同一实物/)
    expect(() => check([sword, { ...sword, id: '别剑', slot: '本命' }])).toThrow(/同型/)
    expect(() => check([sword, { ...device, slot: '兵器' }])).toThrow(/部位/)
    expect(() => resolveGearSets([{ ...charm, slot: '本命' }], { realm: 4, legacySlot: true })).toThrow(/未开/)
    for (let realm = 0; realm <= 11; realm++) {
      for (const q of [{ realm }, { realm, loneSword: true }, { realm, legacySlot: true },
        { realm, ancientOrSwordFour: true, twoNatures: true }]) {
        for (const item of [sword, coat, device, charm, { ...sword, slot: '本命' as const }]) {
          const run = () => resolveGearSets([item], q)
          if (slotOpen(q, item.slot)) expect(run).not.toThrow()
          else expect(run).toThrow(/未开/)
        }
      }
    }
  })

  it('孤剑和万象只借一次；第四件未佩，去回多透但无极闪赤履', () => {
    const three = outfit(0).slice(0, 3)
    const result = resolveGearSets([...three, { ...outfit(4)[3], mark: wild }], { realm: 6 })
    expect(result.sets[0]).toMatchObject({ two: true, four: true, via: '万象', realCount: 3,
      missing: ['relic_qingming_mark'], fourHooks: [{ duration: 8, extraTargets: 1, fourthPercent: 55 }] })
    expect(result.traits).toEqual(['复斩', '斩余'])
    expect(result.actualTypes).not.toContain('relic_qingming_mark')
    const both = [{ ...three[0], mark: wild }, three[1]]
    expect(resolveGearSets(both, { realm: 4, loneSword: true }).sets[0]).toMatchObject({ two: true, four: false })
    expect(resolveGearSets(three, { realm: 4, loneSword: true }).sets[0].via).toBe('孤剑')
    expect(resolveGearSets(three, { realm: 5, loneSword: true }).sets[0].four).toBe(false)
  })

  it('r3 早研须两种出与两种接，重复证据无效', () => {
    const three = outfit(0).slice(0, 3)
    const q = { realm: 3, loneSword: true }
    const study = { rank: 2, starts: ['去', '劈'], catches: ['回', '挡'] }
    expect(resolveGearSets(three, q).sets[0].two).toBe(false)
    expect(resolveGearSets(three, { ...q, swordStudy: study }).sets[0].four).toBe(true)
    expect(resolveGearSets(three, { ...q, swordStudy: { ...study, catches: ['回', '回'] } }).sets[0].four).toBe(false)
  })

  it('灵醒可入普通套、残影与凝形不计，三件例外与万象铭一律查真身', () => {
    const [a, b, c, d] = outfit(0)
    const q = { realm: 6 }
    const spirit = { ...a, stage: '灵醒' as const, mark: wild }
    expect(resolveGearSets([spirit, b, c, d], q).sets[0]).toMatchObject({ realCount: 3, four: true, via: '四件' })
    expect(resolveGearSets([spirit, b, { ...c, mark: wild }], q).sets[0].four).toBe(false)
    expect(resolveGearSets([spirit, b, c], q).inscriptions.wildcard).toBe(false)
    expect(resolveGearSets([{ ...a, stage: '残影' }, { ...b, stage: '凝形' }, c], q).sets[0].pieces).toEqual([c.type])
  })

  it('丹火保药只在实耗判一次，保住仍记药效，预览取消试影不挪消耗序', () => {
    const actual = resolveGearSets(outfit(5), { realm: 6 })
    const used = { target: '玄冥妖尊', batch: '玉露:1', ordinal: 6, event: '实耗', reservation: '药锁' } as const
    expect(pillIntent(actual, used)).toMatchObject({ action: '释放', used: true, nextOrdinal: 7, roll: 32 })
    expect(pillIntent(actual, { ...used, reservation: '另一场锁' })).toMatchObject({ action: '释放', roll: 32 })
    expect(pillIntent(actual, { ...used, ordinal: 5 })).toMatchObject({ action: '耗用', nextOrdinal: 6, roll: 51 })
    expect(pillIntent(resolveGearSets([], { realm: 6 }), used).action).toBe('耗用')
    expect(() => pillIntent(actual, { ...used, reservation: null })).toThrow(/战丹锁/)
    for (const event of ['预览', '取消', '试影'] as const) {
      expect(pillIntent(actual, { ...used, event, reservation: null })).toEqual({ action: '不入账', used: false, nextOrdinal: 6 })
    }
  })

  it('同附性只取一处，替代型套效不开缺失的原触发', () => {
    expect(resolveGearSets([outfit(4)[0], outfit(3)[1]], { realm: 6 }).traits).toEqual(['金声'])
    const puppet = outfit(7)
    expect(resolveGearSets(puppet, { realm: 6 })).toMatchObject({ traits: ['复斩', '饮气'], replaced: ['护偶'] })
    const missing = resolveGearSets([...puppet.slice(0, 3), { ...outfit(0)[3], mark: wild }], { realm: 6 })
    expect(missing.sets.find(x => x.id === 'shennian')).toMatchObject({ four: true, fourHooks: [] })
    const stars = outfit(8)
    const result = resolveGearSets([{ ...stars[0], mark: wild }, ...stars.slice(1, 3)], { realm: 7 })
    expect(result.sets[0].fourHooks.map(h => h.on)).toEqual(['斩余改量'])
    expect(result.replaced).toEqual(['斩余'])
  })
})

describe('H3 · 书、分支与合招', () => {
  it('十八部主运五重可选两支和登峰，副运不能窃用', () => {
    expect(BOOKS).toHaveLength(18)
    for (const b of BOOKS) {
      for (const branch of ['甲', '乙'] as const) {
        const selected = { id: b.id, level: 5, branch, peak: true }
        const result = bookLoadout(4, selected, [])
        expect(result.books[0]).toMatchObject({ opening: b.opening, branch: branch === '甲' ? b.alpha : b.beta, peak: b.peak })
        expect(() => bookLoadout(3, selected, [])).toThrow(/五重/)
      }
    }
    expect(() => bookLoadout(5, { id: BOOKS[0].id, level: 5 }, [{ id: BOOKS[1].id, level: 5, branch: '甲' }])).toThrow(/主运/)
  })

  it('十对前后式须都在场、有效三重、这一式真实接上，与所处席位无关', () => {
    expect(BOOK_COMBOS).toHaveLength(10)
    for (const c of BOOK_COMBOS) {
      const first = { id: c.lead, level: 3 }, second = { id: c.follow, level: 3 }
      const plan = { combo: c.id, linked: true }
      expect(bookLoadout(2, second, [first], plan).chosen).toBe(c)
      expect(() => bookLoadout(2, first, [{ ...second, level: 2 }], plan)).toThrow(/有效三重/)
      expect(() => bookLoadout(2, first, [second], { ...plan, linked: false })).toThrow(/真接/)
      expect(() => bookLoadout(2, first, [], plan)).toThrow(/合击/)
    }
  })

  it('额外第四部只给入门与合击资格，通底只取两强副', () => {
    const [a, b, c, d] = BOOKS.map(book => ({ id: book.id, level: 5 }))
    expect(bookLoadout(5, a, [{ ...b, level: 1 }, c, d], { extraSlot: true }).foundation)
      .toEqual({ attack: 10, classDamage: 20, magic: 10, body: 15 })
    expect(bookLoadout(5, { ...a, level: 1 }, [{ ...b, level: 3 }]).foundation)
      .toEqual({ attack: 2.4, classDamage: 4.8, magic: 2.4, body: 3.6 })
    expect(() => bookLoadout(5, a, [b, c, d])).toThrow(/超限/)
  })
})

describe('H2 · 洗练、待裁决与定作', () => {
  it('十二纹上限、三档与适用范围逐条核对', () => {
    const expected = [
      { 暴: 6 }, { 暴威: 14 }, { 贯甲: 12 }, { 移速: 8, 闪避减冷: 4 }, { 攻: 9 }, { 外供气: 3 },
      { 材料发现相对百分比: 7 }, { 异煞转化: 10 }, { 血: 16 }, { 减: 6 }, { 速: 6 }, { 类伤: 10 },
    ]
    expect(AFFIXES.map(x => x.points)).toEqual(expected)
    expect(affixEffect({ name: '赤锋', grade: '玄' }, { form: '御剑' }).applied).toEqual({ 暴威: 10.5 })
    expect(affixEffect({ name: '御风', grade: '灵' }, { form: '斩岳' }).applied).toEqual({ 移速: 4, 闪避减冷: 2 })
    const focused = { name: '专劲', grade: '天', form: '千蛊' } as const
    expect(affixEffect(focused, { form: '御剑' })).toMatchObject({ active: false, applied: {} })
    expect(affixEffect(focused, { form: '千蛊' }).applied).toEqual({ 类伤: 10 })
    for (const name of ['诛强', '纳灵', '藏煞', '聚福'] as const) {
      expect(affixEffect({ name, grade: '天' }, { form: '斩岳' }).active).toBe(false)
      expect(affixEffect({ name, grade: '天' },
        { form: '斩岳', opponent: '高手', externalSupply: true, hasRealToxin: true, ordinaryMaterial: true }).active).toBe(true)
    }
  })

  it.each([
    ['普通', [64, 30, 6], 0, 0], ['炼洗', [35, 45, 20], 2, 0], ['仙纹', [0, 55, 45], 4, 1],
  ] as const)('%s 百分位穷举；锁一只加石与识', (mode, counts, washStones, residue) => {
    const grades = Array.from({ length: 100 }, (_, i) => washGrade(mode, i))
    expect(['灵', '玄', '天'].map(g => grades.filter(v => v === g).length)).toEqual(counts)
    expect(washQuote(mode)).toEqual({ stones: 28, focus: 90, washStones, residue })
    expect(washQuote(mode, true)).toEqual({ stones: 41, focus: 131, washStones, residue })
    expect(() => washGrade(mode, 100)).toThrow()
  })

  it('锁一定纹原位、原品不动；确定种与所有 12×11 种顺序均能触达', () => {
    const observed = new Set<string>()
    for (let seed = 0; seed < 4096; seed++) {
      const pending = wash(old, main, { mode: '炼洗', seed, preferredForm: '引雷' }).item.pending
      if (pending?.kind !== '洗练') throw new Error('没有待定对照')
      const [first, second] = pending.pair
      if (first.name === second.name) throw new Error('重复同纹')
      for (const a of pending.pair) if (a.name === '专劲' && a.form !== '引雷') throw new Error('错形')
      observed.add(first.name + second.name)
    }
    expect(observed.size).toBe(132)
    for (const lock of [0, 1] as const) {
      const request = { mode: '仙纹', seed: 812, lock } as const
      const next = wash(old, main, request)
      expect(wash(old, main, request)).toEqual(next)
      expect(next.item.pending).toMatchObject({ pair: expect.arrayContaining([old.item.pair![lock]]) })
      if (next.item.pending?.kind === '洗练') expect(next.item.pending.pair[lock]).toEqual(old.item.pair![lock])
      expect(next.stock).toEqual({ stones: 959, focus: 1869, washStones: 16, residue: 0, sand: 30 })
    }
  })

  it('未决刷新仍是同一题；原效可战，不准出手转让、再洗或另开铭雷', () => {
    const before = JSON.stringify(old)
    const pending = wash(old, main, { mode: '仙纹', seed: 812 })
    const revived = JSON.parse(JSON.stringify(pending)) as Workshop
    expect(revived.item.pair).toEqual(old.item.pair)
    expect(revived.item.pending).toMatchObject({ pair: [{ name: '聚福', grade: '天' }, { name: '镇心', grade: '天' }] })
    expect(() => assertCraftUse(revived.item, '战斗')).not.toThrow()
    for (const action of ['转手', '赠与', '重铸', '毁', '寄存', '定作', '铭雷'] as CraftUse[]) {
      expect(() => assertCraftUse(revived.item, action)).toThrow(/待裁决/)
    }
    expect(() => wash(revived, main, { mode: '普通', seed: 22 })).toThrow(/待裁决/)
    expect(() => inscribe(revived, main, wild, [])).toThrow(/待裁决/)
    const kept = decideFinish(revived, main.actor, '候潮', 8, '保旧')
    expect(kept.stock).toEqual(revived.stock)
    expect(kept.item.pair).toEqual(old.item.pair)
    const taken = decideFinish(revived, main.actor, '候潮', 8, '换新')
    expect(taken.item.mark).toEqual(old.item.mark)
    expect(taken.item.pair).not.toEqual(old.item.pair)
    expect(() => decideFinish(taken, main.actor, '候潮', 8, '换新')).toThrow()
    const later = wash(taken, main, { mode: '普通', seed: 10 })
    expect(() => decideFinish(later, main.actor, '候潮', 8, '换新')).toThrow(/过时/)
    expect(JSON.stringify(old)).toEqual(before)
  })

  it('恢复时拒绝候选改锁、双纹同名与无真九雷的换印', () => {
    const locked = wash(old, main, { mode: '普通', seed: 812, lock: 1 })
    const pending = locked.item.pending
    if (pending?.kind !== '洗练') throw new Error('待裁决缺失')
    const check = (item: Workshop['item']) => decideFinish({ ...locked, item }, main.actor, '候潮', 8, '换新')
    expect(() => check({ ...locked.item, pending: { ...pending,
      pair: [pending.pair[0], { name: '行云', grade: '天' }] } })).toThrow(/锁定纹/)
    expect(() => check({ ...locked.item, pending: { ...pending,
      pair: [pending.pair[0], pending.pair[0]] } })).toThrow(/重名/)
    expect(() => check({ ...locked.item, passedNine: false, pending: { kind: '铭雷', mark: wild } })).toThrow(/真九雷/)
  })

  it('筑基提前洗须本命、剑一与该实物锁魂；金丹可普通洗，锁一仍验真资格', () => {
    function run(who: CraftAuthority, lock?: 0) { return wash(old, who, { mode: '普通', seed: 0, lock }) }
    const early = { ...main, realm: 2, natalId: '候潮' }
    expect(() => run(early, 0)).not.toThrow()
    for (const bad of [{ natalId: '另一件' }, { realm: 1 }, { swordRank: 0 }, { soulLockedId: '仿品' }, { actor: '借方' }]) {
      expect(() => run({ ...early, ...bad })).toThrow()
    }
    expect(() => run({ actor: main.actor, realm: 4 })).not.toThrow()
    expect(() => run({ actor: main.actor, realm: 4 }, 0)).toThrow(/锁一纹/)
    expect(() => wash({ ...old, stock: { ...old.stock, residue: 0 } }, main, { mode: '仙纹', seed: 1 })).toThrow(/实料/)
    expect(() => wash({ ...old, item: { ...old.item, needsConsent: true } }, main, { mode: '普通', seed: 1 })).toThrow(/器灵/)
  })

  it('定作先验两纹实证，实付一次，899+1 秒与整段同物同铭', () => {
    const p: CustomPattern = { name: '专劲', form: '御剑', used: '演法', success: '用剑', failure: '换雷' }
    const q: CustomPattern = { name: '诛强', used: '试敌', success: '域王', failure: '小敌' }
    expect(() => orderAffixes(old, main, [p, p])).toThrow(/不同/)
    expect(() => orderAffixes(old, main, [p, { ...q, failure: '域王' }])).toThrow(/适用/)
    const order = orderAffixes(old, main, [p, q])
    expect(order.stock).toEqual({ stones: 640, focus: 1280, sand: 30, washStones: 2, residue: 1 })
    const almost = workOnAffixes(order, 899)
    expect(almost.item.pair).toEqual(old.item.pair)
    expect(() => decideFinish(almost, main.actor, '候潮', 8, '换新')).toThrow()
    const done = workOnAffixes(almost, 2)
    expect(done.unused).toBe(1)
    expect(done.item).toEqual(workOnAffixes(order, 900).item)
    expect(done.stock).toEqual(order.stock)
    expect(done.item.mark).toEqual(old.item.mark)
    expect(done.item.pair).toEqual([{ name: '专劲', grade: '天', form: '御剑' }, { name: '诛强', grade: '天' }])
    expect(() => workOnAffixes(done, 1)).toThrow(/没有/)
  })
})

describe('L2 · 十二铭与九道真雷', () => {
  it('逐铭核对清霆原数与紫霄、业火倍率；首暴次数、万象开关不随倍率膨胀', () => {
    const base = [
      { 雷伤: 10, 首暴落雷A: .2 }, { 剑真: 10 }, { 外供气: 4, 回识: 8 }, { 毒: 12 }, {}, { 速: 10 },
      { 通: 15 }, { 血: 12 }, { 一田工速: 12 }, { 轨: 12 }, { 剑: 12 }, { 一处凝石工速: 12 },
    ]
    expect(THUNDER_INSCRIPTIONS.map(x => x.name)).toEqual('霆鸣 裂甲 回元 万蛊 万象 太阴 太阳 赤魄 青帝 垣枢 千锋 天钱'.split(' '))
    for (const [n, amount] of base.entries()) {
      for (const [tier, percent] of [['清霆', 100], ['紫霄', 115], ['业火', 125]] as const) {
        const result = inscriptionEffect({ tier, name: THUNDER_INSCRIPTIONS[n].name })
        const expected = Object.fromEntries(Object.entries(amount).map(([k, v]) => [k, +((v as number) * percent / 100).toFixed(3)]))
        expect(result.points).toEqual(expected)
        expect(result.wildcard).toBe(n === 4)
        expect(result.onceOnFirstCrit).toBe(n === 0)
      }
    }
  })

  it('五太阳通75，撤一减15；雷触只一，生产不向别处辐射', () => {
    const five = Array.from({ length: 5 }, (_, i) => ({ id: '器' + i, mark: { name: '太阳', tier: '清霆' } as const }))
    expect(combineInscriptions(five).points).toEqual({ 通: 75 })
    expect(combineInscriptions(five.slice(1)).points).toEqual({ 通: 60 })
    expect(() => combineInscriptions([five[0], five[0]])).toThrow(/一件/)
    expect(combineInscriptions([{ id: '甲', mark: { name: '霆鸣', tier: '清霆' } },
      { id: '乙', mark: { name: '霆鸣', tier: '紫霄' } }]).points).toEqual({ 雷伤: 21.5, 首暴落雷A: .23 })
    const inputs = [{ id: '一', mark: { name: '青帝', tier: '业火' }, linked: { type: '一田', site: '甲田' } }] as const
    expect(combineInscriptions(inputs).points).toEqual({})
    expect(combineInscriptions(inputs, '甲田').points).toEqual({ 一田工速: 15 })
    expect(combineInscriptions(inputs, '乙田').points).toEqual({})
  })

  it('真星、真淬、胚承、护序和门槛均须有效，不借匣级', () => {
    const frame = { ...old.item, borrowedStars: 5, borrowedTemper: 10 }
    expect(thunderResistance(frame)).toBe(9)
    for (const bad of [{ capacity: 5 }, { trueStars: 0 }, { trueTemper: 2 }, { trueStars: 5, trueTemper: 11 }]) {
      expect(() => thunderResistance({ ...frame, ...bad })).toThrow()
    }
    expect(() => previewThunder(frame, '清霆', [8, 8])).toThrow(/重复/)
    expect(() => previewThunder(frame, '紫霄', [10])).toThrow()
    expect(() => inscribe(old, { ...main, realm: 5 }, wild, [])).toThrow(/未足/)
    expect(() => inscribe({ ...old, stock: { ...old.stock, focus: 619 } }, main, wild, [])).toThrow(/未足/)
    expect(() => inscribe({ ...old, stock: { ...old.stock, sand: 9 } }, main, wild, [])).toThrow(/实料/)
  })

  it('第五击失手即止，已护照扣、未用解锁，未过九道旧印与两纹原样留下', () => {
    const fail = inscribe(old, main, wild, [1, 6, 7])
    expect(fail.trial).toMatchObject({ passed: 4, spent: 28, unlocked: 56, resistance: 9, reserved: 84 })
    expect(fail.trial.hits.at(-1)).toEqual({ step: 5, intensity: 10, guarded: false, remaining: 10, passed: false })
    expect(fail.stock).toEqual({ ...old.stock, stones: 820, sand: 20, focus: 1972 })
    expect(fail.item).toMatchObject({ pending: null, mark: old.item.mark, pair: old.item.pair })
    expect(() => decideFinish(fail, main.actor, '候潮', 8, '换新')).toThrow()
  })

  it('真五星十淬抗18：清霆无护全过，业火末击30护后恰平，过后只许改铭一次', () => {
    const strong = { ...old, item: { ...old.item, trueStars: 5, trueTemper: 10, passedNine: false, mark: null } }
    expect(previewThunder(strong.item, '清霆', []).passed).toBe(9)
    const target = { name: '太阳', tier: '业火' } as const
    const success = inscribe(strong, main, target, [6, 7, 8, 9])
    expect(success.trial).toMatchObject({ passed: 9, spent: 256, unlocked: 0, resistance: 18, seconds: 720 })
    expect(success.trial.hits.at(-1)?.remaining).toBe(18)
    expect(success.stock).toMatchObject({ stones: 280, sand: 0, focus: 1744 })
    expect(success.item).toMatchObject({ passedNine: true, mark: null })
    expect(() => inscribe(success, main, wild, [])).toThrow(/待裁决/)
    expect(decideFinish(success, main.actor, '候潮', 8, '保旧').item.mark).toBeNull()
    const chosen = decideFinish(success, main.actor, '候潮', 8, '换新')
    expect(chosen.item).toMatchObject({ mark: target, pending: null, pair: old.item.pair })
    expect(() => decideFinish(chosen, main.actor, '候潮', 8, '保旧')).toThrow()
  })

  it('三雷阶 × 三种真胚 × 全512种护序，独立逐击与G07公共结算同账', () => {
    const tiers: ThunderTier[] = ['清霆', '紫霄', '业火']
    const wallet = { realm: 7, stones: 1000, sand: 30, focus: 2000 }
    let compared = 0
    for (const [capacity, stars, temper] of [[4, 1, 0], [6, 5, 3], [8, 5, 10]]) {
      const piece: ToolPiece = { core: { id: 'item:候潮', writing: '候潮', stars, temper }, capacity,
        plan: { frame: capacity === 4 ? '凡胚' : capacity === 6 ? '精炼' : '古法', tool: '兵形', earthFire: 2 },
        trait: null, inscriptions: [] }
      for (const tier of tiers) for (let mask = 0; mask < 512; mask++) {
        const guards = Array.from({ length: 9 }, (_, i) => i + 1).filter(i => mask & (1 << (i - 1)))
        const reference = inscription(piece, tier, guards, wallet)
        const item = { ...old.item, trueStars: stars, trueTemper: temper, capacity }
        const { trial, stock } = inscribe({ item, stock: old.stock }, main, { name: '万象', tier }, guards)
        if (trial.passed !== reference.passed || trial.spent !== reference.spent || trial.unlocked !== reference.unlocked ||
          trial.seconds !== reference.seconds || trial.resistance !== reference.resistance || stock.focus !== reference.wallet.focus ||
          stock.sand !== reference.wallet.sand || stock.stones !== reference.wallet.stones) {
          throw new Error(JSON.stringify({ capacity, tier, guards, trial, reference, stock }))
        }
        compared++
      }
    }
    expect(compared).toBe(4608)
  })
})
