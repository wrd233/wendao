// All outcomes (return, time, ordinary fights, spending and rites) come from the installed production Store.
// Base has no hunt offer. Legacy detour tries the visible floor once and keeps the real outcome.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {resolve,join} from 'node:path'
import {openWorld,digest} from '../../V8-26A/lives/world.mjs'
import {makePolicy} from '../../V8-26A/lives/journey-policy.mjs'
import {epoch,H,D,paces,sought} from './design.mjs'
export async function run(scenario){
 const {seed,pace,policy,mode,arm,source,binary,out}=scenario
 const p=paces[pace],route=mode==='long'&&policy!=='old'&&policy!=='idle'?'adaptive':'traditional'
 const w=await openWorld({source,binary,seed,route,out}),{g,get,clock}=w
 const sequential=!p.auto&&scenario.layerControl==='off', resets=[]
 const perform=w.act
 const decline=(because)=>{if(!sequential||!get().towerAuto.enabled)return
   resets.push({because,world:clock().world,life:get().reincarnationCount+1,floor:get().bestTowerWave})
   assert(perform('decline-default-tower-service',s=>s.toggleTowerAuto()));assert(!get().towerAuto.enabled)}
 if(!p.auto){w.act=(name,...args)=>{if(['permit-background','retry-background'].includes(name))return false
   const v=perform(name,...args);decline(name);return v}}
 if(sequential)for(const name of ['fight','advance','claim','tick','late','clear','confirm']){
   const native=w[name];w[name]=(...args)=>{const result=native(...args);decline(name);return result}}

 const owner={route,retain:policy==='idle',manual:false,aim:policy==='idle'?'background':route==='traditional'?'old-weapon':'frontier'}
 const q=makePolicy(w,owner,{arm:'ignore',phase:'tuned'})
 const pursuit=['dedicated','switch'].includes(policy), picks=[],evidence={},daily=[],early={},witness={},opportunities={},attempted=new Set(),verified=new Set(),triedKit=new Set()
 const plan={form:'sword',stance:'A',auto:true},abort=new AbortController()
 const tracker=pursuit&&g.createHuntTracker27?g.createHuntTracker27(get,{signal:abort.signal,subscribe:g.store.subscribe}):null
 let selected=null,ceiling=get().realmIndex,baseWorld=clock().world,arrival=0,lastDay=-1
 const stop=mode==='pair'?8*D:mode==='cross'?65*D:30*D
 const report=(name,more={})=>picks.push({name,life:get().reincarnationCount+1,world:clock().world,active:clock().active,...more})
 const status=(s,floor,id)=>g.readRecovery27?g.readRecovery27(s,floor,id).status:s.bestTowerWave+1>=floor?(s.ownedRelics.includes(id)?'held':'old-visible'):'closed'
 const life=()=>get().reincarnationCount+1
 const mark=(kind,x,detail={})=>{const old=evidence[x]??={};if(!old[kind])old[kind]={world:clock().world,active:clock().active,life:life(),...detail}}
 const seenStage=(s)=>{const key=(s.reincarnationCount+1)+':'+s.realmIndex
   if(!witness[key])witness[key]=[clock().world,clock().active,s.bestTowerWave];ceiling=Math.max(ceiling,s.realmIndex)}
 const inventory=(s=get())=>({realm:s.realmIndex,sub:s.realmSubStage,life:s.reincarnationCount+1,floor:s.bestTowerWave,stones:s.spiritStones,essence:s.relicEssence,spirit:s.spirit,
   vines:s.herbs.corrosive_vine??0,ginseng:s.herbs.crimson_ginseng??0,scorpion:s.herbs.scorpion_grass??0,orchids:s.herbs.jade_dew_orchid??0,bodies:s.ownedRelics.length,stonesInCoffers:s.immortalSources??null})
 seenStage(get())
 const watch=g.store.subscribe((s,prior)=>{
   if(s.realmIndex!==prior.realmIndex||s.reincarnationCount!==prior.reincarnationCount)seenStage(s)
   for(const [n,id] of Object.entries(sought)){
     if(s.bestTowerWave>=+n-1)mark('seen',id,{floor:+n})
     if(s.ownedRelics!==prior.ownedRelics||s.relicLifetime!==prior.relicLifetime){
       const item=s.relicLifetime?.items.find(o=>o.species===id&&o.phase==='body'&&o.owner==='self'&&o.holder==='self')
       if(item){mark('acquired',id,{id:item.id,source:item.source});if(item.used>0)mark('used',id,{id:item.id,uses:item.used})}
     }
   }
 })
 const save=(tag)=>{const raw=g.serializeSave(get(),epoch+clock().world);writeFileSync(join(out,tag+'.v21.json.gz'),gzipSync(raw));return digest(raw)}
 const picked=(id)=>g.readLifetime(get()).items.find(o=>o.species===id&&o.phase==='body'&&o.owner==='self'&&o.holder==='self')
 function changeTarget(n){if(selected===n)return;selected=n;if(tracker)assert(tracker.track(sought[n]));report('track',{floor:n,target:sought[n]})}
 const resultView=r=>({won:r.won,hp:r.hp,ticks:r.ticks,enemy:r.enemyHp??null})
 function tryWear(n){
  const id=sought[n],o=picked(id),loadoutKey=life()+':'+id+(mode==='long'&&scenario.lateHunt==='continue'&&get().ascensionCount?':'+o?.id:'');if(!o||triedKit.has(loadoutKey))return false
  const old=g.readLifetime(get()),slot=g.RELIC_MAP[id]?.slot,already=Object.values(old.slots).includes(o.id)
  if(already)return false
  const probe=()=>g.makeHordeSetup(get(),plan,n)
  const before=probe()
  const ok=w.confirm({type:'life',action:{kind:'equip',id:o.id}});if(!ok)return false
  triedKit.add(loadoutKey)
  const after=probe(),ra=g.runInkDuel(before),rb=g.runInkDuel(after)
  // Both branches use the same committed floor and auto controls. Secondary branch never settles.
  assert.deepEqual(before.enemy,after.enemy);const prev=Number(get().relicLifetime.items.find(k=>k.id===o.id)?.used??0)
  w.fight(n,'assisted','test-earned-gear');const real=w.history.at(-1)
  const now=Number(get().relicLifetime.items.find(k=>k.id===o.id)?.used??0),verifiedUse=now>prev
  const same=real&&real.ticks===rb.ticks&&real.left===rb.hp&&real.won===rb.won
  const better=!ra.won&&rb.won||(ra.won===rb.won&&((ra.enemyHp??Infinity)>(rb.enemyHp??Infinity)||rb.hp>ra.hp||rb.won&&rb.ticks<ra.ticks))
  report('wear-and-rematch',{id:o.id,species:id,slot,before:resultView(ra),after:resultView(rb),actual:real?{won:real.won,hp:real.left,ticks:real.ticks}:null,verifiedUse,same,better,enemy:real?.enemy??null})
  if(verifiedUse&&same&&better)mark('benefit',id,{id:o.id,enemy:real.enemy,comparison:[resultView(ra),resultView(rb)]})
  if(seed===17&&pace==='mix'&&n===23){save('after-rematch')}
  return true
 }
 function pursue(i){
  if(!pursuit||get().realmIndex===11&&!(mode==='long'&&scenario.lateHunt==='continue'))return 0
  const keys=Object.keys(sought).map(Number),n=policy==='switch'?keys[(Math.floor(clock().world/(2*D)))%keys.length]:23
  changeTarget(n);const id=sought[n],s=get(),o=picked(id),key=life()+':'+id+(mode==='long'&&scenario.lateHunt==='continue'?':'+s.ascensionCount:'')
  if(o)return Number(tryWear(n))
  const available=tracker?tracker.read().primary!==null:s.bestTowerWave+1>=n&&!attempted.has(key)
  if(!available)return 0
  let won=false,newBodies=[]
  if(tracker){
   const b=tracker.begin(plan);if(!b||!b.launch())return 0
   const z=g.runInkDuel(b.setup);w.tick(z.ticks*1000/120,'selected-encounter-clock')
   const settled=b.settle(z);assert(settled,'tracked result refused');won=z.won;newBodies=settled.originals.map(x=>[x.objectId,x.species,x.source]);report('revisit',{id,n,win:won,ticks:z.ticks,newBodies,kind:'tracker'})
  }else{won=w.fight(n,'assisted','legacy-target');report('revisit',{id,n,win:won,kind:'legacy-map'})}
  if(won)attempted.add(key);return 1
 }
 function clear(){w.clear();if(get().ascensionResult)get().dismissAscensionResult()}
 function nextLife(){
  if(get().realmIndex!==11)return false;clear()
  const k=life();if(!verified.has('upper'+k)){
   const floor=Math.max(101,get().bestTowerWave+1);const won=w.fight(floor,'assisted','real-upper')
   if(won){verified.add('upper'+k);report('upper',{floor,won});save('life-'+k+'-upper')}
   else return false
  }
  if(k>=2)return true
  if((get().daoTiers.cave_world??0)>=3)w.act('choose-earned-proof',s=>s.selectDaoProof('cave_world'))
  assert(w.act('return-to-mortal',s=>s.beginMortalEpoch()),'earned return refused')
  const d=get().pendingDestinyChoices[0];assert(d&&w.act('choose-destiny',s=>s.chooseDestiny(d)))
  w.act('buy-memory',s=>s.buyDaoUpgrade('dao_auto_meridian'));report('second-life',{chosen:d});save('second-arrival');return false
 }
 function gates(){return g.cultivationGoal(get()).gates.filter(x=>x.current<x.required).map(({id,current,required})=>[id,current,required])}
 const targets=[5,15,30,60],earlyAt=targets.map(n=>n*60000)
 const periods=new Set([0,...earlyAt]);for(let t=p.hours*H;t<stop;t+=p.hours*H)periods.add(t)
 const opening=w.snap('new')
 // Native default is ON. A veto on *future* opt-ins is not a refusal of the already active service.
 // Original exploratory cohorts did not pass layerControl; keep that explicit negative control replayable.
 if(sequential){assert(get().towerAuto.enabled,'negative control: expected native default on');decline('new')}
 let asleepChecks=0
 const leaveAt=ms=>{decline('before-return');const before=get().bestTowerWave;if(sequential)assert(!get().towerAuto.enabled);w.leave(ms)
   if(sequential){assert.equal(get().bestTowerWave,before,'sequential.absence-jumped-frontier');asleepChecks++}}

 for(const at of [...periods].sort((a,b)=>a-b)){
  if(clock().world>at){if(earlyAt.includes(at))throw Error('observation crossed by active bout: '+at);continue}
  leaveAt(at-clock().world)
  if(earlyAt.includes(at))early[at/60000]={now:clock().world,...inventory(),ready:g.cultivationGoal(get()).ready,missing:gates(),visible:Object.entries(sought).filter(([n,id])=>!['closed','not-source'].includes(status(get(),+n,id))).map(([n])=>+n)}
  clear()
  if(mode==='cross'&&nextLife())break
  const wallet=inventory(), beforeA=clock().active
  const hunts=pursue(arrival);q.actVisit({limit:30,fights:Math.max(0,p.fights-hunts),consent:false,roomBudget:12*60000})
  if(mode==='cross'&&get().realmIndex===11&&life()===2&&nextLife())break
  for(const ri of [4,6,10,11]){
   if(get().realmIndex===ri-1&&get().realmSubStage>=3&&g.cultivationGoal(get()).ready&&!opportunities[life()+':'+ri])opportunities[life()+':'+ri]=clock().world
  }
  if(Math.floor(at/D)!==lastDay){lastDay=Math.floor(at/D);daily.push({day:lastDay,world:clock().world,active:clock().active,...inventory()})}
  arrival++
 }
 const success=mode==='cross'&&verified.has('upper2')
 if(!success)leaveAt(stop-clock().world)
 watch();abort.abort()
 const terminal=w.snap('end'),tail=inventory(),fought=w.history,payments=w.ledger.filter(e=>e.ok&&e.event.startsWith('confirm:'))
 const gross={},sinks={};for(const e of w.ledger)for(const [k,d] of Object.entries(e.delta)){const obj=d>=0?gross:sinks;obj[k]=(obj[k]??0)+Math.abs(d)}
 const completed=Object.fromEntries([4,6,10,11].map(r=>[r,{reached:witness['1:'+r]?.[0]??null,reachable:witness['1:'+r]?.[0]??opportunities['1:'+r]??null}]))
 const row={mode,arm,seed,pace,policy,opening:opening.sha,terminal:terminal.sha,clock:clock(),initial:w.initial,tail,completed,witness,opportunities,early,daily,
   acquisition:evidence,sourceBattles:picks,firstEpoch:opening.worldMs,upper:[...verified],losses:fought.filter(b=>!b.won).length+ picks.filter(b=>b.kind==='tracker'&&!b.win).length,
   rework:fought.filter(b=>b.tag==='same-floor-retry').length,actions:w.ledger.filter(e=>typeof e.ok==='boolean'&&e.ok).length,
   fights:fought.length+picks.filter(r=>r.kind==='tracker').length,payments:payments.map(e=>[e.event,e.worldMs,e.cost]),gross,sinks,
   blockers:get().realmIndex>=11?[]:gates(),goalCondition:success?'second-upper':mode==='cross'?'two-upper-not-completed':'wall-budget',
   note:'source seen = native map floor open; benefit requires formal use plus same-enemy equipped counterfactual, not merely acquisition'}
 if(sequential){
   const wins=new Set([...fought.filter(x=>x.won).map(x=>x.requested),...picks.filter(x=>x.name==='revisit'&&x.win).map(x=>x.n)])
   const missing=Array.from({length:Math.min(100,tail.floor)},(_,i)=>i+1).filter(n=>!wins.has(n))
   assert.deepEqual(missing,[],'sequential.unsigned-floor')
   row.layerControl='explicit-native-off';row.passiveWindowsChecked=asleepChecks;row.sequentialFloorWins=[...wins].sort((a,b)=>a-b);row.nativeServiceRefusals=resets
 }
 if(mode==='long'&&pursuit&&scenario.lateHunt==='continue')row.lateHunt='real-upper-gate'
 if(seed===17||success)save('terminal')
 writeFileSync(join(out,'row.json.gz'),gzipSync(JSON.stringify(row)))
 return {mode,seed,pace,policy,world:clock().world,life:tail.life,realm:tail.realm,peak:tail.floor,upper:[...verified],acquired:!!evidence[sought[23]]?.acquired,benefit:!!evidence[sought[23]]?.benefit}
}
if(process.argv[1]&&process.argv[1].endsWith('/world.mjs')){const o=JSON.parse(process.argv[2]);mkdirSync(o.out,{recursive:true});console.log(JSON.stringify(await run(o)))}
