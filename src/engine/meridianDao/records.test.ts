import { afterEach, describe, expect, it, vi } from 'vitest'
import { saveSession } from '../../store/saveSession'
import type { GameState } from '../../types/game'
import { openBook } from '../chronicle/biography'
import { exportTiandao } from '../chronicle/tiandaoExport'
import { checkTiandaoBeats } from '../chronicle/tiandaoSchema'
import { resetMortalLife } from '../prestigeEngine'
import { createInitialState, parseSave, resumeCultivation, SAVE_KEY, serializeSave } from '../saveEngine'
import { openMeridianPage, readMeridianCover, sealMeridianPage } from './archive'
import {
  availableActs, availableHearts, meridianKey, readMeridianBook, validChoices, validMeridianName, writeMeridianBook,
  type MeridianAction, type MeridianBook,
} from './records'
import { FORCE, STRATEGIES } from './strategies'
import type { TrialId } from './trial'

const time = 1790000000000
function visit() {
  const files = new Map<string, string>()
  vi.stubGlobal('window', {})
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => files.get(key) ?? null,
    setItem: (key: string, value: string) => files.set(key, value),
  })
  vi.spyOn(Date, 'now').mockReturnValue(time)
  saveSession.load()
  const s = resumeCultivation(createInitialState(time - 1200), time)
  expect(saveSession.write(serializeSave(s, time))).toBe('ready')
  return { files, s }
}
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  saveSession.load()
})

function take(s: GameState, book: MeridianBook, action: MeridianAction) {
  const reply = writeMeridianBook(s, book, action)
  if (!reply.ok) throw new Error(reply.error)
  return reply.book
}
function pass(s: GameState, id: TrialId, moves = STRATEGIES[id]) {
  let book = take(s, readMeridianBook(s), { type: 'start', id })
  for (const move of moves) book = take(s, book, { type: 'move', move })
  expect(book.active?.status).toBe('won')
  return book
}
function reject(s: GameState & { saveEpoch?: number; saveStatus?: string }, book: MeridianBook, action: MeridianAction) {
  const prior = localStorage.getItem(meridianKey)
  expect(writeMeridianBook(s, book, action).ok).toBe(false)
  expect(localStorage.getItem(meridianKey)).toBe(prior)
}
const story = (s: GameState) => openBook(s).pages.map(p => p.paragraphs.join('')).join('')

describe('脉法题记与手记', () => {
  it('两至八个汉字，按字计数；不收异文、空格、隐形字符、链接、行话或标记', () => {
    for (const title of ['归藏', '蛰龙息', '𠀀松', '千峰同守一潭秋月']) expect(validMeridianName(title)).toBe(true)
    for (const title of [null, {}, '', '息', '千峰同守一潭秋月息', '蛰 龙', '雪\u200d霁', '归藏\n',
      '令牌API', '脚本', '调试诀', '账本', '代码', '接口', '數據庫', '入账', '密码', '灯１２', '寒<潭>', 'https://a.cn']) {
      expect(validMeridianName(title), String(title)).toBe(false)
    }
  })

  it('法名落墨、入戏均沿用戏中人口吻，并为题名另挡网址、私密字样', () => {
    for (const title of ['听松诀', '照胆息', '𠀀松', '千峰同守一潭秋月']) {
      expect(() => checkTiandaoBeats([{ text: title }])).not.toThrow()
      expect(validMeridianName(title)).toBe(true)
    }
    for (const term of ['交易流水', '资产负债', '任务队列', '凭证号', '状态机', '应收款', '命令行', '哈希']) {
      const title = `玄${term}诀`
      expect(() => checkTiandaoBeats([{ text: title }])).toThrow()
      expect(validMeridianName(title)).toBe(false)
    }
    expect(validMeridianName('归藏密钥')).toBe(false)
    expect(validMeridianName('隔溪网址')).toBe(false)
  })

  it('未得亲证时不越试、不代落款；第一试后即得蛰龙息，二、四试后能改心性', () => {
    const { s, files } = visit()
    const unopened = readMeridianBook(s)
    expect(exportTiandao(s).meridian).toEqual([])
    expect(files.has(meridianKey)).toBe(false)
    expect(availableHearts(unopened)).toEqual([])
    expect(availableActs(unopened)).toEqual([])
    reject(s, unopened, { type: 'start', id: 2 })
    reject(s, unopened, { type: 'rename', name: '池底月' })
    reject(s, unopened, { type: 'choose', act: 1, choice: 'lend' })
    const first = pass(s, 1)
    expect(first.name).toBe('蛰龙息')
    expect(availableHearts(first)).toEqual(['守神'])
    expect(availableActs(first)).toEqual([1])
    reject(s, first, { type: 'heart', heart: '炼体' })
    reject(s, first, { type: 'rename', name: '一' })
    reject(s, first, { type: 'choose', act: 2, choice: 'guard' })
    expect(availableHearts(pass(s, 2))).toEqual(['守神', '炼体'])
    const trained = take(s, readMeridianBook(s), { type: 'heart', heart: '炼体' })
    expect(trained.heart).toBe('炼体')
    expect(availableActs(pass(s, 3))).toEqual([1, 2])
    expect(availableHearts(pass(s, 4))).toEqual(['守神', '炼体', '生息'])
    const living = take(s, readMeridianBook(s), { type: 'heart', heart: '生息' })
    take(s, living, { type: 'rename', name: '池底月' })
    expect(readMeridianCover(s)).toEqual({ name: '池底月', count: 4, heart: '生息' })
    expect(availableActs(pass(s, 5))).toEqual([1, 2, 3])
    expect(pass(s, 6).proofs.map(p => p.id)).toEqual([1, 2, 3, 4, 5, 6])
  })

  it('中途合卷后由已走的每一息重演；胜局不能续写，重试不覆亲证', () => {
    const { s } = visit()
    const book = take(s, readMeridianBook(s), { type: 'start', id: 1 })
    const started = take(s, book, { type: 'move', move: STRATEGIES[1][0] })
    const revived = saveSession.load().state
    expect(readMeridianBook(revived)).toEqual(started)
    let next = readMeridianBook(revived)
    for (const move of STRATEGIES[1].slice(1)) next = take(revived, next, { type: 'move', move })
    reject(revived, next, { type: 'move', move: STRATEGIES[1][0] })
    const old = next.proofs
    expect(pass(revived, 1).proofs).toEqual(old)
    expect(take(revived, readMeridianBook(revived), { type: 'leave' }).active).toBeNull()
    expect(readMeridianBook(revived).proofs).toEqual(old)
  })
})

describe('真实落墨，已判之事不再改写', () => {
  it('六试三折：名随新题，旧事留旧名；手记、列传、山河纪与天道底稿互证，不携私字或改动主卷', () => {
    const { s, files } = visit()
    const original = serializeSave(s, time)
    const named = take(s, pass(s, 1), { type: 'rename', name: '白石听泉' })
    const given = take(s, named, { type: 'choose', act: 1, choice: 'lend' })
    reject(s, given, { type: 'choose', act: 1, choice: 'half' })
    expect(validChoices(given, 1)).toEqual(['lend'])
    pass(s, 2)
    const guard = pass(s, 3)
    expect(guard.proofs[2]).toMatchObject({ route: 'guard', days: 7, rerouteDay: 1 })
    expect(validChoices(guard, 2)).toEqual(['guard'])
    expect(story(s)).not.toContain('请芷药')
    reject(s, guard, { type: 'choose', act: 2, choice: 'force' })
    take(s, guard, { type: 'choose', act: 2, choice: 'guard' })
    pass(s, 4)
    const renamed = take(s, pass(s, 5), { type: 'rename', name: '秋水归山' })
    take(s, renamed, { type: 'choose', act: 3, choice: 'stone' })
    pass(s, 6)
    const bytes = files.get(meridianKey)
    const fresh = parseSave(original, time)!
    const annals = exportTiandao(fresh).meridian
    expect(annals.map(n => n.title)).toEqual(['自题脉法', '寒潭一缕', '第八日，有人来救', '寒潭入周天'])
    expect(story(fresh)).toContain('自题脉法《秋水归山》')
    expect(story(fresh)).toContain('《白石听泉》只一页，全借了陆青松')
    expect(story(fresh)).toContain('改道守神七日。第八日，同门来救')
    expect(story(fresh)).toContain('刻《秋水归山》于石壁')
    for (const { text } of annals) expect(story(fresh)).toContain(text)
    expect(openBook(fresh).lands.filter(l => l.subtitle === '脉修手记')).toHaveLength(4)
    expect(JSON.stringify(annals)).not.toMatch(/seed|owner|history|check|active|revision|gate|verb|epoch|beforeReplace/)
    expect(readMeridianBook(fresh).actNames).toEqual({ 1: '白石听泉', 2: '白石听泉', 3: '秋水归山' })
    expect(files.get(meridianKey)).toBe(bytes)
    expect(files.get(SAVE_KEY)).toBe(original)
    expect(serializeSave(s, time)).toBe(original)
  })

  it('强冲不记守神，半句不写全法，留息不写刻石；重受七日不涂改旧事', () => {
    const { s } = visit()
    take(s, pass(s, 1), { type: 'choose', act: 1, choice: 'half' })
    pass(s, 2)
    const force = pass(s, 3, FORCE)
    expect(validChoices(force, 2)).toEqual(['force'])
    reject(s, force, { type: 'choose', act: 2, choice: 'guard' })
    take(s, force, { type: 'choose', act: 2, choice: 'force' })
    const retried = pass(s, 3)
    expect(retried.active?.proof?.route).toBe('guard')
    expect(retried.proofs[2].route).toBe('force')
    pass(s, 4)
    const keep = take(s, pass(s, 5), { type: 'choose', act: 3, choice: 'breath' })
    reject(s, keep, { type: 'choose', act: 3, choice: 'stone' })
    expect(story(s)).toMatch(/半句收息诀.*燃血强冲，断骨续脉.*阿生背我.*只留在一念呼吸里/)
    expect(story(s)).not.toMatch(/改道守神七日|刻《蛰龙息》于石壁|全借了/)
  })

  it('第一日断、第二日才改道；隔年补题，不把当年等来的七日挪到落笔那一年', () => {
    const { s } = visit()
    pass(s, 1)
    pass(s, 2)
    const moves = STRATEGIES[3].slice()
    moves[0] = { gate: 'main', verb: 'rest' }
    moves[5] = { gate: 'mind', verb: 'borrow' }
    const witness = pass(s, 3, moves)
    expect(witness.proofs[2]).toMatchObject({ rerouteDay: 2, route: 'guard' })
    const later = { ...s, lives: { ...s.lives!, elapsed: 1800 } }
    take(later, witness, { type: 'choose', act: 2, choice: 'guard' })
    const notes = exportTiandao(later).meridian
    expect(notes[1]).toMatchObject({ year: 1, title: '遗迹七日' })
    expect(notes[1].text).toContain('第二日改道')
    expect(notes[2]).toMatchObject({ year: 2, title: '第八日，有人来救' })
    expect(story(later)).toContain('二年，再记遗迹旧事')
  })

  it('轮回只承已证之法，未完一息不随新身；列传与改题按实际世次纪年', () => {
    const { s } = visit()
    const first = take(s, pass(s, 1), { type: 'choose', act: 1, choice: 'lend' })
    take(s, first, { type: 'start', id: 2 })
    const next = resetMortalLife(s, createInitialState(time + 2500), null, 0)
    expect(saveSession.write(serializeSave(next, time + 2500))).toBe('ready')
    const reopened = readMeridianBook(next)
    expect(reopened.active).toBeNull()
    expect(reopened.proofs).toEqual(first.proofs)
    take(next, reopened, { type: 'rename', name: '青简' })
    const [then, now] = openBook(next).pages
    expect(then.paragraphs.join('')).toContain('《蛰龙息》只一页')
    expect(then.paragraphs.join('')).not.toContain('《青简》')
    expect(now.paragraphs.join('')).toContain('《青简》')
    expect(now.paragraphs.join('')).not.toContain('陆青松')
    expect(exportTiandao(next).meridian.map(line => line.life)).toEqual([1, 2])
  })
})

describe('伴生手记的界限', () => {
  it('初入山门尚无首息，第一次自然行气、自动落卷与刷新均不换人', () => {
    const { files } = visit()
    const fresh = createInitialState(time)
    expect(saveSession.write(serializeSave(fresh, time))).toBe('ready')
    const open = take(fresh, readMeridianBook(fresh), { type: 'start', id: 1 })
    const ticked = resumeCultivation(fresh, time + 1000)
    const next = take(ticked, open, { type: 'move', move: STRATEGIES[1][0] })
    expect(saveSession.write(serializeSave(ticked, time + 1000))).toBe('ready')
    const second = take(ticked, next, { type: 'move', move: STRATEGIES[1][1] })
    expect(readMeridianBook(saveSession.load().state)).toEqual(second)
    expect(files.get(SAVE_KEY)).not.toMatch(/meridian-book|actNames|rerouteDay/)
  })

  it('换卷、换身、失去写权、主卷异动、他页先落笔，都不能凭旧画面续写', () => {
    const { s, files } = visit()
    const book = pass(s, 1)
    const edit: MeridianAction = { type: 'rename', name: '月生' }
    const newer = take(s, book, edit)
    reject(s, book, edit)
    reject({ ...s, saveEpoch: 1 }, newer, edit)
    reject({ ...s, saveStatus: 'stale' }, newer, edit)
    const other = { ...s, idleClock: { ...s.idleClock!, seed: 73 } }
    expect(readMeridianCover(other).count).toBe(0)
    expect(exportTiandao(other).meridian).toEqual([])
    reject(other, newer, edit)
    reject(other, readMeridianBook(other), { type: 'start', id: 1 })
    const successor = { ...s, reincarnationCount: 1 }
    expect(readMeridianBook(successor).proofs).toEqual([])
    files.set(SAVE_KEY, '另一卷')
    reject(s, newer, edit)
    files.set(SAVE_KEY, saveSession.original()!)
    files.set(SAVE_KEY + ':beforeReplace', '新来之卷')
    expect(readMeridianBook(s).proofs).toEqual([])
    expect(exportTiandao(s).meridian).toEqual([])
    reject(s, newer, edit)
  })

  it('截断、过长、错字或不合法的行动不可冒领；保留破损原件', () => {
    const { s, files } = visit()
    const book = pass(s, 1)
    const page = openMeridianPage(s)!.page
    const original = files.get(meridianKey)!
    for (const damaged of ['{', '云'.repeat(20000), original.replace('蛰龙息', '借字'),
      sealMeridianPage({ ...page, name: 'API' }),
      sealMeridianPage({ ...page, choices: { 3: 'stone' } }),
      sealMeridianPage({ ...page, proofs: [{ ...page.proofs[0], year: 9 }] }),
      sealMeridianPage({ ...page, proofs: [{ ...page.proofs[0], history: [] }] }),
      sealMeridianPage({ ...page, proofs: [{ ...page.proofs[0], route: 'force' }] }),
      sealMeridianPage({ ...page, proofs: [{ ...page.proofs[0],
        history: STRATEGIES[1].map(() => ({ gate: 'main', verb: 'rest' })) }] }),
    ]) {
      files.set(meridianKey, damaged)
      expect(readMeridianBook(s).error).toBeTruthy()
      expect(exportTiandao(s).meridian).toEqual([])
      reject(s, book, { type: 'start', id: 1 })
    }
    // Syntactically possible, but the actual reducer never awards this path.
    const bogus = sealMeridianPage({ ...page, proofs: [{ ...page.proofs[0],
      history: STRATEGIES[1].map(() => ({ gate: 'body', verb: 'rest' })) }] })
    files.set(meridianKey, bogus)
    expect(readMeridianBook(s).proofs).toEqual([])
    expect(readMeridianBook(s).error).toBeTruthy()
    expect(files.get(meridianKey)).toBe(bogus)
  })

  it('改画面不能凭空增加亲证；空间不足、禁用读写时不改主卷', () => {
    const { s, files } = visit()
    const first = pass(s, 1)
    const prior = files.get(meridianKey)
    first.proofs.push(...first.proofs, ...first.proofs)
    reject(s, first, { type: 'choose', act: 2, choice: 'guard' })
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('full') })
    reject(s, first, { type: 'start', id: 2 })
    vi.spyOn(localStorage, 'getItem').mockImplementation(() => { throw new Error('denied') })
    expect(readMeridianBook(s).error).toBeTruthy()
    expect(exportTiandao(s).meridian).toEqual([])
    expect(files.get(meridianKey)).toBe(prior)
    expect(files.get(SAVE_KEY)).toBe(saveSession.original())
  })
})
