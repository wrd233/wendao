import { describe, expect, it } from 'vitest'
import { auditHistory, inspect, reconcile } from '../assets'
import { decodeWorld, encodeWorld, pieces } from '../contracts'
import { activePills, consumeLot, createTreasury, lockPills, PILL_BATCHES, settleBattle, TREASURE_OWNER } from '../treasures'
import {
  advanceSuppression, assignSuppression, authorizeSuppression, createFrontier, createSuppression,
  depositPrizes, enterFrontier, inspectStock, nextTowerLife, pushFrontier, refreshSuppression,
  selectSuppressionProduct, suppressionPermission, useLocalStock, type BattleBuild, type SuppressionProof,
} from './index'

const build: BattleBuild = { form: '御剑', style: '乙', attack: 1200, body: 1200 }
const gate5 = pushFrontier(createFrontier(), build)
const fifth = enterFrontier(gate5, build)
const gate50 = pushFrontier(fifth, build)
const frontier = enterFrontier(gate50, build)
const proof = { frontier, build }
const gear = createTreasury()
const book = gear.book
const initial = createSuppression()
const single = assignSuppression(initial, { 青林: 12 }, proof)

describe('I3 · 前沿、登塔首破与镇守是三种证据', () => {
  it('首次可守才从零再生；未过域末不能取核心，外围首位五倍层另验', () => {
    const empty = advanceSuppression(initial, book, 3600, { frontier: gate5, build })
    expect(empty.state.sites.青林).toMatchObject({ openedAt: null, stock: 0 })
    const first = refreshSuppression(empty.state, { frontier: fifth, build })
    expect(first.sites.青林).toMatchObject({ openedAt: 3600, stock: 0, blocked: null })
    expect(first.sites.寒潭.openedAt).toBeNull()
    expect(() => selectSuppressionProduct(first, '青林', '青骨', { frontier: fifth, build })).toThrow(/20/)
    expect(() => selectSuppressionProduct(first, '寒潭', '寒髓', { frontier: gate50, build })).toThrow(/50/)
    const unlocked = advanceSuppression(first, book, 300, { frontier: gate50, build })
    expect(unlocked.state.sites.寒潭).toMatchObject({ openedAt: 3600, stock: 1, delivered: 0 })
    expect(unlocked.state.sites.寒潭.blocked).toMatch(/50/)
    const edge = selectSuppressionProduct(first, '寒潭', '枝', { frontier: gate50, build })
    expect(edge.sites.寒潭.name).toBe('枝')
    expect(() => selectSuppressionProduct(first, '青林', '寒髓', proof)).toThrow()
  })

  it('首破按实物来源只领一次；耗尽再读无补发，伪造数量拒绝', () => {
    const prize = fifth.prizes.find(p => p.name === '旧鳞')!
    expect(() => depositPrizes(book, [{ ...prize, quantity: 7 }])).toThrow()
    const received = depositPrizes(book, [...fifth.prizes, ...fifth.prizes])
    const first = advanceSuppression(single, received, 300, proof)
    expect(inspectStock(first.book)).toEqual({ prizes: { 旧鳞: 1, 寻宝令: 1 }, routes: { 旧鳞: 1 }, shore: {} })
    const spent = consumeLot(first.book, `batch:${prize.id}`, 1, '首破旧鳞另用')
    expect(depositPrizes(spent, fifth.prizes)).toBe(spent)
    expect(inspectStock(spent)).toEqual({ prizes: { 寻宝令: 1 }, routes: { 旧鳞: 1 }, shore: {} })
  })

  it('换构筑暂停个人采力，改回可续；新世有旧证但未重走无权实守', () => {
    const halfway = advanceSuppression(single, book, 156, proof)
    const changed = { frontier, build: { ...build, seed: 813 } }
    const paused = advanceSuppression(halfway.state, book, 600, changed)
    expect(paused.state.sites.青林).toMatchObject({ progress: 156, delivered: 0, stock: 2 })
    expect(paused.book).toBe(book)
    const current = advanceSuppression(paused.state, book, 144, proof)
    expect(current.state.sites.青林).toMatchObject({ progress: 0, delivered: 1, stock: 2 })
    const next = nextTowerLife(frontier)
    expect(suppressionPermission('青林', { frontier: next, build })).toMatch(/今世/)
    expect(suppressionPermission('青林', { frontier: pushFrontier(next, build, 5), build })).toBeNull()
  })

  it('只有对应实耗批、明确授权与下一轮足额供给，才可把战胜转成产路', () => {
    const ready = lockPills(gear, '换药过关', ['blood', 'dew'])
    const paid = { ...build, pills: activePills(ready) }
    const cleared = enterFrontier(gate5, paid)
    const cost = cleared.last!
    expect(cost.triggers.map(t => t.name)).toEqual(['燃血'])
    const settled = settleBattle(ready, '换药过关', cost.ticks, cost.triggers)
    const base: SuppressionProof = { build: paid, frontier: cleared }
    const blood = PILL_BATCHES.find(p => p.id === 'blood')!.subject
    const rich = PILL_BATCHES.find(p => p.id === 'rich')!.subject
    expect(() => assignSuppression(initial, { 青林: 12 }, base)).toThrow(/另许/)
    expect(() => authorizeSuppression(initial, settled.book, base, '青林', [rich], 2)).toThrow(/药效/)
    expect(() => authorizeSuppression(initial, settled.book, base, '青林', [blood], 0)).toThrow()
    const approved = authorizeSuppression(initial, settled.book, base, '青林', [blood], 2)
    const active = assignSuppression(initial, { 青林: 12 }, approved)
    const result = advanceSuppression(active, settled.book, 900, approved)
    expect(result.state.sites.青林).toMatchObject({ delivered: 1, stock: 2, rounds: 1, progress: 0 })
    expect(result.state.sites.青林.blocked).toMatch(/已断/)
    expect(inspect(result.book, blood, TREASURE_OWNER).exists).toBe(false)
    expect(inspectStock(result.book).routes).toEqual({ 旧鳞: 1 })
    const partial = advanceSuppression(active, settled.book, 299, approved)
    const diverted = consumeLot(partial.book, blood, 1, '另有急用')
    const stopped = advanceSuppression(partial.state, diverted, 1, approved)
    expect(stopped.state.sites.青林).toMatchObject({ stock: 1, rounds: 0, progress: 299 })
    expect(stopped.book).toBe(diverted)
  })
})

describe('I3 · G03 整数额与双上限，G04 实物独立复核', () => {
  it('299 秒不发，满轮才入库；切片含零步、重启与一次整走同账', () => {
    const before = advanceSuppression(single, book, 299, proof)
    expect(before.state.sites.青林).toMatchObject({ progress: 299, rounds: 0, stock: 0, delivered: 0 })
    expect(before.book).toBe(book)
    const ready = advanceSuppression(JSON.parse(JSON.stringify(before.state)), book, 1, proof)
    expect(ready.state.sites.青林).toMatchObject({ progress: 0, rounds: 1, stock: 0, delivered: 1 })
    expect(advanceSuppression(ready.state, ready.book, 0, proof)).toEqual(ready)
    const two = advanceSuppression(ready.state, ready.book, 300, proof)
    expect(two).toEqual(advanceSuppression(single, book, 600, proof))
    expect(inspectStock(two.book).routes).toEqual({ 旧鳞: 2 })
    expect(auditHistory(decodeWorld(encodeWorld(two.book.world)), two.book.history).ok).toBe(true)
    expect(reconcile(two.book).ok).toBe(true)
    expect(two.book.history.slice(book.history.length).map(m => m.request.quantity)).toEqual([pieces(1n), pieces(1n)])
  })

  it('改派不搬走也不清除当地进度；两域实守后才可各拨整数份', () => {
    const pause = advanceSuppression(single, book, 299, proof)
    const cold = assignSuppression(pause.state, { 寒潭: 12 }, proof)
    const cleared = advanceSuppression(cold, book, 300, proof)
    expect(cleared.state.sites.青林.progress).toBe(299)
    expect(cleared.state.split).toBe(false)
    expect(() => assignSuppression(cleared.state, { 青林: 1, 寒潭: 11 }, proof)).toThrow(/两个不同域/)
    const green = assignSuppression(cleared.state, { 青林: 12 }, proof)
    const both = advanceSuppression(green, cleared.book, 1, proof)
    expect(both.state.split).toBe(true)
    for (const invalid of [{ 青林: -1 }, { 青林: 0.5 }, { 青林: NaN }, { 青林: 13 }, { 青林: 7, 寒潭: 6 },
      { 青林: 3, 火狱: 4, 寒潭: 5 }, { 青林: 1, 旧世: 1 }]) {
      expect(() => assignSuppression(both.state, invalid, proof)).toThrow()
    }
    const split = assignSuppression(both.state, { 青林: 7, 寒潭: 5 }, proof)
    const hour = advanceSuppression(split, both.book, 3600, proof)
    expect(inspectStock(hour.book).routes).toEqual({ 旧鳞: 8, 寒髓: 6 })
    expect(hour.state.sites.青林.work.numerator).toBe('0')
    expect(hour.state.sites.寒潭.work.numerator).toBe('0')
  })

  it('分配以实际守时积分，最后一秒加到满份不能回填前299秒', () => {
    const thin = assignSuppression(initial, { 青林: 1 }, proof)
    const partial = advanceSuppression(thin, book, 299, proof)
    const changed = assignSuppression(partial.state, { 青林: 12 }, proof)
    const first = advanceSuppression(changed, book, 1, proof)
    expect(first.state.sites.青林).toMatchObject({ delivered: 0, rounds: 1, stock: 1 })
    const almost = advanceSuppression(first.state, book, 299, proof)
    expect(almost.state.sites.青林).toMatchObject({ pending: 1, delivered: 0, rounds: 1 })
    expect(advanceSuppression(almost.state, book, 1, proof).state.sites.青林.delivered).toBe(1)
  })

  it('地方产业可先用现货，不透支也不为缺的这一份开欠条', () => {
    const interrupted = advanceSuppression(single, book, 299, proof)
    const idle = assignSuppression(interrupted.state, {}, proof)
    const field = advanceSuppression(idle, book, 1, proof)
    expect(() => useLocalStock(field.state, '青林', 2)).toThrow()
    const used = useLocalStock(field.state, '青林', 1)
    const impoverished = assignSuppression(used, { 青林: 12 }, proof)
    const shortage = advanceSuppression(impoverished, book, 1, proof)
    expect(shortage.state.sites.青林).toMatchObject({ stock: 0, localUse: 1, attempted: 1, delivered: 0 })
    expect(shortage.book).toBe(book)
    const next = advanceSuppression(shortage.state, book, 300, proof)
    expect(next.state.sites.青林).toMatchObject({ stock: 0, localUse: 1, attempted: 2, delivered: 1 })
  })

  it('自然再生每小时十二，二十四封顶；满仓和强装都不能把个人一小时变成二十四份', () => {
    const full = advanceSuppression(initial, book, 10800, proof)
    for (const site of Object.values(full.state.sites)) expect(site.stock).toBe(24)
    const atWork = assignSuppression(full.state, { 火狱: 12 }, proof)
    const actual = advanceSuppression(atWork, full.book, 3600, proof)
    expect(inspectStock(actual.book).routes).toEqual({ 火晶: 12 })
    expect(actual.state.sites.火狱).toMatchObject({ stock: 23, delivered: 12 })
    expect(actual.state.sites.寒潭.stock).toBe(24)
  })

  it('满、半、四分和静养仅影响个人；0.25秒余工能跨两种档位', () => {
    const quarter = advanceSuppression(single, book, 1, proof, 1)
    const rest = advanceSuppression(quarter.state, book, 600, proof, 0)
    expect(rest.state.sites.青林).toMatchObject({ stock: 2, progress: 0 })
    const half = advanceSuppression(rest.state, book, 599, proof, 2)
    expect(half.state.sites.青林).toMatchObject({ stock: 4, progress: 299, delivered: 0 })
    const paid = advanceSuppression(half.state, book, 1, proof, 1)
    expect(paid.state.sites.青林).toMatchObject({ stock: 3, progress: 0, rounds: 1, delivered: 1 })
    expect(() => advanceSuppression(single, book, -1, proof)).toThrow()
    expect(() => advanceSuppression(single, book, 0.1, proof)).toThrow()
    expect(() => advanceSuppression(single, book, Number.MAX_SAFE_INTEGER, proof)).toThrow()
    expect(() => advanceSuppression(single, book, 2 ** 53, proof)).toThrow()
  })

  it('改产不改已结物；一处地方存量由各类出产共享', () => {
    const early = advanceSuppression(single, book, 1, proof)
    expect(() => selectSuppressionProduct(early.state, '青林', '枝', proof)).toThrow()
    const first = advanceSuppression(single, book, 300, proof)
    const changed = selectSuppressionProduct(first.state, '青林', '枝', proof)
    const second = advanceSuppression(changed, first.book, 300, proof)
    expect(second.state.sites.青林.stock).toBe(0)
    expect(inspectStock(second.book).routes).toEqual({ 旧鳞: 1, 枝: 1 })
  })
})
