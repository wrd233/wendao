// Old, shipped opponents and shop offers. Changes exactly one control/battle factor per comparison.
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {kit,testTower} from '../../V8-22B/equipment/rematch.mjs'
import {arenaPair} from '../../V8-22B/equipment/duel-observer.mjs'
export async function rematchControls(e,gold,out){
 const req=(aut,tape=[])=>({floor:40,plan:{form:'sword',stance:'A',auto:aut},tape})
 const equipped=kit(e,gold,e.silk)
 const controls=[['assisted',req(true)],['empty manual',req(false)],['early Q',req(false,[{tick:20,input:{type:'q'}}])],
   ['late Q',req(false,[{tick:80,input:{type:'q'}}])]].map(([name,request])=>({name,request,...testTower(e,equipped,request)}))
 assert.deepEqual(controls.map(v=>[v.result.won,v.result.ticks]),[[true,1134],[false,1189],[false,1092],[false,1128]])
 const rival=[]
 for(const master of ['lu_qingsong','tang_luoyi'])for(const id of [e.wood,e.silk]){
  const raw=arenaPair(e,kit(e,gold,id),{master,seed:17,assist:true,input:[]})
  assert(raw.observerParity)
  rival.push({master,id,seed:17,phase:'actual-fixture-store',result:raw.summary,receipt:raw.receipt})
 }
 assert(rival[0].result.observedTicks<rival[1].result.observedTicks&&rival[2].result.observedTicks>rival[3].result.observedTicks)
 const allocated=e.sandboxBase()
 Object.assign(allocated,e.collectRelics(allocated,[e.silk,e.blade,'relic_cloud_sword','relic_qingming_robe']),
  {realmIndex:6,daoTiers:{gear_soul:4},spiritStones:8000,relicEssence:80,spirit:1500,bestTowerWave:39,heartDemon:0})
 allocated.caveGrid[1][0].buildingId='sword_pool'
 const donor=[100,225].map(exp=>{
  const s=kit(e,{...allocated,relicSpiritExp:{[e.wood]:100,[e.silk]:exp}},e.wood)
  const ctx={floor:40,plan:e.plan,arena:{masterId:'mo_xuanji'}},lens=e.previewLoadout(s,{kind:'owned',id:e.wood},ctx)
  const result=testTower(e,s,{floor:40,plan:e.plan,tape:[]})
  const ring=arenaPair(e,s,{master:'mo_xuanji',seed:17,assist:true,input:[]})
  return {worn:s.equippedBySlot.weapon,wornXP:s.relicSpiritExp[e.wood],donor:e.silk,donorXP:exp,
    donorWorn:s.equippedRelics.includes(e.silk),actualLoan:lens.before.loans,
    result:result.result,towerAttack:result.openingAttack,arenaSwing:lens.before.arena.stats.swordDamage,arenaDigest:ring.summary.traceSha256}
 })
 assert(donor.every(v=>!v.donorWorn&&v.wornXP===100));assert.deepEqual(donor.map(v=>v.result.ticks),[174,54])
 assert(donor[1].towerAttack>donor[0].towerAttack&&donor[0].arenaDigest===donor[1].arenaDigest)
 const trio=[]
 for(const base of ['original-foundation','original-gold']){
  const s=e.parseSave(e.browserInputs()[base],e.fixtureTime),preview=e.previewCuratedPick(s)
  for(const opt of preview.options){
   const after={...s,...e.resolveCuratedPick(s,opt.optionId,e.seededRandom(6))},r=e.RELIC_MAP[opt.targetId]
   const approved=!!e.equipRelicSlot(after,r.slot,opt.targetId)
   assert.equal(approved,opt.availabilityIfClaimed.canEquipNow)
   assert(!after.pendingCuratedPick&&after.ownedRelics.includes(opt.targetId))
   assert.notEqual(after.equippedBySlot[r.slot],opt.targetId)
   trio.push({base,head:preview.headOptionIds,original:opt.targetId,name:r.name,rarity:r.rarity,slot:r.slot,
     eligible:approved,selected:opt.optionId,wearing:after.equippedBySlot[r.slot]??null})
  }
 }
 assert.deepEqual(trio.filter(x=>x.base==='original-foundation'&&x.eligible),[])
 assert.deepEqual(trio.filter(x=>x.base==='original-gold'&&x.eligible).map(x=>x.slot),['armor','armor'])
 await writeFile(join(out,'one-factor-controls.json'),JSON.stringify({controls,rival,donor,trio},null,2)+'\n')
 return {controls:controls.map(v=>v.result.ticks),rival:rival.map(v=>v.result.observedTicks),donor:donor.map(v=>v.result.ticks),trio:trio.map(v=>[v.name,v.slot,v.eligible])}
}
