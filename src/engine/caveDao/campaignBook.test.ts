import { afterEach, describe, expect, it, vi } from 'vitest'
import { getRealmByIndex } from '../../data/realms'
import { saveSession } from '../../store/saveSession'
import { useWorldStore } from '../../store/worldStore'
import { createInitialState, parseSave, SAVE_KEY, serializeSave } from '../saveEngine'
import { blank, caveBookKey, identity, readCaveBook, stamp, type Page } from './archive'
import { beginCampaign, readCampaignBook, selectHero, settleCampaign, updateTalent, type CampaignBook } from './campaignBook'
import { chapter, firstMap, recordBest, remainingStars, talentKeys, validProgress } from './campaignRecord'
import { createDefense, issue, stepDefense, TICKS, type Command, type Defense } from './defense'

const now = 1790100000000
const world = useWorldStore.getState
const before = world()
const loadBook = () => readCampaignBook(world())
const packed = (page: Page) => JSON.stringify({ ...page, check: stamp(JSON.stringify(page)) })

function visit(realmIndex = 2, qi = 20) {
  const files = new Map<string, string>()
  const deny = new Set<string>()
  vi.stubGlobal('window', {})
  vi.stubGlobal('navigator', { locks: { request: <T>(_key: string, fn: () => T) => Promise.resolve().then(fn) } })
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => files.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (deny.has(key)) throw new Error('拒写')
      files.set(key, value)
    },
    removeItem: (key: string) => files.delete(key),
  })
  vi.spyOn(Date, 'now').mockReturnValue(now)
  saveSession.load()
  const state = createInitialState(now)
  if (realmIndex > 2) {
    state.pocketCores = [1, 2].map(id => ({ id, generation: id, qiPerSec: 20, spiritPerSec: 1, relicExpPerSec: 1 }))
    Object.assign(state.bazaar.blueprints, { sword_corridor: 2, thunder_hall: 1, taiji_pool: 1 })
  }
  useWorldStore.setState({ ...state, qi, realmIndex, unlockedSystems: getRealmByIndex(realmIndex).unlocksSystems,
    saveStatus: 'ready', saveEpoch: 3,
    idleClock: realmIndex ? { seed: 77, farms: 0, furnace: 0, sweepRuns: 0, drops: 0, bountySec: 0, dropSec: 0 } : undefined })
  expect(saveSession.write(serializeSave(world(), now))).toBe('ready')
  return { files, deny }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  useWorldStore.setState(before)
  saveSession.load()
})

// Use only ordinary taps; no edited enemies, seed control, or shortened fights.
function defend(game: Defense) {
  const orders: Command[] = []
  const lineup = ['camp', 'sword', 'cannon', 'rune'] as const
  lineup.forEach((kind, pad) => orders.push({ type: 'build', kind, pad }))
  for (const pad of [2, 1, 3, 0]) orders.push(
    { type: 'upgrade', pad }, { type: 'upgrade', pad }, { type: 'upgrade', pad, branch: 0 })
  while (game.status === 'playing' && game.tick < 20000) {
    if (game.early) issue(game, { type: 'early' })
    while (orders.length && issue(game, orders[0])) orders.shift()
    stepDefense(game, TICKS)
  }
  return game
}

async function clearFirst(book: CampaignBook) {
  const game = defend(beginCampaign(book, 1))
  expect([game.status, game.stars]).toEqual(['won', 3])
  return settleCampaign(book, game)
}

describe('山河五关 · 伴生阵谱', () => {
  it('旧册仅在实战落笔时升级，旧图、阵阶、察看过的三折不丢，不凭旧成绩多领星', async () => {
    const { files } = visit(8)
    const old: Page = { ...blank(identity(world())), attempts: 12, wins: 10, marks: 44, act: 3,
      bestWave: 6, score: 6140701, bestSize: 6, layout: [['spring', 0, 2], ['vine', 1, 3]] }
    const text = packed(old)
    files.set(caveBookKey, text)
    const prior = readCaveBook(world())
    const book = loadBook()
    expect(book).toMatchObject({ ...prior, freeStars: 0, unlocked: 1, endless: false, cores: 2, blueprints: 3 })
    expect(book.rank).toBe(5)
    expect(files.get(caveBookKey)).toBe(text)
    const begun = beginCampaign(book, 1)
    expect(begun.options).toMatchObject({ cores: 2, blueprints: 3 })
    expect(begun.qi).toBe(begun.map.qi + 40)
    const receipt = await settleCampaign(book, defend(begun))
    expect(receipt).toMatchObject({ marks: 8, act: 1, qi: 49049557, error: '',
      book: { acts: [1, 2, 3], rank: 6, marks: 52, freeStars: 3, unlocked: 2, endless: false, best: prior.best } })
    expect(JSON.parse(files.get(caveBookKey)!)).toMatchObject({ ...old, version: 3, attempts: 13, wins: 11, marks: 52 })
    expect(readCaveBook(world()).best).toEqual(prior.best)
    expect(loadBook()).toEqual(receipt.book)
    const saved = parseSave(files.get(SAVE_KEY)!, now)!
    expect(saved.qi).toBe(49049577)
    expect(saved.pocketCores).toEqual(world().pocketCores)
    expect(saved.caveGrid).toEqual(world().caveGrid)
    expect(files.get(SAVE_KEY)).not.toMatch(/campaign|endlessBest|cave-book/)
  })

  it('主档拒写不触发同步，接收方失败保留本地书，下次可重传', async () => {
    const { files, deny } = visit()
    const sync = vi.fn(() => {
      expect(JSON.parse(files.get(caveBookKey)!).version).toBe(3)
      expect(parseSave(files.get(SAVE_KEY)!, now)?.qi).toBe(world().qi)
    })
    const state = world()
    useWorldStore.setState({ ...state, ...{ syncCaveDaoProgress: sync } })
    try {
      deny.add(SAVE_KEY)
      expect((await clearFirst(loadBook())).error).not.toBe('')
      expect(sync).not.toHaveBeenCalled()
      deny.clear()
      sync.mockImplementationOnce(() => { throw Error('接收方暂不可用') })
      expect(await clearFirst(loadBook())).toMatchObject({ error: '', syncFailed: true })
      expect(loadBook().stars[0]).toBe(3)
      expect(await clearFirst(loadBook())).toMatchObject({ error: '', qi: 0, syncFailed: false })
      expect(sync).toHaveBeenCalledTimes(2)
      expect(sync).toHaveBeenLastCalledWith(expect.objectContaining({ stars: 3, chaptersCleared: 0 }))
    } finally { useWorldStore.setState({ ...{ syncCaveDaoProgress: undefined }, ...state }) }
  })

  it('阵主、勋章和无尽权限取自已校验快照，写入后重读', async () => {
    const { files } = visit()
    const start = loadBook()
    start.hero = 'iron_warden'
    start.stars.fill(3)
    expect(beginCampaign(start, 1).options.hero).toBe('sword_master')
    expect(beginCampaign(start, 1, false, 'heroic').options.mode).toBe('normal')
    expect((await selectHero(start, 'iron_warden')).error).not.toBe('')
    expect(files.has(caveBookKey)).toBe(false)
    const campaign = firstMap()
    campaign.stars.fill(3, 0, 10)
    files.set(caveBookKey, packed({ ...blank(identity(world())), version: 3, wins:10, attempts:10, marks:80, act:3, campaign }))
    for (const hero of ['array_elder', 'iron_warden', 'sword_master'] as const) {
      expect((await selectHero(loadBook(), hero)).error).toBe('')
      expect(beginCampaign(loadBook(), 1).options.hero).toBe(hero)
    }
    expect(beginCampaign(loadBook(), 10, true).endless).toBe(true)
    expect(beginCampaign(loadBook(), 15, true).endless).toBe(false)
    for (const mode of ['iron','heroic'] as const) {
      const book = loadBook()
      const game = beginCampaign(book, 1, false, mode)
      const kinds = mode === 'iron' ? game.map.iron.allowed : ['sword','rune'] as const
      const orders: Command[] = []
      for (const pad of [3, 4, 0, 1, 5, 2]) {
        orders.push({type:'build', pad, kind:kinds[pad % 2]}, {type:'upgrade', pad},
          {type:'upgrade', pad}, {type:'upgrade', pad, branch:0})
      }
      while (game.status === 'playing' && game.tick < 8000) {
        while (orders.length && issue(game, orders[0])) orders.shift()
        stepDefense(game, TICKS)
      }
      expect(game.status).toBe('won')
      expect(await settleCampaign(book, game)).toMatchObject({ qi:0, marks:0, error:'' })
      expect(loadBook()[mode][0]).toBe(true)
      expect(loadBook().freeStars).toBe(30)
    }
  })

  it('六脉五层和各脉强化依次消费60星，不能超买，重置全额返还', async () => {
    const { files } = visit()
    const campaign = firstMap()
    campaign.stars.fill(3)
    files.set(caveBookKey, packed({ ...blank(identity(world())), version:3, wins:25, attempts:25, marks:200, act:3, campaign }))
    for (const key of talentKeys) {
      for (const price of [1,1,2,2,3,1]) {
        const book = loadBook()
        expect((await updateTalent(book, key)).error).toBe('')
        expect(loadBook().freeStars).toBe(book.freeStars - price)
      }
      expect((await updateTalent(loadBook(), key)).error).not.toBe('')
    }
    expect(loadBook().freeStars).toBe(15)
    expect((await updateTalent(loadBook(), 'reset')).book.freeStars).toBe(75)
    expect(loadBook()).toMatchObject(campaign)
  })

  it('同局重领、另一页迟到、重载再取三星，均不能多拿灵气或新星', async () => {
    const { files } = visit()
    const a = loadBook(), b = loadBook()
    const one = defend(beginCampaign(a, 1)), other = defend(beginCampaign(b, 1))
    const results = await Promise.all([settleCampaign(a, one), settleCampaign(a, one), settleCampaign(b, other)])
    expect(results.map(r => r.qi)).toEqual([658905, 0, 0])
    expect(results.filter(r => !!r.error)).toHaveLength(2)
    const main = files.get(SAVE_KEY)
    const receipt = await clearFirst(loadBook())
    expect(receipt).toMatchObject({ qi: 0, marks: 0, error: '', book: { attempts: 2, wins: 2, freeStars: 3, marks: 8 } })
    expect(receipt.act).toBeUndefined()
    expect(files.get(SAVE_KEY)).toBe(main)
    expect(world().qi).toBe(658925)
  })

  it('亮星有序，满脉和超支均拒绝，重洗免费，返还全部星数而非灵气', async () => {
    const { files } = visit()
    expect((await updateTalent(loadBook(), 'camp')).error).not.toBe('')
    expect(files.has(caveBookKey)).toBe(false)
    const settled = await clearFirst(loadBook())
    const second = await settleCampaign(settled.book, defend(beginCampaign(settled.book, 2)))
    expect(second.book.freeStars).toBeGreaterThanOrEqual(4)
    const start = new Map(files)
    let book = second.book
    for (const tier of [1, 2, 3]) {
      const previous = book
      book = (await updateTalent(book, 'seal')).book
      expect(book.freeStars).toBe(second.book.freeStars - [0, 1, 2, 4][tier])
      expect(loadBook().talents.seal).toBe(tier)
      expect((await updateTalent(previous, 'reset')).error).not.toBe('')
    }
    const g = beginCampaign(book, 2)
    expect(g.qi).toBe(g.map.qi + 35)
    expect(g.talents.seal).toBe(3)
    if (book.freeStars >= 2) book = (await updateTalent(book, 'seal')).book
    if (book.freeStars) book = (await updateTalent(book, 'camp')).book
    expect((await updateTalent(book, 'seal')).error).not.toBe('')
    expect((await updateTalent(book, 'camp')).error).not.toBe('')
    expect((await updateTalent(book, 'reset')).book).toEqual(second.book)
    expect(files).toEqual(start)
  })

  it('演练、无主副本、跳关、半局与伪造终局都不能污染主卷或阵谱', async () => {
    const { files } = visit()
    const before = new Map(files)
    const book = loadBook()
    book.unlocked = 5
    book.endless = true
    book.talents.seal = 3
    book.cores = 99
    const game = beginCampaign(book, 1)
    expect(game.options).toMatchObject({ talents: { seal: 0 }, cores: 0 })
    for (const g of [game, createDefense({ stage: 1, lesson: true }), defend(beginCampaign(book, 5)),
      defend(beginCampaign(book, 5, true)), defend(beginCampaign({ ...book }, 1))]) {
      expect((await settleCampaign(book, g)).error).not.toBe('')
    }
    defend(game)
    expect((await settleCampaign(book, structuredClone(game))).error).not.toBe('')
    game.stars = 2
    expect((await settleCampaign(book, game)).error).not.toBe('')
    expect(files).toEqual(before)
    const lost = beginCampaign(book, 1)
    stepDefense(lost, 6000)
    expect(await settleCampaign(book, lost)).toMatchObject({ qi: 0, marks: 0, error: '',
      book: { attempts: 1, wins: 0, freeStars: 0, acts: [], unlocked: 1 } })
    expect(files.get(SAVE_KEY)).toBe(before.get(SAVE_KEY))
  })

  it.each([[1, 247090], [2, 164727]])('从 %i 星升到三星只发缺口，重过不再给', async (stars, qi) => {
    const { files } = visit()
    const campaign = { endlessBest: 0, talents: { camp: 0, sword: 0, cannon: 0, rune: 0, seal: 0 }, stars: [stars, 0, 0, 0, 0] }
    const history: Page = { ...blank(identity(world())), version: 2, attempts: 1, wins: 1, marks: 5, act: 1, campaign }
    files.set(caveBookKey, packed(history))
    expect(await clearFirst(loadBook())).toMatchObject({ error: '', qi, marks: 3 })
    expect(await clearFirst(loadBook())).toMatchObject({ error: '', qi: 0, marks: 0 })
  })

  it('无尽失守只按已守过的历史新高记功，不把最后一潮或无尽本身当第六关', async () => {
    const { files } = visit(8)
    const campaign = { stars: [3, 3, 3, 3, 3], talents: { seal: 3, camp: 3, rune: 3, sword: 3, cannon: 3 }, endlessBest: 0 }
    const history: Page = { ...blank(identity(world())), version: 2, marks: 40, attempts: 5, wins: 5, act: 3, campaign }
    files.set(caveBookKey, packed(history))
    const book = loadBook()
    expect(book.endless).toBe(true)
    const game = defend(beginCampaign(book, 5, true))
    expect(game.status).toBe('lost')
    expect(game.cleared).toBeGreaterThan(0)
    expect(game.cleared).toBeLessThan(game.wave)
    const first = await settleCampaign(book, game)
    expect(first).toMatchObject({ error: '', marks: game.cleared, qi: game.cleared * 40500,
      book: { wins: 5, attempts: 6, endlessBest: game.cleared, stars: [...campaign.stars, ...Array(20).fill(0)], freeStars: 0 } })
    expect(first.act).toBeUndefined()
    const next = beginCampaign(first.book, 5, true)
    stepDefense(next, 6000)
    expect(next.cleared).toBeLessThanOrEqual(game.cleared)
    expect(await settleCampaign(first.book, next)).toMatchObject({ error: '', marks: 0, qi: 0,
      book: { wins: 5, attempts: 7, endlessBest: game.cleared } })
  })

  it('本命已换、主档换页、回退备份变更均拒绝迟到的战果', async () => {
    const { files } = visit()
    const book = loadBook(), game = defend(beginCampaign(book, 1))
    const text = files.get(SAVE_KEY)!
    useWorldStore.setState({ saveEpoch: 4 })
    expect((await settleCampaign(book, game)).error).not.toBe('')
    useWorldStore.setState({ saveEpoch: 3, ascensionCount: 1 })
    expect((await settleCampaign(book, game)).error).not.toBe('')
    useWorldStore.setState({ ascensionCount: 0 })
    files.set(SAVE_KEY, text + ' ')
    expect((await settleCampaign(book, game)).error).not.toBe('')
    files.set(SAVE_KEY, text)
    files.set(SAVE_KEY + ':beforeReplace', '另一个梦')
    expect((await settleCampaign(book, game)).error).not.toBe('')
    expect(files.has(caveBookKey)).toBe(false)
    expect(world().qi).toBe(20)
  })

  it('首世尚未生息时不换种，气海上限、溢出与新手小额灵气都有界', async () => {
    visit(0)
    vi.spyOn(Date, 'now').mockReturnValue(now + 40000)
    const result = await clearFirst(loadBook())
    expect(result).toMatchObject({ qi: 16, marks: 8, book: { freeStars: 3 } })
    expect(loadBook().stars).toEqual([3, ...Array(24).fill(0)])
    const cap = getRealmByIndex(2).qiCap
    for (const delta of [13.5, 0, -45]) {
      visit(2, cap - delta)
      const receipt = await clearFirst(loadBook())
      expect(receipt.qi).toBe(Math.max(0, Math.floor(delta)))
      expect(receipt.marks).toBe(8)
      expect(world().qi).toBe(cap - delta + receipt.qi)
    }
  })

  it('拒写主档时撤回新册或恢复旧册原字节，阵谱损坏时不得擅自重开', async () => {
    const { files, deny } = visit()
    const original = files.get(SAVE_KEY)
    deny.add(SAVE_KEY)
    expect((await clearFirst(loadBook())).error).not.toBe('')
    expect(files.has(caveBookKey)).toBe(false)
    const old = packed(blank(identity(world())))
    files.set(caveBookKey, old)
    expect((await clearFirst(loadBook())).error).not.toBe('')
    expect(files.get(caveBookKey)).toBe(old)
    deny.clear()
    deny.add(caveBookKey)
    expect((await clearFirst(loadBook())).error).not.toBe('')
    deny.clear()
    const track = firstMap()
    track.talents.rune = 1
    for (const bad of [old + '坏', old.replace('"marks":0', '"marks":1'),
      packed({ ...blank(identity(world())), version: 2, campaign: track })]) {
      files.set(caveBookKey, bad)
      expect(loadBook().error).not.toBe('')
      expect((await updateTalent(loadBook(), 'reset')).error).not.toBe('')
      expect(files.get(caveBookKey)).toBe(bad)
    }
    expect(files.get(SAVE_KEY)).toBe(original)
    expect(world().qi).toBe(20)
  })
})

describe('只按新高记阵印', () => {
  it('一三星补差、重打降星、三折与五关无尽的封顶口径相同', () => {
    const map = firstMap()
    expect(recordBest(map, 1, 1)).toBe(5)
    expect(recordBest(map, 1, 2)).toBe(0)
    expect(recordBest(map, 1, 3)).toBe(3)
    expect(recordBest(map, 1, 1)).toBe(0)
    expect(remainingStars(map)).toBe(3)
    expect(chapter(map)).toBe(1)
    for (const n of [2, 3, 4, 5]) {
      expect(recordBest(map, n, 3)).toBe(8)
      expect(chapter(map)).toBe([1, 2, 2, 3][n - 2])
    }
    expect(remainingStars(map)).toBe(15)
    expect(recordBest(map, 5, 0, 4)).toBe(4)
    expect(recordBest(map, 5, 0, 2)).toBe(0)
    expect(recordBest(map, 5, 0, 40)).toBe(28)
    expect(recordBest(map, 5, 0, 47)).toBe(0)
    expect(map.endlessBest).toBe(47)
  })

  it('跳关、伪胜、漏折、越限、超支、提前无尽均不可读成合格记录', () => {
    const valid = { ...firstMap(), stars: [3, 3, 2, ...Array(22).fill(0)] }
    expect(validProgress(valid, 3, 2)).toBe(true)
    expect(validProgress(valid, 2, 2)).toBe(false)
    expect(validProgress(valid, 3, 1)).toBe(false)
    for (const bad of [
      { ...firstMap(), stars: [3, 0, 3, ...Array(22).fill(0)] }, { ...firstMap(), stars: [4, ...Array(24).fill(0)] },
      { ...firstMap(), endlessBest: 1 }, { ...firstMap(), endlessBest: NaN },
      { ...firstMap(), talents: { ...firstMap().talents, cannon: 1 } },
      { ...valid, talents: { ...valid.talents, rune: -1 } },
    ]) expect(validProgress(bad, 3, 2)).toBe(false)
  })
})
