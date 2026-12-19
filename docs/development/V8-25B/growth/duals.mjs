// Natural fresh save at every label, exact wallet debits, no drop/time/score edits. One isolated process.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {resolve,relative,isAbsolute} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {engine} from '../../V8-22B/combat/api.mjs'
const out=process.argv[2];assert(isAbsolute(out)&&relative(fileURLToPath(new URL('../../../../',import.meta.url)),out).startsWith('..'))
const E=await engine(`export * from './src/store/natalCraft';export {useGameStore} from './src/store/useGameStore';export {openInkFloor} from './src/engine/towerFusion';
export {applyLifetime} from './src/engine/natalCraft/lifetime/actions';export * from './src/engine/natalCraft/lifetime/core';export {traditionalEconomy24,readTraditionalProgress25} from './src/engine/natalCraft/growth/economy';
export {validEpochInheritance} from './src/engine/ascensionEngine';
export {settledResourceChanges24} from './src/store/natalCraft/debits'`)
const get=E.useGameStore.getState,sha=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex')
const base=JSON.parse(await readFile(resolve(out,'c-2/actual-growth.json'))), trained=JSON.parse(await readFile(resolve(out,'traditional-2/actual-growth.json')))
const wood='relic_wooden_sword',id='old:'+wood,silk='relic_silk_sword',iron='relic_iron_cleaver',p={form:'sword',auto:true,stance:'A'},yes={deliberate:true}
const asst=E.seededRandom(2517);Math.random=asst
globalThis.localStorage={data:new Map(),getItem(k){return this.data.get(k)??null},setItem(k,v){this.data.set(k,v)},removeItem(k){this.data.delete(k)}}
globalThis.window={localStorage,matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})}
const mount=cp=>{const ms=JSON.parse(cp.bytes).lastSavedAt;Date.now=()=>ms
 const s=E.parseSave(cp.bytes,ms);assert(s);E.useGameStore.setState({...s,soundEnabled:false,saveStatus:'ready',saveEpoch:get().saveEpoch+1})}
const command=(req,expect=true)=>{
 const before=get(),q=E.previewOriginalAction23(req);if(!q.ok){if(expect)throw Error(JSON.stringify([req,q.reason]));return q}
 const r=E.commitOriginalAction23(q.ticket,yes);assert(r.ok,r.reason);const delta=E.readOriginalDebit24(q.ticket)
 assert.deepEqual(delta.changes,E.settledResourceChanges24(before,get()))
 const current=get();assert(E.commitOriginalAction23(q.ticket,yes).duplicate);assert.equal(current,get())
 return {ok:true,request:req,receipt:r.receipt??null,changes:delta.changes}
}
const g=(kind,x,opts={})=>command({type:'growth',action:{kind,objectId:x,...opts}}),life=(kind,x,opts={})=>command({type:'life',action:{kind,id:x,...opts}})
const setupFight=(s,floor,mask=null)=>{assert(E.openInkFloor(s,floor));const real=E.makeHordeSetup(s,p,floor),
 op=mask===null?real:{...real,gear:{...real.gear,openingEcho:mask}},a=E.createArena(op),r=E.inkResult(E.stepArena(a,E.ARENA_LIMIT))
 return {floor,enemy:op.enemy.name,enemyHash:sha(op.enemy),won:r.won,ticks:r.ticks,reason:r.reason,hp:r.hp,remaining:r.enemyHp,openingAttack:op.player.attack,
  openingEchoRate:op.gear?.openingEcho,openingSpeed:op.player.speed,shield:op.gear?.shield,mechanisms:op.mechanisms,actualHits:a.log.filter(x=>x.target&&Number(x.actual)>0).length,
  openingEcho:a.log.filter(x=>x.kind==='剑影').reduce((n,x)=>n+(x.actual??0),0),damageTaken:a.log.filter(x=>x.kind==='来').reduce((n,x)=>n+(x.actual??0),0)}}
const rows=[]
// Prices are paired *as paid*, not rarity-adjusted proxies. Gear without the 72 stones or lacking
// a naturally owned body is rejected, never loaned for the experiment. Zero control does not burn cash.
for(const label of ['first-comparable','first-major','golden-core','realm-6','realm-8','realm-10']){
 const cp=base.checkpoints.find(x=>x.label===label)
 if(!cp)continue
 for(const type of [wood,silk,iron])for(const budget of [0,72,180]){
  mount(cp);const slot=()=>E.listOriginals23().slots.weapon
  const o=E.listOriginals23().items.find(x=>x.species===type&&E.body23(x));if(!o)continue
  const acts=[]
  if(slot()!==o.id)acts.push(life('equip',o.id))
  assert.equal(slot(),o.id)
  for(let k=0;k<(budget===72?3:budget===180?5:0);k++)acts.push(g('enhance',o.id))
  const spent=acts.reduce((n,a)=>n-a.changes.filter(x=>x.resource==='stones').reduce((m,x)=>m+x.change,0),0)
  assert.equal(spent,budget);assert(acts.every(x=>x.changes.every(c=>c.resource==='stones')))
  const floors=[...new Set([Math.max(2,Math.min(5,cp.floor)),Math.max(1,cp.floor-1),cp.floor,cp.floor+1].filter(x=>E.openInkFloor(get(),x)))]
  rows.push({label,source:sha(cp.bytes),candidate:o.id,species:o.species,knownSource:o.source,budget,spent,actions:acts,fights:floors.map(f=>setupFight(get(),f))})
 }
}
for(const r of rows)for(const f of r.fights){
 const peers=rows.filter(p=>p.label===r.label&&p.budget===r.budget)
 assert(peers.every(q=>q.fights.find(x=>x.floor===f.floor)?.enemyHash===f.enemyHash),'same-enemy-cluster')
}
const pair=[]
// Actual equipped natal -> targeted temporary replacement -> original restored. Only this branch
// commits the real fight. The source gear is exactly what the natural pilot had already earned.
for(const tag of ['first-major','golden-core','realm-6']){
 const cp=trained.checkpoints.find(x=>x.label===tag);mount(cp);const b=E.listOriginals23(),oid=b.items.find(x=>x.species===silk&&E.body23(x))?.id
 if(!oid||b.slots.weapon!==id||b.contract!==id)continue
 // Deferred realm choice can block entry. Freshly crossed checkpoints may have a celebration; its dismissal is a normal user action.
 if(get().realmCelebration)get().dismissRealmCelebration();if(get().tribulationResult)get().dismissTribulationResult()
 const target={type:'life',action:{kind:'equip',id:oid}},q=E.previewOriginalAction23(target);assert(q.ok,q.reason)
 const floor=E.openInkFloor(get(),cp.floor+1)?cp.floor+1:cp.floor,ctx={floor,plan:p,tape:[]},trial=E.beginOriginalTrial23(ctx,q.ticket);assert(trial.ok,trial.reason)
 assert.equal(E.prepareOriginalRematch24(trial.trial,'after').reason,'not-confirmed')
 assert(E.commitOriginalAction23(q.ticket,yes).ok);const beforeUse=E.listOriginals23().items.find(x=>x.id===oid).used
 const match=E.prepareOriginalRematch24(trial.trial,'after');assert(match.ok,match.reason);assert(match.launch())
 const actual=E.runInkDuel(match.setup),settled=match.settle(actual);assert(settled.ok);assert.equal(settled.comparison,'matched')
 const after=E.listOriginals23(),used=after.items.find(x=>x.id===oid).used
 assert.equal(used,beforeUse+1);assert.equal(after.contract,id)
 const swapped=life('switch',oid);assert.equal(E.listOriginals23().contract,oid)
 life('switch',id);life('equip',id);assert.equal(E.listOriginals23().slots.weapon,id)
 assert.equal(E.listOriginals23().items.find(x=>x.id===oid).used,used)
 pair.push({tag,floor,source:sha(cp.bytes),owned:oid,original:id,beforeUse,afterUse:used,zeroBonusForSimulation:true,beforeForecast:trial.before.result,forecast:trial.after.result,actual,comparison:settled.comparison,swapped,final:equipMini()})
}
function equipMini(){const b=E.listOriginals23();return {slots:b.slots,contract:b.contract}}
assert(pair.length>=1)
// Ask whether a proven natal can EVER benefit from a temporary drop, not just the two
// preselected low-powered challengers. Register the complete small scan (including its failures).
const scan=[]
for(const label of ['golden-core','realm-6','realm-8','realm-10']){
 const cp=trained.checkpoints.find(x=>x.label===label);mount(cp)
 if(get().realmCelebration)get().dismissRealmCelebration();if(get().tribulationResult)get().dismissTribulationResult()
 const before=get(),b=E.readLifetime(before)
 if(b.contract!==id)continue
 const candidates=b.items.filter(x=>E.body23(x)&&x.id!==id&&E.RELIC_MAP[x.species].slot==='weapon')
 const floors=[...new Set([5,10,15,...Array.from({length:7},(_,i)=>cp.floor-5+i)].filter(f=>f>0&&E.openInkFloor(before,f)))]
 const oldAt=Object.fromEntries(floors.map(f=>[f,setupFight(before,f)]))
 for(const o of candidates){const cmd={kind:'equip',id:o.id},v=E.applyLifetime(before,cmd);if(!v.ok)continue
  const after={...before,...v.patch}
  for(const floor of floors){const old=oldAt[floor],other=setupFight(after,floor)
   assert.equal(old.enemyHash,other.enemyHash)
   scan.push({label,floor,id:o.id,species:o.species,old,other})
  }
 }
}
const improving=scan.filter(x=>x.other.won&&(!x.old.won||x.other.ticks<x.old.ticks)).sort((a,b)=>
 Number(b.other.won&&!b.old.won)-Number(a.other.won&&!a.old.won)||(b.old.ticks-b.other.ticks)-(a.old.ticks-a.other.ticks))
let favourable=null
if(improving[0]){
 const sample=improving[0],cp=trained.checkpoints.find(x=>x.label===sample.label);mount(cp)
 if(get().realmCelebration)get().dismissRealmCelebration();if(get().tribulationResult)get().dismissTribulationResult()
 const q=E.previewOriginalAction23({type:'life',action:{kind:'equip',id:sample.id}});assert(q.ok)
 const trial=E.beginOriginalTrial23({floor:sample.floor,plan:p,tape:[]},q.ticket);assert(trial.ok)
 assert(E.commitOriginalAction23(q.ticket,yes).ok)
 const live=E.prepareOriginalRematch24(trial.trial,'after');assert(live.ok&&live.launch())
 const actual=E.runInkDuel(live.setup),check=live.settle(actual);assert(check.ok&&check.comparison==='matched')
 assert.equal(actual.ticks,sample.other.ticks);life('equip',id)
 favourable={sample,entry:{before:trial.before.result,after:trial.after.result},actual,check,restored:equipMini(),candidates:scan.length,positive:improving.length}
}
const cp=trained.checkpoints.find(x=>x.label==='golden-core');mount(cp)
if(get().realmCelebration)get().dismissRealmCelebration();if(get().tribulationResult)get().dismissTribulationResult()
const paid=command({type:'growth',action:{kind:'smith',species:wood,method:'plain',keep:'all'}}),copy=paid.receipt.target,refund={type:'growth',action:{kind:'reclaim',objectId:copy}}
const w=get(),abort=E.previewOriginalAction23(refund);assert(abort.ok);assert(E.cancelOriginalAction23(abort.ticket));assert.equal(get(),w)
const refundProof=command(refund);assert.equal(refundProof.receipt.essenceReturned,2);assert(!command(refund,false).ok)
const real=get(),kept=E.listOriginals23().items.find(x=>x.id===id);assert(kept);assert(!command({...refund,action:{kind:'reclaim',objectId:id}},false).ok)
// Price and fight each step of the *same* old sword in one ordinary pocket. Last hits can still be
// overkill: a shorter fight is not guaranteed by a real improvement. An idle trained other species
// already supplying the slot can make two successive paid stars genuinely invisible in tower combat.
const phases=[]
for(const donor of [false,true]){
 const input=base.checkpoints.find(x=>x.label==='golden-core');mount(input)
 if(get().realmCelebration)get().dismissRealmCelebration();if(get().tribulationResult)get().dismissTribulationResult()
 const reserve=E.listOriginals23().items.find(x=>x.species===silk),bank=[]
 if(donor){for(let j=0;j<4;j++)bank.push(g('star',reserve.id));for(let j=0;j<10;j++)bank.push(g('refine',reserve.id))}
 const items=[],sample=(kind,payment)=>{const b=E.readLifetime(get()),o=E.resolveOriginal(b,id),kit=E.makeHordeSetup(get(),p,55)
  const sims=[5,54,55].map(f=>setupFight(get(),f))
  items.push({kind,payment,level:{stars:o.stars,enhance:o.enhance??0,refine:o.refine,quality:o.quality??0},forecast:E.readTraditionalProgress25(get(),id),
   ...(donor&&kind==='star'&&{shadowAblation:[5,54,55].map(f=>setupFight(get(),f,kit.gear.openingEcho-.01*(o.stars-1)))}),
   input:{attack:kit.player.attack,speed:kit.player.speed,shield:kit.gear.shield,openingEcho:kit.gear.openingEcho,defense:kit.player.defense,mechanisms:kit.mechanisms},sims})}
 sample('start',null)
 for(const [kind,n] of [['enhance',5],['star',4],['refine',10],['quality',3]])for(let j=0;j<n;j++)sample(kind,g(kind,id))
 const plateau=items.slice(1).map((v,i)=>({kind:v.kind,level:v.level,equalOpening:sha(v.input)===sha(items[i].input),
  sameAtAllMeasuredEnds:v.sims.every((r,k)=>r.ticks===items[i].sims[k].ticks&&r.hp===items[i].sims[k].hp&&r.won===items[i].sims[k].won)}))
 phases.push({donor,bank,source:sha(input.bytes),floor:55,items,plateau})
}
const result={rows,pair,phases,scan,favourable,scrap:{source:sha(cp.bytes),paid,refund:refundProof,kept:kept.id,oneReturn:true,protectedInvested:kept.enhance},proof:'Synthetic natural game; forecasts do not commit experience; only accepted native Store combats do. Every shared-enemy pairing has identical enemy record and operating policy.'}
await writeFile(resolve(out,'same-price-comparisons.json'),JSON.stringify(result)+'\n')
console.log(JSON.stringify({pairs:rows.length,fights:rows.flatMap(x=>x.fights).length,verifiedNativeRematches:pair.length}))
