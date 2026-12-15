import { describe, expect, it } from 'vitest'
import { newGrowth, REALMS, SMALL_CIRCUIT, ticks } from '../cultivation'
import {
  THUNDER_HITS, checkThunderRoute, nextThunder, pauseThunder, rehearseThunder, resumeThunder,
  startThunder, strikeThunder, suggestThunder, thunderFromGrowth, thunderImpact, validateThunder, withdrawThunder,
  type ThunderAction, type ThunderAid, type ThunderEvidence, type ThunderSetup, type ThunderWitness,
} from './thunder'

// Independent test vectors for R1 and V1. No fixture or winning plan is imported by the engine.
const basis: ThunderSetup = {
  realm: 'r10.2', full: true, spirit: 32_400, quenches: 0, proof: 'event:药船', solved: ['身', '地', '时'],
}
const low: ThunderAction[] = ['引', '承', '承', '引', '消', '引', '引', '引', '引']
const assisted: ThunderAction[] = ['引', '承', '承', '引', '引', '引', '引', '消', '引']
const aids: ThunderAid[] = [
  { hit: 1, kind: '符', id: 'item:甲', axis: '地' },
  { hit: 2, kind: '符', id: 'item:乙', axis: '地' },
  { hit: 3, kind: '符', id: 'item:丙', axis: '时' },
]
const supported = { ...basis, aids, spirit: 36_000, quenches: 96, collector: 'item:旧炉' }
const walk = (setup: ThunderSetup, actions: readonly ThunderAction[]) =>
  actions.reduce((s, a) => strikeThunder(s, a), startThunder(setup))
const reload = <T>(x: T): T => JSON.parse(JSON.stringify(x))

describe('R1 · 当世根基、真实承诺和明证', () => {
  it('大乘末重实满、本人明证、道体也不降低 32,400 的阈值', () => {
    for (const invalid of [
      { realm: 'r10.1' }, { full: false }, { proof: '' }, { proof: '试影' }, { proof: 'event:' },
      { spirit: 32_399, thunderBody: true }, { spirit: 32_400.1 }, { quenches: -1 }, { quenches: Infinity },
    ]) expect(() => startThunder({ ...basis, ...invalid })).toThrow()
    expect(() => startThunder({ ...basis, solved: [], mastered: ['身'] })).toThrow(/已解/)
  })

  it('对接 G11 可调识、自然与溢出淬，单一明证不强迫加考', () => {
    const growth = newGrowth()
    const g = {
      ...growth, r: 10, s: 2, qi: REALMS[10].segments[2], opened: SMALL_CIRCUIT, mind: 33_400, guard: 1_000,
      natural: growth.natural.map((v, i) => i ? v : ticks(4 * 6 * REALMS[0].rate100).toString()), voluntary: 23,
    }
    const single: ThunderWitness = {
      actor: g.actor, method: '听潮', mode: '实事', event: 'event:听潮', changes: [], proof: { kind: '极致', tested: true },
    }
    const setup = thunderFromGrowth(g, single, '听潮')
    expect(setup).toMatchObject({ solved: [], quenches: 24, spirit: 32_400 })
    expect(startThunder(setup).hp).toEqual([45, 45, 45])
    for (const drift of [{ guard: 1_001 }, { lockedQi: 1 }, { s: 1 }, { r: 9 }]) {
      expect(() => thunderFromGrowth({ ...g, ...drift }, single, '听潮')).toThrow()
    }
    expect(() => thunderFromGrowth(g, { ...single, actor: 'person:旁人' }, '听潮')).toThrow()
    expect(() => thunderFromGrowth(g, { ...single, mode: '预演' }, '听潮')).toThrow()
    expect(() => thunderFromGrowth(g, { ...single, proof: { kind: '修正', beforeFailed: true, solvedLimit: false } }, '听潮')).toThrow()
  })

  it('D3 合证需现实落点和合变，换法不挪用原证的折扣', () => {
    const growth = newGrowth()
    const g = { ...growth, r: 10, s: 2, qi: REALMS[10].segments[2], opened: SMALL_CIRCUIT, mind: 32_400 }
    const combined: ThunderWitness = {
      actor: g.actor, method: '三渡', mode: '实事', event: 'event:三渡', proof: { kind: '合证', simultaneous: ['身', '地'] },
      changes: [
        { axis: '身', scene: '自身', mastered: true }, { axis: '地', scene: '法境', mastered: false },
        { axis: '时', scene: '法境', mastered: false },
      ],
    }
    expect(thunderFromGrowth(g, combined, '三渡')).toMatchObject({ solved: ['身', '地', '时'], mastered: ['身'] })
    expect(thunderFromGrowth(g, combined, '断潮')).toMatchObject({ solved: [], mastered: [] })
    expect(() => thunderFromGrowth(g, { ...combined, changes: combined.changes.map(c => ({ ...c, scene: '法境' })) }, '三渡')).toThrow()
    expect(() => thunderFromGrowth(g, { ...combined, proof: { kind: '合证', simultaneous: ['身', '身'] } }, '三渡')).toThrow()
  })

  it('三处单独取整，份数 9–11，未触发的预算不是实扣', () => {
    for (const [quenches, amount] of [[0, 44], [23, 44], [24, 45], [191, 51], [192, 52], [999, 52]]) {
      expect(startThunder({ ...basis, quenches }).hp).toEqual([amount, amount, amount])
    }
    for (const [spirit, shares] of [[32_400, 9], [35_999, 9], [36_000, 10], [39_600, 11], [41_000, 11]]) {
      expect(startThunder({ ...basis, spirit })).toMatchObject({ remaining: shares, locked: shares * 3600, spent: 0 })
    }
    const body = strikeThunder(startThunder({ ...basis, thunderBody: true }), '引')
    expect(body).toMatchObject({ remaining: 10, unit: 2520, locked: 25_200, spent: 2520 })
  })

  it('九击可各用一处实助；到了第十处即使换来源也拒绝', () => {
    const all: ThunderAid[] = THUNDER_HITS.map(({ to }, i) => ({
      id: '实助:' + i, hit: i + 1, axis: to, kind: i < 3 ? '符' : i < 6 ? '丹' : '旧意',
    }))
    const run = walk({ ...basis, aids: all }, Array(9).fill('引'))
    expect(run.steps.map(step => step.aid)).toEqual(all.map(aid => aid.id))
    expect(run).toMatchObject({ status: 'ready', hp: [20, 37, 32], remaining: 0 })
    expect(() => startThunder({ ...basis, aids: [...all, { id: '额外', hit: 1, axis: '地', kind: '同门' }] })).toThrow(/最多九次/)
  })

  it('同击、同物、同类第四击、无关落处与重复占用摄雷器均拒绝', () => {
    const fourth: ThunderAid = { id: 'item:丁', hit: 4, axis: '时', kind: '符' }
    for (const invalid of [
      [...aids, fourth], [aids[0], { ...aids[0], id: 'item:丁' }], [aids[2], { ...fourth, id: aids[2].id }],
      [{ ...fourth, axis: '身' as const }], [{ ...fourth, hit: 0 }], [{ ...fourth, id: 'item:旧炉' }],
    ]) expect(() => startThunder({ ...supported, aids: invalid })).toThrow()
  })
})

describe('R1 · 正式逐击与只读试算', () => {
  it('原表严格按受、引、变排列，未解和已解分别逐次向上取整', () => {
    expect(THUNDER_HITS.map(h => [h.force, h.from + h.to + h.change])).toEqual([
      [17, '身地身'], [19, '地身地'], [21, '时身时'], [24, '时地地'], [26, '身地时'],
      [29, '地身身'], [33, '地身时'], [38, '时身身'], [46, '身时地'],
    ])
    const level = { solved: false, mastered: false, assisted: false }
    expect(thunderImpact(7, '引', level).damage).toEqual([26, 0, 0])
    expect(thunderImpact(7, '引', { ...level, solved: true }).damage).toEqual([16, 0, 0])
    expect(thunderImpact(7, '消', level).cost).toBe(4)
    expect(thunderImpact(7, '消', { ...level, solved: true }).cost).toBe(3)
    expect(thunderImpact(7, '消', { ...level, solved: true, mastered: true }).cost).toBe(1)
    expect(() => thunderImpact(9, '消', level)).toThrow()
  })

  it('最低根基的九笔实际开支、三处余量与余雷；每击可独立重读', () => {
    const original = reload(basis)
    let t = startThunder(basis)
    for (const action of low) {
      const paused = reload(pauseThunder(t))
      validateThunder(paused)
      expect(() => strikeThunder(paused, action)).toThrow()
      expect(resumeThunder(paused)).toEqual(t)
      t = strikeThunder(resumeThunder(paused), action)
    }
    expect(t).toEqual(walk(basis, low))
    expect(t.steps.map(s => [s.paid, ...s.hp, s.remaining, s.spare])).toEqual([
      [3600, 44, 37, 44, 8, 5], [0, 44, 18, 44, 8, 0], [0, 44, 18, 23, 8, 0],
      [3600, 44, 8, 23, 7, 7], [10800, 44, 8, 23, 4, 0], [3600, 32, 8, 23, 3, 8],
      [3600, 18, 8, 23, 2, 9], [3600, 2, 8, 23, 1, 11], [3600, 2, 8, 4, 0, 13],
    ])
    expect(t).toMatchObject({ status: 'ready', captured: 0, spent: 32_400, locked: 0 })
    expect(basis).toEqual(original)
    expect(() => strikeThunder(t, '承')).toThrow()
    expect(() => withdrawThunder(t)).toThrow()
  })

  it('前三护、十份路：实助仅减最终落处，抵掉的七点不计作余雷', () => {
    const before = walk(supported, assisted.slice(0, -1))
    expect(before).toMatchObject({ status: 'active', captured: 0, remaining: 2, locked: 7200 })
    expect(before.steps[0]).toMatchObject({ aid: 'item:甲', damage: [0, 0, 0], spare: 5 })
    expect(before.steps[7]).toMatchObject({ paid: 10_800, spare: 0, damage: [0, 0, 0] })
    const done = strikeThunder(before, '引')
    expect(done).toMatchObject({ status: 'ready', remaining: 1, locked: 0, hp: [22, 15, 15], captured: 49 })
    expect(strikeThunder(before, '引', { collectorAvailable: false }).captured).toBe(0)
    expect(nextThunder(startThunder(supported), '承').damage).toEqual([17, 0, 0])
    validateThunder(done)
    expect(() => strikeThunder(done, '引')).toThrow()
  })

  it('V1 的 50 淬、11 份无助路线只扣 39,600，不因续读扩容', () => {
    const run = walk({ ...basis, quenches: 50, spirit: 41_000 }, ['引', '引', '引', '引', '引', '引', '消', '引', '引'])
    expect(run.steps[5].hp).toEqual([17, 18, 46])
    expect(run).toMatchObject({ status: 'ready', hp: [1, 18, 27], spent: 39_600 })
  })

  it('预演不给过关、材料或占用，求解尊重已选前缀，可以明确无解', () => {
    const preview = rehearseThunder(supported, assisted)
    expect(preview).toMatchObject({ status: 'preview', locked: 0, spent: 0, captured: 0, hp: [22, 15, 15] })
    expect(() => validateThunder(preview)).toThrow()
    expect(() => strikeThunder(preview, '承')).toThrow()
    expect(suggestThunder(basis)).toEqual(low)
    expect(suggestThunder(basis, low.slice(0, 5))).toEqual(low)
    expect(suggestThunder({ ...basis, solved: [] })).toBeNull()
    expect(suggestThunder(basis, ['承', '承', '承', '承'])).toBeNull()
    const rehearsed = rehearseThunder(basis, ['承', '承', '承', '承', '消'])
    expect(rehearsed.steps).toHaveLength(4)
    expect(rehearsed.hint).toMatch(/第 4 击时处/)
  })

  it('超过份数停在本击前，已知不可付的自动首阵也不能开始', () => {
    const raw = { ...basis, solved: [] }
    const two = walk(raw, ['消', '消'])
    expect(two.remaining).toBe(1)
    expect(() => strikeThunder(two, '消')).toThrow(/超扣/)
    expect(rehearseThunder(raw, ['消', '消', '消']).hint).toMatch(/第 3 击识不足/)
    expect(() => startThunder(raw, ['消', '消', '消'])).toThrow(/第一阵/)
    expect(nextThunder(two, '引').cost).toBe(1)
  })

  it('撤回与恰好归零都释放未花预算，已耗不退、不发余雷', () => {
    const one = walk(supported, ['引'])
    const quit = withdrawThunder(pauseThunder(one))
    expect(quit).toMatchObject({ status: 'withdrawn', locked: 0, spent: 3600, captured: 0 })
    validateThunder(quit)
    expect(() => resumeThunder(quit)).toThrow()
    const failed = walk({ ...basis, quenches: 24, collector: 'item:旧炉' }, ['引', '承', '承', '承'])
    expect(failed).toMatchObject({ status: 'failed', hp: [45, 19, 0], locked: 0, spent: 3600, captured: 0 })
    validateThunder(failed)
    expect(() => strikeThunder(failed, '引')).toThrow()
  })

  it('断线恢复拒绝捏造成功、错报开销、补份、改写历史与重复末击', () => {
    const t = walk(basis, low.slice(0, 4))
    expect(() => resumeThunder({ ...pauseThunder(t), remaining: 11 })).toThrow(/渡劫记录/)
    const ordered = Object.fromEntries(Object.entries(t).reverse())
    validateThunder({ ...t, ...ordered })
    for (const forged of [
      { ...t, status: 'ready' as const }, { ...t, spent: 0 }, { ...t, captured: 1 },
      { ...t, remaining: 11 }, { ...t, steps: [...t.steps, t.steps[3]] },
      { ...t, steps: t.steps.map(s => ({ ...s, paid: 0 })) },
    ]) expect(() => validateThunder(forged)).toThrow()
  })
})

describe('R1 · 换法、实助与本人贡献', () => {
  const examples: readonly [ThunderEvidence, ThunderEvidence][] = [
    [{ route: '剑', inHand: true, cut: true }, { route: '剑', inHand: false, cut: true }],
    [{ route: '丹', effective: true, onTime: true }, { route: '丹', effective: true, onTime: false }],
    [{ route: '阵', linked: true, authorized: true, reconnected: true }, { route: '阵', linked: true, authorized: false, reconnected: true }],
    [{ route: '宗', directed: false, independentTechnique: true }, { route: '宗', directed: false, independentTechnique: false }],
    [{ route: '商', connected: true, capacity: true, accepted: true }, { route: '商', connected: true, capacity: false, accepted: true }],
    [{ route: '星', sign: '身', followed: true }, { route: '星', sign: '地', followed: true }],
    [{ route: '脉', protected: '地', ownChoice: true }, { route: '脉', protected: '身', ownChoice: true }],
    [{ route: '通才', ownChoice: true }, { route: '通才', ownChoice: false }],
  ]
  for (const [good, bad] of examples) {
    it(good.route + '：失配先停，补本人依据才落第一击', () => {
      const t = startThunder({ ...basis, route: good.route })
      const paused = strikeThunder(t, '引', { evidence: bad, automatic: true })
      expect(paused).toMatchObject({ status: 'paused', spent: 0, steps: [], hp: [44, 44, 44] })
      validateThunder(reload(paused))
      const settled = strikeThunder(resumeThunder(paused), '引', { evidence: good })
      expect(settled).toMatchObject({ status: 'active', spent: 3600, hp: [44, 37, 44] })
      expect(settled.steps[0].personal).toBe(true)
      validateThunder(settled)
    })
  }

  it('入微星修九次亲用全消无伤，无余雷，不必主动改命', () => {
    let t = startThunder({ ...basis, mastered: basis.solved, route: '星', collector: 'item:星盘' })
    for (const h of THUNDER_HITS) {
      t = strikeThunder(t, '消', { evidence: { route: '星', sign: h.change, followed: true } })
    }
    expect(t).toMatchObject({ status: 'ready', hp: [44, 44, 44], remaining: 0, captured: 0 })
    validateThunder(t)
    expect(checkThunderRoute(0, '消', { route: '剑', inHand: true, cut: false })).toMatch(/未斩断/)
  })

  it('退到后台、自动指令失据或实助未到均不落雷；可明确放弃一援', () => {
    const t = startThunder(supported)
    for (const c of [{ present: false }, { automatic: true }, { aidAvailable: false }]) {
      const paused = strikeThunder(t, '引', c)
      expect(paused).toMatchObject({ status: 'paused', spent: 0, locked: 36_000, steps: [] })
      validateThunder(paused)
      expect(resumeThunder(paused)).toEqual(t)
    }
    const actual = strikeThunder(t, '引', { aidAvailable: false, declineAid: true })
    expect(actual.steps[0]).toMatchObject({ aid: null, damage: [0, 7, 0] })
  })

  it('强行施错按原处受力，重读后仍须补这一击，已经触发的护持不再抵第二次', () => {
    const setup: ThunderSetup = { ...supported, aids: [{ ...aids[0], axis: '身' }] }
    const t = strikeThunder(startThunder(setup), '引', {
      evidence: { route: '星', sign: '地', followed: true }, forceMistake: true,
    })
    expect(t).toMatchObject({ status: 'paused', steps: [], hp: [38, 48, 48], spent: 3600, remaining: 9 })
    expect(t.mistakes[0]).toMatchObject({ personal: false, aid: 'item:甲', spare: 0, stored: 0 })
    validateThunder(reload(t))
    const active = resumeThunder(t)
    validateThunder(active)
    const corrected = strikeThunder(active, '承')
    expect(corrected.steps[0]).toMatchObject({ hit: 1, paid: 0, aid: null, hp: [21, 48, 48] })
    validateThunder(reload(corrected))
    expect(() => validateThunder({ ...corrected, mistakes: [] })).toThrow()
  })
})
