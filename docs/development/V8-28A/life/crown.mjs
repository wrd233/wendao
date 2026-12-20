// Verify dated F5 on the SAME real second-life save. No realm, first-clear or body may be fabricated.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {gunzipSync} from 'node:zlib'
import {digest} from './host.mjs'
import {crownReply} from './personal-fifth.mjs'
const [binary,save,file]=process.argv.slice(2).map(x=>resolve(x)),raw=gunzipSync(readFileSync(save)).toString()
let time=JSON.parse(raw).lastSavedAt,seed=17,disk
Date.now=()=>time;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const io={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)}
globalThis.localStorage=io;globalThis.window={localStorage:io,matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})};disk=new Map()
const g=await import(pathToFileURL(binary));g.inkSynth.enabled=false
const get=g.store.getState,id='relic_iron_cleaver',mat='crimson_ginseng',owned=s=>g.readLifetime(s).items.filter(o=>o.species===id&&o.phase==='body'&&o.holder==='self'&&o.owner==='self').map(o=>o.id)
const results=[]
for(const mode of ['auto','manual-button-only','visible-guard']){
 time=JSON.parse(raw).lastSavedAt;seed=17;disk=new Map([[g.SAVE_KEY,raw]]);const l=g.saveSession.load();assert.equal(l.saveStatus,'ready')
 g.store.setState({...l.state,saveStatus:'ready',saveEpoch:get().saveEpoch+1,soundEnabled:false})
 const s=get(),read=()=>g.readHuntRoutes28?.(get(),id)?.rows.find(r=>r.facts.source==='reunion'),beforeQuote=read()
 assert(s.reincarnationCount===1&&s.bestTowerWave>5&&!s.towerManualFirstClears.includes(5)&&!owned(s).length)
 const plan={form:'sword',stance:'A',auto:mode==='auto'}
 if(mode!=='auto')get().setPlan(plan)
 const ticket=read()
 let arm='direct-old-control',refusal=null
 if(ticket){const t=await g.actHuntRoute28(g.store,ticket.id,ticket.actions[0].id,true);if(t.ok)arm='tracked';else{refusal=t.reason;assert(!ticket.actions[0].enabled)}}
 const setup=get().beginInk(plan,5,'chosen');assert(setup&&get().launchInk(setup))
 let r;if(mode==='auto')r=g.runInkDuel(setup)
 else if(mode==='manual-button-only')r=g.runInkDuel(setup,[{tick:1,input:{type:'mode',mode:'manual'}},{tick:2,input:{type:'mode',mode:'auto'}}])
 else r=crownReply(g,setup)
 assert(get().settleInk(setup,r));const end=get(),v={mode,life:s.reincarnationCount+1,before:owned(s),after:owned(end),attribute:r.manual,victory:r.won,ticks:r.ticks,tape:r.tape,
  herb:(end.herbs[mat]??0)-(s.herbs[mat]??0),seenAfter:end.towerManualFirstClears.includes(5),enemy:digest(JSON.stringify(setup.enemy)),
  arm,refusal,defaultRow:beforeQuote?.facts??null,offered:ticket?.facts??null,canRepeat:g.readHuntRoutes28?.(end,id).rows.find(x=>x.facts.source==='reunion')?.actions[0].enabled??null}
 const persisted=g.parseSave(disk.get(g.SAVE_KEY),time);assert.deepEqual(owned(persisted),v.after);assert.equal(get().settleInk(setup,r),false)
 assert.equal(v.attribute,mode==='visible-guard');assert.equal(v.after.length,mode==='visible-guard'&&r.won?1:0);results.push(v)
}
assert(results[0].victory&&results[1].victory&&results[2].victory&&results.every(v=>v.enemy===results[0].enemy),'same real enemy; all three must win for attribution')
const output={binary:digest(readFileSync(binary)),source:digest(raw),floor:5,results};writeFileSync(file,JSON.stringify(output)+'\n')
console.log(JSON.stringify(results.map(x=>[x.mode,x.victory,x.ticks,x.attribute,x.after,x.herb,x.canRepeat])))
