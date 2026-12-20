/** Uses only official Store rewards. Starting realm/wallet and the later realm enablement
 * are fixtures; natural here describes the first-admission mechanism, not an unassisted life. */
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {engine} from '../../V8-22B/combat/api.mjs'
import {E,wood,clock,plan,mount,get,tx,learn,remove} from '../../V8-26B/research/fixture.mjs'
export {E,wood,clock,mount,get,tx,learn,remove}
export const R=await engine("export * from './src/engine/treasures27/choice'; export {aspect27} from './src/engine/treasures27/aspect'; export {relicTrail} from './src/engine/towerInk/lifetime';")
export const digest=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex')
export const mirror='relic_water_mirror', armKeys=['keep','plain','natural','forged','borrow']
export const wallet=s=>[s.spiritStones,s.relicEssence,s.herbs.jade_dew_orchid??0]
export const item=(s,id)=>s.relicLifetime?.items.find(o=>o.id===id)
export const action=k=>k==='keep'||k==='borrow'?k:'equip'
export const pick=(ids,k)=>({sourceId:ids[k]??ids.natural,keeperId:wood})
function resolveFloor(floor,want){
 const before=get(), seen=new Set(before.relicLifetime?.items.map(o=>o.id)), oldFloor=before.bestTowerWave
 const issued=before.beginInk(plan,floor,'chosen');assert(issued&&get().launchInk(issued),'refused frontier '+floor)
 const result=E.runInkDuel(issued);assert.equal(result.won,want,'frontier outcome '+floor)
 assert(get().settleInk(issued,result));assert(!get().settleInk(issued,result))
 assert.equal(get().bestTowerWave,Math.max(oldFloor,want?floor:0))
 return {floor,setup:issued,result,awards:get().relicLifetime.items.filter(o=>!seen.has(o.id)).map(o=>({id:o.id,species:o.species,source:o.source,innate:o.innate,aspect:R.aspect27(o)}))}
}
export function mirrorStart27(seed,realmIndex=2){
 Date.now=()=>clock;Math.random=E.seededRandom(seed)
 const fresh=E.createInitialState(clock,E.seededRandom(seed)), opening=E.serializeSave({...fresh,realmIndex,spiritStones:2000,relicEssence:100,...(realmIndex===4&&{herbs:{...fresh.herbs,jade_dew_orchid:160}}),
 unlockedSystems:[...new Set([...fresh.unlockedSystems,'combat'])]},clock)
 const d=mount(opening), rows=[]
 for(let i=1;i<=31;i++){rows.push(resolveFloor(i,true));if(i===5)tx({type:'life',action:{kind:'bind',id:wood}})}
 const all=d.raw(), after=E.parseSave(all,clock);assert(after)
 const m=after.relicLifetime.items.find(o=>o.species===mirror)
 assert(m&&m.source==='tower:31:0:0:tower:31:frontier:0'&&m.id==='r15'&&m.owner==='self'&&m.holder==='self')
 assert.equal(item(after,wood).used,31);assert.equal(m.used,0)
 return {opening,rows,all,id:m.id,facet:R.aspect27(m),world:after.relicLifetime.worldSeed27}
}
export function mirrorRings27(seedTwo, archiveBeforePayment){
 const safe=E.parseSave(seedTwo.all,clock)
 const frontier31=E.serializeSave({...safe,realmIndex:4,herbs:{...safe.herbs,jade_dew_orchid:160}},clock)
 const sameBody=(a,b)=>{for(const k of ['id','species','innate','aspect27','owner','holder','source','journal','used'])assert.deepEqual(a[k],b[k])}
 for(const bytes of [frontier31,archiveBeforePayment])sameBody(item(safe,seedTwo.id),item(E.parseSave(bytes,clock),seedTwo.id))
 const d=mount(frontier31), idByRoute={plain:null,natural:seedTwo.id,forged:null}, receipts=[]
 const held=structuredClone(item(get(),seedTwo.id))
 const study=R.readTreasureChoices27(get(),pick(idByRoute,'borrow')).borrow
 assert(study.ok);assert.deepEqual(study.price,{stones:48,essence:4});const paid=tx(study.action)
 assert.deepEqual(paid.changes.map(x=>[x.resource,x.change]),[['stones',-48],['essence',-4]])
 assert.equal(E.readStudy26(get(),wood).active.originId,seedTwo.id);sameBody(held,item(get(),seedTwo.id))
 const paidOnce=d.raw(), unfit=tx(remove());assert.deepEqual(unfit.changes,[])
 for(let i=1;i<=8;i++){
   const method=i===1?'plain':'directed',action={kind:'smith',species:mirror,method,keep:'all',...(i!==1&&{target:'far'})}
   const before=wallet(get()), receipt=tx({type:'growth',action}), after=wallet(get())
   const made=item(get(),receipt.objectId);assert(made?.source==='smith:'+method+':'+i)
   assert(before[0]>after[0]&&before[2]>after[2]);assert.equal(digest(held),digest(item(get(),seedTwo.id)))
   receipts.push({action,before,after,receipt,id:made.id,source:made.source,innate:made.innate,aspect:R.aspect27(made)})
   if(i===1)idByRoute.plain=made.id
   if(i===8)idByRoute.forged=made.id
 }
 assert.deepEqual(idByRoute,{plain:'r16',natural:'r15',forged:'r23'})
 assert.deepEqual(['plain','natural','forged'].map(k=>R.aspect27(item(get(),idByRoute[k]))),[0,1,2])
 const battles=[];for(let i=32;i<=60;i++)battles.push(resolveFloor(i,i!==60))
 return {idByRoute,frontier31,paidOnce,paid,unfit,receipts,battles,common:d.raw()}
}
