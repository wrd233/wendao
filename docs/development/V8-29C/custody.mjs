// Artificial capacity tests. Mimic the V8-28B 512 slot boundary using the same
// lifetime constructor, then exercise the real V21 reader and bridge writes.
import {build} from 'esbuild'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {hash} from '../V8-28C/audit.mjs'
const {outputFiles}=await build({stdin:{resolveDir:resolve('src'),contents:`
export {createInitialState,serializeSave,parseSave,SAVE_KEY} from './engine/saveEngine'
export {seededRandom} from './utils/random'
export {readLifetime,newOriginal,projectLifetime} from './engine/natalCraft/lifetime/core'
export {readVault28} from './engine/natalCraft/vault28'
export {applyGrowth} from './engine/natalCraft/growth'
export {saveSession} from './store/saveSession'
export {useGameStore as store} from './store/useGameStore'
export {create28} from './store/natalCraft/forge28'
export {actionTitle,price} from './components/bridgeTerms28'
export {request} from './components/bridge28'
`},bundle:true,format:'esm',platform:'node',write:false,define:{'import.meta.env.PROD':'true','import.meta.env.DEV':'false','import.meta.glob':'empty'},banner:{js:'const empty=()=>({});'}})
const api=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))
const now=1798471800000,wood='relic_wooden_sword'
Date.now=()=>now
Math.random=api.seededRandom(1907);const results=[]
for(const scenario of ['pair','swap','retire']){
 const init=api.createInitialState(now,api.seededRandom(1907))
 let s={...init,realmIndex:4,bestTowerWave:scenario==='pair'?4:6,towerPeakWave:20,spiritStones:100000,herbs:{...init.herbs,green_spirit_grass:500},relicEssence:11}
 if(scenario==='retire'){
  for(let n=0;n<20;n++){
   const grow=api.applyGrowth(s,{kind:'smith',method:'field',species:wood,keep:'all'})
   assert(grow.ok);s={...s,...grow.patch}
  }
 }
 const book=api.readLifetime(s)
 if(scenario==='retire'){
  const spare=api.readVault28(s).items.find(x=>!x.protected)
  book.items.find(o=>o.id===spare.id).name='照水'
 }else{
  while(book.items.length<512){
   const item=api.newOriginal(book,wood,'pressure:'+book.seq)
   book.seq++;book.items.push(item)
  }
  for(const o of book.items)o.locked=true
 }
 s={...s,...api.projectLifetime(s,book)}
 const input=api.serializeSave(s,now)
 const disk=new Map([[api.SAVE_KEY,input]])
 const storage={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)}
 globalThis.localStorage=storage;globalThis.window={localStorage:storage}
 const session=api.saveSession.load()
 assert.equal(session.saveStatus,'ready')
 api.store.setState({...session.state,saveStatus:'ready',saveEpoch:api.store.getState().saveEpoch+1})
 const bridge=api.create28(api.store)
 const raw=()=>disk.get(api.SAVE_KEY)
 const read=()=>api.parseSave(raw(),now)
 const vault=()=>api.readVault28(read()).items
 async function act(objectId,label){
  const q={view:'vault',objectId},page=bridge.read(q)
  const row=page.rows.find(r=>r.objectId===objectId&&r.actions.some(a=>api.actionTitle(r,a)===label))
  assert(row,label)
  const a=row.actions.find(a=>api.actionTitle(row,a)===label)
  assert(a.enabled,label+' '+a.reason)
  const before=raw(),ticket=api.request(q,page,row,a,true)
  assert.throws(()=>api.request(q,page,row,a),/confirmation/)
  assert(!(await bridge.act({...ticket,confirmed:false})).ok)
  assert.equal(raw(),before)
  const answer=await bridge.act(ticket)
  assert(answer.ok,label+' '+answer.reason)
  assert(read());assert.notEqual(raw(),before)
  const after=raw()
  assert(!(await bridge.act(ticket)).ok)
  assert.equal(raw(),after)
  results.push({scenario,objectId,label,terms:api.price(row,a),source:hash(input),prior:row.facts.previousDeposit,
    floor:row.facts.parcelFloor,held:read().relicLifetime.items.length,essence:read().relicEssence})
 }
 if(scenario==='retire'){
   const target=vault().find(x=>x.retireEligible),twin=target.replacement
   assert(twin&&target.protected)
   const purse=read().relicEssence
   await act(target.id,'允许退藏')
   assert(!vault().find(x=>x.id===target.id).protected)
   await act(target.id,'永久舍去此物')
   assert.equal(read().relicEssence,purse)
   assert(!vault().some(x=>x.id===target.id)&&vault().some(x=>x.id===twin))
 }else{
   const [a,b]=vault().filter(x=>x.canKeep)
   assert(a.locked&&b.locked)
   await act(a.id,'封存此物')
   assert.equal(read().relicLifetime.custody28.original.id,a.id)
   if(scenario==='pair'){
    await act(b.id,'预留第二件封存位')
    assert.equal(read().relicLifetime.pledge28.id,b.id)
    assert.equal(read().relicLifetime.items.length,511)
    assert.equal(read().relicLifetime.custody28.second,undefined)
    await act(b.id,'撤销预留')
    assert.equal(read().relicLifetime.pledge28,undefined)
    await act(a.id,'取回封存物')
   }else{
    await act(b.id,'取回旧物并换存')
    assert.equal(read().relicLifetime.custody28.original.id,b.id)
    assert(read().relicLifetime.items.some(x=>x.id===a.id))
    await act(b.id,'取回封存物')
   }
   assert.equal(read().relicLifetime.items.length,512)
   assert.equal(read().relicLifetime.custody28,undefined)
 }
}
writeFileSync(process.argv[2],JSON.stringify(results,null,2)+'\n')
console.log('PASS custody',results.length)
