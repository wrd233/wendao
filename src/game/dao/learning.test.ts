import { describe, expect, it } from 'vitest'
import {
  DAOS, addDaoEvent, beginDao, currentRank, nextDaoLife, reviewMain, researchTime, setDaoRealm,
  selectMain, possibleProofs, applyMethods, type Dao, type DaoHistory, type DaoEvent, type Demonstration,
} from './index'
import type { EventId } from '../contracts'

const actor = 'person:沈砚'
const student = 'person:清玄'
function study(dao: Dao, proof: Demonstration, book = beginDao(actor, 8), tag = String(book.log.length)) {
  const task = { actor, dao, rule: '先后', site: '渡口' } as const
  const run: EventId = `event:行${tag}`, insight: EventId = `event:悟${tag}`
  const done = addDaoEvent(book, {
    ...task, step: '行', event: run, mode: '实事', executor: actor,
    choice: '先护', alternative: '先行', baseline: '搁浅', effect: '抵岸',
  })
  const seen = addDaoEvent(done, { ...task, step: '缘', event: `event:缘${tag}`, source: '不同潮位' })
  const known = addDaoEvent(seen, { ...task, step: '悟', event: insight, run, reason: '水到后左舷会失守' })
  return addDaoEvent(known, { ...task, step: '证', event: `event:证${tag}`, insight, proof })
}
const examples: Demonstration[] = [
  { kind: '根基对照', repeat: 'event:异炉' },
  { kind: '解压', pressure: '逆流', consequence: '旧法搁浅' },
  { kind: '脱凭', removed: '听潮铃', replacement: '察水印' },
  { kind: '全程', constraints: ['逆流', '断缆'], stages: ['起', '渡', '收'] },
  { kind: '界线', other: '彼岸', counter: '风暴淹迹', substitute: '旗号' },
]

describe('F1 • 署名与保留', () => {
  it.each(DAOS)('%s：行缘悟证传，真实操作可直接越级，换世保留历史、限制发挥', dao => {
    let book = beginDao(actor, 10)
    for (const [i, proof] of examples.entries()) {
      book = study(dao, proof, book)
      expect(currentRank(book, dao)).toBe(i + 2)
    }
    const trial = possibleProofs(dao)
    const extreme: Demonstration = { kind: '极致', stance: trial.roots[0], circumstance: 7, answer: trial.branches[0][7][0] }
    book = study(dao, extreme, book)
    expect(currentRank(book, dao)).toBe(7)
    expect(study(dao, extreme).ranks[dao]).toBe(7)
    const taught = addDaoEvent(book, { step: '传', event: 'event:传成', actor, dao, rule: '先后', site: '渡口',
      version: '乙', by: student, proof: book.certificates.at(-1)!.event, result: '弟子异岸独立用成' })
    const child = nextDaoLife(taught)
    expect(child.ranks[dao]).toBe(7)
    expect(currentRank(child, dao)).toBe(1)
    expect(currentRank(setDaoRealm(child, 9), dao)).toBe(6)
    expect(child.log).toEqual(taught.log)
    expect(child.certificates).toEqual(taught.certificates)
    expect(child.principles).toEqual(taught.principles)
    expect(child.main).toBeNull()
    expect(child.uses).toEqual([])
  })
  it('先遇未悟，单按结果、刷重复行为、购买或他人代证不得补齐根基', () => {
    const t = { actor, dao: '丹', site: '泉', rule: '药序' } as const
    let book = addDaoEvent(beginDao(actor), { ...t, step: '缘', source: '公灶', event: 'event:缘' })
    const event = { ...t, event: 'event:行', step: '行', mode: '实事', executor: actor,
      choice: '先护', alternative: '先补', baseline: '失效', effect: '能用' } as const
    book = addDaoEvent(book, event)
    expect(addDaoEvent(book, event)).toBe(book)
    expect(() => addDaoEvent(book, { ...event, baseline: '异文' })).toThrow()
    expect(book.ranks.丹).toBe(0)
    expect(() => addDaoEvent(book, { ...event, event: 'event:买', step: '买' } as unknown as DaoEvent)).toThrow()
    expect(() => addDaoEvent(book, { ...event, event: 'event:徒', actor: student })).toThrow()
    expect(() => addDaoEvent(book, { ...event, event: 'event:托', executor: student })).toThrow()
    const directed = { ...event, event: 'event:真托', executor: student, mandate: { choice: '先护', signal: '火暗', observed: '火暗' } } as const
    expect(addDaoEvent(book, directed).ranks.丹).toBe(0)
    expect(() => addDaoEvent(book, { ...directed, mandate: { ...directed.mandate, observed: '失温' } })).toThrow()
    expect(() => addDaoEvent(book, { ...event, event: 'event:旁听', baseline: '能用' })).toThrow()
    const rehearsed = addDaoEvent(book, { ...event, mode: '试影', event: 'event:影' })
    const held = addDaoEvent(rehearsed, { ...t, event: 'event:悟', step: '悟', run: 'event:影', reason: '火暗先护' })
    expect(held.ranks.丹).toBe(1)
    expect(() => addDaoEvent(held, { ...t, event: 'event:证', step: '证', insight: 'event:悟', proof: examples[0] })).toThrow()
  })
  it('压力、失效边界、起势与真差异必须成立', () => {
    expect(() => study('脉', { kind: '界线', other: '渡口', counter: '风', substitute: '帆' })).toThrow()
    expect(() => study('宗', { kind: '全程', constraints: ['雨', '雨'], stages: ['甲', '乙'] })).toThrow()
    expect(() => study('商', { kind: '根基对照', repeat: 'event:行0' })).toThrow()
    expect(() => study('星', { kind: '极致', stance: [0, 0, 0, 0], circumstance: 3, answer: [0, 0, 0, 0] })).toThrow()
  })
})

describe('F2 • 立道、撤换与锁定', () => {
  function anchored(): DaoHistory {
    const start = study('剑', examples[1])
    return study('剑', examples[1], selectMain(start, '剑', '新渡试势'))
  }
  it('初定只开旧证，做成一事才有八折；不折火候与普通生产', () => {
    const b = study('剑', examples[1])
    const preview = reviewMain(b, '剑', '今身接手')
    expect(preview.ok).toBe(true)
    expect(b.main).toBeNull()
    const selected = selectMain(b, '剑', '今身接手')
    expect(researchTime(selected, '剑', 40000, 60000)).toBe(100000)
    const active = anchored()
    expect(researchTime(active, '剑', 40000, 60000)).toBe(92000)
    expect(researchTime(active, '丹', 40000, 60000)).toBe(100000)
    expect(researchTime(active, '剑', 40000, 60000, false)).toBe(100000)
    expect(() => selectMain(study('剑', examples[1], beginDao(actor, 4)), '剑', '渡口')).toThrow()
    expect(() => selectMain(active, '阵', '旧渡')).toThrow()
    expect(() => selectMain(active, null, '', { danger: true })).toThrow()
    expect(() => selectMain(active, null, '', { engaged: true })).toThrow()
  })
  it('开新时锁定全部实效，超身拒绝整笔且不换主，改回也须重锚', () => {
    const b = anchored()
    const use = { key: '先后', kind: '权柄', dao: '剑', level: 3, known: false, target: '冰墙' } as const
    const a = applyMethods(b, [use])
    expect(() => selectMain(a, null, '')).toThrow()
    expect(() => applyMethods(a, [use, { ...use, target: '桥' }, { ...use, target: '炉' }])).toThrow()
    expect(a.uses).toHaveLength(1)
    expect(() => applyMethods(a, [{ ...use, key: '未悟之法' }])).toThrow()
    expect(() => applyMethods(a, [{ ...use, known: true }])).toThrow()
    const again = selectMain(selectMain(applyMethods(a, []), null, ''), '剑', '重来')
    expect(again.anchor).toBeNull()
    expect(() => applyMethods(again, [use])).toThrow()
    expect(applyMethods(again, [{ ...use, target: '渡口', known: true }]).uses).toHaveLength(1)
  })
  it('通才以两项不同来源立万象，不会因学一门或买三件成品就确立', () => {
    const one = study('剑', examples[0])
    expect(() => selectMain(one, '通', '两手相接')).toThrow()
    const two = study('阵', { kind: '根基对照', repeat: 'event:复测阵' }, one)
    expect(selectMain(two, '通', '接续').main).toBe('通')
  })
})
