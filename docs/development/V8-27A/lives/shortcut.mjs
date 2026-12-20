// Negative economic control: does the *pre-existing* smith undercut a new optional post-win forge?
// Never a grant. Both forks start at the byte-identical, actually earned first gourd.
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const [bin,old,out]=process.argv.slice(2),species='relic_venom_gourd',io={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}
let t=1790000000000,r=17,m=new Map();Date.now=()=>t;Math.random=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/4294967296)
globalThis.localStorage=io;globalThis.window={localStorage:io,matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})}
const g=await import(pathToFileURL(resolve(bin)));g.inkSynth.enabled=false
const get=g.store.getState,sha=s=>createHash('sha256').update(s).digest('hex')
function mount(raw,at,random){t=at;m=new Map([[g.SAVE_KEY,raw]]);const s=g.saveSession.load();assert.equal(s.saveStatus,'ready');g.store.setState({...s.state,saveEpoch:get().saveEpoch+1,saveStatus:'ready',soundEnabled:false});r=random
 if(get().realmCelebration)get().dismissRealmCelebration();if(get().tribulationResult)get().dismissTribulationResult()
 const ctl=new AbortController();return {ctl,j:g.createHuntJourney27(get,{signal:ctl.signal,subscribe:g.store.subscribe})}}
function win(j,intent){assert(j.track(species,intent));const b=j.begin({form:'sword',stance:'A',auto:true});assert(b&&b.launch())
 const result=g.runInkDuel(b.setup);assert(result.won);const dt=Math.round(result.ticks*1000/120);t+=dt;get().tick(dt/1000)
 const q=b.settle(result);assert(q);return {ticks:result.ticks,awards:q.originals.map(o=>o.objectId)}}
const all=[]
for(const seed of [17,42,73,103,137,211]){
 const oldSave=JSON.parse(gunzipSync(readFileSync(join(old,seed+'-traditional.json.gz')))),at=1790000000000+oldSave.atMs
 const one=mount(oldSave.bytes,at,oldSave.rng),first=win(one.j,'first');assert.equal(first.awards.length,1);one.ctl.abort()
 const raw=m.get(g.SAVE_KEY),from=t,stream=r
 const arms={}
 for(const policy of ['native-field','encounter-field']){
  const {ctl,j}=mount(raw,from,stream),api=g.createOriginalApi23(get),history=[]
  let fightTicks=0,spent=0,units=0
  for(let i=0;i<64;i++){
   let confirm,reason,quote
   if(policy==='encounter-field'){const z=win(j,'encounter');fightTicks+=z.ticks;assert.equal(z.awards.length,0);const q=j.previewForge({method:'field',keep:'all'});reason=q.reason;quote=q.ok;if(q.ok)confirm=()=>q.confirm(true)}
   else {const q=api.previewOriginalAction23({type:'growth',action:{kind:'smith',species,method:'field',keep:'all'}});reason=q.reason;quote=q.ok;if(q.ok)confirm=()=>api.commitOriginalAction23(q.ticket,{deliberate:true})}
   if(!quote){history.push({stopped:reason});break}
   const s=get(),cost0=s.spiritStones,h0={...s.herbs},oldSerial=s.relicLifetime?.smith?.n??0
   const p=confirm();assert(p.ok);const after=get(),stored=m.get(g.SAVE_KEY),double=confirm();assert(policy==='native-field'?double.ok&&double.duplicate:!double.ok);assert.equal(m.get(g.SAVE_KEY),stored,'replay rewrote disk');assert.equal(get().relicLifetime.smith.n,after.relicLifetime.smith.n,'replay issued another original')
   assert.equal(after.relicLifetime.smith.n,oldSerial+1)
   const cost=cost0-after.spiritStones,rawCost=Object.keys(after.herbs).filter(k=>(h0[k]??0)!==after.herbs[k]).map(k=>[k,(h0[k]??0)-after.herbs[k]])
   assert.equal(cost,40);assert.equal(rawCost.length,1);assert.equal(rawCost[0][1],1)
   const o=after.relicLifetime.items.find(v=>v.source==='smith:field:'+after.relicLifetime.smith.n)
   assert(o&&o.species===species);spent+=cost;units+=rawCost[0][1];history.push({serial:after.relicLifetime.smith.n,material:rawCost[0][0],trait:o.innate,uid:o.id,replay:double.ok?'old-receipt-no-write':'refused-no-write'})
  }
  assert(history.length<64&&history.at(-1).stopped,'bounded by actual ingredients');ctl.abort()
  arms[policy]={bodies:history.length-1,fightTicks,stoneCost:spent,unitCost:units,history}
 }
 const a=arms['native-field'],b=arms['encounter-field'];all.push({seed,from:sha(raw),first,arms,exactTraitSequence:JSON.stringify(a.history.map(x=>x.trait))===JSON.stringify(b.history.map(x=>x.trait)),noPaidRollOmitted:a.stoneCost===40*a.bodies&&b.stoneCost===40*b.bodies})
}
writeFileSync(out,JSON.stringify(all)+'\n');console.log(JSON.stringify(all.map(x=>[x.seed,x.arms['native-field'].bodies,x.arms['encounter-field'].bodies,x.arms['encounter-field'].fightTicks,x.exactTraitSequence])))
