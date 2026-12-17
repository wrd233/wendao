import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { saveSession } from '../../store/saveSession'
import { useWorldStore as store } from '../../store/worldStore'
import { createInitialState, parseSave, SAVE_KEY, serializeSave } from '../saveEngine'
import { blank, identity, marketKey, openPage, play as oldPlay, replay as oldReplay, sealPage, type Night } from './archive'
import { choose } from './balance'
import { play, replay } from './pokerArchive'
import { openLesson, tryLesson } from './pokerLesson'
import { appraise } from './pokerScore'
import { act } from './pokerSession'
import { nextAction } from './pokerSweep'
import type { Action } from './pokerTypes'
import { readMarketBook, writeMarketBook, type MarketAction, type MarketBook } from './pokerWorld'
import type { Action as OldAction } from './types'
import * as legacy from './world'

const now = 1798471800000
const original = store.getState()
const files = new Map<string, string>()
const get = (key: string) => files.get(key) ?? null
const start = { type: 'start', difficulty: 1, school: '血契豪赌' } as const

function visit(seed = 0) {
  const game = createInitialState(now)
  files.set(SAVE_KEY, serializeSave({
    ...game, realmIndex: 3, spiritStones: 100, unlockedSystems: [...game.unlockedSystems, 'market'],
    idleClock: { seed, farms: 0, furnace: 0, bountySec: 0, sweepRuns: 0, dropSec: 0, drops: 0 },
  }, now))
  const loaded = saveSession.load()
  expect(loaded.saveStatus).toBe('ready')
  store.setState({ ...loaded.state, saveStatus: loaded.saveStatus })
  return readMarketBook()
}

beforeEach(() => {
  files.clear()
  vi.spyOn(Date, 'now').mockReturnValue(now)
  vi.stubGlobal('window', {})
  vi.stubGlobal('localStorage', { getItem: get, setItem: (key: string, value: string) => files.set(key, value) })
  vi.stubGlobal('navigator', { locks: { request: (_: string, op: () => unknown) => Promise.resolve().then(op) } })
})
afterEach(() => {
  store.setState(original)
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  saveSession.load()
})

async function take(book: MarketBook, action: MarketAction) {
  const answer = await writeMarketBook(book, action)
  if (!answer.ok) throw Error(action.type + ' ' + answer.error)
  return answer.book
}
async function oldTake(book: legacy.MarketBook, action: legacy.MarketAction) {
  const answer = await legacy.writeMarketBook(book, action)
  if (!answer.ok) throw Error(action.type + ' ' + answer.error)
  return answer.book
}

async function firstPrize() {
  let book = await take(visit(), start)
  for (let turn = 0; turn < 80; turn++) {
    const run = book.run!
    const action = nextAction(run, start.school)
    if (act(run, action).treasures > run.treasures) return { book, action }
    book = await take(book, action)
  }
  throw Error('未到开匣')
}

describe('夜渡新册 · 一份账簿，两代规则', () => {
  it('演练四步须亲手操作；旧卷、新册与真实局的手牌都不变', async () => {
    const current = await take(visit(), start)
    const untouched = [...files]
    const a = openLesson()
    const b = { ...a, step: 2 as const }
    expect(tryLesson(b, { type: 'hammer', ids: a.straight })).toBe(b)
    const c = tryLesson(b, { type: 'hammer', ids: a.pair })
    expect(c.step).toBe(3)
    expect(c.table.last).toMatchObject({ pattern: '同花', total: 1620 })
    const d = tryLesson(c, { type: 'move', from: 1, to: 0 })
    expect(d.improved).toBe(true)
    expect(appraise(d.table, d.pair).total).toBe(a.before * 3)
    const e = { ...d, step: 4 as const }
    expect(appraise(e.table, e.straight).pattern).toBe('顺子')
    expect(tryLesson(e, { type: 'cast', slot: 0, ids: [e.odd], suit: '幽符' })).toBe(e)
    const f = tryLesson(e, { type: 'cast', slot: 0, ids: [e.odd], suit: e.suit })
    expect(f.gilded).toBe(true)
    expect(f.table.last).toMatchObject({ pattern: '同花顺', total: 23760 })
    expect(a).toEqual(openLesson())
    expect([...files]).toEqual(untouched)
    expect(readMarketBook()).toEqual(current)
  })

  it('旧版实走收入与约定原样保留；开匣前、暗摊、跨更都能续，不在读取时改写', async () => {
    visit(1)
    let old = await oldTake(legacy.readMarketBook(), start)
    const phases = new Set<string>()
    while (old.run?.phase !== 'won') {
      if (!old.run || old.run.phase === 'lost') throw Error('旧约未成')
      const before = [...files]
      const next = readMarketBook()
      phases.add(old.run.phase)
      expect(next.legacy).toBe(true)
      expect(next.run).toMatchObject({
        watch: old.run.watch, phase: old.run.phase, silver: old.run.silver, best: old.run.best,
        treasures: old.run.treasures, curses: old.run.curses, opened: old.run.opened,
      })
      expect(next.run!.stock).toHaveLength(old.run.stock.length + 12)
      expect(next.run!.destroyed).toBe(40 - old.run.stock.length)
      expect(next.run!.hand.every(c => c.rank && c.suit)).toBe(true)
      expect([...files]).toEqual(before)
      old = await oldTake(old, choose(old.run, start.school))
    }
    expect(phases).toEqual(new Set(['play', 'box', 'shop']))
    old = await oldTake(old, { type: 'choose', act: 1, choice: 'sign' })
    old = await oldTake(old, { ...start, school: '玉瓷清供' })
    old = await oldTake(old, { type: 'swap', ids: [] })
    old = await oldTake(old, { type: 'hammer', ids: [old.run!.hand[0].id] })
    const bytes = get(marketKey)!
    const main = get(SAVE_KEY)
    const converted = readMarketBook()
    expect(get(marketKey)).toBe(bytes)
    expect(converted).toMatchObject({
      wins: 1, choices: { 1: 'sign' }, marks: old.marks, best: old.best, school: old.school,
      run: { route: '同花改色', watch: 1, hits: 1, swaps: 2, hammers: 3 },
    })
    const saved = await take(converted, { type: 'sort', by: 'suit' })
    expect(readMarketBook()).toEqual(saved)
    const current = JSON.parse(get(marketKey)!)
    expect(current.paid).toEqual(JSON.parse(bytes).paid)
    expect(current.night.edition).toBe('spirit')
    expect(current.night.prior.moves).toEqual(JSON.parse(bytes).night.moves)
    expect(get(SAVE_KEY)).toBe(main)
    expect((await legacy.writeMarketBook(old, { type: 'leave' })).ok).toBe(false)
    expect((await writeMarketBook(saved, { type: 'choose', act: 1, choice: 'turn' })).ok).toBe(false)
  })

  it('两件起手器已换掉也不挤走旧席信物；保留实购改造、熔毁与优先摸牌', () => {
    visit(2)
    const state = store.getState(), owner = identity(state, null)
    const night: Night = {
      difficulty: 1, school: '血契豪赌', unlocked: ['scroll', 'host', 'lantern', 'tide'], moves: [],
      reward: { stones: 0, marks: 0, curios: [], capped: false, uncertain: false },
    }
    const p = { ...blank(owner), nights: 1, revision: 1, night }
    let old = oldReplay(p)!
    function step(action: OldAction) {
      const next = oldPlay(night, old, action)
      if (!next) throw Error('旧步未成')
      old = next
      p.revision++
    }
    while (old.watch < 4 || old.phase !== 'shop') {
      if (old.phase === 'lost' || p.revision > 50) throw Error('旧夜未过')
      if (old.watch === 3 && old.phase === 'shop' && old.relics[1].id === 'bell') {
        step({ type: 'buy', id: 'scroll', replace: 1 })
      } else step(choose(old, '血契豪赌'))
    }
    step({ type: 'craft', id: 'jade-1', craft: '熔毁去杂' })
    step({ type: 'craft', id: 'jade-2', craft: '包浆做旧' })
    step({ type: 'craft', id: 'jade-5', craft: '识伪化真' })
    step({ type: 'craft', id: 'jade-3', craft: '点翠贴金' })
    const sheet = openPage(state, owner, sealPage(p))
    const upgraded = replay(sheet)!
    expect(old.relics.map(r => r.id)).toEqual(['scroll', 'pact', 'host', 'twin', 'bowl'])
    expect(upgraded.relics[0].id).toBe('scroll')
    expect(upgraded.relics[2].id).toBe('host')
    expect(new Set(upgraded.relics.map(r => r.id)).size).toBe(5)
    expect(upgraded).toMatchObject({ watch: 4, phase: 'shop', silver: old.silver, destroyed: 1, levels: { 三条: 1 } })
    expect(upgraded.stock).toHaveLength(51)
    expect(upgraded.stock.find(c => c.id === '1')).toBeUndefined()
    expect(upgraded.stock.filter(c => c.finish).map(c => [c.id, c.finish])).toEqual([
      ['2', '包浆'], ['3', '点翠'], ['5', '包浆'],
    ])
    const fifth = play(sheet, upgraded, { type: 'next' })!
    expect(fifth.hand.map(c => c.id)).toEqual(expect.arrayContaining(['3', '5']))
    expect(replay(openPage(state, owner, sealPage(sheet)))).toEqual(fifth)
    if (sheet.night?.edition !== 'spirit') throw Error('未换新册')
    expect(sheet.night.prior).toEqual({ school: old.route, moves: night.moves })
  })

  it('反复拖动与理牌压成一次布局；吞噬右端、印记、弃换与库存可重演', async () => {
    const book = await take(visit(3), { ...start, school: '吞噬精简' })
    const state = store.getState(), owner = identity(state, null)
    const page = openPage(state, owner, get(marketKey))
    let run = book.run!
    for (let i = 0; i < 271; i++) {
      run = play(page, run, { type: 'move', from: 0, to: 1 })!
      run = play(page, run, { type: 'sort', by: run.sort === 'suit' ? 'rank' : 'suit' })!
    }
    expect(page.night!.moves).toHaveLength(1)
    const roundTrip = () => replay(openPage(state, owner, sealPage(page)))
    expect(roundTrip()).toEqual(run)
    const id = run.hand.find(c => c.suit !== '青阵')!.id
    const cast: Action = { type: 'cast', slot: 0, ids: [id], suit: '青阵' }
    run = play(page, run, cast)!
    expect(roundTrip()).toEqual(run)
    run = play(page, run, { type: 'swap', ids: [id] })!
    const rightmost = run.hand.at(-1)!.id
    run = play(page, run, { type: 'hammer', ids: [run.hand[0].id] })!
    expect(run.last?.eaten).toEqual([rightmost])
    expect(roundTrip()).toEqual(run)
    expect(sealPage(page)).not.toMatch(/"stock"|"hand"|"eye"|"score"|"growth"/)
  })

  it('拒绝伪造的牌、学派、次数与变造的布局；旧视图和改过的主卷不能续写', async () => {
    const before = await take(visit(), start)
    const raw = get(marketKey)
    const state = store.getState(), owner = identity(state, null)
    const page = openPage(state, owner, raw)
    const altered = readMarketBook()
    altered.run!.silver = 10000
    altered.run!.spells.push({ ...altered.run!.spells[0] })
    const cast: Action = { type: 'cast', slot: 2, ids: [altered.run!.hand[0].id], suit: '幽符' }
    expect((await writeMarketBook(altered, cast)).ok).toBe(false)
    expect(get(marketKey)).toBe(raw)
    const fresh = await take(altered, { type: 'sort', by: 'suit' })
    expect(fresh.run!.silver).toBe(before.run!.silver)
    expect((await writeMarketBook(before, { type: 'leave' })).ok).toBe(false)
    files.set(SAVE_KEY, serializeSave({ ...state, qi: 22 }, now))
    expect((await writeMarketBook(fresh, { type: 'leave' })).ok).toBe(false)
    const badMoves = [
      { type: 'order', ids: ['mirror', 'tide'], by: 'suit' },
      { type: 'order', ids: ['mirror', 'mirror'], by: 'rank' },
      { type: 'order', ids: ['mirror', 'black'] },
      { type: 'hammer', ids: [before.run!.hand[0].id], score: 500000 },
      { type: 'cast', slot: 0, ids: [before.run!.reserve[0]], suit: '幽符' },
      { type: 'raise', pattern: '散牌' },
    ]
    for (const bad of badMoves) {
      const changed = structuredClone(page)
      Object.assign(changed.night!, { moves: [bad] })
      expect(() => replay(openPage(state, owner, sealPage(changed)))).toThrow()
    }
    for (const bad of [{ school: '天价' }, { moves: Array(513).fill(badMoves[0]) }, { edition: 'unknown' }]) {
      const changed = structuredClone(page)
      Object.assign(changed.night!, bad)
      expect(() => openPage(state, owner, sealPage(changed))).toThrow()
    }
  })

  it('双页开真匣只落一份奇珍；同境同场只发前三胜，三约逐折，不改修行阶位', async () => {
    const { book, action } = await firstPrize()
    const other = readMarketBook()
    const claims = await Promise.all([writeMarketBook(book, action), writeMarketBook(other, action)])
    expect(claims.filter(result => result.ok)).toHaveLength(1)
    expect(store.getState()).toMatchObject({ spiritStones: 116, ownedCurios: ['merchant_weights'] })
    let current = readMarketBook()
    for (let n = 1; n <= 4; n++) {
      if (n > 1) current = await take(current, { ...start, school: '吞噬精简' })
      const route = current.run!.route!
      while (current.run!.phase !== 'won') {
        const run = current.run!
        const a = nextAction(run, route)
        const next = act(run, a)
        current = await take(current, a)
        expect(current.run).toEqual(next)
      }
      expect(current.wins).toBe(n)
      expect(readMarketBook()).toEqual(current)
      expect(current.acts).toHaveLength(Math.min(n, 3))
      const choices = ['sign', 'wait', 'coin'] as const
      if (n <= 3) current = await take(current, { type: 'choose', act: n as 1 | 2 | 3, choice: choices[n - 1] })
    }
    expect(current.choices).toEqual({ 1: 'sign', 2: 'wait', 3: 'coin' })
    expect(store.getState()).toMatchObject({ spiritStones: 188, daoTiers: {} })
    expect(parseSave(get(SAVE_KEY)!, now)!.spiritStones).toBe(188)
    expect(JSON.parse(get(marketKey)!).paid[9]).toEqual({ wins: 3, box: true })
  })

  it('主卷落地、回执未写时重开只能认账一次，不准再开同匣', async () => {
    const { book, action } = await firstPrize()
    vi.spyOn(localStorage, 'setItem').mockImplementation((key, value) => {
      if (key === marketKey && !value.includes('"pending":')) throw Error('断页')
      files.set(key, value)
    })
    expect((await writeMarketBook(book, action)).ok).toBe(false)
    expect(get(marketKey)).toContain('"pending":')
    const read = readMarketBook()
    expect(read.reward?.stones).toBe(16)
    expect(readMarketBook()).toEqual(read)
    expect((await writeMarketBook(read, action)).ok).toBe(false)
    expect(store.getState().spiritStones).toBe(116)
  })
})
