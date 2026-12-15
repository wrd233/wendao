import { describe, expect, it } from 'vitest'
import { PATHS, DAOS, checkRoute, possibleProofs, resolveTrial, findNine, alternativeScenarios,
  evaluateEvidence, type PersonalEvidence } from './index'

describe('F3 / D3 • 删掉门槛重新求解', () => {
  it.each(PATHS)('%s：专精零兼修，或普通通才，从零推演至天门，每种缺口均真实截住该关', path => {
    const scenarios = alternativeScenarios(path)
    expect(scenarios.map(s => s.result.reached)).toEqual([11, 11, 11, 3, 5, 7, 8, 9, 10, 10])
    expect(scenarios.map(s => s.result.missing)).toEqual([
      '已达', '已达', '已达', '合流', '入世', '立界', '初境', '入法', '明证', '九劫',
    ])
    const steps = scenarios[1].result.steps
    expect(steps[1].qi).toBe(1890)
    expect(steps[9]).toMatchObject({ gate: '入法', paid: 238, ordinary: 9, budget: 7 })
    expect(steps[10]).toMatchObject({ paid: 32400, proved: 7, used: 2, budget: 9 })
    for (const other of DAOS.filter(d => d !== path)) {
      expect(checkRoute(path, { without: [other, '自身塔胜', '掌门', '经商'] }).reached).toBe(11)
    }
    expect(checkRoute(path, { without: ['原身'] })).toMatchObject({ reached: 1, missing: '周天' })
    expect(checkRoute(path, { without: ['对照有效'] })).toMatchObject({ reached: 4, missing: '分念' })
  })
  it.each(PATHS)('%s：144 起势 × 8 况，有三处真实反例且不存在一招通吃', path => {
    const trial = possibleProofs(path)
    expect(trial.fixed).toBe(0)
    expect(trial.solutions).toHaveLength(8)
    expect(trial.roots.length).toBe(path === '脉' ? 7 : 2)
    expect(trial.examples).toHaveLength(6)
    for (const e of trial.examples) {
      expect(resolveTrial(path, e.then, e.before).every(Boolean)).toBe(true)
      expect(resolveTrial(path, e.now, e.before).every(Boolean)).toBe(false)
      expect(resolveTrial(path, e.now, e.after).every(Boolean)).toBe(true)
    }
  })
  it('通才 111 同段接续，不会拿两次交付', () => {
    expect(resolveTrial('通', 7, [1, 1, 2, 1])).toEqual([true, true, true, true])
    expect(resolveTrial('通', 7, [2, 1, 1, 1])).toEqual([true, true, false, true])
    expect(() => resolveTrial('通', 8, [1, 1, 2, 1])).toThrow()
    expect(() => resolveTrial('通', 7, [4, 1, 2, 1])).toThrow()
  })
  it('最低根基 44、九份识、三变已知，按余量及剩识求出可付的最稳序列', () => {
    expect(findNine()).toMatchObject({ legal: 5123, passed: 8, best: { sequence: '引承承引消引引引引', least: 2 } })
    expect(findNine(0).passed).toBe(0)
  })
  it('实绩与假设分开：本人三变有实地有合变才明证；历世保資格但九劫要今生亲历', () => {
    const old: PersonalEvidence = { actor: 'person:沈砚', event: 'event:旧渡', mode: '实事', principle: '移交', path: '通',
      life: 1, kind: '变证', changed: ['身', '地'], joint: true, effect: '护过险渡', originalFails: true }
    const late: PersonalEvidence = { ...old, life: 2, event: 'event:新渡', changed: ['时'], joint: false, mode: '法境' }
    const query = (facts: readonly PersonalEvidence[]) => evaluateEvidence('person:沈砚', '通', '移交', facts)
    expect(query([old, late])).toBe(true)
    expect(query([old, { ...late, actor: 'person:弟子' }])).toBe(false)
    expect(query([old, { ...late, principle: '别法' }])).toBe(false)
    expect(query([old, { ...late, mode: '试影' }])).toBe(false)
    expect(query([{ ...old, mode: '法境' }, late])).toBe(false)
    expect(query([{ ...old, kind: '一理极致' }])).toBe(true)
    expect(query([{ ...old, kind: '终身修正' }])).toBe(true)
  })
})
