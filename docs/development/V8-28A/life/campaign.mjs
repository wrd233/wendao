// Decisions use only observations available at the visit. The sim never grants an item or advances a realm itself.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {join,resolve} from 'node:path'
import {openWorld,digest} from './host.mjs'
import {crownReply} from './personal-fifth.mjs'
import {makePolicy} from '../../V8-26A/lives/journey-policy.mjs'
export const strategies=['main','hunter','wander','idle'], M=60000,H=60*M,D=24*H
export const seeds=Array.from({length:128},(_,i)=>17+43*i)
const checkpoints=[1,3,7,14,30],target=['relic_silk_sword','relic_iron_cleaver','relic_venom_gourd','relic_earth_seal','relic_jiuxiao_armor','relic_water_mirror'], floors=[4,5,23,26,29,31]
const fullHeld=o=>o.phase==='body'&&o.owner==='self'&&o.holder==='self'
const pack=(p,j)=>writeFileSync(p,gzipSync(typeof j==='string'?j:JSON.stringify(j),{level:3}),{flag:'wx'})
const sha=o=>digest(JSON.stringify(o))
const plan={form:'sword',stance:'A',auto:true}
const bits=r=>[r.won,r.ticks,r.hp,r.enemyHp??null]
export async function campaign({seed,policy,length,source,binary,out}){
 const idx=seeds.indexOf(seed);assert(idx>=0&&strategies.includes(policy))
 mkdirSync(out,{recursive:true})
 const w=await openWorld({seed,route:policy,source,binary,out}),{g,get,clock}=w
 const money=s=>[s.spiritStones,s.relicEssence,s.herbs.crimson_ginseng??0]
 const state=get(),initialTerrain=state.caveLeylines.slice(0,3).map(p=>[p.row,p.col,p.kind]),world=g.worldSeed27(state),life=()=>get().reincarnationCount+1
 const evt=[],awards=[],trials=[],seen=new Set(),tried=new Set(),views=[],marks={},snapshots=[],attempts=[],trail=new AbortController()
 const event=(k,a={})=>evt.push({k,ms:clock().world,active:clock().active,life:life(),...a})
 const main=makePolicy(w,{route:'traditional',retain:policy==='idle',manual:false,aim:policy==='idle'?'background':'old-weapon'},{arm:'ignore',phase:'tuned'})
 const h=g.createHuntJourney27(get,{signal:trail.signal,subscribe:g.store.subscribe})
 let visitNo=0,lastAsc=0,conducted=false,visited=0,mode,houseCount=0
 const inspect=s=>({room:s.realmIndex,sub:s.realmSubStage,floor:s.bestTowerWave,manualFloor:s.lifeManualTowerWave,wallet:money(s),book:g.readLifetime(s).items.filter(fullHeld).length,asc:s.ascensionCount,reb:s.reincarnationCount,ready:g.cultivationGoal(s).ready})
 const unsubscribe=g.store.subscribe((s,a)=>{
   if(s.caveGrid!==a.caveGrid&&s.caveGrid.some((row,i)=>row.some((cell,j)=>cell.buildingId!==a.caveGrid[i]?.[j]?.buildingId))){
     houseCount++;if(houseCount<=2)event('actually-built-on-site',{cells:s.caveGrid.flat().filter(k=>k.buildingId).map(k=>[k.row,k.col,k.buildingId]),yield:g.evaluateGameCave(s).totalQiPerSec})
   }
   if(s.realmIndex!==a.realmIndex||s.realmSubStage!==a.realmSubStage||s.ascensionCount!==a.ascensionCount||s.reincarnationCount!==a.reincarnationCount){
     const k=[life(),s.realmIndex,s.realmSubStage].join(':');marks[k]??=clock().world;event('realm',{from:[a.realmIndex,a.realmSubStage],to:[s.realmIndex,s.realmSubStage],asc:s.ascensionCount})
   }
   if(s.relicLifetime===a.relicLifetime&&s.ownedRelics===a.ownedRelics)return
   const old=g.readLifetime(a).items.filter(fullHeld)
   for(const o of g.readLifetime(s).items.filter(fullHeld)){
     if(!target.includes(o.species)||old.some(x=>x.id===o.id))continue
     const row={ms:clock().world,life:life(),id:o.id,species:o.species,source:o.source,innate:o.innate,aspect:o.aspect27??0}
     awards.push(row);event('real-body',row)
   }
 })
 function snapshot(day){
   const s=get(),raw=g.serializeSave(s,w.origin+clock().world),file='day-'+day+'.v21.json.gz'
   assert(g.parseSave(raw,w.origin+clock().world));pack(join(out,file),raw)
   snapshots.push({day,file,sha:digest(raw),ms:clock().world,...inspect(s)})
 }
 function sampleTry(){
   const s=get(),book=g.readLifetime(s),o=book.items.find(x=>target.includes(x.species)&&fullHeld(x)&&x.used+0>=0&&!tried.has(x.id)&&!Object.values(book.slots).includes(x.id))
   if(!o||!book.slots.weapon||book.slots.weapon===o.id)return
   const sel={sourceId:o.id,keeperId:book.slots.weapon}, f=Math.min(100,Math.max(1,s.bestTowerWave))
   const t=g.tryTreasureChoice27(s,sel,'equip',{floor:f,plan,tape:[]})
   if(!t.ok)return
   tried.add(o.id);const {before,after}=t.trial
   const b=bits(before.result),a=bits(after.result)
   const better=!b[0]&&a[0] || (b[0]===a[0]&&(a[0]?a[1]<b[1]:a[3]<b[3]))
   if(better&&process.env.LIFE28_CAPTURE_USE&&!existsSync(process.env.LIFE28_CAPTURE_USE))writeFileSync(process.env.LIFE28_CAPTURE_USE,JSON.stringify({raw:g.serializeSave(s,w.origin+clock().world),ms:clock().world,id:o.id,species:o.species,floor:f,b,a}))
   trials.push({ms:clock().world,life:life(),id:o.id,species:o.species,source:o.source,arm:'unpaid-same-enemy',floor:f,b,a,better})
 }
 async function side(){
   // All policies have the same cap of 3 bouts per visit. Main spends them at the frontier;
   // hunter diverts one to its visible target, wander sometimes takes the nearest known detour;
   // idle declines all except the first seal the unattended service cannot cross itself.
   if(policy==='main'||policy==='idle')return 0
   const s=get();if(!s.unlockedSystems.includes('combat')||s.pendingDestinyChoices.length)return 0
   const dedicated=policy==='hunter'
   if(!dedicated&&visitNo%3!==1)return 0
   const upper=s.bestTowerWave+1
   const d=dedicated?(upper>=23?(visitNo%4===0?Math.min(31,upper):23):upper>=5?5:4):[31,29,26,23,5,4].find(x=>x<=upper)
   const i=floors.indexOf(d);if(i<0||d>upper)return 0
   const id=target[i],held=g.readLifetime(s).items.some(o=>fullHeld(o)&&o.species===id), intent=held?'encounter':'first'
   // Only decisions based on *visible* current quotes. The unchanged control lacks this scene import.
   if(g.readHuntRoutes28&&!process.env.LIFE28_DECLINE_FIELDS){
     let report=g.readHuntRoutes28(s,id),personal=false
     const manualGate=report.rows.find(x=>x.facts.source==='reunion'&&x.facts.requiresManual===true)
     const was={form:s.towerInk.form,stance:s.towerInk.stance,auto:s.towerInk.auto}
     if(manualGate&&['manual-input-required','ready'].includes(manualGate.facts.reason)){
       if(dedicated){
         // The new row is allowed to teach an existing input; both groups still have the same 3-entry budget.
         const prep=report.rows.find(x=>x.facts.source==='prepare-manual'&&x.actions[0]?.enabled)
         if(!manualGate.actions[0].enabled){assert(prep,'manual crown did not expose an existing preparation route')
           const nav=await g.actHuntRoute28(g.store,prep.id,prep.actions[0].id);assert(nav.ok)}
         if(was.auto)get().setPlan({...plan,auto:false})
         report=g.readHuntRoutes28(get(),id);personal=true
       }else if(!manualGate.actions[0].enabled||was.auto){
         // Policy declines personal control. Do not loop through the old "first" tracker for the same unrewarding auto win.
         event('declined-personal-gate',{id,d:manualGate.floor,reason:'manual-input-required'})
         return 0
       }
     }
     const offers=report.rows.filter(x=>x.actions.some(a=>a.kind==='track'&&a.enabled)&&
       (!x.facts.requiresManual||personal))
     const row=['reunion','countermarch','king-trail'].map(k=>offers.find(o=>o.facts.source===k)).find(Boolean)
     if(row){
       const action=row.actions.find(x=>x.kind==='track'&&x.enabled),pre={wallet:money(get()),stock:get().herbs[row.facts.material]??0,patrol:get().towerInk.suppressionSeconds,ids:g.readLifetime(get()).items.map(o=>o.id)}
       const beforeBodies=g.readLifetime(get()).items.filter(fullHeld).map(o=>o.id)
       const q=await g.actHuntRoute28(g.store,row.id,action.id,true);assert(q.ok,'offer refused '+q.reason)
       const needsInput=row.facts.requiresManual===true
       const entry=get().beginInk(needsInput?{...plan,auto:false}:plan,q.floor,'chosen');assert(entry&&get().launchInk(entry),'tracked live floor refused')
       const r=needsInput?crownReply(g,entry):g.runInkDuel(entry);w.tick(r.ticks*1000/120,'encounter-time')
       assert(get().settleInk(entry,r),'tracked actual result refused')
       const after=get(),nowAfter=g.readLifetime(after).items.filter(o=>!beforeBodies.includes(o.id)&&fullHeld(o))
       const a={id,d:row.floor,held,intent:row.facts.source,material:row.facts.material,action:action.kind,quotedCost:row.facts.cost,pre,
         post:{wallet:money(after),stock:after.herbs[row.facts.material]??0,patrol:after.towerInk.suppressionSeconds},
         result:bits(r),first:nowAfter.map(o=>[o.id,o.species]),...(needsInput&&{crown:{acknowledged:personal,manual:r.manual,tape:r.tape}})}
       event('accepted-new-hunt',a);attempts.push(a)
       if(personal&&was.auto)get().setPlan(was)
       // Equally optional use of the native 27 smith, with exactly the same budget rule as the control.
       if(held&&dedicated&&r.won)forge()
       return 1
     }
     if(personal&&was.auto)get().setPlan(was)
   }
   assert(h.track(id,intent));if(!h.read().primary)return 0
   const job=h.begin(plan);if(!job||!job.launch())return 0
   const r=g.runInkDuel(job.setup);w.tick(r.ticks*1000/120,'encounter-time')
   const accepted=job.settle(r);assert(accepted)
   const a={id,d,held,intent,result:bits(r),first:accepted.originals.map(o=>[o.objectId,o.species])};event('accepted-hunt',a);attempts.push(a)
   if(held&&dedicated&&r.won)forge()
   return 1
   function forge(){
     // Old 27 scene tickets do not belong to a separately signed 28 hunt; both arms
     // use the same existing original smith, not a second encounter or an invented award.
     const prior=get(),q=w.api.previewOriginalAction23({type:'growth',action:{kind:'smith',species:id,method:'field',keep:'all'}})
     const reserve=g.REALMS[prior.realmIndex]?.breakthroughReq.spiritStones??0
     if(!q.ok||prior.spiritStones+q.preview.wallet.stones<reserve){event('declined-native-smith',{id,reason:q.ok?'breakthrough-reserve':q.reason,reserve});return}
     assert(q.preview.reveal==='on-commit'&&q.preview.wallet.herbs.length===1)
     const [mat,delta]=q.preview.wallet.herbs[0],fee=-q.preview.wallet.stones,b=money(prior)
     const done=w.api.commitOriginalAction23(q.ticket,{deliberate:true});assert(done.ok)
     const after=get(),serial=after.relicLifetime.smith.n,o=after.relicLifetime.items.find(x=>x.source==='smith:field:'+serial)
     assert.equal(prior.spiritStones-after.spiritStones,fee);assert.equal((after.herbs[mat]??0)-(prior.herbs[mat]??0),delta);assert(o&&o.species===id)
     const disk=localStorage.getItem(g.SAVE_KEY),again=w.api.commitOriginalAction23(q.ticket,{deliberate:true});assert(again.ok&&again.duplicate);assert.equal(localStorage.getItem(g.SAVE_KEY),disk)
     event('optional-actual-smith',{ok:true,id:o.id,species:id,material:mat,units:-delta,fee,reserve,b,a:money(after),stock:[prior.herbs[mat]??0,after.herbs[mat]??0],serial,duplicateNoWrite:true})
   }
 }
 const split=idx%3
 // Same exogenous allocation for all four arms of the world; ignore time consumed within a visit.
 const horizon=length==='long'?30*D:2*H
 const periods=new Set([0,5*M,10*M,20*M,40*M,H,2*H,horizon])
 if(length==='long'){
   for(let j=1;j<=30;j++){periods.add(j*D);if(split===1)periods.add((j-1)*D+8*H);if(split===2){periods.add((j-1)*D+2*H);periods.add((j-1)*D+12*H)}}
 }
 const ctl=()=>{if(get().ascensionResult)get().dismissAscensionResult();w.clear()}
 for(const at of [...periods].sort((a,b)=>a-b)){
   if(at>horizon)continue
   assert(clock().world<=at,'visit exceeded next date '+at)
   w.leave(at-clock().world);ctl()
   if(checkpoints.includes(at/D))snapshot(at/D)
   const x=inspect(get());views.push({ms:clock().world,...x})
   if(at===horizon)break
   visitNo++
   if(get().realmIndex===11&&life()===1){
      const f=Math.max(101,get().bestTowerWave+1);const won=w.fight(f,'assisted','upper-before-life2')
      if(won){assert(w.act('new-life',s=>s.beginMortalEpoch()));const destiny=get().pendingDestinyChoices[0];assert(destiny&&w.act('choose-destiny',s=>s.chooseDestiny(destiny)));ctl();event('voluntary-return',{f,destiny});w.fight(1,'assisted','actually-met-second-life');lastAsc=clock().world}
   }
   if(life()>1){ // Deliberate maintenance visits after proven second birth do not imply a second ascension.
     if(policy==='hunter'||policy==='wander'){await side();sampleTry()}
     continue
   }
   const taken=await side()
   const cap=policy==='idle'?(get().towerAuto.bossReadyToChallenge||!get().bestTowerWave?1:0):3
   main.actVisit({limit:30,fights:Math.max(0,cap-taken),consent:false,roomBudget:Math.min(12*M,at<20*M?4.75*M:12*M)})
   sampleTry()
 }
 unsubscribe();trail.abort();const end=inspect(get()),gaps=g.cultivationGoal(get()).gates.filter(x=>x.current<x.required).map(x=>[x.id,x.current,x.required])
 const births={terrain:initialTerrain,world,seedTime:w.origin,source:'createInitialState(native default terrain)'}
 const trace=w.ledger,chosen=trace.filter(x=>x.event==='tower'||x.event==='return'||x.event==='realm-reached'||x.event==='actual-duel')
 const shape=chosen.map(x=>[x.event,x.stage,x.floor,x.requested??null,x.won??null,x.ticks??null,x.available?.herbs??null,x.delta.stones??0])
 const bare=sha([awards.map(a=>[a.species,a.source,a.aspect,a.innate]),shape])
 const normalized=sha([initialTerrain,shape,awards.map(a=>[a.species,a.aspect,a.innate])])
 const row={seed,policy,length,...(policy==='hunter'&&{smithAuthority:'native-price-v2',fieldPreference:process.env.LIFE28_DECLINE_FIELDS?'decline':'available'}),split,horizon,births,marks,visits:visitNo,active:clock().active,end,gaps,awards,trials,attempts,views,snapshots,
   fingerprints:{naturalAndEvents:normalized,actionsNoSeedsOrClock:bare},second:lastAsc||null,events:evt,ledger:trace,fights:w.history}
 pack(join(out,'row.json.gz'),row)
 return row
}
if(process.argv[1]?.endsWith('/campaign.mjs')){
 const [source,binary,out,seed,policy,length]=process.argv.slice(2)
 if(!process.env.LIFE28_CAPTURE_FAILURE&&existsSync(resolve(binary,'..','PAUSE-'+length)))process.exit(75)
 const r=await campaign({source:resolve(source),binary:resolve(binary),out:resolve(out),seed:Number(seed),policy,length})
 console.log([seed,policy,length,r.end.room,r.end.sub,r.fights.length,r.awards.length,r.second,r.active].join(' '))
}
