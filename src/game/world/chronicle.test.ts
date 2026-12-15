import { describe, expect, it } from 'vitest'
import { ms } from '../contracts'
import {
  IDENTITY_CLUES, chronicledAt, giftAccount, identityStory, jingheChronicle, readChronicle, type ChronicleEvent,
} from './chronicle'

const happened = { year: 5, month: 2 }
const early = { year: 8, month: 7 }
const late = { year: 10, month: 1 }
const letter: ChronicleEvent = {
  id: 'letter', occurred: happened, status: 'actual', category: 'news', life: 1, person: '清玄', place: '北岸',
  accounts: [
    { reader: '我', learned: late, title: '渡口已空', text: '亲至，船不在。', source: '亲见', evidence: 'event:看' },
    { reader: '我', learned: early, title: '渡口有船', text: '有人说船仍在。', source: '闻', evidence: 'event:信' },
    { reader: '清玄', learned: happened, title: '不曾送信', text: '未寄出', source: '亲见', evidence: 'event:清玄' },
  ],
}
describe('Q1/Q2 · 当年页只纳本人已经知道的事', () => {
  it('the Jinghe example does not reveal the inscription until the ebb in autumn', () => {
    expect(jingheChronicle({ year: 4, month: 12 }).entries).toEqual([])
    expect(jingheChronicle({ year: 42, month: 12 }).entries.map(e => e.id)).toEqual(['gift'])
    expect(jingheChronicle({ year: 49, month: 7 }).entries.map(e => e.id)).toEqual(['gift'])
    const page = jingheChronicle()
    expect(page.entries.map(e => [e.id, e.occurred.year, e.learned.year])).toEqual([['gift', 5, 5], ['stele', 42, 49]])
    expect(page.entries[1].learned.month).toBe(8)
    expect(page.entries[1].source).toContain('碑')
    expect(page.entries[1].text).toContain('末署清玄')
    expect(page.entries[1].text).not.toMatch(/亲刻|候潮剑救|确有三舟/)
    expect(Object.keys(page.columns)).toEqual(['此身生平', '人地', '大道作品', '万象', '未竟'])
  })
  it('does not embellish a message left at the relay as a handover or as a dialogue', () => {
    expect(giftAccount({ route: 'relay', present: true, selectedDialogue: true })).toBe('剑付芦津驿，候清玄来取。')
    expect(giftAccount({ route: 'delivered', present: false, selectedDialogue: true })).not.toContain('等船')
    expect(giftAccount({ route: 'delivered', present: true, selectedDialogue: false })).not.toContain('等船')
    expect(giftAccount({ route: 'delivered', present: true, selectedDialogue: true })).toContain('等船')
  })
  it('late proof and old letter coexist without leaking another reader’s secrets', () => {
    const before = readChronicle([letter], '我', early).entries[0]
    expect(before.learned).toEqual(early)
    expect(before.variants).toHaveLength(1)
    expect(JSON.stringify(before)).not.toMatch(/未寄出|船不在/)
    const after = readChronicle([letter], '我', late).entries[0]
    expect(after.variants.map(v => v.source)).toEqual(['闻', '亲见'])
    expect(after.learned).toEqual(early)
    expect(after.source).toBe('闻')
    expect(readChronicle([letter], '旁人', late).entries).toEqual([])
  })
  it('two late accounts sort by occurrence; a planned item never becomes a page and a trial remains a trial', () => {
    const other = { ...letter, id: 'other', occurred: { year: 2, month: 1 } }
    const page = readChronicle([letter, other, { ...letter, id: 'not-yet', status: 'draft' },
      { ...letter, id: 'trial-win', status: 'trial', category: 'victory' }], '我', late)
    expect(page.entries.map(e => e.id)).toEqual(['other', 'letter'])
    expect(page.trials[0]).toMatchObject({ title: '试影', text: '若迟收一息。', realVictory: false })
    expect(page.entries.every(e => !e.realVictory)).toBe(true)
  })
  it('treats an accepted ritual once per occurrence and does not fill missing life pages', () => {
    const ritual = { ...letter, category: 'rebirth', ritualId: '身一', life: 3 } as const
    const reverse = { ...ritual, id: 'other', life: 1, category: 'news' } as const
    expect(() => readChronicle([ritual, { ...ritual, id: 'echo' }], '我', late)).toThrow(/仪式/)
    expect(readChronicle([ritual, reverse], '我', late).missingLives).toEqual([2])
    expect(() => readChronicle([letter, letter], '我', late)).toThrow(/事件/)
  })
  it('knows G03 absolute time, rejects impossible dates and knowledge before occurrence', () => {
    expect(chronicledAt(ms(0n))).toMatchObject({ year: 1, month: 1, day: 1, millisOfDay: 0 })
    expect(chronicledAt(ms(12n * 3_600_000n))).toMatchObject({ year: 2, month: 1 })
    expect(() => readChronicle([letter], '我', { year: 1, month: 13 })).toThrow()
    expect(() => readChronicle([{ ...letter, occurred: late }], '我', late)).toThrow(/获知/)
    expect(() => readChronicle([{ ...letter, occurred: { ...happened, day: 31 } }], '我', late)).toThrow()
  })
  it('four independent clues work in any order; repeats are not proof and both answers remain hypotheses', () => {
    expect(identityStory(['北崖拓片', '水印', '水印', '深渊星孔']).hypotheses).toEqual([])
    expect(identityStory([...IDENTITY_CLUES].reverse())).toEqual(identityStory(IDENTITY_CLUES))
    expect(identityStory(IDENTITY_CLUES).hypotheses).toEqual(['猜测：有人补过', '猜测：此书原有两面'])
    expect(identityStory([]).protected).toBe(true)
  })
})

it('Q2 · proof of a real win is not inferred from the title, origin label, or a later unseen note', () => {
  const fake: ChronicleEvent = { ...letter, category: 'victory', accounts: [
    { ...letter.accounts[1], evidence: 'event:发信', source: '听说已经胜了', title: '亲见全胜' },
    { ...letter.accounts[0], evidence: 'event:战报', witnessedResolution: true },
  ] }
  expect(readChronicle([fake], '我', early).entries[0].realVictory).toBe(false)
  expect(readChronicle([fake], '我', late).entries[0].realVictory).toBe(true)
})

it('Q2 · the reader sees a promised matter close only after receipt of its later outcome', () => {
  const promise: ChronicleEvent = { ...letter, category: 'promise', accounts: [
    letter.accounts[1], { ...letter.accounts[0], resolved: true },
  ] }
  expect(readChronicle([promise], '我', early).columns.未竟).toEqual(['letter'])
  expect(readChronicle([promise], '我', late).columns.未竟).toEqual([])
})
