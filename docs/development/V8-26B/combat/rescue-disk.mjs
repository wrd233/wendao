// The solver never reads personal storage. This process makes a new synthetic disk for each sealed encounter.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {resolve,join,relative} from 'node:path'
import {engine} from '../../V8-22B/combat/api.mjs'
const d=resolve(process.argv[2]);assert(relative(process.cwd(),d).startsWith('..'))
const f=JSON.parse(await readFile(join(d,'rescue.json'),'utf8')),E=await engine(`
 export {useWorldStore} from './src/store/worldStore'
 export {saveSession} from './src/store/saveSession'
 export {SAVE_KEY} from './src/engine/saveEngine'
 export {readOriginalJourney24} from './src/engine/natalCraft/lifetime/journey'
`),raw=JSON.stringify(f.before),uid=f.witness.objectId
const now=f.before.lastSavedAt;Date.now=()=>now;Math.random=E.seededRandom(82617)
const sha=x=>createHash('sha256').update(x).digest('hex')
const mem=new Map();let full=false
const storage={getItem:k=>mem.get(k)??null,setItem(k,v){if(full&&k===E.SAVE_KEY)throw Error('controlled full V21 volume');mem.set(k,v)},removeItem:k=>mem.delete(k)}
globalThis.window={localStorage:storage};globalThis.localStorage=storage
const get=E.useWorldStore.getState,read=(s,o=uid)=>E.readOriginalJourney24(s,o)?.firstRescue??null
const obj=s=>s.relicLifetime.items.find(o=>o.id===uid),disk=()=>E.parseSave(mem.get(E.SAVE_KEY),now)
const rows=[];let epoch=96
for(const which of ['quota','forged','accepted']){
 mem.clear();mem.set(E.SAVE_KEY,raw);const {state,saveStatus}=E.saveSession.load();assert.equal(saveStatus,'ready')
 E.useWorldStore.setState({...state,saveStatus,saveEpoch:++epoch,soundEnabled:false})
 assert.equal(read(get()),null);assert.equal(read(disk()),null)
 const setup=get().beginInk(f.p,f.floor);assert(setup&&get().launchInk(setup),'actual writable launch')
 const r=E.runInkDuel(setup,f.tape),prior=get(),old=JSON.stringify(prior.relicLifetime),bytes=mem.get(E.SAVE_KEY)
 const fact=()=>({oldHash:sha(bytes),hash:sha(mem.get(E.SAVE_KEY)),live:read(get()),onDisk:read(disk()),
   donor:read(disk(),f.witness.originId),held:obj(get()).used,ledgerHeld:obj(disk()).used,status:get().saveStatus})
 const before=fact();full=which==='quota'
 const accepted=get().settleInk(setup,which==='forged'?{...r,rescue26:{...f.witness,enemy:999}}:r)
 const after=fact();assert.equal(JSON.stringify(prior.relicLifetime),old,'rejected/accepted operation dirtied captured snapshot')
 full=false
 if(which==='accepted'){
  assert(accepted);assert(after.live&&after.onDisk);assert.equal(after.donor,null)
  const {objectId,...physical}=f.witness
  for(const [k,v] of Object.entries(physical))assert.equal(after.onDisk[k],v,'different '+k)
  assert.equal(after.onDisk.floor,f.floor);assert.deepEqual(after.live,after.onDisk);assert.equal(after.held,before.held+1)
  assert(!get().settleInk(setup,r),'duplicate cannot create a second milestone')
 }else{
  assert(!accepted);assert.equal(after.hash,before.hash,'primary changed after refusal')
  assert.equal(after.held,before.held);assert.equal(after.ledgerHeld,before.ledgerHeld);assert.equal(after.live,null);assert.equal(after.onDisk,null)
  if(which==='quota'){
   assert.equal(after.status,'unavailable');get().saveNow();assert.equal(get().saveStatus,'ready')
   assert.equal(read(disk()),null);assert.equal(obj(disk()).used,before.held)
   assert(!get().settleInk(setup,r),'consumed failed settlement cannot be resubmitted')
  }else get().leaveInk(setup)
 }
 const recovered=fact();rows.push({which,accepted,before,after,recovered,oldReferenceUnmodified:true})
}
await writeFile(join(d,'rescue-disk.json'),JSON.stringify(rows,null,2)+'\n')
console.log(JSON.stringify(rows.map(r=>[r.which,r.accepted,r.after.status,r.after.onDisk?.tick??null,r.after.donor])))
