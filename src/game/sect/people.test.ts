import { describe, expect, it } from 'vitest'
import {
  admitPupil, allocateName, chooseAction, completeStudy, decideRecognition, dismissPupil, emptySchool,
  encounter, memoryCard, nextCalling, personRecord, qingxuanChoice, recognitionExample,
  resolveDanger, seatExample, seatLimit, studySession, type Candidate, type DecisionScene,
} from './index'

describe('N2 本人当时所知，而非全知剧本', () => {
  it('清玄原约守阵，闻故人落水违命；真实替手到场才交印', () => {
    expect(qingxuanChoice('guard')).toMatchObject({ choice: 'guard', scores: { guard: 7 } })
    expect(qingxuanChoice('rescue')).toMatchObject({
      choice: 'rescue', scores: { guard: 1, rescue: 6 }, disobeys: true, breaches: true,
    })
    expect(qingxuanChoice('handover')).toMatchObject({
      choice: 'handover', scores: { handover: 9 }, disobeys: false, breaches: false,
    })
    for (const s of ['guard', 'rescue', 'handover'] as const) {
      expect(qingxuanChoice(s).reason).not.toMatch(/[+\-0-9]|分数/)
    }
  })
  const one: Candidate = { id: 'stay', description: '守岸', risk: 0, basis: [
    { kind: 'proficient', at: 1, learned: 1, source: '守岸三年' },
    { kind: 'order', at: 2, learned: 2, source: '师父下令' },
  ] }
  const other: Candidate = { id: 'go', description: '开船', risk: 1, basis: [
    { kind: 'habit', at: 0, learned: 0, source: '曾开船' },
    { kind: 'proficient', at: 0, learned: 0, source: '会开船' },
    { kind: 'emergency', at: 1, learned: 6, source: '事后来信', firsthand: true },
    { kind: 'vow', at: 10, learned: 10, source: '此后才立志' },
  ] }
  const scene: DecisionScene = { actor: '清玄', seed: '月末', at: 2, accepts: 1, options: [one, other] }
  it('移去明确师命保留反事实；不会用后来的信，更不会透漏未来的愿望', () => {
    const d = chooseAction(scene)
    expect(d).toMatchObject({ choice: 'stay', withoutOrder: 'go', scores: { stay: 4, go: 2 } })
    expect(JSON.stringify(d)).not.toContain('事后来信')
    expect(chooseAction({ ...scene, at: 6 }).choice).toBe('go')
  })
  it('建议只计尚未做过的事；同一项不能叠加，听闻不作亲见', () => {
    const advice = { kind: 'advice', at: 1, learned: 1, source: '荐书' } as const
    const rumor = { kind: 'emergency', at: 1, learned: 1, source: '路过听说' } as const
    const option = { ...other, basis: [advice, advice, rumor] }
    expect(chooseAction({ ...scene, options: [option] }).scores.go).toBe(1)
    expect(chooseAction({ ...scene, options: [{ ...option, tried: true }] }).scores.go).toBe(0)
  })
  it('损失过限、失权、未到与不会的方法直接剔除；无路先求援', () => {
    for (const blocked of ['injured', 'absent', 'forbidden', 'untrained'] as const) {
      const retreat = chooseAction({ ...scene, accepts: 0, options: [{ ...one, blocked }, other] })
      expect(retreat).toMatchObject({ choice: 'help', scores: {} })
    }
  })
  it('并列先不伤人，再守早约，最后用本人和事件种；排列不改结果', () => {
    const keep = (id: string, at: number): Candidate => ({
      ...one, id, basis: [{ kind: 'promise', at, learned: 2, source: id }],
    })
    const earlier = keep('旧约', 0)
    const later = keep('新约', 1)
    expect(chooseAction({ ...scene, options: [later, earlier] }).choice).toBe('旧约')
    const unsafe = { ...earlier, basis: [...earlier.basis,
      { kind: 'harm', at: 1, learned: 1, source: '伤人' } as const,
      { kind: 'emergency', at: 1, learned: 1, source: '亲见', firsthand: true } as const,
      { kind: 'habit', at: 1, learned: 1, source: '惯例' } as const] }
    expect(chooseAction({ ...scene, options: [unsafe, later] }).choice).toBe('新约')
    const pair = [keep('海', 1), later]
    expect(chooseAction({ ...scene, options: pair })).toEqual(chooseAction({ ...scene, options: [...pair].reverse() }))
  })
  it('两道不同题连续自选同一方向，且看见代价，才成新愿', () => {
    const a = { caseId: '甲', path: '护药', willing: true, costKnown: true }
    expect(nextCalling([a, a])).toBeNull()
    expect(nextCalling([a, { ...a, caseId: '乙', costKnown: false }])).toBeNull()
    expect(nextCalling([a, { ...a, caseId: '乙' }])).toBe('护药')
  })
})

describe('N1/N3 人有来历，私历分开', () => {
  it('同一事实只拆一次实名及份额；不足不生人', () => {
    const pool = { count: 2, share: 10, named: [] }
    const next = allocateName(pool, '夜渡', '清玄', 7)
    expect(next).toMatchObject({ count: 1, share: 3 })
    expect(allocateName(next, '夜渡', '换脸', 1)).toBe(next)
    expect(allocateName(next, '夜守', '清玄', 1)).toBe(next)
    expect(() => allocateName(next, '夜雨', '许平', 4)).toThrow()
  })
  it('旧信、相助与旧怨并存，未获准不翻笔记，迟知按发生时定位', () => {
    const person = personRecord('清玄', '护渡口', '芦津')
    const recent = encounter(person, { id: '救人', at: 42, learned: 42, text: '相助', source: '亲历', shared: true })
    const late = encounter(recent, { id: '失约', at: 5, learned: 49, text: '旧怨', source: '家书', shared: false })
    const withNote = { ...late, notes: ['私记'], notesAllowed: true }
    expect(memoryCard(late, 42).events.map(e => e.text)).toEqual(['相助'])
    expect(memoryCard(late, 49).events.map(e => e.text)).toEqual(['旧怨', '相助'])
    expect(memoryCard(late, 49).notes).toEqual([])
    expect(memoryCard(withNote, 40).notes).toEqual([])
    expect(memoryCard(withNote, 49).notes).toEqual(['私记'])
    expect(JSON.stringify(memoryCard(withNote, 49))).not.toMatch(/好感|affinity/)
    expect(encounter(late, recent.events[0])).toBe(late)
  })
  it('相认要求两处独立证据、至少一处非公开、无强反证、故人有意开口', () => {
    expect(recognitionExample('repeat').recognized).toBe(false)
    expect(recognitionExample('public').recognized).toBe(false)
    expect(recognitionExample('counter').recognized).toBe(false)
    expect(recognitionExample('private')).toMatchObject({ recognized: true, speaker: '清玄' })
    const input = { oldFriend: '清玄', witnessedPrivate: true, willing: true, contrary: false,
      evidence: [{ observation: '甲', origin: '甲', public: false }, { observation: '乙', origin: '乙', public: true }] }
    for (const patch of [{ willing: false }, { contrary: true }, { witnessedPrivate: false },
      { evidence: input.evidence.map(x => ({ ...x, observation: '重复亮剑' })) },
      { evidence: input.evidence.map(x => ({ ...x, origin: '同一把剑' })) }]) {
      expect(decideRecognition({ ...input, ...patch }).recognized).toBe(false)
    }
  })
  it('真险每源抵二，深缘未决不抹人物、不重复耗符', () => {
    const test = { danger: 4, method: true, charms: 1, support: [], safeExit: false, deep: true }
    expect(resolveDanger(test)).toMatchObject({ outcome: 'safe', used: 1 })
    expect(resolveDanger({ ...test, charms: 0 })).toMatchObject({ outcome: 'pending', left: 2 })
    expect(resolveDanger({ ...test, danger: 6, charms: 0, support: ['同一人', '同一人'] }).left).toBe(2)
    expect(resolveDanger({ ...test, charms: 0, support: ['师父'] }).outcome).toBe('safe')
    expect(resolveDanger({ ...test, charms: 0, safeExit: true }).restMonths).toBe(1)
  })
})

describe('N1/N2 传习与席位', () => {
  const proof = { mutual: true, sharedEvent: '同守火', method: '护火', authorized: true, knewBefore: false }
  it('出师且另授成才能开席，每人只算一回，不凭逐出或死亡洗席', () => {
    expect(seatExample()).toEqual([3, 4, 4, 5, 5, 6, 6])
    let s = emptySchool()
    for (const pupil of ['甲', '乙', '丙']) s = admitPupil(s, pupil, proof)
    expect(() => admitPupil(s, '丁', proof)).toThrow()
    const left = dismissPupil(s, '甲', 'expelled')
    expect(() => admitPupil(left, '丁', proof)).toThrow()
    expect(admitPupil(left, '甲', proof).length).toBe(3)
    const dead = dismissPupil(s, '乙', 'deceased')
    expect(() => admitPupil(dead, '乙', proof)).toThrow()
    expect(() => admitPupil(dead, '丁', proof)).toThrow()
    const learned = completeStudy(s, '甲', '另一处护火', null)
    expect(seatLimit(learned)).toBe(3)
    expect(seatLimit(completeStudy(learned, '甲', '另一处护火', '教会阿七'))).toBe(4)
  })
  it('双方自愿，至少一项能合法教的新方法，有同做之事', () => {
    for (const patch of [{ mutual: false }, { sharedEvent: '' }, { authorized: false }, { knewBefore: true }]) {
      expect(() => admitPupil(emptySchool(), '甲', { ...proof, ...patch })).toThrow()
    }
    const old = Array.from({ length: 8 }, (_, i) => ({ id: String(i), method: '观云', status: 'active' as const,
      graduation: null, transmission: null }))
    expect(() => admitPupil(old, '新徒', proof)).toThrow()
    expect(old).toHaveLength(8)
  })
  it('试讲零代价，真实讲道占本人一分钟六十识，各听者用自己的工位与材料', () => {
    const lesson = { version: '回潮甲二', authorized: true, mind: 90, availableSeconds: 60, listeners: [
      { name: '甲', workstation: true, material: true, replicated: true, understoodChange: true },
      { name: '乙', workstation: true, material: true, replicated: true, understoodChange: false },
      { name: '丙', workstation: true, material: false, replicated: true, understoodChange: true },
    ] }
    expect(studySession(lesson, true)).toMatchObject({ mind: 90, seconds: 0, results: [] })
    expect(studySession(lesson)).toMatchObject({ mind: 30, seconds: 60, results: ['悟', '习', '未成'] })
    expect(() => studySession({ ...lesson, authorized: false })).toThrow()
  })
})
