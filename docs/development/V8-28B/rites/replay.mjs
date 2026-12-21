import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,realpathSync,existsSync} from 'node:fs'
import {isAbsolute,join,relative,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {engine} from '../../V8-22B/combat/api.mjs'

const [mode,given]=process.argv.slice(2)
const root=realpathSync(fileURLToPath(new URL('../../../../',import.meta.url)))
assert(['--emit','--check','--negative'].includes(mode)&&isAbsolute(given??''))
const dir=realpathSync(given)
assert(relative(root,dir).startsWith('..'+sep),'external native history required')
const E=await engine(`
export {SAVE_KEY} from './src/engine/saveEngine'
export {applyLifetime} from './src/engine/natalCraft/lifetime/actions'
export {readThunder28,thunderCommand28} from './src/engine/natalCraft/lifetime/heirloom28'
export {readLifetime} from './src/engine/natalCraft/lifetime/core'
export {create28 as forge28} from './src/store/natalCraft/forge28'
export {useGameStore as store} from './src/store/useGameStore'
export {saveSession} from './src/store/saveSession'
`)
const read=(f)=>readFileSync(join(dir,f),'utf8'),sha=b=>createHash('sha256').update(b).digest('hex')
const raw=read('original-v21.json'),meta=JSON.parse(read('summary.json')),history=JSON.parse(read('trajectory.json'))
const t=JSON.parse(raw).lastSavedAt
Date.now=()=>t
const from=(raw)=>{const s=E.parseSave(raw,t);assert(s);return s}
const start=from(raw),initial=E.readThunder28(start,meta.id),rights=initial?.rows
assert.equal(initial.issued,9);assert.equal(initial.encounters,10)
assert.equal(initial.used,0);assert.equal(initial.installed,0);assert.equal(initial.installsOnTaking,false)
assert.equal(new Set(rights.map(r=>r.rite)).size,9)
assert.equal(history.at(-1).w.id===rights.at(-1).rite,false,'tenth encounter is not a new right')
assert(rights.every((r,i)=>r.rite===history[i].w.id&&r.life===history[i].lifeNo))
const run=(s,rite,kind)=>{const cmd=E.thunderCommand28(s,meta.id,rite,kind);assert(cmd?.type==='life');return E.applyLifetime(s,cmd.action)}
const accept=(s,rite,kind)=>{const p=run(s,rite,kind);assert(p.ok,p.reason);return {...s,...p.patch}}
const samples=[]
for(let mask=0;mask<512;mask++){
 let s=start,paid=0
 for(const [i,r] of rights.entries()){
  const take=Boolean(mask&(1<<i)),operation=take?'refine':'decline'
  if(take&&i%2===0)s=accept(s,r.rite,'defer')
  s=accept(s,r.rite,operation);paid+=Number(take)
  assert.equal(run(s,r.rite,operation).ok,false)
  if(!take)assert.equal(run(s,r.rite,'undo').ok,false)
 }
 const bytes=E.serializeSave(s,t),result=E.readThunder28(from(bytes),meta.id)
 assert.equal(result.declined,9-paid);assert.equal(result.used,paid);assert.equal(result.installed,0)
 assert.deepEqual([start.spiritStones-s.spiritStones,start.relicEssence-s.relicEssence],[2*paid,paid])
 assert.equal(E.readLifetime(s).items.find(o=>o.id===meta.id).aspect27,meta.aspect)
 samples.push([mask,paid,sha(bytes)])
}
function mount(){
 const db=new Map([[E.SAVE_KEY,raw]]),storage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)}
 globalThis.localStorage=storage;globalThis.window={localStorage:storage}
 const loaded=E.saveSession.load();assert.equal(loaded.saveStatus,'ready')
 const g=E.store;g.setState({...loaded.state,saveStatus:'ready',saveEpoch:g.getState().saveEpoch+1,soundEnabled:false})
 return {disk:()=>db.get(E.SAVE_KEY),api:E.forge28(g)}
}
const named=mount(),q={view:'thunder',objectId:meta.id},before=named.api.read(q)
const row=before.rows.find(r=>r.actions.some(a=>a.kind==='decline'&&a.enabled));assert(row)
const action=row.actions.find(a=>a.kind==='decline'),op={q,revision:before.revision,rowId:row.id,actionId:action.id}
assert.equal((await named.api.act({...op,confirmed:true})).ok,true)
assert.equal(E.readThunder28(from(named.disk()),meta.id).declined,1)
const bytes=named.disk();assert.equal((await named.api.act({...op,confirmed:true})).ok,false)
assert.equal(named.disk(),bytes)
const sum={source:sha(raw),encounters:initial.encounters,rights:initial.issued,exhaustive:512,samples,
 finalDeclineStore:{objectId:meta.id,doesNotDebit:[from(bytes).spiritStones,from(bytes).relicEssence].every((x,i)=>x===[start.spiritStones,start.relicEssence][i]),noReplayMutation:true,sha:sha(bytes)}}
assert(sum.finalDeclineStore.doesNotDebit)
if(mode==='--negative'){
 const rite=rights[0].rite
 assert.equal(E.thunderCommand28(start,meta.twinId,rite,'refine'),null)
 assert.equal(E.thunderCommand28(start,meta.id,history.at(-1).w.id,'refine'),null)
 const poor={...start,spiritStones:2**60}
 assert.equal(run(poor,rite,'refine').reason,'unrepresentable-payment')
 const declined=accept(start,rite,'decline')
 assert.equal(run(from(E.serializeSave(declined,t)),rite,'undo').reason,'sealed-or-installed')
 console.log('four negatives: twin, tenth-encounter counterfeit right, rounding, irreversible decline')
}else{
 const result=JSON.stringify(sum)+'\n',file=join(dir,'thunder28.json')
 if(mode==='--check')assert.equal(readFileSync(file,'utf8'),result)
 else{assert(!existsSync(file));writeFileSync(file,result)}
 console.log(JSON.stringify({nativeHistory:sum.source,masks:samples.length,sha:sha(result)}))
}
