import { describe, expect, it } from 'vitest'
import { parseSave } from '../../engine/saveEngine'
import { newGateBook, newGrowth, recordAspect } from '../cultivation'
import {
  MIGRATION_FIELDS, MIGRATION_TIME, createMemoryMigrationStore, migrationFixture, previewMigration,
  scaleSegment, useReserve, settleLegacyLife, selectLegacyAspect,
} from './index'

const time = MIGRATION_TIME
const read = (patch: Record<string, unknown> = {}) => previewMigration(migrationFixture('v21', patch), time)
const detail = async (patch: Record<string, unknown> = {}) => {
  const p = await read(patch)
  expect(p.diagnostics).toEqual([])
  expect(p.ok).toBe(true)
  return p.report!
}

describe('W1 只读分界与差错', () => {
  it('以真的旧字段集迁入 V20，再经 V21 校验，锁定旧待遇', async () => {
    const bytes = migrationFixture('v20')
    const original = JSON.parse(new TextDecoder().decode(bytes))
    expect(original).not.toHaveProperty('swordTrials')
    const old = parseSave(new TextDecoder().decode(bytes), time)!
    expect(old.legacyV20Privileges?.natalSlot).toBe(true)
    const result = await previewMigration(bytes, time)
    expect(result.ok).toBe(true)
    expect(result.report?.version).toBe(20)
    expect(result.report?.dao.privileges).toEqual(old.legacyV20Privileges)
    expect(result.report?.dao.ranks.gear_soul.current).toBe(4)
    expect(result.report?.dao.ranks.market_tycoon.peak).toBe(4)
  })
  it('217 个键均有归口，旧端线格式键集合完全相同', async () => {
    const source = JSON.parse(new TextDecoder().decode(migrationFixture('v21')))
    expect(Object.keys(MIGRATION_FIELDS)).toHaveLength(217)
    expect(Object.keys(MIGRATION_FIELDS).sort()).toEqual(Object.keys(source).sort())
    expect((await detail()).preserved).toBe(217)
  })
  it.each(['{', '{}', '{"schemaVersion":22}', new Uint8Array([0xef,0xff,0,1])])('损坏或未知版本不生成可玩档 %j', async bytes => {
    const bad = await previewMigration(bytes, time)
    expect(bad.ok).toBe(false)
    expect(bad.report).toBeNull()
    expect(bad.diagnostics.length).toBeGreaterThan(0)
    expect(bad.originalBytes).toEqual(typeof bytes === 'string' ? new TextEncoder().encode(bytes) : bytes)
    expect(bad.sha256).toMatch(/^[0-9a-f]{64}$/)
  })
  it('原件副本不变，同源同时指纹一致，按末时刻只结一次', async () => {
    const input = migrationFixture('v21', { realmIndex: 0, bestTowerWave: 0, qi: 20, ascensionCount: 0, abyssBestWave: 0 })
    const prior = input.slice()
    const a = await previewMigration(input, time + 10500)
    const b = await previewMigration(input, time + 10500)
    expect(a).toEqual(b)
    expect(a.report?.boundary.elapsedSeconds).toBe(10)
    expect(a.report?.boundary.trailingMs).toBe(500)
    expect(a.report?.boundary.frozenQi).toBeGreaterThan(20)
    expect(a.fingerprint).not.toEqual((await previewMigration(input, time)).fingerprint)
    expect(input).toEqual(prior)
  })
})

describe('W2 不追债、不重发', () => {
  it('只认原树实购，四笔足额退，保留其他格并封售', async () => {
    const r = await detail()
    expect([r.fruitAfter, r.sourceAfter]).toEqual([91,35])
    expect(r.refunds.map(f => f.amount)).toEqual([36,48,14,16])
    expect(r.retired).toHaveLength(4)
    const none = await detail({ daoUpgrades: {}, immortalTalents: {}, unlockedSystems: ['meridian', 'cave'] })
    expect([none.fruitAfter, none.sourceAfter, none.refunds.length]).toEqual([7,5,0])
    expect(none.retired).toHaveLength(4)
  })
  it('旧渊与凡塔不串号，未有纪元的 120 只读隔离', async () => {
    const r = await detail()
    expect([r.tower,r.abyss,r.heaven.firstGrant]).toEqual([22,45,0])
    expect((await detail({ realmIndex: 11, bestTowerWave: 100, abyssBestWave: 0 })).tower).toBeNull()
    const blocked = await previewMigration(migrationFixture('anomaly'), time)
    expect(blocked.ok).toBe(false)
    expect(blocked.diagnostics.join()).toContain('120')
    expect([blocked.report?.tower,blocked.report?.abyss]).toEqual([null,0])
  })
  it('只认 G11 本人的实证；同事件他人见证、只报名号不能代领',async()=>{
    const {growth} = await detail({ realmIndex:5,goldenCoreGrade:4 })
    const proof = (actor:'person:旧主'|'person:旁人') => recordAspect(newGrowth({ actor }),newGateBook(),{
      mode:'实事',actor,event:'event:证钟',kind:'传导',from:'甲',to:'乙',power:3,
    })
    expect(()=>selectLegacyAspect(growth,'天雷',newGateBook(['天雷']))).toThrow()
    expect(()=>selectLegacyAspect(growth,'天雷',proof('person:旁人'))).toThrow()
    expect(selectLegacyAspect(growth,'天雷',proof('person:旧主')))
      .toMatchObject({ aspect:'天雷',aspectSource:'event:证钟',maySelect:false,gradeReward:0 })
  })
  it('既往实结与当前资格分开；交错树、无凭购项只留旧记载',async()=>{
    const r = await detail({ realmIndex:9, reincarnationCount:3,
      reincarnationChronicle:[{lifeNumber:1,ending:'rebirth',peakRealmIndex:6},{lifeNumber:2,ending:'rebirth',peakRealmIndex:7}],
      daoUpgrades:{ primordial_memory:1, dao_qi_mult:10 },
      immortalTalents:{ dao_cave_blueprint:1,everlasting_chart:0 } })
    expect(r.life).toMatchObject({ highestSettled:7,currentOnly:9,gaps:1,paid:false })
    expect(r.unresolved).toHaveLength(2)
    expect(r.daoUpgrades).toEqual({ dao_qi_mult:10 })
    expect(r.columns[0]).toMatchObject({ level:10,effect:{ now:13 },cash:0 })
    expect(r.refunds).toEqual([])
  })
  it('比例向下不靠浮点相乘，旧段无总量不硬补，已满保满', () => {
    expect(scaleSegment(2,3,10)).toEqual({ filled: 6, reserve: 0 })
    expect(scaleSegment(2,0,10)).toEqual({ filled: 2, reserve: 0 })
    expect(scaleSegment(4,3,10)).toEqual({ filled: 10, reserve: 1 })
    expect(scaleSegment(9007199254740990,9007199254740991,100000)).toEqual({ filled: 99999, reserve: 0 })
  })
  it('气识各自补缺一次，不给未证丹相，不重发结算', async () => {
    const r = await detail({ realmIndex: 5, goldenCoreGrade: 3, qi: 200000000, spirit: 5200 })
    const old = r.growth
    expect(old.mindReserve).toBe(400)
    expect(old.qiReserve).toBeGreaterThan(0)
    expect(() => useReserve(old,'qi',0)).toThrow()
    const hit = useReserve(old,'mind',103)
    expect(hit.credit).toBe(103)
    expect(() => useReserve(hit.next,'mind',200)).toThrow()
    expect(hit.next.qiReserve).toBe(old.qiReserve)
    expect(() => selectLegacyAspect(old,'天雷')).toThrow()
    const chosen = selectLegacyAspect(old,'混元')
    expect(chosen.grade).toBe(3)
    expect(() => selectLegacyAspect(chosen,'混元')).toThrow()
    expect(r.life.entitlement).toBeGreaterThan(0)
    const payout = settleLegacyLife(r.life, 1)
    expect(payout.credit).toBe(r.life.entitlement)
    expect(settleLegacyLife(payout.next, 500).credit).toBe(0)
    expect(settleLegacyLife(r.life, 500).credit).toBe(500)
  })
})

describe('W1 原子落盘、原件与退回', () => {
  it('预览取消无记录，重复确认不多一笔；原件校验与回退另开分支', async () => {
    const store = createMemoryMigrationStore()
    const first = await read()
    expect(await store.read()).toBeNull()
    const one = await store.restore(first)
    expect(await store.original(one.pointer)).toEqual(first.originalBytes)
    expect((await store.restore(first)).pointer).toBe(one.pointer)
    const other = await previewMigration(migrationFixture('v20'), time)
    const two = await store.restore(other)
    expect(two.branch).not.toBe(one.branch)
    expect((await store.previewRollback()).target?.sha256).toBe(one.sha256)
    const old = (await store.rollback())!
    expect(old.branch).not.toBe(one.branch)
    expect(old.report.fruitAfter).toBe(91)
    expect(await store.original(old.pointer)).toEqual(first.originalBytes)
    expect(await store.original(two.pointer)).toEqual(other.originalBytes)
    store.close()
  })
  it('坏档和伪造的预览不可落盘，保留原分支', async () => {
    const store = createMemoryMigrationStore()
    const p = await read()
    const one = await store.restore(p)
    const bad = await previewMigration(migrationFixture('broken'), time)
    await expect(store.restore(bad)).rejects.toThrow()
    const changed = await read({ daoFruits: 80 })
    changed.report!.fruitAfter++
    await expect(store.restore(changed)).rejects.toThrow()
    expect(await store.read()).toEqual(one)
    store.close()
  })
})
