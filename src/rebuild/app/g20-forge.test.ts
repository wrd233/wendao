import { describe, expect, it } from 'vitest'
import { auditHistory, reconcile } from '../../game/assets'
import type { ItemId } from '../../game/contracts'
import { cancelMigration, migrationFixture, previewMigration } from '../../game/migration'
import { sword } from '../../game/relationships'
import { prepare } from '../runtime/commands'
import { decodeSave, encodeSave, type Snapshot } from '../storage'
import {
  advanceForge, applyForge, forgeBoost, forgeBusy, forgeCatalog, forgePreview, forgeStock, type ForgeAction,
} from './g20-forge'
import type { Grand, Move } from './grand'
import { arenaChallenge, grandDomain, grandOrder, initialGrand, inspectGrand, readGrandBook } from './grandCore'
import { confirmed, migrationTime } from './grandMigration'

const stamp = 1_800_000_000_000
const bamboo = 'item:旧器:relic_wooden_sword'
const wash = { craft: '洗练', mode: '普通', lock: null, form: '御剑' } as const
const order = { craft: '定作', pair: ['归元', '专劲'], form: '御剑' } as const
const mark = { craft: '铭雷', mark: { name: '千锋', tier: '清霆' }, guards: [1, 2, 3, 4, 5, 6, 7, 8, 9] } as const

async function legacy(overrides: Record<string, unknown> = {}) {
  const ticket = await previewMigration(migrationFixture('v20', overrides), migrationTime)
  try { return initialGrand('legacy', stamp, confirmed(ticket)) }
  finally { cancelMigration(ticket) }
}

async function issue(s: Snapshot, move: Move, key: string, expected = 'accepted', wall = stamp) {
  const command = grandOrder(s, move, `op:G20-器:${key}`, wall)
  const result = await prepare(s, command, { ...s.sources }, grandDomain)
  if ('kind' in result) throw Error('未生成候选：' + result.kind)
  result.review(s)
  expect(result.receipt.result.status, JSON.stringify(result.receipt.result)).toBe(expected)
  return result.snapshot
}

const read = (s: Snapshot) => inspectGrand(s)!
const item = (g: Grand, id: ItemId = bamboo) => forgeCatalog(g).pieces.find(p => p.id === id)!.item
const quote = (g: Grand, intent: ForgeAction['intent']) => forgePreview(g, bamboo, intent).action
const doIt = (g: Grand, intent: ForgeAction['intent'], key: string) => applyForge(g, quote(g, intent), `op:G20-试:${key}`)

describe('G20 · 真器入册、旧效与真账', () => {
  it('借出候潮即失去开砧资格，公架、未入手图样及远古重复号均不作真器', async () => {
    const initial = initialGrand('lujin', stamp)
    const g = read(initial)
    expect(forgeCatalog(g).pieces.map(p => p.id)).toEqual([sword])
    expect(item(g, sword)).toMatchObject({ trueStars: 1, trueTemper: 0, pending: null })
    const borrowed = read(await issue(initial, { kind: 'gift', action: 'loan' }, '借'))
    expect(forgeCatalog(borrowed).pieces).toEqual([])
    expect(() => forgePreview(borrowed, sword, wash)).toThrow(/实物/)
    expect(() => forgePreview(g, bamboo, wash)).toThrow(/实物/)
    expect(() => forgePreview(read(initialGrand('fresh', stamp)), sword, wash)).toThrow(/未开洗练/)
    expect(forgeCatalog(read(await legacy({ ownedRelics: ['relic_wooden_sword', 'relic_wooden_sword'] }))).pieces).toEqual([])
  })

  it('只按真号入套，两件与万象三代四随卸装重算，缺佩不会得到赤履', async () => {
    const slots = { weapon: 'relic_cloud_sword', armor: 'relic_qingming_robe', artifact: 'relic_qingming_case',
      ornament: null, natal: 'relic_wooden_sword' }
    const ids = Object.values(slots).filter(Boolean)
    const g = read(await legacy({ ownedRelics: ids, equippedBySlot: slots, equippedRelics: ids,
      relicInscriptions: { relic_wooden_sword: { id: 'set_wildcard', tierId: 'silver' } } }))
    const gear = forgeCatalog(g)
    expect(gear.activeWeapon?.type.id).toBe('relic_cloud_sword')
    expect(gear.sets.sets).toMatchObject([{ id: 'qingming', two: true, four: true, realCount: 3,
      via: '万象', missing: ['relic_qingming_mark'] }])
    expect(gear.sets.traits).not.toContain('赤履')
    const without = doIt(g, { craft: '收起', seat: '本命' }, '卸')
    expect(forgeCatalog(without).sets.sets).toMatchObject([{ two: true, four: false, realCount: 3 }])
    expect(forgeCatalog(g)).toEqual(gear)
  })

  it('洗练预览不落笔；真账只付一次；刷新后旧效仍在，锁一纹按 145% 上取整', async () => {
    const root = await legacy()
    const g = read(root)
    const copy = structuredClone(g)
    const a = quote(g, wash)
    expect(quote(g, wash)).toEqual(a)
    expect(g).toEqual(copy)
    const before = forgeStock(g)
    const paid = await issue(root, a, '洗')
    const saved = await decodeSave(await encodeSave(paid))
    const opened = read(saved)
    expect(forgeStock(opened)).toEqual({ ...before, stones: before.stones - 28, focus: before.focus - 90 })
    expect(item(opened)).toMatchObject({ pair: null, pending: { kind: '洗练' } })
    expect(forgeBoost(opened)).toEqual(forgeBoost(g))
    expect(forgeBusy(opened, bamboo)).toBe(true)
    const repeated = await issue(saved, a, '再洗', 'rejected')
    expect(repeated.domain).toEqual(saved.domain)
    expect(repeated.world.assets).toEqual(saved.world.assets)
    const swapped = read(await issue(repeated, quote(opened, { craft: '换新' }), '定'))
    expect(item(swapped).pair).toHaveLength(2)
    expect(forgeStock(swapped)).toEqual(forgeStock(opened))
    const locked = doIt(swapped, { ...wash, lock: 0 }, '锁')
    expect(forgeStock(locked)).toEqual({ ...before, stones: before.stones - 69, focus: before.focus - 221 })
    expect(item(locked).pending).toMatchObject({ kind: '洗练', lock: 0 })
    expect(item(doIt(locked, { craft: '换新' }, '择新')).pair?.[0]).toEqual(item(swapped).pair?.[0])
    const kept = doIt(locked, { craft: '保旧' }, '择旧')
    expect(item(kept).pair).toEqual(item(swapped).pair)
    expect(forgeStock(kept)).toEqual(forgeStock(locked))
    expect(reconcile(readGrandBook(saved)).ok).toBe(true)
  })

  it('拒绝替价、夹带材料、锁定冒名、伪造交接与不具备的仙纹余材', async () => {
    const g = read(await legacy())
    const first = quote(g, wash)
    for (const alternative of [{ ...first, quote: '{}' }, { ...first, custody: '伪' },
      { ...first, intent: { ...wash, cost: 0 } }]) {
      expect(() => applyForge(g, alternative, 'op:伪')).toThrow()
    }
    expect(() => quote(g, { ...wash, lock: 0 })).toThrow(/锁/)
    expect(() => quote(g, { ...wash, mode: '仙纹' })).toThrow(/实料不足/)
    expect(() => quote(g, mark)).toThrow(/实料不足/)
    expect(() => quote(g, { ...mark, guards: [1, 1] })).toThrow(/重复/)
    expect(() => quote(g, { craft: '备料', plan: { material: '业砂', count: 31 } })).toThrow()
    expect(g.forge).toBeUndefined()
  })

  it('开单、工时及实际九击跨 G05 重开，业砂只交一次，换印才有剑伤', async () => {
    const root = await legacy()
    const permit = quote(read(root), { craft: '备料', plan: { material: '业砂', count: 10 } })
    const ordered = await issue(root, permit, '采')
    expect(read(ordered).forge?.job?.remainingMs).toBe(7_800_000)
    const before = await issue(ordered, { kind: 'advance', ms: 7_799_999 }, '采一')
    expect(forgeStock(read(before)).sand).toBe(0)
    const mined = await issue(before, { kind: 'advance', ms: 1 }, '采二')
    const g = read(mined)
    const stock = forgeStock(g)
    expect(stock.sand).toBe(10)
    const challenge = quote(g, mark)
    const paid = await issue(mined, challenge, '铭')
    const processing = read(paid)
    expect(forgeStock(processing)).toEqual({ ...stock, stones: stock.stones - 180, focus: stock.focus - 252, sand: 0 })
    expect(processing.forge?.job).toMatchObject({ kind: '铭雷', remainingMs: 300_000, passed: 9 })
    expect(item(processing).pending).toBeNull()
    const complete = await issue(paid, { kind: 'advance', ms: 300_000 }, '过雷')
    const opened = read(await decodeSave(await encodeSave(complete)))
    expect(item(opened)).toMatchObject({ pending: { kind: '铭雷', mark: mark.mark }, mark: null })
    const decided = await issue(complete, quote(opened, { craft: '换新' }), '定铭')
    const done = read(decided)
    expect(item(done)).toMatchObject({ pending: null, mark: mark.mark })
    expect(forgeBoost(done).attack - forgeBoost(opened).attack).toBe(1200)
    const old = arenaChallenge(complete, 'tower', 'op:铭前')
    const current = arenaChallenge(decided, 'tower', 'op:铭后')
    expect(current.weapon).toBe(bamboo)
    expect(current.config.attack).toBeGreaterThan(old.config.attack)
    expect(forgeStock(done).sand).toBe(0)
    const proof = readGrandBook(decided)
    expect(auditHistory(proof.world, proof.history).ok).toBe(true)
    expect(reconcile(proof).ok).toBe(true)
  })

  it('铭雷受挫仅扣已护各击，不发九雷或新铭，旧印照用', async () => {
    const original = read(await legacy({ relicInscriptions: { relic_wooden_sword: { id: 'sun_etch', tierId: 'silver' } } }))
    const ready = advanceForge(doIt(original, { craft: '备料', plan: { material: '业砂', count: 10 } }, '砂'), 7_800_000)
    const failed = doIt(ready, { ...mark, guards: [1, 9] }, '失')
    expect(failed.forge?.job).toMatchObject({ passed: 7 })
    expect(forgeStock(failed).focus).toBe(forgeStock(ready).focus - 28)
    const after = advanceForge(failed, 300_000)
    expect(item(after).mark).toEqual({ name: '太阳', tier: '清霆' })
    expect(item(after).pending).toBeNull()
    expect(() => quote(after, { craft: '换新' })).toThrow(/候选/)
  })

  it('定作以两份有效对照为据；不借工时、不同形不能冒名、分段与整段同账', async () => {
    const opening = read(await legacy())
    expect(() => quote(opening, order)).toThrow(/亲试/)
    const once = doIt(opening, { craft: '试纹', name: '归元', form: '御剑' }, '一')
    const twice = doIt(once, { craft: '试纹', name: '专劲', form: '御剑' }, '二')
    expect(() => quote(twice, { ...order, form: '引雷' })).toThrow(/亲试/)
    expect(() => quote(twice, { ...order, pair: ['归元', '归元'] })).toThrow(/不同纹/)
    const gathering = doIt(twice, { craft: '备料', plan: { material: '洗练石', count: 18 } }, '备')
    const ready = advanceForge(gathering, 25_920_000)
    const { stones, focus, washStones } = forgeStock(ready)
    expect(washStones).toBe(18)
    const paid = doIt(ready, order, '直刻')
    expect(forgeStock(paid)).toMatchObject({ stones: stones - 360, focus: focus - 720, washStones: 0 })
    const partial = advanceForge(advanceForge(paid, 200_001), 699_998)
    expect(item(partial)).toMatchObject({ pair: null, pending: { kind: '定作', remaining: 1 } })
    const done = advanceForge(partial, 1)
    expect(done).toEqual(advanceForge(paid, 900_000))
    expect(item(done)).toMatchObject({ pending: null, pair: [{ name: '归元', grade: '天' }, { name: '专劲', form: '御剑', grade: '天' }] })
    expect(forgeBoost(done).body - forgeBoost(paid).body).toBe(1600)
    expect(forgeBoost(done).attack - forgeBoost(paid).attack).toBe(1000)
  })
})
