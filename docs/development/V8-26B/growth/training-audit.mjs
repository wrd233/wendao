// Reprice and fight each step. Raw input is a real unspent V8-25B native-policy checkpoint,
// not an imposed gold/gear sheet. Saved amounts, people and availability survive unchanged.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve,join,isAbsolute,relative,sep} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const argv=process.argv.slice(2),opt=(k,d)=>argv.includes(k)?argv[argv.indexOf(k)+1]:d
const root=resolve(opt('--source',fileURLToPath(new URL('../../../../',import.meta.url)))),out=opt('--out'),control=opt('--control'),phase=opt('--phase','extension')
assert(isAbsolute(out)&&relative(root,out).startsWith('..'+sep)&&isAbsolute(control));await mkdir(out,{recursive:true})
const {engine}=await import(pathToFileURL(join(root,'docs/development/V8-22B/combat/api.mjs')).href)
const E=await engine(`export * from './src/store/natalCraft';export {useGameStore} from './src/store/useGameStore';export {openInkFloor} from './src/engine/towerFusion';
export {readLifetime,projectLifetime} from './src/engine/natalCraft/lifetime/core';export {readTraditionalProgress25} from './src/engine/natalCraft/growth/economy';export {settledResourceChanges24} from './src/store/natalCraft/debits'`)
const get=E.useGameStore.getState,hash=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex')
const cp=JSON.parse(await readFile(control,'utf8')).checkpoints
globalThis.localStorage={data:new Map(),getItem(k){return this.data.get(k)??null},setItem(k,v){this.data.set(k,v)},removeItem(k){this.data.delete(k)}}
globalThis.window={localStorage,matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})}
const p={form:'sword',auto:true,stance:'A'},book=()=>E.readLifetime(get()),obj=id=>book().items.find(o=>o.id===id),body=sp=>book().items.find(x=>x.species===sp&&x.phase==='body'&&x.holder==='self'&&x.owner==='self')
const live=(floor)=>{const s=get(),u=s.beginInk(p,floor,'chosen');assert(u&&s.launchInk(u));const r=E.runInkDuel(u),ok=get().settleInk(u,r);assert(ok);get().leaveInk(u);return {floor,won:r.won,ticks:r.ticks}}
const m=(row)=>{Math.random=E.seededRandom(82617);Date.now=()=>JSON.parse(row.bytes).lastSavedAt;const s=E.parseSave(row.bytes,Date.now());assert(s)
 E.useGameStore.setState({...s,soundEnabled:false,saveStatus:'ready',saveEpoch:get().saveEpoch+1});if(get().realmCelebration)get().dismissRealmCelebration();if(get().tribulationResult)get().dismissTribulationResult()}
const act=(req,required=false)=>{
 const s=get(),q=E.previewOriginalAction23(req)
 if(!q.ok){if(required)throw Error(JSON.stringify([req,q.reason]));return {ok:false,request:req,reason:q.reason,changes:[]}}
 const c=E.commitOriginalAction23(q.ticket,{deliberate:true});assert(c.ok,c.reason)
 const debit=E.readOriginalDebit24(q.ticket),changes=E.settledResourceChanges24(s,get());assert.deepEqual(debit.changes,changes)
 for(const k of ['stones','essence','spirit'])assert.equal(q.preview.wallet[k],changes.find(x=>x.resource===k)?.change??0)
 const end=get();assert(E.commitOriginalAction23(q.ticket,{deliberate:true}).duplicate);assert.equal(end,get())
 return {ok:true,request:req,changes,receipt:c.receipt??null,quoted:q.preview.wallet}
}
const growth=(o,kind,opts={},required=false)=>act({type:'growth',action:{objectId:o,kind,...opts}},required)
const life=(o,kind,required=false)=>act({type:'life',action:{id:o,kind}},required)
const sim=(s,floor,auto=true)=>{
 const u=E.makeHordeSetup(s,{...p,auto},floor);assert(E.openInkFloor(s,floor))
 const a=E.stepArena(E.createArena(u),E.ARENA_LIMIT),r=E.inkResult(a)
 const hits=a.log.filter(x=>x.actual>0),channels={}
 for(const [key,kind] of [['echo','剑影'],['answer','反震'],['incoming','来']]){
   const events=hits.filter(h=>h.kind===kind);channels[key]={hits:events.length,hp:events.reduce((n,x)=>n+x.actual,0),first:events[0]??null}
 }
 return {floor,auto,openingInput:u,opponent:u.enemy.name,enemyHash:hash(u.enemy),setup:u.fingerprint,won:r.won,ticks:r.ticks,hp:r.hp,remaining:r.enemyHp,
   opening:{attack:u.player.attack,speed:u.player.speed,defense:u.player.defense,shield:u.gear?.shield??0,echo:u.gear?.openingEcho??0,answer:u.gear?.retaliation??0,mechanisms:u.mechanisms},
   channels,hitCount:hits.length,fullImpactDigest:hash(hits),kills:r.tally?.kills??null}
}
const gold=cp.find(x=>x.label==='golden-core'),wood='relic_wooden_sword',silk='relic_silk_sword',armor='relic_shennian_armor',other='relic_qingming_mark'
const ladders=[]
for(const [species,lender] of [[wood,'none'],[wood,'silk'],[wood,'twin'],[silk,'none'],[armor,'none'],[other,'none']]){
 const anchor=species===other?cp.find(x=>x.label==='realm-8'):gold; m(anchor);const id=body(species)?.id;assert(id,species);const start=E.serializeSave(get(),Date.now()),receipts=[]
 if(!Object.values(book().slots).includes(id))receipts.push(life(id,'equip',true))
 // The partner has genuinely been used before asking for a native quality promotion/contract.
 const firstUse=live(5)
 let banker=null
 if(lender!=='none'){
   if(lender==='twin'){const made=act({type:'growth',action:{kind:'smith',species:wood,method:'plain',keep:'all'}},true);banker=made.receipt.target;receipts.push(made)}
   else banker=body(silk).id
   for(const [kind,count] of [['star',4],['refine',10]])for(let n=0;n<count;n++)receipts.push(growth(banker,kind,{},true))
 }
 const serial=[],sample=(label,transaction)=>{
   const s=get(),o=obj(id),step=E.readTraditionalProgress25(s,id)
   serial.push({label,transaction,savedOpening:E.serializeSave(s,Date.now()),subject:{id:o.id,slot:E.RELIC_MAP[species].slot,stars:o.stars,enhance:o.enhance??0,refine:o.refine,quality:o.quality??0,
    spirit:o.spirit,forge:o.forge,swordSpirit:o.swordSpirit??null},next:step?.next??null,forecasts:step?.steps??[],effects:step?.effects26??null,
    fights:[sim(s,5),sim(s,54),sim(s,55),sim(s,55,false)]})
 }
 sample('start',null)
 for(const [kind,n] of [['enhance',5],['star',4],['refine',10],['quality',3]])for(let j=0;j<n;j++)sample(kind,growth(id,kind,{},species===wood))
 const extra=[];const pact=life(id,'bind');extra.push(pact)
 for(let j=0;j<3;j++){const x=growth(id,'consecrate');sample('consecrate',x);if(!x.ok)break}
 const spirit=growth(id,'attune',{spirit:'blood'});sample('attune',spirit);if(spirit.ok)sample('unfit-spirit',growth(id,'attune',{spirit:null},true))
 const end=E.serializeSave(get(),Date.now());assert(E.parseSave(end,Date.now()))
 ladders.push({species,id,lender,banker,stage:anchor.label,origin:hash(anchor.bytes),start:hash(start),slot:E.RELIC_MAP[species].slot,bank:receipts,extra,firstUse,serial,end:hash(end)})
}
const budget=[]
if(phase!=='baseline')for(const label of ['first-major','golden-core','realm-6','realm-8','realm-10']){
 const origin=cp.find(c=>c.label===label)
 for(const mode of ['zero','traditional','light','deep']){
  m(origin);const id=body(wood).id,source=body(silk);assert(source);life(id,'bind',true)
  const before=get(),acts=[]
  if(mode==='traditional')acts.push(growth(id,'train-to',{axis:'enhance',to:3,credits:'preserve',goal:'temper'},true))
  else if(mode==='light'){
   acts.push(act({type:'study',action:{kind:'learn',objectId:id,sourceId:source.id,fit:true}},true))
   acts.push(growth(id,'star',{},true))
  }else if(mode==='deep'){
   const shape={payload:'native',trigger:'return',aim:'origin',branches:1,hold:0,tether:false};
   acts.push(act({type:'forge',id,shape},true))
   acts.push(growth(id,'train-to',{axis:'enhance',to:3,credits:'preserve',goal:'own'},true))
  }
  const spent=E.settledResourceChanges24(before,get()),allocated={stones:72,essence:10,'herb:green_spirit_grass':2,'herb:corrosive_vine':2}
  for(const l of spent)assert(-(l.change)<=(allocated[l.resource]??0),JSON.stringify([label,mode,l]))
  const floors=[...new Set([5,Math.max(1,get().bestTowerWave-2),Math.max(1,get().bestTowerWave),Math.min(100,get().bestTowerWave+1)])]
  budget.push({label,mode,savedOpening:E.serializeSave(get(),Date.now()),origin:hash(origin.bytes),id,source:source.id,allocated,spent,acts,
   fights:floors.map(f=>sim(get(),f)),manualNoInput:floors.map(f=>sim(get(),f,false)),unusedIsKept:true})
 }
}
// Explicit lab branch only: same naturally rich late wallet and actual four owned bodies.
// Separate the observational 'cave Dao' pilot (cannot tame) from the established sword-Dao
// and warmth conditions. No combat/coin, stages, drops or future source are injected into a life.
const expert=[]
const late=cp.find(x=>x.label==='realm-10')
for(const species of [wood,silk,armor,other]){
 m(late);const id=body(species).id
 if(!Object.values(book().slots).includes(id))life(id,'equip',true)
 live(5);life(id,'bind',true)
 const state=get(),b=book(),o=b.items.find(x=>x.id===id)
 const calibration={mode:'constructed-late-sword-dao-and-warmth-not-a-natural-route',source:hash(late.bytes),id,
   dao:[state.daoTiers.gear_soul??0,6],spirit:[o.spirit,Math.max(900,o.spirit)],walletInjected:false}
 o.spirit=Math.max(900,o.spirit)
 E.useGameStore.setState({...E.projectLifetime(state,b),daoTiers:{...state.daoTiers,gear_soul:6}})
 const serial=[],record=(label,transaction)=>{
   const s=get(),v=obj(id),q=E.readTraditionalProgress25(s,id)
   serial.push({label,transaction,savedOpening:E.serializeSave(s,Date.now()),stats:{stars:v.stars,forge:v.forge,spirit:v.spirit,swordSpirit:v.swordSpirit??null},
     effects:q.effects26??null,fights:[sim(s,5),sim(s,99),sim(s,100),sim(s,100,false)]})
 }
 record('high-tier-input',null)
 for(let i=1;i<=3;i++)record('consecrate-'+i,growth(id,'consecrate',{},true))
 record('blood-attuned',growth(id,'attune',{spirit:'blood'},true))
 record('blood-detached',growth(id,'attune',{spirit:null},true))
 expert.push({id,species,calibration,serial})
}
const result={phase,expert,controlDigest:hash(await readFile(control,'utf8')),ladders,budget,methods:{scope:'native store debits; same-opponent laboratory replays; no simulations earn experience',terminalHp:'actual settled result, not damage attributable to one item',elapsedForHuman:null}}
await writeFile(join(out,'training.json'),JSON.stringify(result)+'\n',{flag:'wx'})
console.log(JSON.stringify({phase,series:ladders.length,steps:ladders.map(r=>r.serial.length),budgetPlans:budget.length,expertFights:expert.flatMap(x=>x.serial.flatMap(s=>s.fights)).length,simulations:expert.flatMap(x=>x.serial.flatMap(s=>s.fights)).length+ladders.reduce((n,q)=>n+q.serial.flatMap(a=>a.fights).length,0)+budget.flatMap(q=>[...q.fights,...q.manualNoInput]).length}))
