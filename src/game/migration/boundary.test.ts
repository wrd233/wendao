import { describe, expect, it } from 'vitest'
import { MIGRATION_TIME as t, cancelMigration, createMemoryMigrationStore, migrationFixture, previewMigration } from './index'

const source = migrationFixture('v21')
const base = JSON.parse(new TextDecoder().decode(source))
const preview = (overrides: Record<string,unknown>) => previewMigration(migrationFixture('v21',overrides),t)

describe('W1 不让读端缺省或畸值变成实得',()=>{
  it.each([
    ['分账缺数',{ towerAuto:{ ...base.towerAuto, bankedLoot:{} } }],
    ['结后溢出',{ spiritStones:Number.MAX_SAFE_INTEGER, towerAuto:{ ...base.towerAuto, bankedLoot:{ spiritStones:1, herbs:0, relicEssence:0 } } }],
    ['旧碑超界',{ towerPeakWave:Number.MAX_SAFE_INTEGER, abyssBestWave:Number.MAX_SAFE_INTEGER, towerRewardWave:0 }],
    ['伪首席',{ chiefDiscipleId:0 }],
    ['重号脉',{ sectRts:{...base.sectRts,firstClearedVeins:['jade_spring','jade_spring']} }],
    ['无主脉',{ sect:{...base.sect,controlledVeins:['unknown']} }],
    ['虚构前世',{ reincarnationChronicle:[{lifeNumber:1,peakRealmIndex:99}] }],
    ['重号候选',{ pendingDestinyChoices:Array(3).fill('destiny_sword_fetus') }],
    ['缺格擢选',{ pendingCuratedPick:{ optionIds:['x'] } }],
    ['伪愿望',{ queuedCuratedPicks:[null,'x'] }],
    ['丢旧词',{ pendingRelicRoll:{ relicId:'relic_wooden_sword',affixes:null } }],
    ['溢出星点',{ talentRanks:{ thunder_ward:Number.MAX_SAFE_INTEGER } }],
    ['伪实购',{ daoUpgrades:{ dao_auto_meridian:2 } }],
  ] as const)('%s，拒绝写入',async(_,patch)=>{
    const candidate = await preview(patch)
    expect(candidate.ok).toBe(false)
    expect(candidate.diagnostics.length).toBeGreaterThan(0)
  })
  it('同名异写、负数与无精度的购买数值也不可归并',async()=>{
    const text = new TextDecoder().decode(source)
    for (const bad of [
      '{"daoFruits":1,' + text.slice(1), '{"daoFru\\u0069ts":1,' + text.slice(1),
      text.replace('"daoFruits":7','"daoFruits":-1'),
      text.replace('"dao_auto_meridian":1','"dao_auto_meridian":1.00000000000000001'),
    ]) expect((await previewMigration(bad,t)).ok).toBe(false)
  })
  it('塔碑离线触发的新提示采用分界时点与稳定编号，旧日志不改写',async()=>{
    const old = { id:'旧线索',timestamp:t-5,kind:'loot',text:'原文' }
    const bytes = migrationFixture('v21',{ realmIndex:3, unlockedSystems:['combat'], bestTowerWave:9,
      towerPeakWave:9, towerRewardWave:0, towerTokenWave:0, ascensionCount:0, abyssBestWave:0,
      towerAuto:{ ...base.towerAuto, enabled:true, currentWave:10 }, logs:[old] })
    const a = await previewMigration(bytes,t+120000)
    const b = await previewMigration(bytes,t+120000)
    expect(a.ok).toBe(true)
    expect(a.report!.tower).toBeGreaterThan(9)
    expect(a.report!.chronicle.cluesOnly).toContainEqual(old)
    expect(a.report!.chronicle.cluesOnly[0].timestamp).toBe(t+120000)
    expect(a).toEqual(b)
  })
})

describe('W1 写入与回退的检查点',()=>{
  it('已采用的分界不可换成不同 t，不移动指针也不暗换确认差额',async()=>{
    const store = createMemoryMigrationStore()
    const one = await store.restore(await preview({}))
    const later = await previewMigration(source,t+900000)
    expect(later.report!.growth.qi).not.toEqual(one.report.growth.qi)
    await expect(store.restore(later)).rejects.toThrow(String(t))
    expect(await store.read()).toEqual(one)
    const two = await store.restore(await previewMigration(migrationFixture('v20'),t))
    await expect(store.restore(later)).rejects.toThrow(one.pointer)
    expect(await store.read()).toEqual(two)
    store.close()
  })
  it('撤预览和撤回退不换指针，不接受字节被修改的请求',async()=>{
    const store = createMemoryMigrationStore()
    const p = await preview({})
    cancelMigration(p)
    await expect(store.restore(p)).rejects.toThrow('预览')
    expect(await store.read()).toBeNull()
    const forged = await preview({})
    forged.originalBytes[0] = 0
    await expect(store.restore(forged)).rejects.toThrow()
    const initial = await store.restore(await preview({}))
    const quote = await store.previewRollback()
    expect(quote.lost.length).toBeGreaterThan(0)
    expect(quote.target).toBeNull()
    store.cancelRollback()
    await expect(store.rollback()).rejects.toThrow('预览')
    expect(await store.read()).toEqual(initial)
    await store.previewRollback()
    expect(await store.rollback()).toBeNull()
    expect(await store.original(initial.pointer)).toEqual(source)
    expect((await store.restore(await preview({}))).report.fruitAfter).toBe(91)
    store.close()
  })
  it.each(['before-facts','after-facts','before-debit','after-debit','before-index','after-index',
    'before-pointer','after-pointer','after-commit'] as const)('%s 中断：仅提交后换指针，重试仍只得一笔',async phase=>{
    let armed = false
    const store = createMemoryMigrationStore({ fault(p) { if(armed && p === phase) throw Error(phase) } })
    const prior = await store.restore(await previewMigration(migrationFixture('v20'),t))
    const input = await preview({})
    armed = true
    await expect(store.restore(input)).rejects.toThrow(phase)
    const after = await store.read()
    if (phase === 'after-commit') expect(after?.sha256).toEqual(input.sha256)
    else expect(after).toEqual(prior)
    armed = false
    const saved = await store.restore(input)
    if (phase === 'after-commit') expect(saved.pointer).toEqual(after?.pointer)
    expect([saved.report.fruitAfter,saved.report.sourceAfter]).toEqual([91,35])
    expect(await store.original(prior.pointer)).toEqual(migrationFixture('v20'))
    store.close()
  })
  it('配额不足只读保留前件，禁止通过接管绕开',async()=>{
    let full = false
    const store = createMemoryMigrationStore({ fault(p) {
      if(full && p === 'before-pointer') throw new DOMException('不足','QuotaExceededError')
    } })
    const prior = await store.restore(await preview({}))
    full = true
    await expect(store.restore(await preview({ daoFruits:1 }))).rejects.toThrow()
    expect(store.mode).toBe('readonly')
    expect(store.diagnostic).toBe('quota')
    expect(await store.read()).toEqual(prior)
    expect(await store.original(prior.pointer)).toEqual(source)
    await expect(store.takeOver()).rejects.toThrow('quota')
    store.close()
  })
})
