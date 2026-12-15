import { describe, expect, it } from 'vitest'
import { createEmptyCaveGrid } from '../../engine/caveGrid'
import { CURATED_OPTION_MAP } from '../../engine/curatedPickEngine'
import { inspect, auditHistory } from '../assets'
import {
  MIGRATION_TIME as t, createMemoryMigrationStore, migrationFixture, previewMigration, recoverOwnership,
  redeemOldTower, missingReward,
} from './index'

const sword = 'relic_wooden_sword'
const base = JSON.parse(new TextDecoder().decode(migrationFixture('v21')))
const preview = (patch:Record<string,unknown>,at=t)=>previewMigration(migrationFixture('v21',patch),at)
async function read(patch:Record<string,unknown>) {
  const p = await preview(patch)
  expect(p.diagnostics).toEqual([])
  expect(p.ok).toBe(true)
  return p.report!
}
const off = { equippedRelics:[], equippedBySlot:{ ...base.equippedBySlot, weapon:null } }
const grant = {
  sect:{ ...base.sect, name:'芦津', serial:1, disciples:[{ id:1,name:'清玄',job:'guard',rank:3,trait:'steady_hand',root:'wood',progressSec:0 }] },
  sectTeaching:{ 1:{ relicId:sword } },
}

describe('W2 物权、已付与在制互不复制',()=>{
  it('旧赐借持者可用不可赠，历史和行囊不多建一份，G04 可追溯',async()=>{
    const p = await preview({ ...off, ...grant, historicalRelics:[sword,'old-favorite'] })
    expect(p.diagnostics).toEqual([])
    const book = recoverOwnership(p.report!,p.sha256,'world:g16-器谱')
    expect(auditHistory(book.world,book.history).ok).toBe(true)
    expect(inspect(book,'item:旧器:relic_wooden_sword','person:弟子1'))
      .toMatchObject({ owner:false,holder:true,use:true,dispose:false })
    expect(inspect(book,'item:旧器:relic_wooden_sword','person:旧主'))
      .toMatchObject({ owner:true,holder:false,use:false,dispose:false })
    expect(p.report!.relics).toHaveLength(1)
    expect(Object.keys(book.claims)).toHaveLength(4)
  })
  it('赠与同时佩戴的一号封存，不修原字节，不影响无关账',async()=>{
    const p = await preview(grant)
    expect(p.ok).toBe(true)
    const store = createMemoryMigrationStore()
    const result = await store.restore(p)
    expect(result.report.conflicts.join()).toContain(sword)
    expect(result.report.relics[0]).toMatchObject({ mode:'封存',holder:null,slot:null,mayDispose:false })
    const book = recoverOwnership(result.report,result.sha256,'world:g16-核实')
    expect(book.world.assets.some(a=>a.subject === 'item:旧器:relic_wooden_sword')).toBe(false)
    expect(await store.original(result.pointer)).toEqual(migrationFixture('v21',grant))
    expect(result.report.fruitAfter).toBe(91)
    store.close()
  })
  it('授业与编号正写绑定，错位、重复与复刻不可化为可售真品',async()=>{
    for (const key of ['01','1.0']) {
      expect((await preview({ ...off,...grant,sectTeaching:{ [key]:{relicId:sword} } })).ok).toBe(false)
    }
    for (const patch of [
      { equippedBySlot:{ ...off.equippedBySlot, armor:sword } }, { ownedRelics:[sword,sword] },
      { starterReplicaIds:[sword] }, { phantomRelicIds:[sword] },
    ]) {
      const r = await read(patch)
      expect(r.relics[0].mayDispose).toBe(false)
    }
    const invalid = await read({ ...off,...grant,starterReplicaIds:[sword] })
    expect(invalid.relics[0]).toMatchObject({ mode:'封存',holder:null })
    const mature = await read({ ...off, realmIndex:5, phantomRelicIds:[sword] })
    expect(mature.relics[0]).toMatchObject({ mode:'真物',legacyShadow:{ fulfilled:true,stage:4,replayCreates:0 } })
  })
  it('缺失物号隔离，星核单插，携带/陈列只是引用',async()=>{
    const p = await preview({
      ownedStarCores:['sword_core','unknown'], starCoreSockets:['sword_core','sword_core',null,null,null,null],
      inheritedStarCores:['sword_core'], ownedCurios:['bronze_mirror','unknown'], equippedCurios:['unknown','bronze_mirror'],
      spiritFires:['unknown','lotus'], spiritFire:'unknown', discoveredSpiritFires:['lotus','thunder'],
    })
    const r = p.report!
    expect(r.star.sockets.filter(Boolean)).toEqual(['sword_core'])
    expect(r.packed.starCores).toEqual(['sword_core'])
    expect(r.displayed).toEqual(['bronze_mirror'])
    expect(r.fires).toEqual(['lotus'])
    expect(r.fire).toBeNull()
    const assets = recoverOwnership(r,p.sha256,'world:g16-藏物').world.assets
    expect(assets.filter(a=>a.subject.startsWith('item:星核'))).toHaveLength(1)
    expect(assets.find(a=>a.subject.includes('unknown'))).toBeUndefined()
    expect(r.conflicts.join()).toContain('unknown')
  })
  it('旧器温养与功法逐档换比，旧标超顶保留，洗练锁定不扣两次',async()=>{
    const roll = { relicId:sword,affixes:[{id:'keen',grade:1},{id:'fury',grade:2}] }
    const r = await read({ relicSpiritExp:{ [sword]:150 },techniqueMasteryExp:{ tech_qingyun_sword:240 },
      techniqueBranch:{ tech_qingyun_sword:'a' }, pendingRelicRoll:roll })
    expect(r.relics[0].spirit).toMatchObject({ band:2,earned:50,needed:125,mapped:148 })
    expect(r.books.study[0]).toMatchObject({ rank:2,branch:'a',progress:{ mapped:25 } })
    expect(r.relics[0]).toMatchObject({ pending:roll,repeatedDebit:0,mayDispose:false })
    const capped = (await read({ relicSpiritExp:{ [sword]:1225 } })).relics[0]
    expect(capped.spirit).toMatchObject({ oldBand:7,band:5,mapped:700,legacyExcess:600 })
  })
  it('五方、六方核对锚点，不再衰减核、不重复扣一炉，旧劫和擢选停在原处',async()=>{
    const fresh = await read({})
    expect(fresh.work.ongoing).toEqual([])
    expect(fresh.cave.width).toBe(5)
    const grid = createEmptyCaveGrid(6)
    Object.assign(grid[0][0],{buildingId:'taiji_pool',level:2,boundBuildCashPaid:450})
    Object.assign(grid[3][2],{buildingId:'pocket_core',pocketCoreId:1})
    Object.assign(grid[4][2],{buildingId:'pocket_core',pocketCoreId:1})
    Object.assign(grid[5][5],{buildingId:'herb_plot',farm:{ herbId:'green_spirit_grass',plantedAt:t-1500,progressSec:1.5 }})
    const batch = { recipeId:'qi_gathering_pill',fireMode:'gentle',elapsedSec:1,durationSec:7.2,failChance:.05,corrupted:false }
    const core = { id:1,generation:1,qiPerSec:62,spiritPerSec:6.2,relicExpPerSec:.62 }
    const trial = { targetRealmIndex:4,strike:3,strikeTimeLeft:.7,hp:81,relicCharges:1,guard:'spirit',insight:1,lastHit:null }
    const pick = { optionIds:Object.keys(CURATED_OPTION_MAP).slice(0,3) }
    const r = await read({ caveGrid:grid,pocketCores:[core],epochInheritance:{kind:'core',id:1},
      herbs:{},alchemy:{ ...base.alchemy,batch },tribulation:trial,pendingCuratedPick:pick })
    expect(r.cave.anchors).toHaveLength(4)
    expect(r.cave.anchors[0].cells).toHaveLength(4)
    expect(r.cave.anchors[0].bound).toBe(450)
    expect(r.cave.anchors[2].locked).toBe(true)
    expect(r.cave.anchors[3].farm?.progressSec).toBe(1.5)
    expect(r.cave.cores).toEqual([{ ...core,site:'3:2',importedAsClosed:true,isOldCarry:true,migratedRateMultiplier:1 }])
    expect(r.heaven).toMatchObject({ firstGiftUsed:true,firstGrant:0,retentionApplied:false })
    expect(r.work.furnace).toEqual({ ...batch,remaining:6.2,charged:true })
    expect(r.lots).toEqual([])
    expect(r.work.ongoing.map(x=>[x.kind,x.repeatDebit])).toEqual([['炉',0],['普通劫',0],['擢选',0]])
    expect(JSON.parse(r.work.ongoing[1].input)).toEqual(trial)
    expect(JSON.parse(r.work.ongoing[2].input)).toEqual(pick)
    Object.assign(grid[1][1],{buildingId:'spirit_spring'})
    expect((await preview({caveGrid:grid})).ok).toBe(false)
  })
})

describe('W2 历史权益不足不补造',()=>{
  it('稀疏 V20 无令碑高水不推定未领，凡身无纪元越界不得兑',async()=>{
    const sparse = await previewMigration(migrationFixture('v20'),t)
    const rights = sparse.report!.towerRights
    expect(rights.pendingEvidence).toHaveLength(2)
    expect(redeemOldTower(rights)).toMatchObject({tokens:0,payout:null})
    expect((await preview({ ascensionCount:0,bestTowerWave:73,towerPeakWave:120 })).ok).toBe(false)
    const unopened = await preview({ ascensionCount:0, bestTowerWave:73, towerRewardWave:undefined })
    expect(unopened.ok).toBe(false)
    expect(unopened.diagnostics.join()).toContain('towerRewardWave')
    const ordinary = await read({ ascensionCount:0, bestTowerWave:73 })
    expect(ordinary.towerRights).toMatchObject({ passage:73,next:74,actualNewWins:[] })
  })
  it('令、碑各按旧水位补一次；塔库实存只入一次，尾数留账',async()=>{
    const r = await read({ towerPeakWave:0,towerTokenWave:0,towerRewardWave:100,
      towerAuto:{ ...base.towerAuto,bankedLoot:{ spiritStones:1.25,relicEssence:2.5,herbs:3.75 } } })
    expect(r.towerRights).toMatchObject({ oldPeak:0,peak:145,banked:{spiritStones:1,relicEssence:2,herbs:3},
      residue:{ spiritStones:.25,relicEssence:.5,herbs:.75 } })
    expect(r.lots.find(l=>l.id==='green_spirit_grass')?.count).toBe(7)
    const first = redeemOldTower(r.towerRights)
    expect(first).toMatchObject({ tokens:29,payout:{ count:3,through:145 },next:{ paidToken:145,paidSeal:145 } })
    expect(()=>redeemOldTower(first.next)).toThrow()
    expect([missingReward(2,1),missingReward(1,2)]).toEqual([1,0])
  })
  it('分数保底与原分界序列可跨封卷，不将新手证补给老通行',async()=>{
    const p = await preview({ realmIndex:4,bestTowerWave:22,imprintedSweepWave:22,unlockedSystems:['combat','alchemy'] },t+330000)
    expect(p.diagnostics).toEqual([])
    expect(p.report!.work.serial).toBe(1)
    expect(p.report!.work.pity).toBeCloseTo(5/6)
    expect(p.report!.towerRights.actualNewWins).toEqual([])
    expect(p.report!.towerRights.unlockedProduction).toEqual([])
  })
})
