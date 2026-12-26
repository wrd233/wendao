import { describe, expect, it, vi } from 'vitest'
import { commonGrowth, v3Relics } from '../../data/marketDao/artifacts'
import { challenges } from '../../data/marketDao/challenges'
import { decks, openDecks } from '../../data/marketDao/decks'
import { anteBase, cards, patterns, schools, v3Rules } from '../../data/marketDao/poker'
import { skipTags } from '../../data/marketDao/skipTags'
import { stakes } from '../../data/marketDao/stakes'
import { vouchers } from '../../data/marketDao/vouchers'
import { saveSession } from '../../store/saveSession'
import { useWorldStore as store } from '../../store/worldStore'
import { createInitialState, SAVE_KEY, serializeSave } from '../saveEngine'
import { blank, identity, marketKey, openPage, sealPage } from './archive'
import { replay } from './pokerArchive'
import { appraise } from './pokerScore'
import { digest, seedOf } from './pokerV3Archive'
import { baseSilver, claimTag, enterMarket, forecast, handSize, nextMarket, skipMarket } from './pokerV3Route'
import { actV3, newV3Session } from './pokerV3Session'
import { craftCost, interestCap, openShop, refreshCost, voucherFor } from './pokerV3Shop'
import { seatLimit, spellLimit, type V3Action, type V3Session } from './pokerV3Types'
import { readMarketBook, writeMarketBook, type MarketAction } from './pokerWorld'
import { buildMarketDaoSyncPayload, recordWin, type MarketDaoSyncPayload } from './worldBridge'

const base = newV3Session(0)
const play = enterMarket(base)
const shop = openShop({ ...play, silver: 100 })
const relic = (id: string) => ({ ...v3Relics.find(r => r.id === id)! })
const trial = (challenge: number) => newV3Session(11, { deck: 'lantern', stake: 1, challenge })
const hit = (s: V3Session, ids = [s.hand[0].id]) => actV3(s, { type: 'hammer', ids })
const clear = (s: V3Session) => hit({ ...s, target: 1 })
const rule = (id: string) => v3Rules.find(r => r.id === id)!

// A legal white-stake route. No injected ranks, silver, targets or scores.
function choose(s: V3Session): V3Action {
  if (s.choosing) return { type: 'enter' }
  if (s.phase === 'box') return { type: 'box', open: false }
  if (s.phase === 'shop') {
    if (s.relics.length < 5) {
      for (const id of ['snow', 'winter', 'reserve', 'pillow', 'incense', 'magnet', 'bank', 'abacus', 'ledger']) {
        if (s.offers.some(o => o.id === id && o.price <= s.silver)) return { type: 'buy', id }
      }
    }
    const plain = s.stock.find(c => !c.finish)
    return plain && s.silver >= 4 ? { type: 'craft', craft: '玄铁', id: plain.id } : { type: 'next' }
  }
  if (s.relics[0].id === 'pearl') return { type: 'move', from: 1, to: 0 }
  let best = 0, ids: string[] = []
  for (let mask = 1; mask < 1 << s.hand.length; mask++) {
    const keys = s.hand.filter((_, i) => mask & (1 << i)).map(c => c.id)
    if (keys.length > 5) continue
    const total = appraise(s, keys, false).total
    if (total > best) { ids = keys; best = total }
  }
  return { type: 'hammer', ids }
}

it('默认开灵牌三版，实打24市、重读动作、写盘后同步、胜利续入九幽且不再计胜', async () => {
  const files = new Map<string, string>()
  const saved = store.getState()
  const now = Date.now()
  const get = (key: string) => files.get(key) ?? null
  const sync = vi.fn((payload: MarketDaoSyncPayload) => {
    expect(JSON.parse(get(marketKey)!).conquests.wins).toBe(payload.totalWins)
    return true
  })
  vi.stubGlobal('window', {})
  vi.stubGlobal('navigator', { locks: { request: (_: string, f: () => unknown) => f() } })
  vi.stubGlobal('localStorage', { getItem: get, setItem: (key: string, value: string) => files.set(key, value) })
  try {
    files.set(SAVE_KEY, serializeSave({ ...createInitialState(now),
      idleClock: { seed: 0, farms: 0, furnace: 0, bountySec: 0, sweepRuns: 0, dropSec: 0, drops: 0 } }, now))
    const loaded = saveSession.load()
    store.setState({ ...loaded.state, saveStatus: loaded.saveStatus, ...{ syncMarketDaoProgress: sync } })
    let book = readMarketBook()
    const send = async (a: MarketAction) => {
      const r = await writeMarketBook(book, a)
      if (!r.ok) throw Error(a.type + ' ' + r.error)
      book = r.book
    }
    expect((await writeMarketBook(book, { type: 'start', deck: 'iron' })).ok).toBe(false)
    await send({ type: 'start', school: '玄铁留手' })
    const seen: number[] = []
    for (let i = 0; i < 200; i++) {
      const s = book.run as V3Session
      if (s.phase === 'won') break
      expect(s.phase).not.toBe('lost')
      if (s.choosing) seen.push(s.watch)
      const action = choose(s)
      const expected = actV3(s, action)
      expect(sync).not.toHaveBeenCalled()
      await send(action)
      expect(book.run).toEqual(expected)
    }
    expect(seen).toEqual(Array.from({ length: 24 }, (_, i) => i + 1))
    expect(book.run).toMatchObject({ phase: 'won', edition: 'spirit_v3', ante: 8 })
    expect(readMarketBook()).toEqual(book)
    expect(sync).toHaveBeenCalledTimes(1)
    expect(sync.mock.calls[0][0]).toMatchObject({ totalWins: 1, deckStamps: 1, maxStakeCleared: 1 })
    const state = store.getState(), owner = identity(state, null)
    const page = openPage(state, owner, get(marketKey))
    const n = page.night!
    if (n.edition !== 'spirit_v3') throw Error('没有三版记录')
    expect(n.moves.length).toBeGreaterThan(100)
    n.moves[0] = { type: 'skip' }
    expect(() => replay(openPage(state, owner, sealPage(page)))).toThrow()
    n.moves[0] = Object.assign({ type: 'enter' as const }, { score: 9e9 })
    n.digest = digest(seedOf(page), n)
    expect(() => replay(openPage(state, owner, sealPage(page)))).toThrow()
    page.conquests!.stamps.push(63)
    expect(() => openPage(state, owner, sealPage(page))).toThrow()
    await send({ type: 'endless' })
    await send({ type: 'next' })
    expect(readMarketBook().conquests).toMatchObject({ endless: 9, wins: 1 })
    expect(sync.mock.calls.at(-1)![0].bestEndlessAnte).toBe(9)
    await send({ type: 'leave' })
    expect(readMarketBook().run).toBeNull()
    expect(book.decks).toContain('crimson_gold')
  } finally {
    store.setState(saved)
    vi.unstubAllGlobals()
    saveSession.load()
  }
})

it('8坊曲线、九幽20坊后继续加速，鬼王不能跳过，特试不能续打', () => {
  expect(Array.from({ length: 13 }, (_, i) => anteBase(i + 1))).toEqual(
    [300, 800, 2000, 5000, 11000, 22000, 40000, 70000, 180000, 650000, 2600000, 12000000, 65000000])
  expect(anteBase(21) / anteBase(20)).toBeGreaterThan(anteBase(20) / anteBase(19))
  expect([base, nextMarket(base), nextMarket(nextMarket(base))].map(s => s.target)).toEqual([300, 450, 600])
  const boss = nextMarket(nextMarket(base))
  expect(actV3(boss, { type: 'skip' })).toBe(boss)
  const won = { ...trial(1), phase: 'won' as const }
  expect(actV3(won, { type: 'endless' })).toBe(won)
  const deep = nextMarket({ ...boss, ante: 20, watch: 60 })
  expect(deep).toMatchObject({ ante: 21, target: anteBase(21), watch: 61 })
})

it('8匣改写起牌、额度、出牌、红印和过坊法宝', () => {
  const [a,b,c,d,e,f,g,h] = decks.map(({ id }) => enterMarket(newV3Session(1, { deck: id, stake: 1 })))
  expect(openDecks(0, 0, [], 0)).toEqual(['lantern'])
  expect(openDecks(4, 0, [1], 14)).toHaveLength(8)
  expect([a.stock.length, a.hammers, a.swaps, seatLimit(a)]).toEqual([52,4,3,5])
  expect(b.stock.filter(c => c.suit === '赤丹')).toHaveLength(26)
  expect(b.stock.filter(c => c.suit === '鎏剑')).toHaveLength(26)
  expect([seatLimit(c), interestCap(c), c.hammers]).toEqual([6,10,3])
  expect([d.stock.filter(c => c.finish === '玄铁').length,d.hand.length,d.swaps]).toEqual([6,9,2])
  expect([e.hand.length, e.silver]).toEqual([7,10])
  expect(hit(e).last!.beats.filter(b => b.kind === 'good')).toHaveLength(2)
  expect(hit({ ...e, hits: 1 }).last!.beats.filter(b => b.kind === 'good')).toHaveLength(1)
  expect(f.stock).toHaveLength(36)
  expect([seatLimit(g),spellLimit(g)]).toEqual([4,3])
  expect(clear({ ...g, market: 2, spells: [] }).spells).toHaveLength(2)
  expect(h.hammers).toBe(2)
  expect(hit(h).last!.eye).toBe(2.2)
  expect(skipMarket({ ...h, choosing: true }).silver).toBeGreaterThanOrEqual(9)
})

it('8注压力累加，易碎仅管5市，租赁逐市扣费，绑死不能卖或换', () => {
  const levels = stakes.map(t => newV3Session(7, { deck: 'lantern', stake: t.id }))
  expect(levels.map(s => s.target)).toEqual([300,300,345,345,390,390,390,465])
  expect(levels.map(s => baseSilver(s))).toEqual([3,0,0,0,0,0,0,0])
  expect(levels.map(s => enterMarket(s).swaps)).toEqual([3,3,3,3,2,2,2,2])
  expect(openShop(levels[2]).spellOffers[0].price).toBe(openShop(levels[0]).spellOffers[0].price + 1)
  expect(openShop(levels[2]).offers[0].price).toBe(openShop(levels[0]).offers[0].price + 1)
  for (const s of levels) for (const ante of [3,4,8]) {
    const rules = forecast({ ...s, ante }, 2).rules
    expect(rules.length).toBe(s.stake === 8 && ante !== 3 ? 2 : 1)
    expect(v3Rules.indexOf(rules[0]) >= 20).toBe(ante === 8)
    expect(new Set(rules).size).toBe(rules.length)
  }
  const offers = Array.from({ length: 60 }, (_, seed) => openShop({ ...levels[7], seed }).offers).flat()
  expect(offers.some(r => r.bound)).toBe(true)
  expect(offers.some(r => r.rental && r.price === 1)).toBe(true)
  expect(offers.some(r => r.fragile === 5 && !r.rental && r.price === r.rarity + 1)).toBe(true)
  let s: V3Session = { ...play, relics: [{ ...relic('pearl'), fragile: 5, bound: true, rental: true }] }
  for (let i = 5; i > 0; i--) {
    expect(hit(s).last!.eye).toBe(3)
    const passed = clear(s)
    expect(passed.silver).toBe(clear({ ...s, relics: [] }).silver - 3)
    expect(passed.relics[0].fragile).toBe(i - 1)
    s = { ...play, relics: passed.relics }
  }
  expect(hit(s).last!.eye).toBe(1)
  const locked = { ...shop, relics: s.relics }
  expect(actV3(locked, { type: 'sell', slot: 0 })).toBe(locked)
  expect(actV3(locked, { type: 'buy', id: shop.offers[0].id, replace: 0 })).toBe(locked)
})

it.each(skipTags)('$name 从签面到实际生效', ({ id }) => {
  const s = claimTag(base, id)
  switch (id) {
    case 'free': case 'rare': expect(openShop(s).offers).toEqual(expect.arrayContaining([expect.objectContaining({ price: 0, rarity: 3 })])); break
    case 'double': expect(s.silver).toBe(8); expect(claimTag({ ...base,silver: 50 },id).silver).toBe(80); break
    case 'raise': expect(Object.values(s.levels)).toEqual([3]); break
    case 'magic': expect(s.extras).toHaveLength(2); break
    case 'break': expect(forecast(s,2).rules).toHaveLength(0); break
    case 'half': expect(openShop(s).offers[0].price).toBe(Math.ceil(openShop(base).offers[0].price/2)); break
    case 'gold': expect(enterMarket(s).hand.filter(c => c.finish === '鎏金')).toHaveLength(3); break
    case 'iron': expect(s.stock.filter(c => c.finish === '玄铁')).toHaveLength(2); break
    case 'seal': expect(s.stock.filter(c => c.seal === '血契红印')).toHaveLength(2); break
    case 'bank': expect(clear(enterMarket(s)).silver).toBe(clear(play).silver + 6); break
    case 'trim': expect(s.stock).toHaveLength(49); expect(s.destroyed).toBe(3); break
    case 'spring': expect(hit(enterMarket(s)).silver).toBe(7); break
    case 'copy': expect(s.relics).toHaveLength(3); break
  }
})

it.each(challenges)('$id · $name 使用实际初始化和过市逻辑', ({ id }) => {
  const start = trial(id)
  const s = enterMarket(start)
  switch (id) {
    case 1: expect(s.stock.filter(c => c.finish === '鎏金')).toHaveLength(52); break
    case 2: expect([s.silver,interestCap(s)]).toEqual([0,0]); break
    case 3: expect(seatLimit(s)).toBe(2); expect(s.relics[0]).toMatchObject({ id: 'mirror', bound: true }); break
    case 4: expect([s.hammers,s.swaps]).toEqual([1,6]); break
    case 5: expect(s.concealed).toHaveLength(4); break
    case 6: expect(s.stock).toHaveLength(16); expect(forecast(s,2).rules).toContain(rule('court')); break
    case 7: expect([s.silver,s.relics.length,openShop(s).offers.length]).toEqual([60,0,0])
      expect(patterns.every(p => s.levels[p] === 3)).toBe(true); break
    case 8: expect(s.hand).toHaveLength(6); expect(s.stock.filter(c => c.finish === '玄铁')).toHaveLength(10); break
    case 9: expect(forecast(s,1).rules).toHaveLength(0); expect(forecast({ ...s,ante: 3 },1).rules).toHaveLength(1); break
    case 10: expect(clear(s).stock).toHaveLength(51); break
    case 11: expect(hit(s).last!.total).toBe(0); expect(s.stock.filter(c => c.finish === '万象')).toHaveLength(2)
      expect(hit({ ...s,hand: [cards[0],cards[13],cards[26]] },['1','14','27']).last!.total).toBeGreaterThan(0); break
    case 12: expect(s.levels).toEqual({ 散牌: 5, 对子: 5 }); expect(hit(s,s.hand.slice(0,3).map(c=>c.id))).toBe(s); break
    case 13: expect(s.target).toBe(540); expect(s.stock.filter(c => c.seal)).toHaveLength(15); break
    case 14: expect(refreshCost(hit(s))).toBe(2*refreshCost(s)); break
    case 15: expect(s.stock.filter(c => c.seal === '青灯紫印')).toHaveLength(8)
      expect(openShop(s).spellOffers).toHaveLength(0)
      expect(actV3({ ...s, hand: s.stock.filter(c => c.seal) },{ type: 'swap', ids: [] }).spells).toHaveLength(2); break
    case 16: expect(s.hammers).toBe(6); expect(actV3(s,{ type: 'swap', ids: [] })).toBe(s); break
    case 17: expect(s.relics.filter(r => r.bound)).toHaveLength(5); break
    case 18: expect(hit({ ...s, silver: 11 }).last!.eye).toBe(hit(s).last!.eye/2); break
    case 19: { const next = actV3(start,{ type: 'skip' })
      expect(next.target).toBe(900); expect(patterns.every(p => next.levels[p]! >= 1)).toBe(true); break }
    case 20: expect(s.stake).toBe(8); expect(openShop(s).offers.every(r => r.fragile || r.rental)).toBe(true)
      expect(forecast({ ...s,ante: 8 },2).rules).toHaveLength(2); break
  }
})

it('24条暗规分池，新增12条逐条检查', () => {
  expect(new Set(v3Rules.map(r => r.id)).size).toBe(24)
  const withRule = (id: string) => enterMarket({ ...base, rules: [rule(id)] })
  expect(hit(withRule('tax')).silver).toBe(3)
  expect(actV3(withRule('shrink'), { type: 'swap', ids: [] }).hand).toHaveLength(7)
  const used = hit(withRule('unique'))
  expect(hit(used)).toBe(used)
  expect(withRule('veil').concealed).toHaveLength(2)
  expect(hit(withRule('even')).last!.eye).toBe(.5)
  expect(clear({ ...withRule('poor'), silver: 25 }).silver).toBe(31)
  expect(withRule('late').hammers).toBe(3)
  const locked = withRule('lock')
  expect(actV3(locked, { type: 'cast', slot: 0, suit: '幽符', ids: ['1'] })).toBe(locked)
  const bosses = Array.from({ length: 100 }, (_, seed) => forecast({ ...base, seed, ante: 8 }, 2))
  expect(new Set(bosses.map(b => b.rules[0].id)).size).toBe(4)
  expect(bosses.find(b => b.rules[0].id === 'giant')!.target).toBe(420000)
  expect(withRule('silence').muted).toBeDefined()
  expect(withRule('devour').silver).toBe(2)
  expect(hit(withRule('devour')).last!.eye).toBe(3)
  const forced = withRule('fate')
  expect(hit(forced, [forced.hand.find(c => c.id !== forced.forced)!.id])).toBe(forced)
  expect(hit(forced,[forced.forced!])).not.toBe(forced)
  expect(actV3(forced,{ type: 'swap',ids:[forced.forced!] })).toBe(forced)
})

it.each(vouchers)('行会契券 $name 有前置、扣款、换货保留与相应效果', v => {
  const tier = v.tier
  const before = { ...shop, voucher: v, vouchers: { [v.id]: tier - 1 } }
  const next = actV3(before, { type: 'voucher', id: v.id })
  expect(next.silver).toBe(90)
  expect(next.voucher).toBeUndefined()
  expect(actV3(next, { type: 'voucher', id: v.id })).toBe(next)
  expect(actV3(before,{ type: 'refresh' }).voucher).toEqual(v)
  const s = enterMarket({ ...base, vouchers: next.vouchers })
  expect(Array.from({length: 200}, (_,seed)=>voucherFor({ ...s,seed })).some(t => t.id === v.id && t.tier === 2)).toBe(tier === 1)
  switch (v.id) {
    case 'stock': expect(openShop(s).offers).toHaveLength(5+tier); break
    case 'refresh': expect(refreshCost(s)).toBe(3-tier); break
    case 'interest': expect(interestCap(s)).toBe(5*2**tier); break
    case 'hammer': expect(s.hammers).toBe(4+tier); break
    case 'swap': expect(s.swaps).toBe(3+tier); break
    case 'hand': expect(handSize(s)).toBe(8+tier); break
    case 'spell': expect(spellLimit(s)).toBe(2+tier); break
    case 'craft': expect(craftCost(s,'玄铁')).toBe(4/2**tier); break
    case 'rare': {
      const count = (run: V3Session) => Array.from({ length: 100 }, (_,seed) => openShop({ ...run,seed }).offers)
        .flat().filter(r => r.rarity === 3).length
      expect(count(s)).toBeGreaterThan(count(before)); break
    }
    case 'skip': expect(skipMarket(s).silver).toBe(skipMarket(play).silver + 3*tier); break
    case 'ward': expect(forecast(s,2).target).toBe(tier === 1 ? 480 : 600)
      expect(forecast(s,2).rules).toHaveLength(2-tier); break
    case 'seat': expect(seatLimit(s)).toBe(5+tier); break
  }
})

describe('72件秘器', () => {
  it('每派10件，通用4件，传奇8件', () => {
    expect(new Set(v3Relics.map(r=>r.id)).size).toBe(72)
    expect(v3Relics.filter(r=>r.legendary)).toHaveLength(8)
    for (const school of schools) expect(v3Relics.filter(r=>r.school===school && !r.legendary && !commonGrowth.includes(r.id))).toHaveLength(10)
  })
  it.each(v3Relics)('$name 在三版中确实能改变结算，预估、逐拍与实得相符', r => {
    const hands = [[2],[1],[13],[12],[2,15],[2,3,4,5],[2,17,6,21,10],[2,16,30,44,6],
      [2,17,7,23,13],[1,2,3,4,5],[9,10,11,12,13],[2,17,6,21,10],[2,17,10,25,5]]
    let triggered = false
    for (const keys of hands) {
      const ids = keys.map(String)
      const steel = [cards[6],cards[19],cards[7],cards[8],cards[10]].filter(c=>!ids.includes(c.id))
        .map((c,i)=>({ ...c, finish: i === 2 ? '灵石' as const : '玄铁' as const }))
      const shelf = cards.filter(c=>ids.includes(c.id)).map(c=>({ ...c, seal:'血契红印' as const,
        finish: r.id === 'dew' ? '万象' as const : '鎏金' as const }))
      const other = r.id === 'mirror' || r.id === 'shell' ? [relic('phoenix')] :
        r.id === 'host' ? ['bank','hook','twin','dice'].map(relic) :
        r.id === 'crack' ? [relic('twin')] : r.id === 'horizon' ? [relic('compass')] :
        r.id === 'wind' ? [relic('dice')] : []
      const item = { ...r, ...(r.id === 'wine' ? { eye: 4 } : r.id === 'soil' ? { growth: 5 } : {}) }
      const s = { ...play, ante: 3, hammers: 1, silver: 25, skips: 3, spent: 60, destroyed: 22, opened: 2,
        curses: 1, vouchers: { seat: 1 }, stock: cards.slice(0,30), hand: [...shelf,...steel],
        relics: r.id === 'mirror' ? [item,...other] : [...other,item] }
      const score = appraise(s,ids)
      if (score.total <= appraise({ ...s,relics:other },ids).total) continue
      expect(appraise(s,ids,false)).toEqual({ ...score,beats:[] })
      expect(hit(s,ids).last).toEqual(score)
      triggered = true
      break
    }
    expect(triggered).toBe(true)
  })
})

it('主档只认完整八坊，64枚印章与20关去重，里程碑重复读取不重抽', () => {
  const page = blank(identity(createInitialState(1),null))
  expect(buildMarketDaoSyncPayload(page).totalWins).toBe(0)
  const won = { ...play, phase:'won' as const, ante:8, market:2 as const, best:140000 }
  for (const deck of decks) for (const t of stakes) recordWin(page,{ ...won, deck:deck.id, stake:t.id },[])
  for (const challenge of challenges) recordWin(page,{ ...won,challenge:challenge.id },['bronze_mirror'])
  recordWin(page,won,[])
  recordWin(page,{ ...won,challenge:1 },[])
  recordWin(page,{ ...play,ante:15 },['bronze_mirror'])
  expect(buildMarketDaoSyncPayload(page).milestoneRewards).toHaveLength(12)
  recordWin(page,{ ...play,ante:15,market:2,score:play.target,phase:'box' },['bronze_mirror'])
  const result = buildMarketDaoSyncPayload(page)
  expect(result).toMatchObject({ totalWins:86, maxStakeCleared:8, deckStamps:64, uniqueDecksCleared:8, challengesCleared:20, bestEndlessAnte:15 })
  const gifts = result.milestoneRewards!
  expect(gifts.map(g=>g.relicEssence).slice(0,8)).toEqual([35,60,undefined,95,130,180,240,320])
  expect(gifts.slice(0,8).flatMap(g=>g.curioId??[])).toEqual(['merchant_weights','jade_calculator','old_vault_key'])
  expect(new Set(gifts.map(g=>g.id)).size).toBe(15)
  expect(new Set(gifts.slice(8).map(g=>g.curioId)).size).toBe(7)
  expect(gifts.slice(8).map(g=>g.curioId)).not.toContain('bronze_mirror')
  expect(buildMarketDaoSyncPayload(structuredClone(page))).toEqual(result)
})

it('九幽实际打过20坊鬼王，单手突破旧版安全整数上限，结算能抵达21坊', () => {
  const s = newV3Session(31, { deck: 'vault', stake: 1 })
  const setup = { ...s, ante: 20, market: 2 as const, watch: 60, vouchers: { hand: 2, seat: 2 },
    relics: ['mirror','mountain','snow','mountain','mountain','reserve','magnet','pearl'].map(relic),
    stock: cards.map(c => ({ ...c, finish:'玄铁' as const, seal:'血契红印' as const })) }
  const boss = enterMarket({ ...setup, ...forecast(setup) })
  expect(boss.target).toBe(anteBase(20)*2)
  expect(boss.hand).toHaveLength(10)
  const result = hit(boss)
  expect(result.phase).toBe('box')
  expect(result.best).toBeGreaterThan(Number.MAX_SAFE_INTEGER)
  const next = actV3(actV3(result,{ type:'box', open:false }),{ type:'next' })
  expect(next).toMatchObject({ ante:21, market:0, best:result.best, target:anteBase(21) })
})

it('封神跟着禁用的秘器换位，出牌才轮换。逆命强制牌不能被法宝销毁', () => {
  const s = enterMarket({ ...base, rules: [rule('silence')] })
  const moved = actV3(s, { type: 'move', from: 1, to: 0 })
  expect(moved.muted).toBe(1 - s.muted!)
  expect(actV3(moved, { type:'swap', ids:[] }).muted).toBe(moved.muted)
  expect(hit(moved).muted).not.toBe(moved.muted)
  const forced = enterMarket({ ...base, rules:[rule('fate')] })
  const ids = [forced.forced!, forced.hand.find(c=>c.id !== forced.forced)!.id]
  expect(actV3(forced, { type:'cast', slot:1, ids })).toBe(forced)
})

it('高阶法宝位能施放，优先送已解锁的传奇，印章和稀有货物不靠视图输入', () => {
  const s = { ...play, vouchers: { spell: 2 }, spells: [...play.spells,...play.spells] }
  const cast = actV3(s, { type:'cast', slot:3, ids:s.hand.slice(0,2).map(c=>c.id) })
  expect(cast.stock).toHaveLength(50)
  expect(cast.hand).toHaveLength(8)
  expect(cast.spells).toHaveLength(3)
  const special = openShop(claimTag({ ...base, unlocked:['tower'] }, 'rare'))
  expect(special.offers[0]).toMatchObject({ id:'tower',price:0,rarity:3,legendary:true })
  expect(actV3(special, { type:'buy',id:'tower' }).relics.at(-1)!.id).toBe('tower')
  expect(actV3(special, Object.assign({ type:'buy' as const,id:'tower' }, { price:-1 }))).toBe(special)
})
