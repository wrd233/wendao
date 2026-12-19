// Read-only by default. Optional output stores independently reproducible synthetic snapshots outside the repo.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve,isAbsolute,join} from 'node:path'
import {build} from 'esbuild'
const bundle=await build({write:false,bundle:true,platform:'node',format:'esm',target:'node24',define:{'import.meta.env.DEV':'false'},stdin:{resolveDir:process.cwd(),contents:`
export {useWorldStore} from './src/store/worldStore'
export {saveSession} from './src/store/saveSession'
export {createInitialState,parseSave,serializeSave,SAVE_KEY} from './src/engine/saveEngine'
export {seededRandom} from './src/utils/random'
export {runInkDuel} from './src/engine/towerInk'
export {makeHordeSetup} from './src/engine/towerFusion'
export {createOriginalApi23} from './src/store/natalCraft'
export {readRelicLandscape26,readOriginalDecisions26} from './src/engine/equipmentJourney/lifetime/decisions26'
`}})
const E=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const args=process.argv.slice(2),arg=k=>args[args.indexOf(k)+1]
const input=arg('--input');assert(args.includes('--input')&&isAbsolute(input??''),'--input requires the F31 original evidence')
const out=args.includes('--out')?arg('--out'):null;if(out)assert(isAbsolute(out))
const raw=await readFile(input,'utf8'),day=JSON.parse(raw).lastSavedAt
Date.now=()=>day;Math.random=E.seededRandom(17)
let full=false;const disk=new Map(),localStorage={getItem:k=>disk.get(k)??null,setItem(k,v){if(full&&k===E.SAVE_KEY)throw Error('fixture full');disk.set(k,v)}}
globalThis.window={localStorage};globalThis.localStorage=localStorage
const get=E.useWorldStore.getState,api=E.createOriginalApi23(get,()=>false)
const sha=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex')
const key=E.SAVE_KEY
function load(v){const s=E.parseSave(v,day);assert(s,'native V21 parse refused');
   disk.set(key,v);E.saveSession.load();E.useWorldStore.setState({...s,saveStatus:'ready',saveEpoch:71,soundEnabled:false});return s}
const initial=load(raw);assert(initial.bestTowerWave>=31)
const plan={form:'sword',stance:'A',auto:true},wood='old:relic_wooden_sword'
const wear=(id,slot)=>({type:'life',action:{kind:'equip',id,slot}})
function commit(command){const q=api.previewOriginalAction23(command);assert(q.ok,`quote ${JSON.stringify(command)}: ${q.reason}`)
   const c=api.commitOriginalAction23(q.ticket,{deliberate:true});assert(c.ok,JSON.stringify(c));return api.readOriginalDebit24(q.ticket)}
function sealed(floor){
 const t=get().beginInk(plan,floor);assert(t&&get().launchInk(t))
 let evidence
 const result=E.runInkDuel(t,[],a=>{evidence={hits:a.log.filter(x=>x.actual>0).length,events:a.log.filter(x=>x.actual>0).map(x=>[x.kind,x.actual,x.target]),kin:a.rescue26??null}})
 assert(get().settleInk(t,result));assert.equal(get().settleInk(t,result),false)
 return {result,setup:{gear:t.gear,player:t.player,tag:t.fingerprint},evidence,end:sha(disk.get(key))}
}
const present=initial.relicLifetime.items.filter(x=>x.phase==='body'&&x.owner==='self'&&x.holder==='self'&&/^tower:[1-9]\d*:/.test(x.source))
assert(present.length>=12,'earned originals, not hand-filled specimen slots')
const floors=[42,49,55,59]
const landscape=E.readRelicLandscape26();assert.equal(landscape.length,49)
const trials=[]
// The bodies are real earned loot; this late-slot branch is marked and is solely a same-budget comparison.
// Neither the provenance timeline nor any natural-life claim counts this controlled realm uplift.
const wearReady=E.serializeSave({...initial,realmIndex:Math.max(6,initial.realmIndex),bestTowerWave:Math.max(59,initial.bestTowerWave)},day)
assert(E.parseSave(wearReady,day))

for(const [i,o] of present.entries()){
  load(wearReady);const floor=floors[i%floors.length],before=disk.get(key)
  const d=E.readOriginalDecisions26(get(),o.id,{floor,plan,learnerId:wood})
  const picked=d.offers.find(x=>x.kind==='equip');assert(picked,'genuine equip offer missing '+o.species)
  const trial=d.offers.find(x=>x.kind==='try');assert(trial)
  const q=api.previewOriginalAction23(trial.request);assert(q.ok)
  const comparison=api.beginOriginalTrial23({floor,plan,tape:[],recordEvents25:true},q.ticket)
  assert(comparison?.ok,'trial denied '+o.species+' '+JSON.stringify(comparison)?.slice(0,220))
  assert.equal(disk.get(key),before,'unconsented trial changed V21')
  const keep=sealed(floor)
  load(wearReady);const oq=E.readOriginalDecisions26(get(),o.id,{floor,plan,learnerId:wood})
  const paid=commit(oq.offers.find(x=>x.kind==='equip').request),worn=sealed(floor)
  let observed=null
  load(wearReady)
  const study=E.readOriginalDecisions26(get(),o.id,{floor,plan,learnerId:wood}).offers.find(x=>x.kind==='study')
  if(study){
    const q2=api.previewOriginalAction23(study.request);assert(q2.ok)
    const t2=api.beginOriginalTrial23({floor,plan,tape:[],recordEvents25:true},q2.ticket);assert(t2?.ok)
    assert.equal(disk.get(key),wearReady)
    const debit=commit(study.request),bout=sealed(floor)
    assert(get().relicLifetime.items.some(x=>x.id===o.id&&x.holder==='self'))
    assert(get().relicLifetime.items.find(x=>x.id===wood)?.study26?.lessons.some(l=>l.originId===o.id))
    observed={debit,bout,actualChanged:sha(keep.evidence.events)!==sha(bout.evidence.events)}
  }
  const proof={uid:o.id,source:o.source,kind:o.species,rarity:landscape.find(r=>r.species===o.species).rarity,slot:picked.request.action.slot,
    floor,fact:{keep:[keep.result.won,keep.result.ticks,keep.result.hp],worn:[worn.result.won,worn.result.ticks,worn.result.hp],
      actualChanged:sha(keep.evidence.events)!==sha(worn.evidence.events),openingChanged:keep.setup.tag!==worn.setup.tag},
    offers:d.offers.map(x=>x.kind),paid,traces:{keep,worn,observed}}
  assert(proof.fact.actualChanged||proof.fact.openingChanged,'no demonstrable mechanism: '+o.species)
  trials.push(proof)
}
assert(new Set(trials.map(f=>f.slot)).size===4)
assert(new Set(trials.map(f=>f.rarity)).size===3)
load(wearReady)
const economy=[], wallet=()=>[get().spiritStones,get().relicEssence,get().herbs.green_spirit_grass], seen=new Set()
const smith={type:'growth',action:{kind:'smith',species:'relic_wooden_sword',method:'plain',keep:'all'}}
for(let n=0;n<6;n++){
  const before=wallet(),own=new Set(get().relicLifetime.items.map(o=>o.id))
  commit(smith)
  const twin=get().relicLifetime.items.find(o=>!own.has(o.id));assert(twin&&!seen.has(twin.id));seen.add(twin.id)
  const q=E.readOriginalDecisions26(get(),twin.id).offers.find(x=>x.kind==='reclaim');assert(q)
  const ticket=api.previewOriginalAction23(q.request);assert(ticket.ok)
  assert(api.commitOriginalAction23(ticket.ticket,{deliberate:true}).ok);const finished=disk.get(key)
  assert(api.commitOriginalAction23(ticket.ticket,{deliberate:true}).duplicate);assert.equal(disk.get(key),finished)
  assert(!get().relicLifetime.items.some(o=>o.id===twin.id));assert(E.readOriginalDecisions26(get(),twin.id)===null)
  const after=wallet();assert.deepEqual(after.map((v,i)=>v-before[i]),[-12,2,-1])
  economy.push({cycle:n+1,twin:twin.id,donorStillWears:get().relicLifetime.slots.weapon,before,after,sha:sha(finished)})
}
const known=new Set(get().relicLifetime.items.map(o=>o.id));commit(smith)
const invested=get().relicLifetime.items.find(o=>!known.has(o.id));assert(invested&&!seen.has(invested.id))
commit({type:'growth',action:{kind:'enhance',objectId:invested.id}})
assert(!E.readOriginalDecisions26(get(),invested.id).offers.some(o=>o.kind==='reclaim'))
assert(!E.readOriginalDecisions26(get(),wood).offers.some(o=>o.kind==='reclaim'))
assert(!api.previewOriginalAction23({type:'growth',action:{kind:'reclaim',objectId:invested.id}}).ok)
if(args.includes('--negative')){trials[0].uid='rNonOriginal'}
for(const t of trials)assert(present.some(o=>o.id===t.uid&&o.species===t.kind&&o.source===t.source),'invented-acquisition-of-original')
if(out){await mkdir(out,{recursive:false});await writeFile(join(out,'landscape.json'),JSON.stringify(landscape,null,2));await writeFile(join(out,'native-trials.json'),JSON.stringify(trials));await writeFile(join(out,'native-F31-v21.json'),raw);await writeFile(join(out,'controlled-equip-v21.json'),wearReady);await writeFile(join(out,'reclaim-cycles.json'),JSON.stringify(economy))}
console.log(JSON.stringify({catalogue:landscape.length,sourceSha:sha(raw),economy,sameEncounterForks:trials.map(({uid,kind,source,slot,rarity,floor,fact,offers})=>({uid,kind,source,slot,rarity,floor,fact,offers}))}))
