import { afterEach, describe, expect, it, vi } from 'vitest'
import { getRealmByIndex } from '../../data/realms'
import { saveSession } from '../../store/saveSession'
import { useWorldStore } from '../../store/worldStore'
import { createInitialState, parseSave, SAVE_KEY, serializeSave } from '../saveEngine'
import { caveBookKey, formationBonus, homeAdvice, readCaveBook, settleFormation } from './archive'
import { movePiece } from './board'
import { chooseOffer, createDrill, createFormation, launch, reroll, stepFormation } from './formation'

const now = 1_790_100_000_000
const get = useWorldStore.getState
const originalWorld = get()

function visit(veteran = false) {
  const files = new Map<string, string>()
  const deny = new Set<string>()
  vi.stubGlobal('window', {})
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => files.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (deny.has(k)) throw new Error('此卷暂不可写')
      files.set(k, v)
    },
    removeItem: (k: string) => files.delete(k),
  })
  vi.spyOn(Date, 'now').mockReturnValue(now)
  saveSession.load()
  const base = createInitialState(now)
  const realmIndex = veteran ? 8 : 2
  if (veteran) {
    base.pocketCores = [1, 2].map(id => ({ id, generation: id, qiPerSec: 20, spiritPerSec: 1, relicExpPerSec: 1 }))
    Object.assign(base.bazaar.blueprints, { sword_corridor: 1, thunder_hall: 1, taiji_pool: 1 })
    base.daoTiers.cave_world = 3
    base.everDaoTiers.cave_world = 3
  }
  useWorldStore.setState({ ...base, qi: 1000, realmIndex, unlockedSystems: getRealmByIndex(realmIndex).unlocksSystems,
    saveEpoch: 3, saveStatus: 'ready',
    idleClock: { seed: 3175470272, farms: 0, furnace: 0, sweepRuns: 0, drops: 0, bountySec: 0, dropSec: 0 } })
  expect(saveSession.write(serializeSave(get(), now))).toBe('ready')
  return { files, deny }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  useWorldStore.setState(originalWorld)
  saveSession.load()
})

function finish() {
  const s = createFormation(3175470272, formationBonus(get()))
  expect(movePiece(s, 2 * s.size, s.size + 1)).toBe(true)
  for (let wave = 1; wave <= 6; wave++) {
    stepFormation(s, wave * 7)
    if (s.size === 6) {
      if (wave === 3) expect(movePiece(s, 17, 29)).toBe(true)
      if (wave === 4) expect(reroll(s)).toBe(true)
      expect(chooseOffer(s, [0, 2, 1, 0, 2, 1][wave - 1])).toBe(true)
      if (wave === 1 || wave === 2 || wave === 4) {
        expect(movePiece(s, -1, [8, 10, 0, 4][wave - 1])).toBe(true)
      }
    }
    expect(launch(s)).toBe(true)
    stepFormation(s, 300)
  }
  expect(s.phase).toBe('won')
  return s
}

describe('伴生阵谱与洞府回流', () => {
  it('新筑基五方盘可独立通关，拓府、图纸、两代核和阵道阶位只读借用', () => {
    visit()
    expect(formationBonus(get())).toEqual({ size: 5, tier: 0, cores: 0, secondCores: 0, wonders: [] })
    expect(finish().stats.coreBeams).toBe(0)
    visit(true)
    const before = JSON.stringify(get().pocketCores)
    expect(formationBonus(get())).toMatchObject({ size: 6, tier: 3, cores: 2, secondCores: 1 })
    expect(formationBonus(get()).wonders).toHaveLength(3)
    const s = finish()
    expect(s.stats.coreBeams).toBeGreaterThan(0)
    expect(JSON.stringify(get().pocketCores)).toBe(before)
  })

  it('按真实操作重演后只发一次实额灵气和阵印，三折同解，复刻只读不动原盘', () => {
    const { files } = visit(true)
    const prev = readCaveBook(get())
    const grid = JSON.stringify(get().caveGrid)
    const result = finish()
    const receipt = settleFormation(get(), prev, result)
    expect(receipt).toMatchObject({ qi: 24524778, marks: 4, error: '', book: {
      attempts: 1, wins: 1, acts: [1, 2, 3], bestWave: 6, rank: 2,
    } })
    expect(get().qi).toBe(24525778)
    expect(parseSave(files.get(SAVE_KEY)!, now)?.qi).toBe(24525778)
    expect(readCaveBook(get())).toEqual(receipt.book)
    expect(homeAdvice(get(), receipt.book).length).toBeGreaterThan(1)
    expect(JSON.stringify(get().caveGrid)).toBe(grid)
    expect(files.get(SAVE_KEY)).not.toMatch(/cave-book|bestSize|coreBeams|detonations/)
    const snapshot = new Map(files)
    expect(settleFormation(get(), readCaveBook(get()), result).qi).toBe(0)
    expect(files).toEqual(snapshot)
    expect(settleFormation(get(), readCaveBook(get()), finish()).qi).toBe(162_000)
  })

  it('满储与接近上限不被覆盖，真灵气最多补空缺', () => {
    visit()
    const cap = getRealmByIndex(get().realmIndex).qiCap
    for (const gap of [13, 0, -470]) {
      useWorldStore.setState({ qi: cap - gap })
      expect(saveSession.write(serializeSave(get(), now))).toBe('ready')
      const receipt = settleFormation(get(), readCaveBook(get()), finish())
      expect(receipt.qi).toBe(Math.max(gap, 0))
      expect(receipt.marks).toBe(4)
      expect(get().qi).toBe(Math.max(cap, cap - gap))
    }
  })

  it('四步演练、重复演练、战中撤离均没有主档、阵谱或资源写入', () => {
    const { files } = visit(true)
    const before = new Map(files)
    const world = get()
    const book = readCaveBook(world)
    for (const n of [1, 2, 3, 4, 1, 4] as const) {
      const drill = createDrill(n)
      if (n === 1) movePiece(drill, 2, 7)
      if (n === 2) movePiece(drill, 22, 17)
      if (n === 4) movePiece(drill, 7, 13)
      launch(drill)
      stepFormation(drill, 200)
      expect(settleFormation(world, book, drill)).toMatchObject({ qi: 0, marks: 0 })
    }
    expect(settleFormation(world, book, createFormation(123)).qi).toBe(0)
    expect(files).toEqual(before)
    expect(get()).toBe(world)
  })

  it('副本、伪造终局或星阶不可冒领，另页先落笔则拒绝覆盖', () => {
    const { files } = visit()
    const book = readCaveBook(get())
    const other = readCaveBook(get())
    const original = finish()
    const before = new Map(files)
    expect(settleFormation(get(), book, structuredClone(original)).error).not.toBe('')
    original.stats.kills++
    expect(settleFormation(get(), book, original).error).not.toBe('')
    expect(files).toEqual(before)
    original.stats.kills--
    expect(settleFormation(get(), book, original).error).toBe('')
    expect(settleFormation(get(), other, finish()).error).not.toBe('')
    expect(readCaveBook(get()).attempts).toBe(1)
  })

  it('更换主档、跨身、跨纪与另一时刻均隔离旧阵谱', () => {
    const { files } = visit()
    const s = get()
    const r = settleFormation(s, readCaveBook(s), finish())
    expect(r.book.wins).toBe(1)
    expect(readCaveBook({ ...s, reincarnationCount: 1 }).wins).toBe(0)
    expect(readCaveBook({ ...s, ascensionCount: 1 }).wins).toBe(0)
    expect(readCaveBook({ ...s, idleClock: { ...s.idleClock!, seed: 999 } }).wins).toBe(0)
    const old = readCaveBook(get())
    useWorldStore.setState({ saveEpoch: 7 })
    expect(settleFormation(get(), old, finish()).error).not.toBe('')
    files.set(SAVE_KEY + ':beforeReplace', '前尘')
    expect(readCaveBook(get()).wins).toBe(0)
  })

  it('主档写入失败撤回本次阵谱记录，主卷冲突或阵谱损坏时不覆盖', () => {
    const { files, deny } = visit()
    const book = readCaveBook(get())
    const s = finish()
    const original = files.get(SAVE_KEY)!
    deny.add(SAVE_KEY)
    expect(settleFormation(get(), book, s).error).not.toBe('')
    expect(files.has(caveBookKey)).toBe(false)
    expect(get().qi).toBe(1000)
    deny.clear()
    files.set(SAVE_KEY, original + ' ')
    expect(settleFormation(get(), book, s).error).not.toBe('')
    files.set(SAVE_KEY, original)
    files.set(caveBookKey, '断简残篇')
    expect(readCaveBook(get()).error).not.toBe('')
    expect(settleFormation(get(), book, s).qi).toBe(0)
    expect(files.get(caveBookKey)).toBe('断简残篇')
    expect(files.get(SAVE_KEY)).toBe(original)
  })
})
