import assert from 'node:assert/strict'
import { CRAFTABLE_PILLS, FIRE_MODES } from '../../../../src/data/pills'
import { SYNTHESIS_RECIPES } from '../../../../src/data/curios'
import { STAR_CHESS_STAGES, REGULAR_FACTIONS } from '../../../../src/data/starGuardians'
import { SPIRIT_VEINS, rtsVeinIncome, SECT_LEGACY_VEIN_COUNT } from '../../../../src/data/sect'
import { PUZZLES } from '../../../../src/data/swordDeck/puzzles'
import { createGrandInitialState } from '../../../../src/engine/saveEngine'
import { alchemyMaterials, hasIngredients } from '../../../../src/engine/alchemyEngine'
import { createStarterCaveGrid, evaluateCaveGrid } from '../../../../src/engine/caveGrid'
import { SECT_RTS_FIRST_CLEAR } from '../../../../src/engine/sectRtsBridge'
import { firstMap } from '../../../../src/engine/caveDao/campaignRecord'
import { buildCaveDaoSyncPayload } from '../../../../src/engine/caveDao/worldBridge'
import { blank, identity } from '../../../../src/engine/marketDao/archive'
import { emptyConquests, buildMarketDaoSyncPayload, recordWin } from '../../../../src/engine/marketDao/worldBridge'
import { decks } from '../../../../src/data/marketDao/decks'
import type { V3Session } from '../../../../src/engine/marketDao/pokerV3Types'
import { createTrial } from '../../../../src/engine/swordDeck/trials'
import { stepBattle, legalActions } from '../../../../src/engine/swordDeck/battle'
import type { BattleAction } from '../../../../src/engine/swordDeck/types'
import { buildStarBattleSquad, carryStarGuardiansAcrossLife, completeStarChessStage, grantGuardianCopy, offlineGuardianYield, readStarGuardians, setActiveGuardians } from '../../../../src/engine/starGuardians/engine'
import type { GameState } from '../../../../src/types/game'

export const herbs = { grass:'green_spirit_grass',ginseng:'crimson_ginseng',snowbell:'snowbell',orchid:'jade_dew_orchid',lotus:'ancient_star_lotus' }
export function runProbes() {
  const clock = 1767571200000
  // No life/run seeded saves read. Fixed synthetic state; all tested outcomes independent of generated lexicon/UUID.
  const base = { ...createGrandInitialState(clock), realmIndex:8, bestTowerWave:465 }
  const pureGuardians = readStarGuardians(base), basic = grantGuardianCopy(pureGuardians, 'bo_qing').sg
  let s:GameState = {...base,starGuardians:basic}
  const noSquad = completeStarChessStage(s,1) === null
  s={...s,...setActiveGuardians(s,['bo_qing'])}
  assert.deepEqual(readStarGuardians(s).activeSquad,['bo_qing'])
  const towerLineup=buildStarBattleSquad(s,{hp:1000,attack:100}).members.map(m=>({id:m.id,role:m.role,attack:m.attack,maxHp:m.maxHp}))
  assert.equal(towerLineup.length,1);assert.ok(towerLineup[0].attack>0 && towerLineup[0].maxHp>0)
  assert.equal(buildStarBattleSquad({...s,...setActiveGuardians(s,[])},{hp:1000,attack:100}).members.length,0)
  const outOfOrder = completeStarChessStage(s,2) === null
  const stages = STAR_CHESS_STAGES.map(st => {
    const patch = completeStarChessStage(s,st.stage); assert.ok(patch)
    const prev=s; s={...s,...patch}
    assert.equal(completeStarChessStage(s,st.stage),null)
    return {stage:st.stage,ratioDeclared:st.minPowerRatio, tokens:s.immortalSeekTokens-prev.immortalSeekTokens,
      payoutCores:Object.fromEntries(['guMortal','guImmortal','guVenerable'].map(k=>[k,readStarGuardians(s).materials[k]-readStarGuardians(prev).materials[k]]).filter(([,n])=>n!==0))}
  })
  assert.ok(noSquad&&outOfOrder); assert.equal(completeStarChessStage(s,stages.length+1),null)
  const carried=carryStarGuardiansAcrossLife(s);assert.equal(carried.chessCleared,stages.length);assert.deepEqual(carried.materials,readStarGuardians(s).materials)
  const offline=offlineGuardianYield(base,8*3600), together=Object.keys(offline).filter(k=>offline[k]>0)
  const herbByRecipe=Object.fromEntries(Object.entries(herbs).map(([k,v])=>[k,{
    pill:CRAFTABLE_PILLS.filter(p=>v in p.ingredients).map(p=>p.id),
    synthesis:SYNTHESIS_RECIPES.filter(p=>p.materials.some(m=>m[0]==='herb'&&m[1]===v)).map(p=>p.id)
  }]))
  const recipes=CRAFTABLE_PILLS.map(p=>{
    const bill=Object.fromEntries(alchemyMaterials(p)), units=Object.values(bill).reduce((a,b)=>a+b,0)
    const other=Object.values(herbs).find(x=>!(x in bill)); assert.ok(other)
    const wrong={ [other]:units }; assert.equal(hasIngredients(p,bill),true);assert.equal(hasIngredients(p,wrong),false)
    return {id:p.id,exclusiveKinds:Object.keys(bill).length,wrongSpecies:other,totalCountLooksSufficient:units,wrongSpeciesAccepted:false}
  })
  const mk=()=>createStarterCaveGrid(5,clock), far=mk()
  far[0][0].buildingId=far[2][3].buildingId; far[2][3].buildingId=null
  const view=(g:ReturnType<typeof mk>)=>{const o=evaluateCaveGrid(g);return {targetEffect:o.cells[2][2].efficiencyMult,activeRelations:o.relations.length,qiPerSec:o.totalQiPerSec}}
  const close=view(mk()), apart=view(far);assert.ok(close.activeRelations>apart.activeRelations)
  const map=firstMap(),beforeTower=buildCaveDaoSyncPayload(map)
  map.stars.fill(1,0,5);map.bossKills[0]=true
  const tower=buildCaveDaoSyncPayload(map);assert.equal(beforeTower.chaptersCleared,0);assert.equal(tower.chaptersCleared,1)
  assert.deepEqual(tower.milestoneRewards,buildCaveDaoSyncPayload(map).milestoneRewards)
  const page=(silver:number)=>{
    const p=blank(identity(base,null)); p.conquests=emptyConquests()
    // Typed projection required by recordWin. Not a claim that this synthesized result was played.
    const win={phase:'won',ante:8,market:2,best:1000,score:1000,target:900,deck:decks[0].id,stake:1,seed:3182,silver} as V3Session
    recordWin(p,win,[]);return buildMarketDaoSyncPayload(p)
  }
  const poker=page(0);assert.deepEqual(poker,page(999999));assert.ok(poker.milestoneRewards?.length)
  const veins=SPIRIT_VEINS.map(x=>x.id), income10=rtsVeinIncome(veins.slice(0,SECT_LEGACY_VEIN_COUNT)), income16=rtsVeinIncome(veins)
  assert.deepEqual(income10,income16); assert.equal(Object.keys(SECT_RTS_FIRST_CLEAR).length,veins.length)
  const swords=PUZZLES.map(p=>{const start=createTrial(p.id);let b=start
    for (const token of p.solution) {
      const action:BattleAction=token==='end'||token==='switch'?{type:token}:{type:'play',uid:b.hand.find(c=>c.id===token)?.uid??-1}
      assert.ok(legalActions(b).some(a=>JSON.stringify(a)===JSON.stringify(action))); b=stepBattle(b,action)
    }
    const idle=stepBattle(stepBattle(start,{type:'end'}),{type:'end'})
    assert.equal(b.result,'won');assert.equal(idle.result,'lost')
    return {id:p.id,chosenActions:p.solution.length,play:b.result,pass:idle.result}
  })
  return {herbByRecipe,recipeNegativeControl:recipes,fireModes:Object.keys(FIRE_MODES),cave:{close,apart},
    towerDefense:{maps:map.stars.length,heroic:map.heroic.length,iron:map.iron.length,firstChapter:tower.milestoneRewards},
    cards:{firstStake:poker.milestoneRewards,equalAfterChangingLocalSilver:true,comparedLocalSilver:[0,999999]},
    rts:{maps:veins.length,uniqueFirstClear:Object.keys(SECT_RTS_FIRST_CLEAR).length,legacyCount:SECT_LEGACY_VEIN_COUNT,firstTenCap:income10,allVeins:income16},
    swords,stars:{towerLineup,rank:basic.owned.bo_qing?.rank,natalGu:basic.owned.bo_qing?.natalGuLevel,
       noSquadRejected:noSquad,outOfOrderRejected:outOfOrder,stages,replayRejected:true,retainedAfterRebirth:carried.chessCleared,
       tokens:s.immortalSeekTokens-base.immortalSeekTokens},
    coProduction:{scope:'炼虚、465关合成状态，传入有效8小时；只测同一函数的出料集合，不外推回归总产',coProduced:together,count:together.length,
      pairwiseSharedSource:together.length*(together.length-1)/2},distinctFactions:REGULAR_FACTIONS}
}
