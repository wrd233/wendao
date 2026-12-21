// A deliberately saturated fixture at a witnessed floor condition, NOT a sample of natural incidence.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {isAbsolute,join} from 'node:path'
import {createHash} from 'node:crypto'
import {engine} from '../../V8-22B/combat/api.mjs'
const [mode,dir]=process.argv.slice(2)
assert(['--emit','--check','--negative'].includes(mode)&&isAbsolute(dir??''))
const E=await engine(`
 export {readLifetime,newOriginal,projectLifetime} from './src/engine/natalCraft/lifetime/core';
 export {readVault28} from './src/engine/natalCraft/vault28';
 export {create28} from './src/store/natalCraft/forge28';
 export {useWorldStore as store} from './src/store/worldStore';
 export {saveSession} from './src/store/saveSession';
 export {SAVE_KEY} from './src/engine/saveEngine';`)
const clock=1798471800000,sha=s=>createHash('sha256').update(s).digest('hex'),get=E.store.getState
let epoch=0
const seeded=E.seededRandom(17);Math.random=seeded;Date.now=()=>clock
const f=E.createInitialState(clock,E.seededRandom(17)),w={...f,realmIndex:4,spiritStones:6800,
  bestTowerWave:4,towerPeakWave:4,soundEnabled:false,unlockedSystems:[...new Set([...f.unlockedSystems,'combat'])]}
const b=E.readLifetime(w),species='relic_wooden_sword',old=b.items[0].id
b.items[0].locked=true
while(b.items.length<512){const o=E.newOriginal(b,species,'pressure:'+b.seq);o.locked=true;b.seq++;b.items.push(o)}
const initial=E.serializeSave({...w,...E.projectLifetime(w,b)},clock)
function mount(raw){
 let denied=false
 const map=new Map([[E.SAVE_KEY,raw]]),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>{
  if(denied&&k===E.SAVE_KEY)throw Error('isolated quota');map.set(k,v)
 }}
 globalThis.localStorage=storage;globalThis.window={localStorage:storage}
 const r=E.saveSession.load();assert.equal(r.saveStatus,'ready')
 E.store.setState({...r.state,saveEpoch:++epoch,saveStatus:'ready',soundEnabled:false})
 return {raw:()=>map.get(E.SAVE_KEY),deny(){denied=true}}
}
function fight(d,{deny=false}={}){
 const setup=get().beginInk({form:'sword',stance:'A',auto:true},5,'chosen')
 assert(setup&&get().launchInk(setup),'must actually launch')
 const before=d.raw(),tape=[{tick:1,input:{type:'dash'}}],observed=E.runInkDuel(setup,tape)
 assert(observed.won&&observed.manual,'must be an actual manual victory')
 if(deny)d.deny()
 const accepted=get().settleInk(setup,observed)
 return {setup,observed,before,accepted,after:d.raw()}
}
async function move(id,kind,verb='protect'){
 const api=E.create28(E.store),q={view:'vault',objectId:id},p=api.read(q)
 const row=p.rows.find(x=>x.kind===verb&&x.objectId===id)
 const option=row?.actions.find(x=>x.kind===kind);assert(option?.enabled,'vault offer '+id)
 const req={q,revision:p.revision,rowId:row.id,actionId:option.id}
 const no=await api.act(req);assert.equal(no.reason,'not-confirmed')
 const yes=await api.act({...req,confirmed:true});assert(yes.ok,JSON.stringify(yes))
 assert.equal((await api.act({...req,confirmed:true})).reason,'stale-revision')
}
const snapshots={},runLog=[]
function record(name,d){snapshots[name]=d.raw();return E.parseSave(snapshots[name],clock)}
function rejected(name,d,o){
 assert(!o.accepted,name)
 assert.equal(o.after,o.before,'partial-award-before-rejection')
 const x=record(name,d);assert.equal(x.bestTowerWave,4);assert.equal(x.spiritStones,6800)
 assert(!x.ownedRelics.includes('relic_iron_cleaver')&&!x.ownedRelics.includes('relic_silk_sword'))
 runLog.push({name,accept:false,ticks:o.observed.ticks,reviewed:o.observed.tape})
}
const d=mount(initial)
assert.equal(E.readVault28(get()).releasable,0)
assert.deepEqual([E.readVault28(get()).used,E.readVault28(get()).awardRemaining],[512,0])
record('initial',d)
rejected('full-rejected',d,fight(d))
await move('r2','keep');assert.equal(record('first-sealed',d).relicLifetime.items.length,511)
rejected('one-slot-rejected',d,fight(d))
await move('r3','keep')
const consent=record('pledged',d);assert.equal(consent.relicLifetime.items.length,511)
assert.equal(consent.relicLifetime.pledge28.id,'r3')
assert.equal(consent.spiritStones,6800)
const failedDisk=mount(d.raw())
rejected('quota-rejected',failedDisk,fight(failedDisk,{deny:true}))
const recovered=mount(failedDisk.raw()),finish=fight(recovered)
assert(finish.accepted,'the authoritative duel must settle both original items')
const out=record('settled',recovered)
assert.equal(out.bestTowerWave,5)
assert.equal(out.relicLifetime.items.length,512)
assert.deepEqual([out.relicLifetime.custody28.original.id,out.relicLifetime.custody28.second.original.id],['r2','r3'])
assert.equal(out.relicLifetime.pledge28,undefined)
const awarded=out.relicLifetime.items.filter(o=>o.source.includes('tower:5:'))
assert.equal(awarded.length,2)
assert.deepEqual(awarded.map(o=>o.species).sort(),['relic_iron_cleaver','relic_silk_sword'])
assert(awarded.every(o=>o.journal?.some(x=>x[0]==='acquire'&&x[3]===o.source)))
assert(out.relicLifetime.items.some(o=>o.id===old&&o.locked))
assert(!get().settleInk(finish.setup,finish.observed),'must not take the same prize twice')
assert.equal(recovered.raw(),snapshots.settled)
runLog.push({name:'settled',accept:true,ticks:finish.observed.ticks,payout:out.spiritStones-6800,
  awards:awarded.map(x=>({id:x.id,species:x.species,source:x.source}))})
const receipt={classification:'controlled-full-vault-with-native-Store-durable-settlement',runs:runLog,
  snapshots:Object.fromEntries(Object.entries(snapshots).map(([k,v])=>[k,{sha256:sha(v),bytes:Buffer.byteLength(v)}]))}
const json=JSON.stringify(receipt,null,2)+'\n'
if(mode==='--emit'){
 mkdirSync(dir)
 for(const [label,value] of Object.entries(snapshots))writeFileSync(join(dir,label+'.v21.json'),value,{flag:'wx'})
 writeFileSync(join(dir,'receipt.json'),json,{flag:'wx'})
}else{
 assert.equal(readFileSync(join(dir,'receipt.json'),'utf8'),json)
 for(const [label,value] of Object.entries(snapshots))assert.equal(readFileSync(join(dir,label+'.v21.json'),'utf8'),value)
 if(mode==='--negative'){
  const bad=JSON.parse(snapshots.pledged)
  bad.relicLifetime.pledge28.keys[1]=bad.relicLifetime.pledge28.keys[1].replace(':king:',':other:')
  assert.equal(E.parseSave(JSON.stringify(bad),clock),null,'wrong incoming receipt may not activate pledge')
  const duplicate=JSON.parse(snapshots.settled)
  duplicate.relicLifetime.items[0]=duplicate.relicLifetime.custody28.original
  assert.equal(E.parseSave(JSON.stringify(duplicate),clock),null,'sealed original may not also be active')
 }
}
console.log(json)
