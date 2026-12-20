// Each of the 72 forks starts from precisely its original V21 bytes, time and seed.
import assert from 'node:assert/strict'
import {readdirSync,readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {cross,oldRoutes,sought,epoch} from './design.mjs'
const [engine,inputs,output,arm]=process.argv.slice(2);assert(['base','candidate','first'].includes(arm))
const sha=s=>createHash('sha256').update(s).digest('hex')
let t=epoch,r=17,store=new Map()
Date.now=()=>t;Math.random=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/4294967296)
const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}
globalThis.window={localStorage:storage,matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})};globalThis.localStorage=storage
const g=await import(pathToFileURL(resolve(engine)));g.inkSynth.enabled=false
const get=g.store.getState,plan={form:'sword',stance:'A',auto:true}
function mount(raw,random){
  store=new Map([[g.SAVE_KEY,raw]]);const loaded=g.saveSession.load()
  assert.equal(loaded.saveStatus,'ready');g.store.setState({...loaded.state,saveStatus:'ready',saveEpoch:get().saveEpoch+1,soundEnabled:false});r=random
  if(get().realmCelebration)get().dismissRealmCelebration()
  if(get().tribulationResult)get().dismissTribulationResult()
}
function battle(floor){
  const s=get(),setup=s.beginInk(plan,floor,'chosen');assert(setup,'earned door');assert(get().launchInk(setup))
  const result=g.runInkDuel(setup),before=get().relicLifetime.items.map(x=>x.id)
  const ok=get().settleInk(setup,result);assert(ok,'native verdict refused')
  const duplicate=get().settleInk(setup,result);assert.equal(duplicate,false,'double-settle')
  return {win:result.won,ticks:result.ticks,enemy:sha(JSON.stringify(setup.enemy)),hp:result.hp,
    grants:g.readLifetime(get()).items.filter(x=>!before.includes(x.id)&&x.phase==='body').map(({id,species,source})=>({id,species,source})),doubleSettle:duplicate}
}
const results=[]
for(const seed of cross)for(const route of oldRoutes){
 const old=JSON.parse(gunzipSync(readFileSync(join(inputs,seed+'-'+route+'.json.gz')))),v=JSON.parse(old.bytes)
 assert.equal(v.realmIndex,10);assert(v.bestTowerWave>=31)
 for(const [n,species] of Object.entries(sought)){
  const floor=+n;t=epoch+old.atMs;mount(old.bytes,old.rng)
  const status=g.readRecovery27?.(get(),floor,species).status??'no-reader'
  const initialSources=g.listStudySources26(get(),'old:relic_wooden_sword').map(x=>x.originSource).filter(Boolean)
  const first=battle(floor),raw=store.get(g.SAVE_KEY),random=r;assert(raw&&raw!==old.bytes)
  mount(raw,random);const after=g.readLifetime(get()),item=first.grants.find(x=>x.species===species)
  if(item)assert(after.items.some(o=>o.id===item.id&&o.source===item.source&&o.phase==='body'))
  const second=battle(floor);assert.equal(second.grants.length,0,'repeat granted '+species)
  if(arm==='base')assert(!item)
  else{
    assert.equal(!!item,first.win&&status==='recoverable')
    if(item)assert(item.source.includes(':recover27-'+species+':'))
  }
  results.push({seed,route,receiptSHA:sha(old.bytes),peak:v.bestTowerWave,initialSources,floor,species,status,first,second,stored:!!item,readback:sha(raw)})
 }
}
writeFileSync(output,JSON.stringify(results)+'\n');console.log(JSON.stringify({arm,forks:results.length,wins:results.filter(x=>x.first.win).length,eligible:results.filter(x=>x.status==='recoverable').length,paid:results.filter(x=>x.stored).length}))
