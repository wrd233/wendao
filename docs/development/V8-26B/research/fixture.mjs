/** Real primary-key persistence in an isolated in-memory disk. Not a natural-life
 * experiment: gates and opening currency are declared, all 31 encounters and
 * every item ID/body are issued by the unchanged official reward authority. */
import assert from 'node:assert/strict'
import {engine} from '../../V8-22B/combat/api.mjs'
export const clock=1798471800000, wood='old:relic_wooden_sword', plan={form:'sword',stance:'A',auto:true}
export const E=await engine(`
 export * from './src/store/natalCraft'
 export * from './src/engine/natalCraft/research/study26'
 export * from './src/engine/natalCraft/research/fitted26'
 export {readLiveRelics} from './src/engine/towerInk/lifetime'
 export {readLifetime} from './src/engine/natalCraft/lifetime/core'
 export {compareOriginalTrial23} from './src/engine/equipmentJourney/lifetime/trial'
 export {readOriginalJourney24} from './src/engine/natalCraft/lifetime/journey'
 export {readLives,actLives} from './src/engine/chronicle/lives'
 export {useWorldStore as store} from './src/store/worldStore'
 export {saveSession} from './src/store/saveSession'
 export {SAVE_KEY} from './src/engine/saveEngine'`)
export const get=E.store.getState, norm=x=>JSON.parse(JSON.stringify(x)), checked=x=>{assert(x?.ok,JSON.stringify(x));return x}
export const learn=(sourceId,fit=true,objectId=wood)=>({type:'study',action:{kind:'learn',objectId,sourceId,fit}})
export const fit=(key,objectId=wood)=>({type:'study',action:{kind:'fit',objectId,key}})
export const remove=(objectId=wood)=>({type:'study',action:{kind:'unfit',objectId}})
export function tx(action){
 const q=checked(E.previewOriginalAction23(action));checked(E.commitOriginalAction23(q.ticket,{deliberate:true}))
 return E.readOriginalDebit24(q.ticket)
}
export function mount(raw){
 const map=new Map([[E.SAVE_KEY,raw]]);let fail=false
 const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>{if(fail&&k===E.SAVE_KEY)throw Error('isolated primary filled');map.set(k,v)}}
 globalThis.localStorage=storage;globalThis.window={localStorage:storage}
 const loaded=E.saveSession.load();assert.equal(loaded.saveStatus,'ready','isolated V21 refused')
 E.store.setState({...loaded.state,saveStatus:'ready',saveEpoch:get().saveEpoch+1,soundEnabled:false})
 return {map,raw:()=>map.get(E.SAVE_KEY),breakDisk:()=>{fail=true}}
}
export function specimen26(){
 Math.random=E.seededRandom(17);Date.now=()=>clock
 const fresh=E.createInitialState(clock,E.seededRandom(17))
 const d=mount(E.serializeSave({...fresh,realmIndex:2,spiritStones:2000,relicEssence:100,
   unlockedSystems:[...new Set([...fresh.unlockedSystems,'combat'])]},clock))
 const turns=[];let five
 for(let floor=1;floor<=31;floor++){
  const prior=get().ownedRelics.slice(), setup=get().beginInk(plan,floor,'chosen');assert(setup&&get().launchInk(setup))
  const result=E.runInkDuel(setup);assert(get().settleInk(setup,result));assert.equal(get().bestTowerWave,floor)
  turns.push({floor,ticks:result.ticks,outcome:result.reason,awarded:get().ownedRelics.filter(x=>!prior.includes(x))})
  if(floor===5){tx({type:'life',action:{kind:'bind',id:wood}});five=d.raw()}
 }
 const six=E.listStudySources26(get(),wood).filter(x=>x.canLearn);assert.equal(six.length,6)
 assert.deepEqual(six.map(o=>o.originSource.split(':')[1]),['4','5','23','26','29','31'])
 const row=E.readLifetime(get()).items.find(o=>o.id===wood)
 assert.equal(row.used,31);assert.equal(row.scars.length,0);assert.equal(row.study26,undefined)
 return {five,all:d.raw(),turns,six}
}
