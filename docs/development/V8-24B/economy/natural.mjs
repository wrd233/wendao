import assert from 'node:assert/strict'
import {e,T,s,mount,clone,save,inventory,book,get,tx,grow,life,tower,strikes,duel,now,write,sha,wood,old} from './runtime.mjs'
const checkpoints=[0,.25,1,2,4,...Array.from({length:48},(_,i)=>(i+3)*2)]
const probes={
 enhance: {type:'growth',action:{kind:'enhance',objectId:old}},
 star:{type:'growth',action:{kind:'star',objectId:old}},refine:{type:'growth',action:{kind:'refine',objectId:old}},
 quality:{type:'growth',action:{kind:'quality',objectId:old}},
 wash:{type:'growth',action:{kind:'wash',objectId:old,boosted:false}},
 spirit:{type:'growth',action:{kind:'attune',objectId:old,spirit:'lone'}},
 bind:{type:'life',action:{kind:'bind',id:old}},consecrate:{type:'growth',action:{kind:'consecrate',objectId:old}},
 inscribe:{type:'growth',action:{kind:'inscribe',tier:'silver',payment:'stones',objectId:old}},
 directed:{type:'growth',action:{kind:'smith',species:wood,target:'twin',method:'directed',keep:'special'}}}
function purse(x){return Object.fromEntries(['stones','essence','grass','reforgeStones','karma','spirit','fragments','realm','tower','life','serial','bodies','held','journalRows','materialsSlots'].map(k=>[k,x[k]]))}
export async function natural(seed,out,inherited=null,originHour=0){
 now(T+originHour*3600e3);const random=e.seededRandom(seed^0x241b);Math.random=random
 const start=inherited??e.createInitialState(T,e.seededRandom(seed));mount(start)
 // Only this isolated process. All native world creation, duel init & offline rolls see this sequence.
 const first={},lastBlock={},actions=[],cash=[],snapshots={},milestones={},route=[],matGaps=[]
 const inspect=(hour,stage)=>{
  for(const [k,r] of Object.entries(probes)){const q=e.previewOriginalAction23(r)
   if(q.ok){if(!(k in first))first[k]={hour,stage,realm:s().realmIndex,wave:s().bestTowerWave,price:q.preview.receipt?.cost??q.preview.wallet}
    e.cancelOriginalAction23(q.ticket)}else lastBlock[k]=q.reason}
 }
 for(const [i,hour] of checkpoints.entries()){
  const phase=(a,detail)=>route.push({hour,a,detail});now(T+(originHour+hour)*3600e3)
  const input=inventory();if(i){
   const interval=(hour-checkpoints[i-1])*3600,produced=e.calculateOfflineProgress(clone(s()),interval,random,false)
   e.useGameStore.setState(produced.nextState)
   const r=produced.summary
   cash.push({hour,interval,effective:r.effectiveSec,bySource:r.spiritStonesBreakdown,essence:r.relicEssenceGained,herbs:r.herbsGained,spirit:r.spiritGained,
    before:purse(input),after:purse(inventory())})
  }
  inspect(hour,'entry')
  if(i===0){for(let n=0;n<26;n++)s().manualMeditate();phase('manual-meditation',26)}
  // Exactly the base's available meridians, no injected points. Stop after small cycle to avoid endless currency drains.
  if(!s().unlockedMeridians.includes('small_cycle')){
   const was=s().unlockedMeridians;for(const node of e.MERIDIAN_NODES.slice(0,e.MERIDIAN_NODES.findIndex(x=>x.id==='small_cycle')+1))s().unlockMeridian(node.id)
   const bought=s().unlockedMeridians.filter(k=>!was.includes(k));if(bought.length)phase('unlock-meridians',bought)
  }
  for(let n=0;n<(i===0?5:2);n++){
   const floor=s().bestTowerWave+1;if(floor>110)break // no test access beyond the mortal tower route
   const r=tower(floor);if(!r.open)break;phase('tower',r)
   if(!r.won)break
  }
  s().imprintBestWave()
  if(s().pendingCuratedPick){const id=s().pendingCuratedPick.optionIds[0];phase('choose-offered-first',{id,ok:s().resolveCuratedPick(id)})}
  for(let n=0;n<4;n++){const q=e.fixedRewardReady(s());if(!q)break;phase('claim-ready-chapter',{id:q.id,ok:s().claimMainQuest(q.id)})}
  if(s().pendingDestinyChoices.length)s().chooseDestiny(s().pendingDestinyChoices[0])
  for(let n=0;n<4;n++){
   const a=[s().realmIndex,s().realmSubStage],move=s().attemptBreakthrough()
   if(move==='mirror')phase('mirror',duel())
   if(s().tribulation)phase('guard',strikes('tribulation'))
   if(s().tribulationResult)s().dismissTribulationResult()
   if(s().realmCelebration)s().dismissRealmCelebration()
   const b=[s().realmIndex,s().realmSubStage];if(a.join()===b.join())break;phase('breakthrough',{a,b})
  }
  if(s().unlockedSystems.includes('cave')&&!s().caveGrid.flat().some(c=>c.buildingId==='sword_pool')){
   const slot=s().caveGrid.flat().find(c=>!c.buildingId)
   if(slot){const before=s().spiritStones;if(s().placeCaveBuilding(slot.row,slot.col,'sword_pool'))phase('build-warming-pool',{row:slot.row,col:slot.col,stones:before-s().spiritStones})}
  }
  if(inherited&&get()?.phase==='projection'&&s().unlockedSystems.includes('market')&&s().spiritStones>=6000){
   const bef=s().spiritStones;const items=s().drawTreasurePool(10,'stones')
   if(items.length)phase('paid-draw-toward-reunion',{stones:bef-s().spiritStones,drawn:items.map(x=>x.itemId),originalPhase:get()?.phase})
  }
  inspect(hour,'post-rewards')
  const log=x=>{if(x.ok){actions.push({hour,...x});inspect(hour,'after-'+(x.request.action.kind));return true}return false}
  // Most visits spend only on the starter. At 0h we let the actual paid steps reveal fund limits;
  // we keep 270 stones after that until the foundation gate opens.
  if((s().realmIndex>=2||i===0||s().spiritStones>370)){
   for(let n=0;n<2;n++){if(!log(grow('enhance')))break}
   for(let n=0;n<2;n++){if(!log(grow('star')))break}
   log(grow('quality'));log(grow('refine'))
  }
  if(!book().contract)log(life('bind'))
  if(s().realmIndex>=2){
   // Limited deliberate material sink. No free pulls or scrolls: one legal paid forge at most once per 6h visit.
   if(hour>=6&&hour%6===0)log(tx(probes.directed))
   log(grow('consecrate'))
  }
  const o=get(),inv=inventory();if(!('warmth' in first)&&o.spirit>0)first.warmth={hour,stage:'post-visit',exp:o.spirit}
  const next=e.traditionalEconomy24(s(),old)?.prices.consecration[o.forge]
  matGaps.push({hour,spiritExp:o.spirit,nextConsecrationUnavailable:next?{stones:Math.max(0,next.stones-inv.stones),essence:Math.max(0,next.essence-inv.essence),spiritExp:Math.max(0,next.spiritExp-o.spirit)}:null,
   blindForgeGap:{grass:Math.max(0,2-inv.grass),stones:Math.max(0,80-inv.stones),realm:Math.max(0,2-inv.realm)}})
  if([0,1,2,8,30,100].includes(hour)){
   const state=clone(s());snapshots[hour]=save(state)
   milestones[hour]={...purse(inv),owned:inv.items,old:{id:o.id,enhance:o.enhance??0,stars:o.stars,refine:o.refine,quality:o.quality??0,
    spirit:o.spirit,contract:book().contract,scarChoices:o.scars.map(x=>x.choice)},sha:sha(snapshots[hour]),gates:e.breakthroughGates(state).filter(g=>g.current<g.required).map(g=>[g.id,g.current,g.required]),debited:{}}
   for(const row of actions)for(const d of row.debit)if(d.change<0)milestones[hour].debited[d.resource]=(milestones[hour].debited[d.resource]??0)-d.change
  }
 }
 assert(checkpoints.includes(30)&&checkpoints.at(-1)===100)
 for(const [hour,data] of Object.entries(snapshots))await write(out,'natural-'+seed+'-'+hour+'h.json',JSON.parse(data))
 const summary={seed,originHour,life:start.reincarnationCount+1,kind:inherited?'native rebirth, 100 in-game hours; real income and actions only':'native fresh game, 100 in-game hours; scripted visits. No invented currency, loot, realm, gear or won fight.',first,lastBlock,milestones,actions:actions.length,span:checkpoints,unsuccessful:route.filter(x=>x.a==='tower'&&!x.detail.won).length}
 await write(out,'natural-'+seed+'-ledger.json',{summary,cash,actions,route,matGaps})
 return {summary,snapshots}
}
