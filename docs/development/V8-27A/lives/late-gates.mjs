// Diagnostic only: a selected aspirant may outgrow an ordinary source. Inspect the exact
// natural saved body/epoch and today's real tracker offer, never reconstruct a missing award.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {sought,strategies,epoch} from './design.mjs'
const [engine,dir,out]=process.argv.slice(2)
const sha=b=>createHash('sha256').update(b).digest('hex')
let wall=epoch,r=17,disk=new Map()
Date.now=()=>wall;Math.random=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/4294967296)
const io={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)}
globalThis.localStorage=io;globalThis.window={localStorage:io,matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})}
const g=await import(pathToFileURL(resolve(engine)));g.inkSynth.enabled=false
const get=g.store.getState
const rows=[]
for(const policy of strategies){
 const pace=policy==='idle'?'away':'mix',folder=join(dir,'long-17-'+pace+'-'+policy)
 const raw=gunzipSync(readFileSync(join(folder,'terminal.v21.json.gz'))).toString()
 const row=JSON.parse(gunzipSync(readFileSync(join(folder,'row.json.gz'))))
 wall=epoch+row.clock.world;assert.equal(JSON.parse(raw).lastSavedAt,wall);r=17
 disk=new Map([[g.SAVE_KEY,raw]]);const loaded=g.saveSession.load();assert.equal(loaded.saveStatus,'ready')
 g.store.setState({...loaded.state,saveStatus:'ready',saveEpoch:get().saveEpoch+1,soundEnabled:false})
 const ctrl=new AbortController(),trk=g.createHuntTracker27(get,{signal:ctrl.signal,subscribe:g.store.subscribe})
 const s=get(),tracking=[]
 for(const [floor,id] of Object.entries(sought)){
  assert(trk.track(id));const offer=trk.read(),item=g.readLifetime(s).items.find(o=>o.species===id&&o.phase==='body'&&o.owner==='self'&&o.holder==='self')
  tracking.push({floor:+floor,id,held:item?.id??null,eligibility:g.readRecovery27(s,+floor,id).status,offered:offer.primary?.kind??null,reason:offer.reason,measured:row.acquisition[id]??null})
 }
 ctrl.abort();assert.equal(disk.get(g.SAVE_KEY),raw,'inspecting alternatives must not write a different save')
 rows.push({seed:17,pace,policy,saveSHA256:sha(raw),worldMs:row.clock.world,life:s.reincarnationCount+1,ascensions:s.ascensionCount,floor:s.bestTowerWave,tracking})
}
writeFileSync(out,JSON.stringify(rows)+'\n');console.log(JSON.stringify(rows.map(x=>[x.policy,...x.tracking.map(k=>k.eligibility)])))
// Optional counterfactual, not a credit to the eight-day horizon: attempt exactly one real
// next button from both earned day-eight long-away files. No grants and no edits to input bytes.
if(process.argv[5]){
 const out=process.argv[5],observed=[]
 for(const policy of ['natural','dedicated']){
  const d=join(dir,'pair-17-away-'+policy),p=join(d,'terminal.v21.json.gz'),input=readFileSync(p)
  const raw=gunzipSync(input).toString(),row=JSON.parse(gunzipSync(readFileSync(join(d,'row.json.gz'))))
  wall=epoch+row.clock.world;r=17;disk=new Map([[g.SAVE_KEY,raw]])
  const loaded=g.saveSession.load();assert.equal(loaded.saveStatus,'ready')
  g.store.setState({...loaded.state,saveStatus:'ready',saveEpoch:get().saveEpoch+1,soundEnabled:false})
  const before=get(),ready=g.cultivationGoal(before),gate=before.attemptBreakthrough(),after=get()
  assert(input.equals(readFileSync(p)),'counterfactual modified its source file')
  observed.push({seed:17,policy,wallMs:row.clock.world,lastVisitDay:row.daily.at(-1).day,visits:row.clock.visits,inputSHA256:sha(raw),
    ready:ready.ready,minor:ready.minor,from:[before.realmIndex,before.realmSubStage],to:[after.realmIndex,after.realmSubStage],
    response:gate??null,underfunded:ready.gates.filter(x=>x.current<x.required).map(x=>[x.id,x.current,x.required])})
 }
 writeFileSync(out,JSON.stringify(observed)+'\n');console.log(JSON.stringify(observed))
}
