import { describe, expect, it } from 'vitest'
import {
  battlePhase, battleStats, floorBattle, simulateBattle, TowerBattle,
  towerFloor, type BattleBuild, type BattleEnemy, type BattleForm, type BattleOptions,
} from './index'

const dummy = (id: string, x: number, y = 0, other: Partial<BattleEnemy> = {}): BattleEnemy =>
  ({ id, name: id, x, y, hp: 10000, poise: 100, ...other })
const king = dummy('王', 2.5, 0, { role: '王' })
const setup = (form: BattleForm, build: Partial<BattleBuild> = {},
  enemies: readonly BattleEnemy[] = [king], maxTicks = 240): BattleOptions => ({
  build: { form, style: '甲', attack: 100, body: 100, guardPosition: true, magic: 'hold', ...build },
  enemies, maxTicks,
})
const fight = (...args: Parameters<typeof setup>) => simulateBattle(setup(...args))
const profile = (...args: Parameters<typeof setup>) => fight(...args).events.map(e => [e.kind, e.target, e.amount])

describe('G1 · 真实几何与先后顺序', () => {
  it('locks the outgoing strip, includes its boundary and comes back in reverse order', () => {
    expect(profile('御剑', {}, [dummy('甲', 1), dummy('乙', 2, .65), dummy('偏', 3, .651), dummy('丙', 8)]))
      .toEqual([['去', '甲', 120], ['去', '乙', 102], ['去', '丙', 84],
        ['回', '丙', 80], ['回', '乙', 68], ['回', '甲', 56]])
    const r = fight('御剑', {}, [dummy('薄', 1, 0, { hp: 1 }), dummy('旁', 0, 2)])
    expect(r.events[1]).toMatchObject({ kind: '回', target: '', phase: '空', amount: 0 })
    expect(r.misses).toBe(1)
    expect(r.enemyHp).toBe(10000)
  })

  it('a marked return point changes only the returning route and cannot teleport past one small step', () => {
    const foes = [dummy('近', 1), dummy('旁', 2, .9)]
    const before = fight('御剑', {}, foes)
    const after = fight('御剑', { returnPoint: { x: 0, y: .72 } }, foes)
    expect(before.events.map(e => e.target)).toEqual(['近', '近'])
    expect(after.events.map(e => e.target)).toEqual(['近', '旁', '近'])
    expect(() => fight('御剑', { returnPoint: { x: 0, y: .73 } }, foes)).toThrow()
  })

  it('keeps contact limits and reductions at 3.2, in the rear arc and beyond eight steps', () => {
    const foes = [dummy('前', 3.2), dummy('后', -3.2)]
    expect(profile('斩岳', {}, foes)).toEqual([['扫', '前', 70], ['劈', '前', 120]])
    expect(profile('斩岳', {}, [dummy('远', 3.21)])).toEqual([['扫', '远', 37.8], ['劈', '远', 76.8]])
    expect(fight('斩岳', {}, [dummy('外', 8.01)]).misses).toBe(2)
    expect(fight('斩岳', { guardPosition: false }, [dummy('远', 4)]).damage).toBe(190)
  })

  it('chains two 2.8-step hops through real targets, then reprioritises 2, 3, 1', () => {
    const foes = [dummy('1', 1), dummy('2', 3.8), dummy('3', 6.6), dummy('4', 8)]
    expect(profile('引雷', {}, foes)).toEqual([['霆', '1', 130], ['霆', '2', 84.5], ['霆', '3', 65],
      ['余', '2', 73], ['余', '3', 58.4], ['余', '1', 29.2]])
    expect(profile('引雷', {}, [foes[0], dummy('断', 3.801)])).toEqual([['霆', '1', 130], ['余', '1', 73]])
  })

  it('uses true zero-poison base damage, narrows a distant cloud and leaves no mark on a never-hit target', () => {
    expect(fight('千蛊').damage).toBe(205)
    expect(fight('千蛊', { style: '乙' }).damage).toBe(208)
    const foes = [dummy('心', 4), dummy('缘', 5.35), dummy('外', 5.351)]
    const r = fight('千蛊', {}, foes)
    expect(r.events.filter(e => e.kind === '爆').map(e => [e.target, e.amount])).toEqual([['心', 55.29], ['缘', 42.68]])
    expect(r.events.some(e => e.target === '外')).toBe(false)
  })

  it('a departed target contributes only one residual explosion, not another full blast', () => {
    const r = fight('千蛊', {}, [dummy('内', 1), dummy('退', 2.1, 0, { role: '射' })])
    expect(r.events.filter(e => e.target === '退').map(e => [e.kind, e.amount])).toEqual([['蛊', 27], ['残爆', 29.1]])
    expect(r.events.find(e => e.kind === '残爆')?.poise).toBe(.4)
  })

  it('rotates the ring by birth order, and empty-band fallbacks differ from the full beam', () => {
    const foes = [dummy('甲', 1.8), dummy('乙', -1.8), dummy('丙', 3.2)]
    expect(fight('星轨', {}, foes).events.filter(e => e.amount === 44).map(e => e.target)).toEqual(['甲', '乙', '丙'])
    expect(profile('星轨', {}, [dummy('内', 1), dummy('外', 6)]).slice(-2))
      .toEqual([['束', '内', 53.32], ['束', '外', 33.48]])
    expect(profile('星轨', { style: '乙' }, [dummy('内', 1), dummy('外', 6)]).slice(-2))
      .toEqual([['束', '内', 130], ['束', '外', 71.5]])
  })

  it('honours late spawns: clearing the first half cannot resolve a victory before the second arrives', () => {
    const target = towerFloor(3)
    const opts = floorBattle({ form: '引雷', style: '甲', attack: 5000, body: 500 }, target)
    expect(opts.enemies.map(e => e.spawnTick)).toEqual([0, 0, 0, 192, 192, 192])
    expect(opts.enemies.reduce((n, e) => n + Math.round(e.hp * 10000), 0)).toBe(target.pressure * target.hpPercent * 100)
    const r = simulateBattle({ ...opts, maxTicks: 191 })
    expect(r.won).toBe(false)
    expect(r.remaining).toBe(3)
    expect(simulateBattle(opts).won).toBe(true)
  })
})

describe('G1–G4 · 逻辑刻、削定、空门与神通', () => {
  it('applies the frequency ceiling to absolute beats, never to successive intervals', () => {
    const run = fight('御剑', { speed: 113 }, [king], 720)
    expect(run.events.map(e => e.tick)).toEqual([36, 96, 252, 312, 468, 528, 672])
  })

  it('prices the breaking blow before the opening, then pays one non-armoured follow-up to a surviving close target only', () => {
    const foe = { ...king, poise: 3, armor: 30, incoming: 100, firstTick: 180 }
    const r = fight('斩岳', { style: '乙' }, [foe], 660)
    expect(r.events.slice(0, 3).map(e => [e.kind, e.amount, e.weakUntil, e.poise]))
      .toEqual([['劈', 135.1, 540, 0], ['追', 52.5, 540, 0], ['来', 75, 540, 0]])
    expect(r.events.find(e => e.tick === 420)).toMatchObject({ amount: 168.875, broken: false, poise: 0 })
    expect(r.events.find(e => e.tick === 660)).toMatchObject({ amount: 135.1, broken: true, weakUntil: 1020 })
    expect(profile('斩岳', { style: '乙' }, [{ ...foe, x: 5 }]).some(e => e[0] === '追')).toBe(false)
    expect(profile('斩岳', { style: '乙' }, [{ ...foe, hp: 1 }])).toEqual([['劈', '王', 135.1]])
  })

  it('interrupts only a flagged pending attack; a killed enemy does not attack on the same tick', () => {
    const foe = { ...king, poise: 1, incoming: 1000, firstTick: 36, interruptible: true }
    expect(fight('御剑', {}, [foe]).events[1]).toMatchObject({ phase: '断', amount: 0 })
    const r = fight('御剑', {}, [{ ...foe, hp: 120 }])
    expect([r.won, r.hp, r.events.length]).toEqual([true, 1000, 1])
  })

  it('every third ordinary hit is reduced only by the matching guard style', () => {
    const foes = [{ ...king, incoming: 100, firstTick: 40, interval: 40 }]
    const hits = (form: BattleForm, style: '甲' | '乙') =>
      fight(form, { style }, foes).events.filter(e => e.kind === '来').map(e => e.amount)
    expect(hits('斩岳', '甲')).toEqual([100, 100, 92, 100, 100, 92])
    expect(hits('星轨', '甲')).toEqual([100, 100, 80, 100, 100, 80])
    expect(hits('斩岳', '乙')).toEqual(Array(6).fill(100))
    expect(hits('星轨', '乙')).toEqual(Array(6).fill(100))
  })

  it('charges from 71 to 100 at tick 348: ordinary, magic, enemy, immediate lifesaving', () => {
    const input = setup('御剑', { magic: 'attack', magicPower: 80, pills: [{ name: '玉露', u: 1 }] },
      [{ ...king, incoming: 1100, firstTick: 348 }], 348)
    const actor = new TowerBattle(input)
    expect(actor.report().charge).toBe(71)
    actor.step(120)
    expect(actor.report().charge).toBe(81)
    actor.step(227)
    expect(actor.report().charge).toBeLessThan(100)
    expect(actor.step().map(e => [e.kind, e.amount])).toEqual([['回', 80], ['神', 200], ['来', 1100], ['玉露', 300]])
    expect(actor.report()).toMatchObject({ hp: 300, charge: 0, triggers: [{ name: '玉露', tick: 348 }] })
  })

  it('a lethal ordinary hit on a full-charge tick prevents a fictitious final spell', () => {
    const end = fight('御剑', { magic: 'attack' }, [{ ...king, hp: 400 }], 350)
    expect([end.won, end.tick, end.charge]).toEqual([true, 348, 100])
    expect(end.events.some(e => e.source === 'magic')).toBe(false)
  })

  it('tests exact shield expiry and a limited two-neighbour splash without mixing the spell modes', () => {
    const guard = (firstTick: number) => fight('御剑', { magic: 'shield' }, [{ ...king, firstTick, incoming: 240 }], firstTick)
    expect(guard(827).hp).toBe(960)
    expect(guard(828).hp).toBe(760)
    const r = fight('御剑', { magic: 'attack' }, [dummy('a', 2), dummy('b', 3), dummy('c', 3.8), dummy('d', 3.8)], 348)
    expect(r.events.filter(e => e.source === 'magic').map(e => [e.target, e.amount])).toEqual([['a', 250], ['b', 100], ['c', 100]])
  })

  it('uses both edge ticks, true fraction and a single 1/10,000 floor for armour and ice', () => {
    expect([71, 72, 167, 168, 227, 228, 552].map(t => battlePhase('潭', t, '回')[1]))
      .toEqual([100, 24, 24, 132, 132, 100, 100])
    const r = simulateBattle({ ...setup('御剑', { attack: 480, penetration: 10, trueShare: 25 },
      [{ ...king, armor: 30 }]), phase: '潭' })
    expect(r.events[1].amount).toBe(78.336)
    expect(battleStats(100000, { attack: 170, damage: 0, hp: 0 })).toEqual({ attack: 213333, magicPower: 213333, body: 100000 })
  })
})

describe('G2 · 五条战技及两颗丹的触发信号', () => {
  const q = (form: BattleForm, enemies = [king], ticks = 241) =>
    fight(form, { q: true }, enemies, ticks).events.filter(e => e.source === 'q' || e.source === 'derived')
  it('borrows four trajectories (1.5A/1.6 total) and spends the five-second cooldown only on use', () => {
    const shots = q('御剑', [king], 601)
    expect(shots.map(e => e.tick)).toEqual([1, 1, 1, 1, 601, 601, 601, 601])
    expect(shots.slice(0, 4).reduce((sum, e) => sum + e.amount, 0)).toBe(150)
    expect(shots[3].poise).toBe(1.6)
    expect(q('御剑', [{ ...king, spawnTick: 205 }])[0].tick).toBe(205)
    expect(q('御剑', [{ ...king, x: 9 }])).toHaveLength(0)
  })
  it('pulls small enemies, not the king; delayed 42-tick chop uses the 3/6-step cutoffs', () => {
    const close = q('斩岳', [dummy('小', 3.5)])[0]
    expect(close).toMatchObject({ kind: '收山', point: { x: 2.9, y: 0 }, tick: 43, amount: 165, poise: 2.4 })
    expect(q('斩岳', [{ ...king, x: 3.5 }])[0]).toMatchObject({ tick: 43, amount: 82.5 })
    expect(q('斩岳', [{ ...king, x: 6.1 }])).toHaveLength(0)
  })
  it('does not invent a second conductor: one 35% return or two independent contacts', () => {
    expect(q('引雷').map(e => [e.kind, e.amount])).toEqual([['点雷', 95], ['导雷', 45.5]])
    expect(q('引雷', [dummy('左', 1), dummy('右', 2)]).map(e => [e.target, e.amount, e.poise]))
      .toEqual([['左', 95, .8], ['右', 70, .8]])
  })
  it('resolves four cloud contacts at .5-second intervals, not a free permanent status', () => {
    expect(q('千蛊').map(e => [e.tick, e.amount])).toEqual([[61, 36], [121, 36], [181, 36], [241, 36]])
    expect(q('千蛊', [{ ...king, x: 5 }])).toHaveLength(0)
  })
  it('crossing star beams can land both or miss one', () => {
    expect(q('星轨').map(e => [e.amount, e.poise])).toEqual([[85, 1.1], [85, 2.2]])
    expect(q('星轨', [{ ...king, x: 4 }]).map(e => [e.amount, e.phase])).toEqual([[85, '常'], [0, '空']])
  })
  it('starts immediate medicines exactly once at tick 1, does not recharge before the next 10 seconds', () => {
    const r = fight('御剑', { magic: 'attack', pills: [{ name: '燃血', u: 1 }, { name: '天元', u: 2 }] }, [king], 1201)
    expect(r.triggers).toEqual([{ name: '燃血', tick: 1 }, { name: '天元', tick: 1 }])
    expect(r.events.filter(e => e.kind === '神').map(e => [e.tick, e.amount])).toEqual([[1, 310], [1201, 250]])
    expect(r.hp).toBe(920)
    expect(r.events.filter(e => e.kind === '去').map(e => e.amount)).toEqual([148.8, 148.8, 148.8, 148.8, 120])
  })
  it('only signals a real armour or lethal trigger, never spends a reserved rescue twice', () => {
    const build = { pills: [{ name: '震岳', u: 1 }, { name: '玉露', u: 1 }] } as const
    expect(fight('御剑', build).triggers).toEqual([])
    const r = fight('御剑', build, [{ ...king, armor: 30, incoming: 1200, firstTick: 100, interval: 120 }])
    expect(r.triggers).toEqual([{ name: '震岳', tick: 1 }, { name: '玉露', tick: 100 }])
    expect(r.events.find(e => e.kind === '去')).toMatchObject({ amount: 114, poise: 1.2 })
    expect([r.tick, r.hp]).toEqual([220, 0])
  })
  it('rejects repeated targets, illicit dose counts, invalid worlds and clocks rather than falling back to a win', () => {
    expect(() => fight('御剑', {}, [king, king])).toThrow()
    expect(() => fight('星轨', { pills: [{ name: '燃血', u: 1 }, { name: '燃血', u: 1.6 }] })).toThrow()
    expect(() => fight('引雷', { pills: [{ name: '燃血', u: 1 }, { name: '天元', u: 1 }, { name: '御风', u: 1 }] })).toThrow()
    expect(() => fight('斩岳', { attack: Number.MAX_SAFE_INTEGER })).toThrow()
    expect(() => fight('千蛊', { speed: Number.NaN })).toThrow()
    expect(() => fight('星轨', {}, [])).toThrow()
    expect(() => fight('斩岳', {}, [king], .5)).toThrow()
    expect(() => new TowerBattle(setup('引雷')).step(-1)).toThrow()
  })
})

describe('G12 · 终局、延后段与同刻防护', () => {
  it('settles an independent in-flight hit once, never launches again after its source falls', () => {
    const archer = dummy('敌', 1, 0, { hp: 1, incoming: 100, firstTick: 12, interval: 60, flightTicks: 60 })
    const live = fight('御剑', {}, [archer, dummy('独', 0, 3)])
    expect(live.events.filter(e => e.source === 'enemy').map(e => [e.tick, e.kind, e.amount]))
      .toEqual([[12, '发', 0], [72, '来', 100]])
    expect(live.hp).toBe(900)
    const cleared = fight('御剑', {}, [archer])
    expect(cleared).toMatchObject({ won: true, hp: 1000, tick: 36 })
  })
  it('dismisses the king’s dependent threats including in-flight shots, but still needs to defeat a free enemy', () => {
    const boss = { ...king, hp: 1, x: 1 }
    const ally = dummy('侍', 0, 3, { boundTo: '王', incoming: 1000, firstTick: 12, flightTicks: 60 })
    const r = fight('御剑', {}, [boss, ally, dummy('独', 0, -3)])
    expect(r).toMatchObject({ remaining: 1, won: false, hp: 1000, earlyKills: 1, dismissedHp: 10000, damage: 1 })
    expect(r.events.some(e => e.kind === '来')).toBe(false)
    expect(fight('御剑', {}, [boss, ally])).toMatchObject({ tick: 36, won: true, damage: 1, dismissedHp: 10000 })
    expect(() => fight('御剑', {}, [ally])).toThrow()
  })
  it('uses a locked wind dose only on a telegraphed moving defence, not on a stationary guard', () => {
    const threat = { ...king, incoming: 50 }
    const wind = [{ name: '御风', u: 1 }] as const
    const fixed = fight('御剑', { pills: wind }, [threat], 288)
    const free = fight('御剑', { pills: wind, guardPosition: false }, [threat], 288)
    expect(fixed.triggers).toEqual([])
    expect(fixed.hp).toBe(950)
    expect(free.triggers).toEqual([{ name: '御风', tick: 216 }])
    expect(free.events.at(-1)).toMatchObject({ kind: '来', phase: '空', amount: 0 })
    expect(free.hp).toBe(1000)
  })
  it('re-prices fuel in the attack column before soft caps and refuses an inconsistent loadout', () => {
    const pricing = { base: 1000, effects: { attack: 85, damage: 0, hp: 0 } }
    const build = { ...battleStats(pricing.base, pricing.effects), pricing, pills: [{ name: '燃血', u: 1 }] } as const
    const result = fight('御剑', build)
    // 85 + 24 => S = 95.515 points => A = 1955, not 1850×1.24.
    expect(result.events.find(e => e.kind === '去')?.amount).toBe(2346)
    expect(() => fight('御剑', { ...build, attack: 1851 })).toThrow()
  })
  it('copies caller data and protects the prior record against modification while a replay is in progress', () => {
    const material = { ...king }
    const options = setup('御剑', {}, [material], 120)
    const input = new TowerBattle(options)
    const first = input.next()
    expect(Object.isFrozen(first)).toBe(true)
    expect(Object.isFrozen(first?.point)).toBe(true)
    material.x = 9
    expect(input.next()).toMatchObject({ kind: '回', target: '王', amount: 80 })
    expect(input.run().damage).toBe(200)
  })
})
