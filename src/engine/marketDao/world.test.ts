import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CODEX_ENTRIES } from '../../data/codex'
import { marketScenes } from '../../data/marketDao/story'
import { saveSession } from '../../store/saveSession'
import { useWorldStore as store } from '../../store/worldStore'
import type { GameState } from '../../types/game'
import { checkTiandaoBeats } from '../chronicle/tiandaoSchema'
import { resetMortalLife } from '../prestigeEngine'
import { createInitialState, parseSave, resumeCultivation, SAVE_KEY, serializeSave } from '../saveEngine'
import { acts, identity, isReply, openPage, sealPage } from './archive'
import { choose, playNight } from './balance'
import { openLesson, tryLesson } from './lesson'
import type { Action } from './types'
import { marketKey, readMarketBook, writeMarketBook, type MarketAction, type MarketBook } from './world'

const now = 1798471800000
const files = new Map<string, string>()
const get = (key: string) => files.get(key) ?? null
const original = store.getState()
const start = { type: 'start', difficulty: 1, school: '血契豪赌' } as const

function refresh() {
  const loaded = saveSession.load()
  expect(loaded.saveStatus).toBe('ready')
  store.setState({ ...loaded.state, saveStatus: loaded.saveStatus })
  return readMarketBook()
}

function visit(seed = 0, custom: Partial<GameState> = {}) {
  const state = createInitialState(now)
  files.set(SAVE_KEY, serializeSave({
    ...state, realmIndex: 3, spiritStones: 100, unlockedSystems: [...state.unlockedSystems, 'market'],
    idleClock: { seed, farms: 0, furnace: 0, bountySec: 0, sweepRuns: 0, dropSec: 0, drops: 0 },
    ...custom,
  }, now))
  return refresh()
}

beforeEach(() => {
  files.clear()
  vi.spyOn(Date, 'now').mockReturnValue(now)
  vi.stubGlobal('window', {})
  vi.stubGlobal('localStorage', { getItem: get, setItem: (key: string, value: string) => files.set(key, value) })
  // Two views may start on the same read. The browser lock serialises only
  // their critical sections, never their preceding calculation or rendering.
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

async function deny(book: MarketBook, action: MarketAction) {
  const before = [...files]
  expect((await writeMarketBook(book, action)).ok).toBe(false)
  expect([...files]).toEqual(before)
}

function route(seed: number) {
  const commands: Action[] = []
  let box = -1
  const result = playNight(seed, 1, start.school, (s, action) => {
    if (s.treasures > 0 && box === -1) box = commands.length - 1
    commands.push(action)
  })
  return { result, commands, box }
}

async function firstBox() {
  let book = await take(visit(), start)
  const { commands, box } = route(book.run!.seed)
  expect(box).toBeGreaterThan(0)
  for (const a of commands.slice(0, box)) book = await take(book, a)
  expect(book.run?.phase).toBe('box')
  return { book, claim: commands[box] }
}

describe('夜渡商册 · 本机合成主卷', () => {
  it('未等首次自动落卷便赴会，开局有据，初次自然行气后仍是同一席', async () => {
    const fresh = refresh()
    expect(files.size).toBe(0)
    const begun = await take(fresh, start)
    expect(begun.run?.seed).toBe(now >>> 0)
    const ticking = resumeCultivation(store.getState(), now + 1000)
    store.setState(ticking)
    expect(saveSession.write(serializeSave(ticking, now + 1000))).toBe('ready')
    const next = await take(begun, { type: 'move', from: 0, to: 1 })
    expect(next.owner).toBe(begun.owner)
    expect(readMarketBook()).toEqual(next)
  })

  it('白身即可玩；仙录去重、故人青眼、真匣与本世商阶分别入图，开局后不能换池', async () => {
    const fresh = visit(11, { realmIndex: 0, discoveredCodex: Array(25).fill(CODEX_ENTRIES[0].id) })
    expect(fresh).toMatchObject({ levels: [1], rank: 1, marks: 0, acts: [], unlocked: [] })
    await deny(fresh, { type: 'start', difficulty: 2 })
    await deny(fresh, { type: 'choose', act: 1, choice: 'sign' })
    const night = await take(fresh, start)
    expect(night.run).toMatchObject({ seed: 11, route: start.school, unlocked: [] })
    store.setState({ discoveredCodex: CODEX_ENTRIES.slice(0, 20).map(c => c.id) })
    expect(readMarketBook().unlocked).toEqual(['scroll'])
    store.setState({ bazaar: { ...store.getState().bazaar,
      gathering: { session: 0, exchanged: {}, favor: { herbalist: 2 }, invitations: { herbalist: 1 }, embers: 0 } } })
    expect(readMarketBook().unlocked).toEqual(['scroll', 'host'])
    store.setState({ daoClues: [{ dao: 'market_tycoon', source: 'arena', verified: true }] })
    expect(readMarketBook().unlocked).toEqual(['scroll', 'host', 'lantern'])
    store.setState({ daoTiers: { market_tycoon: 4 } })
    const all = readMarketBook()
    expect(all.levels).toEqual([1, 2, 3])
    expect(all.unlocked).toEqual(['scroll', 'host', 'lantern', 'tide'])
    expect(all.run?.unlocked).toEqual([])
    await deny(all, start)
    const left = await take(all, { type: 'leave' })
    expect((await take(left, { type: 'start', difficulty: 3 })).run?.unlocked).toEqual(all.unlocked)
  })

  it('胜局实执传奇才记入册；轮回有旧世可查方承旧约，不带走开到一半的匣', async () => {
    const state = createInitialState(now)
    let book = await take(visit(4, {
      discoveredCodex: CODEX_ENTRIES.slice(0, 20).map(c => c.id),
      daoClues: [{ dao: 'market_tycoon', source: 'clones', verified: true }],
      daoTiers: { market_tycoon: 1 },
      bazaar: { ...state.bazaar,
        gathering: { session: 0, exchanged: {}, favor: { herbalist: 2 }, invitations: { herbalist: 1 }, embers: 0 } },
    }), start)
    expect(book.collected).toEqual([])
    for (let i = 0; i < 100 && book.run?.phase !== 'won'; i++) {
      book = await take(book, choose(book.run!, start.school))
    }
    expect(book.run?.phase).toBe('won')
    expect(book.run?.relics.some(r => r.id === 'tide')).toBe(true)
    expect(book.collected).toContain('tide')
    const signed = await take(book, { type: 'choose', act: 1, choice: 'turn' })
    const active = await take(signed, start)
    expect(active.run?.watch).toBe(1)
    const stateNow = store.getState()
    store.setState({ reincarnationCount: 1 })
    expect(readMarketBook().wins).toBe(0)
    const born = resetMortalLife(stateNow, state, null, 0)
    store.setState(born)
    expect(saveSession.write(serializeSave(born, now))).toBe('ready')
    expect(readMarketBook()).toMatchObject({ run: null, choices: { 1: 'turn' }, wins: 1, marks: signed.marks })
    await deny(active, { type: 'leave' })
  })

  it('演练的落槌、重排和贴金不写任何一页；真实局可换整盘且连拖不会撑破商册', async () => {
    const first = await take(visit(), start)
    const prior = [...files]
    const lesson = openLesson()
    const hammered = tryLesson({ ...lesson, step: 2 }, { type: 'hammer', ids: lesson.pair })
    const moved = tryLesson(hammered, { type: 'move', from: 0, to: 1 })
    const gilded = tryLesson({ ...moved, step: 4 }, { type: 'craft', id: lesson.pair[0], craft: '点翠贴金' })
    expect(gilded).toMatchObject({ improved: true, gilded: true })
    expect([...files]).toEqual(prior)
    let next = await take(first, { type: 'swap', ids: [] })
    expect(next.run?.hand).not.toEqual(first.run?.hand)
    for (let i = 0; i < 270; i++) next = await take(next, { type: 'move', from: 0, to: 1 })
    expect(get(marketKey)!.length).toBeLessThan(1600)
    expect(refresh()).toEqual(next)
    expect(store.getState().spiritStones).toBe(100)
  })

  it('只从实走指令重演；旧视图、假胜、跨世、同毫秒换卷与损坏均不能落笔', async () => {
    const first = await take(visit(), start)
    const stale = readMarketBook()
    const altered = readMarketBook()
    altered.wins = 99
    altered.run!.phase = 'won'
    altered.run!.best = 1000000
    altered.run!.relics[0].id = 'tide'
    await deny(altered, { type: 'choose', act: 1, choice: 'sign' })
    const next = await take(altered, { type: 'move', from: 0, to: 1 })
    expect(next).toMatchObject({ wins: 0, best: 0, run: { phase: 'play' } })
    expect(next.run!.relics[1].id).toBe(first.run!.relics[0].id)
    await deny(stale, { type: 'leave' })
    store.setState({ saveEpoch: store.getState().saveEpoch + 1 })
    await deny(next, { type: 'leave' })
    const old = readMarketBook()
    files.set(SAVE_KEY, serializeSave({ ...store.getState(), qi: 222 }, now))
    await deny(old, { type: 'leave' })
    files.set(SAVE_KEY + ':beforeReplace', '另卷')
    expect(readMarketBook().run).toBeNull()
    expect(visit(99).run).toBeNull()
    files.set(marketKey, get(marketKey)!.replace('"wins":0', '"wins":5'))
    const broken = readMarketBook()
    expect(broken.error).toBeTruthy()
    await deny(broken, start)
  })

  it('伪造的秘器换位即使重算校验也不能重演', async () => {
    const book = await take(visit(), start)
    const state = store.getState()
    const page = openPage(state, identity(state, null), get(marketKey))
    page.night!.moves.push({ type: 'order', ids: ['scroll', 'lantern'] })
    files.set(marketKey, sealPage(page))
    expect(readMarketBook().error).toBeTruthy()
    await deny(book, { type: 'leave' })
  })

  it('双页同一匣只付一份，刷新不重发；V21原件与博古架同时见证', async () => {
    const { book, claim } = await firstBox()
    const other = readMarketBook()
    const originalKeys = Object.keys(JSON.parse(get(SAVE_KEY)!)).sort()
    const both = await Promise.all([writeMarketBook(book, claim), writeMarketBook(other, claim)])
    expect(both.filter(r => r.ok)).toHaveLength(1)
    expect(store.getState()).toMatchObject({ spiritStones: 116, ownedCurios: ['merchant_weights'] })
    const disk = parseSave(get(SAVE_KEY)!, now)!
    expect(disk.spiritStones).toBe(116)
    expect(disk.discoveredCodex).toContain('codex_curio_merchant_weights')
    expect(Object.keys(JSON.parse(get(SAVE_KEY)!)).sort()).toEqual(originalKeys)
    const reopened = refresh()
    expect(reopened.reward).toMatchObject({ stones: 16, marks: 1, curio: '天机铜权' })
    expect(refresh()).toEqual(reopened)
    await deny(reopened, claim)
    await deny(book, claim)
    expect(store.getState().spiritStones).toBe(116)
  })

  it('主卷明确写满时撤回占位，未扣未领；重试仍只付一次', async () => {
    const { book, claim } = await firstBox()
    const oldRaw = get(marketKey)
    const main = get(SAVE_KEY)
    vi.spyOn(localStorage, 'setItem').mockImplementation((key, value) => {
      if (key === SAVE_KEY) throw Error('空间已满')
      files.set(key, value)
    })
    expect((await writeMarketBook(book, claim)).ok).toBe(false)
    expect(get(marketKey)).toBe(oldRaw)
    expect(get(SAVE_KEY)).toBe(main)
    expect(store.getState().spiritStones).toBe(100)
    vi.mocked(localStorage.setItem).mockRestore()
    expect((await take(book, claim)).reward?.stones).toBe(16)
  })

  it.each(['主卷之前', '主卷之后'])('中断于%s：宁可明示待查也不重复支付', async timing => {
    const { book, claim } = await firstBox()
    if (timing === '主卷之前') vi.spyOn(saveSession, 'write').mockImplementationOnce(() => { throw Error('断页') })
    else vi.spyOn(localStorage, 'setItem').mockImplementation((key, value) => {
      if (key === marketKey && !value.includes('"pending":')) throw Error('断页')
      files.set(key, value)
    })
    expect((await writeMarketBook(book, claim)).ok).toBe(false)
    expect(get(marketKey)).toContain('"pending":')
    const opened = refresh()
    expect(opened.run?.phase).toBe('shop')
    if (timing === '主卷之前') expect(opened.reward?.note).toContain('渡礼未明')
    else expect(opened.reward?.stones).toBe(16)
    await deny(book, claim)
    await deny(opened, claim)
    expect(store.getState().spiritStones).toBe(timing === '主卷之前' ? 100 : 116)
  })

  it('实走多夜：三胜一匣封顶，阶位至七，三约按胜局而开；选过不改、不领双份', async () => {
    let book = visit()
    let wins = 0
    let best = 0
    for (let night = 1; night <= 14; night++) {
      book = await take(book, start)
      const { result, commands } = route(book.run!.seed)
      for (const action of commands) book = await take(book, action)
      expect(book.run?.phase).toBe(result.won ? 'won' : 'lost')
      if (!result.won) continue
      wins++
      best = Math.max(best, result.best)
      expect(book).toMatchObject({ wins, best })
      expect(book.acts).toEqual(acts.slice(0, wins))
      expect(book.levels).toEqual(wins >= 3 ? [1, 2, 3] : [1, 2])
      if (wins <= 3) {
        const act = acts[wins - 1]
        const scene = marketScenes[act]
        checkTiandaoBeats(scene.beats)
        expect(scene.replies.every(r => isReply(act, r.key))).toBe(true)
        const before = get(SAVE_KEY)
        const chosen = { type: 'choose', act, choice: scene.replies[0].key } as const
        book = await take(book, chosen)
        expect(get(SAVE_KEY)).toBe(before)
        await deny(book, { ...chosen, choice: scene.replies[1].key })
      }
      expect(refresh()).toEqual(book)
    }
    expect(book).toMatchObject({ rank: 7, marks: 27, next: null, choices: { 1: 'sign', 2: 'say', 3: 'coin' } })
    expect(book.school).toBeTruthy()
    expect(store.getState().spiritStones).toBe(100 + 3 * 84 + 16)
    expect(store.getState().daoTiers).toEqual({})
    files.set(SAVE_KEY + ':beforeReplace', get(SAVE_KEY)!)
    const imported = refresh()
    expect(imported).toMatchObject({ wins: 0, marks: 0, run: null })
    const again = await take(imported, start)
    for (const action of route(again.run!.seed).commands) await take(readMarketBook(), action)
    expect(store.getState().spiritStones).toBe(100 + 3 * 84 + 16)
  })
})
