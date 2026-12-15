import { describe, expect, it } from 'vitest'
import { auditHistory, inspect, reconcile } from '../assets'
import { decodeWorld, encodeWorld, rightsOf } from '../contracts'
import { simulateBattle } from '../tower/battle'
import {
  PILL_BATCHES, RELICS, REPRESENTATIVES, SLOTS, STONE, TREASURE_OWNER, TRIAL_GEAR,
  activePills, borrowGrade, compareGear, consumeLot, createTreasury, equip, equipForm,
  gearContribution, gearEffects, gearView, highWater, lockPills, original, pillPower, refineGear,
  returnGear, settleBattle, settlePills, slotOpen, transferGear, trialGear, upgradeBox,
  type GearSlot, type Treasury,
} from './index'

const seed = createTreasury()
const qing = 'person:清玄'
const first = (s: Treasury, id = '一战') => settleBattle(lockPills(s, id, []), id, 120, [])
const pill = (s: Treasury, id: string) => gearView(s).pills.find(p => p.id === id)!
function audit({ book }: Treasury) {
  expect(auditHistory(decodeWorld(encodeWorld(book.world)), book.history).ok).toBe(true)
  expect(reconcile(book).ok).toBe(true)
}
function fullSet(s: Treasury) {
  for (const [slot, id] of [['护甲', 'mirror'], ['法器', 'seal'], ['佩饰', 'bell'], ['本命', 'moon']] as const) {
    s = equip(s, slot, id)
  }
  return s
}

describe('H1 / B1 物在手、位已开，才有装束', () => {
  it('五件真兵各有独号和实物，三件试具不计收藏，也不是真用凭据', () => {
    expect(REPRESENTATIVES.map(r => r.name)).toEqual(['青竹剑', '玄铁重刀', '引雷珠', '翠雾葫', '缺月规'])
    expect(new Set(RELICS.map(r => r.subject)).size).toBe(RELICS.length)
    for (const r of REPRESENTATIVES) {
      expect(rightsOf(seed.book.world.assets, r.subject, TREASURE_OWNER)).toMatchObject({ owner: true, use: true })
      expect(gearView(equipForm(seed, r.form, '乙')).equipped[0].subject).toBe(r.subject)
    }
    expect(TRIAL_GEAR.map(r => r.name)).toEqual(['青竹剑', '引雷珠', '翠雾葫'])
    for (const r of TRIAL_GEAR) {
      expect(trialGear(r.id, '甲')).toMatchObject({ trial: true, stars: 1, temper: 0 })
      expect(rightsOf(seed.book.world.assets, r.subject, TREASURE_OWNER).exists).toBe(false)
      expect(() => equip(seed, '兵器', r.id)).toThrow()
    }
    expect(gearView(seed).trained).toBe(false)
    audit(seed)
  })
  it('五位按原部位解锁，第五位不绕限制', () => {
    const open = (realm: number) => SLOTS.filter(slot => slotOpen({ realm }, slot))
    expect(open(0)).toEqual(['兵器', '法器'])
    expect(open(4)).toEqual(['兵器', '护甲', '法器'])
    expect(open(5)).toEqual(['兵器', '护甲', '法器', '佩饰'])
    expect(open(6)).toEqual(SLOTS)
    expect(slotOpen({ realm: 2, loneSword: true }, '护甲')).toBe(true)
    const early = { ...seed, qualification: { realm: 4, twoNatures: true, ancientOrSwordFour: true } }
    expect(equip(early, '本命', 'iron').slots.本命).toBe('iron')
    expect(() => equip(early, '本命', 'bell')).toThrow()
    expect(() => equip(seed, '护甲', 'moon')).toThrow()
    expect(() => equip(seed, '臆造' as GearSlot, 'moon')).toThrow()
  })
  it('同一件和同型第二件均不得跨位；五位加总不把主兵改成副兵', () => {
    expect(() => equip(seed, '本命', 'bamboo')).toThrow()
    expect(() => equip(seed, '本命', 'sapling')).toThrow()
    expect(() => gearEffects({ ...seed, slots: { 兵器: 'bamboo', 本命: 'bamboo' } })).toThrow()
    expect(gearView(fullSet(seed))).toMatchObject({ form: '御剑', effects: { attack: 10, damage: 12, hp: 12 } })
    expect(gearEffects(upgradeBox(first(fullSet(seed))))).toEqual({ attack: 11.5, damage: 12, hp: 14 })
  })
  it('出借与回赠均查实持者，已穿不能拆；持有人归还才准再穿', () => {
    expect(() => transferGear(seed, 'bamboo', qing, 'loan')).toThrow()
    expect(() => refineGear(seed, 'bamboo')).toThrow()
    const loan = transferGear(seed, 'iron', qing, 'loan')
    const subject = original(loan, 'iron').subject
    expect(inspect(loan.book, subject, qing)).toMatchObject({ holder: true, use: true, dispose: false })
    expect(() => equipForm(loan, '斩岳', '乙')).toThrow()
    expect(() => refineGear(loan, 'iron')).toThrow()
    expect(() => returnGear(loan, 'iron', TREASURE_OWNER)).toThrow()
    const back = returnGear(loan, 'iron', qing)
    expect(equipForm(back, '斩岳', '甲').slots.兵器).toBe('iron')
    const gift = transferGear(back, 'iron', qing, 'gift')
    expect(() => equip(gift, '本命', 'iron')).toThrow()
    expect(() => returnGear(gift, 'iron', qing)).toThrow()
    expect(() => transferGear(gift, 'iron', qing, 'gift')).toThrow()
    expect(inspect(gift.book, subject, qing)).toMatchObject({ owner: true, holder: true, dispose: true })
    audit(gift)
  })
  it('即使粘回赠送前的整份库存，也不能借旧快照换装、更新真用或炼魄', () => {
    const gift = transferGear(seed, 'iron', qing, 'gift')
    const fake = { ...gift, book: { ...gift.book, world: seed.book.world } }
    expect(() => equipForm(fake, '斩岳', '甲')).toThrow('交接')
    expect(() => refineGear(fake, 'iron')).toThrow('交接')
    expect(() => first({ ...fake, slots: { 兵器: 'iron' } })).toThrow('交接')
    expect(auditHistory(fake.book.world, fake.book.history).ok).toBe(false)
  })
  it('比较读同一现实面板，换式换器均给十三项，不写原装备及任何通用评分', () => {
    const before = JSON.stringify(seed)
    const view = compareGear(seed, '御剑', '乙')
    expect(view.lost).toContain('照水')
    expect(view.gained).toContain('迟归')
    expect(view.conditions).toContain('1.6')
    expect(view.axes[1]).toMatchObject({ before: expect.stringContaining('回0.9'), after: expect.stringContaining('回1.6') })
    for (const r of REPRESENTATIVES) {
      const comparison = compareGear(seed, r.form, '乙')
      expect(new Set(comparison.axes.map(a => a.axis)).size).toBe(13)
      expect(comparison).not.toHaveProperty('score')
    }
    expect(JSON.stringify(seed)).toBe(before)
  })
})

describe('H2 真用与借用两条账', () => {
  it('匣级分界，星未至四或不曾真用五星均不借淬', () => {
    const high = { stars: 5, temper: 10 }
    const fresh = { stars: 1, temper: 0 }
    expect(Array.from({ length: 11 }, (_, n) => {
      const { z, d } = borrowGrade(fresh, high, n)
      return [z, d]
    })).toEqual([[1,0],[1,0],[1,0],[2,0],[2,0],[2,0],[3,0],[3,0],[3,0],[4,5],[4,6]])
    expect(borrowGrade(fresh, { stars: 4, temper: 9 }, 10)).toEqual({ z: 4, d: 0 })
    expect(borrowGrade({ stars: 5, temper: 9 }, high, 10)).toEqual({ z: 5, d: 9 })
    expect(borrowGrade(fresh, { stars: 5, temper: 2 }, 10)).toEqual({ z: 4, d: 2 })
    expect(() => borrowGrade(fresh, high, 11)).toThrow()
    expect(() => gearContribution(1.5, 0)).toThrow()
    expect(gearContribution(5, 10)).toEqual({ attack: 6, damage: 8, hp: 8 })
  })
  it('逐级实耗并双账核对：5/10→新剑 4/6；赠、炼、验真、换回与他位都查原值', () => {
    expect(() => upgradeBox(seed)).toThrow()
    let s = first(seed)
    for (let n = 1; n <= 10; n++) {
      s = upgradeBox(s)
      expect(gearView(s)).toMatchObject({ box: n, soul: 440 - 4 * n * (n + 1), stone: 660 - 6 * n * (n + 1) })
    }
    expect(() => upgradeBox(s)).toThrow()
    expect(gearView(s)).toMatchObject({ soul: 0, stone: 0 })
    const loan = equip(s, '兵器', 'sapling')
    expect(gearView(loan).equipped[0]).toMatchObject({ stars: 1, temper: 0, z: 4, d: 6 })
    expect(gearContribution(4, 6)).toEqual({ attack: 4.6, damage: 5.8, hp: 5.8 })
    expect(gearView(loan).effects).toEqual({ attack: 19.6, damage: 5.8, hp: 25.8 })
    const used = first(loan, '换剑')
    expect(highWater(used, '兵器')).toEqual({ stars: 5, temper: 10 })
    expect(used.practice.兵器?.map(use => use.id)).toEqual(['bamboo'])
    const other = equip(used, '本命', 'moon')
    expect(gearView(other).equipped[1]).toMatchObject({ z: 1, d: 0 })
    const back = equip(used, '兵器', 'bamboo')
    expect(gearView(back).equipped[0]).toMatchObject({ z: 5, d: 10 })
    const gifted = transferGear(back, 'sapling', qing, 'gift')
    expect(original(gifted, 'sapling')).toMatchObject({ stars: 1, temper: 0 })
    expect(() => equip(gifted, '兵器', 'sapling')).toThrow()
    const recycled = refineGear(back, 'sapling')
    expect(recycled).toMatchObject({ stars: 1, temper: 0, soul: 2 })
    expect(gearView(recycled.state).soul).toBe(2)
    expect(() => refineGear(recycled.state, 'sapling')).toThrow()
    audit(gifted)
    audit(recycled.state)
  })
  it('未开战、演法、非本位不记功；石不足则魄也不动', () => {
    const earlyExit = settleBattle(lockPills(seed, '未入', []), '未入', 0, [])
    expect(() => upgradeBox(earlyExit)).toThrow()
    const trial = settleBattle(lockPills(seed, '演法', [], true), '演法', 1, [], true)
    expect(trial).toEqual(seed)
    const poor = first({ ...seed, book: consumeLot(seed.book, STONE, 660, '独立支出') })
    expect(() => upgradeBox(poor)).toThrow()
    expect(gearView(poor)).toMatchObject({ box: 0, soul: 440, stone: 0 })
    const atSide = first(equip(equip(seed, '兵器', null), '本命', 'bamboo'))
    expect(highWater(atSide, '兵器')).toEqual({ stars: 0, temper: 0 })
    expect(highWater(atSide, '本命')).toEqual({ stars: 5, temper: 10 })
  })
  it('真用凭据须指向本人上手的原物，不接受套用旧战或真星变造', () => {
    const trained = first(equipForm(seed, '斩岳', '甲'))
    const use = trained.practice.兵器![0]
    expect(Object.isFrozen(original(trained, 'iron'))).toBe(true)
    expect(() => highWater({ ...trained, practice: { 兵器: [{ ...use, id: 'bamboo' }] } }, '兵器')).toThrow('持有')
    expect(() => highWater({ ...trained, practice: { 兵器: [{ ...use, battle: '试演' }] } }, '兵器')).toThrow('实战')
    const left = transferGear(equipForm(trained, '御剑', '甲'), 'iron', qing, 'gift')
    expect(highWater(left, '兵器')).toEqual({ stars: 1, temper: 0 })
  })
})

describe('G2 战备按批占用、实发实扣', () => {
  it('真实 120 Hz 战报：首刻燃血，致命才用玉露；再败也不退已用两枚', () => {
    const locked = lockPills(seed, '败退', ['blood', 'dew'])
    const report = simulateBattle({
      build: { form: '御剑', style: '甲', attack: 100, body: 100, magic: 'hold',
        guardPosition: true, pills: activePills(locked) },
      enemies: [{ id: '桩', name: '追击', x: 1, y: 0, hp: 1000, poise: 8, incoming: 2000,
        firstTick: 12, interval: 12 }],
    })
    expect(report.won).toBe(false)
    expect(report.triggers).toEqual([{ name: '燃血', tick: 1 }, { name: '玉露', tick: 12 }])
    const next = settleBattle(locked, '败退', report.tick, report.triggers)
    expect(pill(next, 'blood')).toMatchObject({ count: 1, locked: 0 })
    expect(pill(next, 'dew')).toMatchObject({ count: 0, locked: 0 })
    expect(next.book.history.slice(-2).map(m => m.request.action.kind)).toEqual(['consume', 'consume'])
    audit(next)
  })
  it('同类只锁一枚，预备不是消耗，首刻扣、退出退；重放与恢复不多扣', () => {
    expect(() => lockPills(seed, '过量', ['blood','dew','sky'])).toThrow()
    const locked = lockPills(seed, '甲', ['blood', 'blood', 'dew'])
    expect(lockPills(locked, '甲', ['blood','blood','dew'])).toBe(locked)
    expect(() => lockPills(locked, '甲', ['wind'])).toThrow()
    expect(() => equipForm(locked, '斩岳', '甲')).toThrow()
    expect(pill(locked, 'blood')).toMatchObject({ count: 2, locked: 1 })
    expect(pill(locked, 'dew')).toMatchObject({ count: 1, locked: 1 })
    expect(() => consumeLot(locked.book, PILL_BATCHES[1].subject, 1, '争用')).toThrow()
    const started = settlePills(locked, '甲', 'first')
    expect(pill(started, 'blood')).toMatchObject({ count: 1, locked: 0 })
    expect(pill(started, 'dew')).toMatchObject({ count: 1, locked: 1 })
    const saved: Treasury = JSON.parse(JSON.stringify(started))
    expect(settlePills(saved, '甲', 'first')).toBe(saved)
    const finished = settlePills(saved, '甲', 'exit')
    expect(pill(finished, 'dew')).toMatchObject({ count: 1, locked: 0 })
    expect(settleBattle(finished, '甲', 100, [])).toBe(finished)
    expect(() => lockPills(finished, '甲', ['dew'])).toThrow()
    const next = lockPills(finished, '乙', ['dew'])
    const rescued = settleBattle(next, '乙', 120, [{ name: '玉露', tick: 120 }])
    expect(pill(rescued, 'dew')).toMatchObject({ count: 0, locked: 0 })
    expect(() => lockPills(rescued, '丙', ['dew'])).toThrow()
    audit(rescued)
  })
  it('取强不叠，试影可完整演法而实物与练法均不变', () => {
    expect(pillPower('仙', 110)).toBe(2.5)
    expect(pillPower('普', 150)).toBe(2)
    const s = lockPills(seed, '试', ['blood', 'rich', 'dew'], true)
    expect(activePills(s)).toEqual([{ name: '燃血', u: 1.25 }, { name: '玉露', u: 1 }])
    expect(s.book).toBe(seed.book)
    expect(() => settleBattle(s, '试', 30, [])).toThrow()
    expect(settleBattle(s, '试', 30, [{ name: '玉露', tick: 25 }], true)).toEqual(seed)
    const real = lockPills(seed, '实', ['blood','rich'])
    expect(pill(real, 'rich').locked).toBe(1)
    expect(pill(real, 'blood').locked).toBe(0)
    expect(settleBattle(real, '实', 0, []).book.world.assets.map(a => a.reservations).flat()).toEqual([])
  })
  it('非本场、不在刻内的触发不能花药；逐刻与快结同账', () => {
    const s = lockPills(seed, '守', ['sky', 'quake'])
    expect(() => settlePills(s, '错', 'first')).toThrow()
    expect(() => settlePills(s, '守', 'trigger', '震岳')).toThrow()
    expect(() => settleBattle(s, '守', 20, [{ name: '震岳', tick: 21 }])).toThrow()
    expect(() => settleBattle(s, '守', 20, [{ name: '御风', tick: 20 }])).toThrow()
    const full = settleBattle(s, '守', 20, [{ name: '天元', tick: 0 }, { name: '震岳', tick: 16 }])
    const started = settlePills(s, '守', 'first')
    const used = settlePills(started, '守', 'trigger', '震岳')
    const repeated = settlePills(used, '守', 'trigger', '震岳')
    expect(JSON.stringify(settlePills(repeated, '守', 'exit'))).toBe(JSON.stringify(full))
    expect(pill(full, 'sky').count).toBe(1)
    expect(pill(full, 'quake').count).toBe(1)
    audit(full)
  })
})
