// Fresh, anonymous games only. No profile, browser or actual local/cloud storage is opened.
// argv[2] may be an absolute OUTSIDE-the-repository directory for complete reproducible receipts.
import {createServer} from 'vite'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve,isAbsolute,relative} from 'node:path'
const negative=process.argv.includes('--negative'), out=process.argv.slice(2).find(x=>x!=='--negative'), sha=s=>createHash('sha256').update(typeof s==='string'?s:JSON.stringify(s)).digest('hex')
if(out && (!isAbsolute(out)||!relative(process.cwd(),out).startsWith('..')))throw Error('external output directory only')
if(typeof window!=='undefined'||typeof localStorage!=='undefined')throw Error('isolated Node context required')
const save=async(name,data)=>{if(out){await mkdir(out,{recursive:true});await writeFile(resolve(out,name+'.json'),JSON.stringify(data,null,2)+'\n')}}
const v=await createServer({server:{middlewareMode:true,hmr:false},optimizeDeps:{noDiscovery:true,include:[]},logLevel:'error'})
try{
 const mod=p=>v.ssrLoadModule('/'+p),{createInitialState,serializeSave,parseSave,decodeSave,encodeSave,SAVE_KEY}=await mod('src/engine/saveEngine.ts'),
 {useGameStore:g}=await mod('src/store/useGameStore.ts'),{runInkDuel}=await mod('src/engine/towerInk/index.ts'),
 {createNineStormRun,makeRiteFixture,wood}=await mod('docs/development/V8-22B/identity/rites.ts'),
 {readOriginalJourney24:read}=await mod('src/engine/natalCraft/lifetime/journey.ts'),
 {readLifetime}=await mod('src/engine/natalCraft/lifetime/core.ts'),api=await mod('src/store/natalCraft/index.ts'),
 {actLives,readLives}=await mod('src/engine/chronicle/lives.ts'), {REALMS}=await mod('src/data/realms.ts'),
 {seededRandom}=await mod('src/utils/random.ts'),{towerFrontierLoot,towerHallTarget,towerRelicFloor,excludedTowerRelics}=await mod('src/engine/battleRewards/tower.ts'),
 {readGameBackup}=await mod('src/engine/historicalSave.ts'),{createSaveSession,saveSession}=await mod('src/store/saveSession.ts'),
 {JOURNAL_LIMIT24}=await mod('src/engine/natalCraft/lifetime/journal.ts'),{swordCombat}=await mod('src/engine/swordDaoEngine.ts'),{phantomStage}=await mod('src/engine/phantomEngine.ts'),
 {grantTreasure}=await mod('src/engine/gachaEngine.ts')
 const now=1798471800000; Date.now=()=>now; Math.random=seededRandom(42424)
 const bytes=s=>serializeSave(s,now),snap=s=>{const x=parseSave(bytes(s),now);assert(x,'native V21 reload');return x}
 const stable=s=>JSON.parse(bytes(s)),yes={deliberate:true},old='old:'+wood
 const summary={}
 // The native test fixture adjusts gates and funding, not any witness, roll or result.
 const n=createNineStormRun(),base=snap(n.game),ids=read(base,old).rites.map(r=>r.id)
 assert.equal(ids.length,9);assert.equal(new Set(ids).size,9)
 const all=[];let rejected=0,retransmitted=0;const cost={stones:2,essence:1}
 for(let mask=0;mask<512;mask++){
   // One quoted Store facade session per game; in-memory transaction only.
   let s
   const writer=resolve=>{const patch=resolve(s);if(!patch)return false;s={...s,...patch};return true}
   s={...base,saveEpoch:mask+1,saveStatus:'ready',chronicleAction:writer}
   const gate=api.createOriginalApi23(()=>s,()=>false)
   for(let k=0;k<9;k++){
     const i=(k*5+mask)%9,action={type:'life',action:{kind:mask&(1<<i)?'take':'decline',id:old,rite:ids[i]}}
     const offer=gate.previewOriginalAction23(action);assert(offer.ok)
     assert.deepEqual(gate.commitOriginalAction23(offer.ticket),{ok:false,reason:'not-confirmed'})
     const paid=gate.commitOriginalAction23(offer.ticket,yes);assert(paid.ok&&!paid.duplicate)
     const wallet=[s.spiritStones,s.relicEssence,s.relicLifetime.rev]
     assert.deepEqual(gate.commitOriginalAction23(offer.ticket,yes),{ok:true,duplicate:true});retransmitted++
     assert.deepEqual(gate.previewOriginalAction23(action),{ok:false,reason:'closed-choice'});rejected++
     assert.deepEqual([s.spiritStones,s.relicEssence,s.relicLifetime.rev],wallet)
   }
   const confirmed=decodeSave(encodeSave(bytes(s)))
   const facts=read(confirmed,old),picked=facts.rites.filter(r=>r.choice==='taken').map(r=>r.id)
   assert.deepEqual(picked,ids.filter((_,i)=>mask&(1<<i)))
   assert.deepEqual([base.spiritStones-s.spiritStones,base.relicEssence-s.relicEssence],[2*picked.length,picked.length])
   all.push({mask,chosen:picked.length,taken:ids.map(id=>+picked.includes(id)).join(''),stones:2*picked.length,essence:picked.length})
   if([0,73,511].includes(mask))await save('rites-'+mask,{mask,after:stable(s),journey:facts})
 }
 const roles=[]
 for(const kind of ['breakthrough','refinery','ascension'])for(const win of [true,false]){
   const run=makeRiteFixture(wood,kind,{fail:!win,withReload:true}),start=run.started,mid=JSON.parse(run.midway.v21)
   const key={breakthrough:'tribulation',refinery:'refiningTrial',ascension:'ascensionTrial'}[kind]
   const w=start[key].companion23,end=snap(run.game)
   const after=read(end,old)?.rites??[];assert.equal(after.length,+win)
   assert.deepEqual(mid[key].companion23,w)
   assert.deepEqual(read(snap(snap(end)),old)?.rites??[],after)
   roles.push({kind,passed:win,receipt:w.id,participating:w.objects,bolts:run.rows.length,scars:after.length})
 }
 summary.witness={count:ids.length,eligibleWorlds:new Set(read(base,old).rites.map(r=>r.life)).size,choices:all.length,retransmitted,rejected,cost,roles,matrixDigest:sha(all)}
 await save('choices',all);await save('native-rite-starts',n.actions)
 // The following are real Store transactions on isolated storage. Late realm, reserve,
 // frontier and an eligible life are declared fixture inputs, NEVER natural progression.
 const map=new Map();let failRead=false,failWrite=false
 const storage={getItem:k=>{if(failRead)throw new Error('test unreadable');return map.get(k)??null},
   setItem:(k,value)=>{if(failWrite&&k===SAVE_KEY)throw new Error('test full disk');map.set(k,value)}}
 globalThis.window={localStorage:storage};globalThis.localStorage=storage
 const state=g.getState
 function mount(s){const raw=bytes(s);map.set(SAVE_KEY,raw);const loaded=saveSession.load();assert.equal(loaded.saveStatus,'ready')
   g.setState({...loaded.state,soundEnabled:false,saveStatus:'ready',saveEpoch:state().saveEpoch+1})}
 const steps=[];const checkpoint=async(name)=>save(name,stable(state()))
 function click(request){
   const raw=map.get(SAVE_KEY),q=api.previewOriginalAction23(request);assert(q.ok,'offer '+JSON.stringify([request,q]))
   assert.equal(map.get(SAVE_KEY),raw,'preview did not write')
   const z=api.commitOriginalAction23(q.ticket,yes);assert(z.ok&&!z.duplicate,'commit '+JSON.stringify([request,z]))
   const after=map.get(SAVE_KEY);assert(after!==raw);assert(api.commitOriginalAction23(q.ticket,yes).duplicate);assert.equal(map.get(SAVE_KEY),after)
   steps.push({request,receipt:z.receipt,delta:[state().spiritStones-JSON.parse(raw).spiritStones,state().relicEssence-JSON.parse(raw).relicEssence],
     beforeSha:sha(raw),afterSha:sha(after)})
   return z
 }
 const life=(kind,id,extra={})=>click({type:'life',action:{kind,id,...extra}})
 const use=(kind,objectId)=>click({type:'growth',action:{kind,objectId}})
 const plan={form:'sword',stance:'A',auto:true},fights=[]
 function bout(floor){
   const t=state().beginInk(plan,floor);assert(t,'admit F'+floor);assert(state().launchInk(t),'launch')
   const result=runInkDuel(t);assert(result.won,'fixture lost F'+floor+' ticks='+result.ticks)
   assert(state().settleInk(t,result),'live settlement');assert(!state().settleInk(t,result),'consumed ticket')
   fights.push({floor,seed:t.seed??null,form:plan,opening:t.fingerprint,result:{won:result.won,ticks:result.ticks,lastHit:result.lastHit},savedSha:sha(map.get(SAVE_KEY))})
 }
 const blank=createInitialState(now,seededRandom(42))
 const realm=8
 const late={...blank,realmIndex:realm,unlockedSystems:[...new Set([...REALMS[realm].unlocksSystems,'combat'])],bestTowerWave:22,towerPeakWave:22,
   spiritStones:22000,relicEssence:120,qi:REALMS[realm].qiCap,spirit:20000}
 // Select the earliest eligible positive lot deterministically. No re-roll after the sword is transferred.
 let hall
 for(let i=0;i<100&&!hall;i++){late.reincarnationCount=i;hall=towerHallTarget(late,23)}
 assert(hall);const due=towerRelicFloor(hall);assert(due>23)
 mount(late);await checkpoint('hall-00-late-fixture')
 bout(23);const awarded=snap(state()),body=readLifetime(awarded).items.find(x=>x.species===hall&&x.owner==='self');assert(body)
 assert(body.source.startsWith('tower:23:'));assert(state().clearedSpecialFloors.includes(23))
 assert.deepEqual(read(state(),body.id).events.map(x=>x.kind),['acquire'])
 assert.equal(read(state(),old).events.find(x=>x.kind==='win')?.evidence,'tower:23')
 await checkpoint('hall-01-earned');const candidate=readLives(state()).candidates[0]
 assert(candidate&&state().chronicleAction(s=>actLives(s,{type:'admit',id:candidate.id})))
 const beforeLoan=snap(state())
 life('lend',body.id,{to:candidate.id});assert.equal(read(state(),body.id).owner,'self');assert.equal(read(state(),body.id).holder,'pupil:'+candidate.id)
 assert(!excludedTowerRelics(state()).has(hall),'proof must not be explained by current inventory or pupil gift')
 await checkpoint('hall-02-not-held')
 for(let i=24;i<due;i++)bout(i)
 const beforeDue=snap(state()),currentHeld=excludedTowerRelics(beforeDue)
 assert(!currentHeld.has(hall))
 const requireNoRegrant = proposal=>{if(proposal.items.includes(hall))throw Error('hall-duplicate-original-floor')}
 requireNoRegrant(towerFrontierLoot(beforeDue,due,currentHeld))
 // Fault injection only into the counterfactual predictor: knock out the paid-hall mark.
 // Never feed the altered state into the Store or receive this extra copy.
 const damagedSource={...beforeDue,clearedSpecialFloors:beforeDue.clearedSpecialFloors.filter(f=>f!==23)}
 const broken=towerFrontierLoot(damagedSource,due,currentHeld)
 assert.throws(()=>requireNoRegrant(broken),/hall-duplicate-original-floor/)
 if(negative)requireNoRegrant(broken)
 const bankBefore=state().relicEssence
 bout(due);const originals=readLifetime(state()).items.filter(o=>o.species===hall)
 assert.deepEqual(originals.map(o=>[o.id,o.owner,o.holder]),[[body.id,'self','pupil:'+candidate.id]])
 const dueEssence=state().relicEssence-bankBefore;await checkpoint('hall-03-original-floor')
 life('return',body.id);const afterReturn=read(state(),body.id);assert.equal(afterReturn.holder,'self')
 life('gift',body.id,{to:candidate.id});const gifted=read(state(),body.id)
 assert.equal(gifted.signedGift.recipient,candidate.id);assert.equal(gifted.signedGift.receipt,candidate.id+':'+hall)
 assert(!api.previewOriginalAction23({type:'life',action:{kind:'return',id:body.id}}).ok)
 const bytesOnGift=map.get(SAVE_KEY),code=encodeSave(bytesOnGift);assert.deepEqual(read(decodeSave(code),body.id),gifted)
 await checkpoint('hall-04-gift-after-return')
 const replay=()=>bout(23);replay();assert.equal(readLifetime(state()).items.filter(x=>x.species===hall).length,1)
 // Second branch: give away the same real hall award immediately, then win its original floor.
 mount(beforeLoan);life('gift',body.id,{to:candidate.id})
 for(let f=24;f<=due;f++)bout(f)
 assert.equal(read(state(),body.id).owner,'pupil:'+candidate.id);assert.equal(readLifetime(state()).items.filter(x=>x.species===hall).length,1)
 summary.hall={fixture:{realm,life:late.reincarnationCount+1,frontierBefore:22,seed:42},lot:hall,object:body.id,source:body.source,due,
   lentAtDueHeld:false,paidOriginalsAtDue:1,unearnedExtraBodies:0,originalFloorEssence:dueEssence,correctIfMarkerMissing:'would otherwise offer the same species',gifted}
 await save('hall-encounters',fights)
 // A signed crossing, no inference from elapsed years. A paid smith-made twin can accompany
 // the new owner into the next life; the gift never reverts to whoever sees the pupil.
 mount(beforeLoan);const pupil=candidate.id
 const twins=[0,1].map(()=>click({type:'growth',action:{kind:'smith',species:wood,method:'plain',keep:'all'}}).receipt.target)
 const three=[old,...twins],beforeStars=three.map(id=>readLifetime(state()).items.find(x=>x.id===id).stars)
 assert.equal(new Set(three).size,3)
 use('star',twins[1]);assert.deepEqual(three.map(id=>readLifetime(state()).items.find(x=>x.id===id).stars),beforeStars.map((v,i)=>v+Number(i===2)))
 life('bind',old)
 const beforeForge=read(state(),old),shape={trigger:'ward',aim:'threat',route:'sealed',payload:'native',hold:0,branches:1,tether:false}
 click({type:'forge',id:old,shape});const afterForge=read(state(),old)
 assert.equal(afterForge.events.length,beforeForge.events.length+1);assert.equal(afterForge.events.at(-1).kind,'forge')
 assert.deepEqual(api.previewOriginalAction23({type:'forge',id:old,shape}),{ok:false,reason:'unchanged'})
 life('gift',old,{to:pupil});life('carry',twins[1])
 await checkpoint('three-01-owned-trained-gifted')
 assert(state().performReincarnation());assert(state().pendingDestinyChoices.length>0)
 state().chooseDestiny(state().pendingDestinyChoices[0]);const echo=readLives(state()).echoes.find(e=>e.student.id===pupil&&!e.dead)
 assert(echo);const beforeMeeting=read(state(),old)
 assert(!beforeMeeting.events.some(e=>e.kind==='reunion'))
 assert(state().chronicleAction(s=>actLives(s,{type:'visit',id:echo.id})))
 assert(!state().chronicleAction(s=>actLives(s,{type:'visit',id:echo.id})))
 const met=read(state(),old);assert.equal(met.events.at(-1).kind,'reunion');assert.equal(met.holder,'pupil:'+pupil)
 assert.equal(read(state(),twins[1]).phase,'projection');assert.equal(read(state(),twins[0]).phase,'absent')
 assert(!api.previewOriginalAction23({type:'life',action:{kind:'equip',id:old}}).ok)
 summary.bodies={three,trained:twins[1],gifted:old,unselected:read(state(),twins[0]).phase,carried:read(state(),twins[1]).phase,met,journalLimit:JOURNAL_LIMIT24}
 await checkpoint('three-02-archive-meeting')
 // The same recipe can make a new body, not teleport the gift away from its new owner
 // and not borrow the other twin's carried shape or stars.
 const newBody=click({type:'growth',action:{kind:'smith',species:wood,method:'plain',keep:'all'}}).receipt.target
 const reacquired=read(state(),newBody);assert(!three.includes(newBody));assert.equal(reacquired.uses,0);assert.equal(reacquired.rites.length,0)
 assert.deepEqual(reacquired.events.map(x=>x.kind),['acquire']);assert.equal(read(state(),old).holder,'pupil:'+pupil)
 assert.equal(read(state(),twins[1]).phase,'projection');summary.bodies.reacquired=reacquired
 await checkpoint('three-03-distinct-reacquisition')
 const priorToGrant=snap(state()),ref=twins[1]
 assert.equal(readLifetime(priorToGrant).slots.weapon,ref)
 assert.equal(phantomStage(priorToGrant,wood),1,'the worn projection cannot use the new sibling’s true body')
 assert.equal(phantomStage(priorToGrant,wood,newBody),4)
 const origin={source:'tower',sourceId:'5',eventKey:'scope-proof:pay-once'},item={kind:'relic',itemId:wood,rarity:'rare'}
 const payOnce=s=>grantTreasure(s,item,origin),received=payOnce(priorToGrant)
 assert(received.result.brokePhantom)
 // Anonymous (non-rewarding) reader call cannot change the actual Store.
 assert.equal(read(state(),ref).phase,'projection')
 // This checks the write-transaction boundary; obtaining an origin is NOT entitlement.
 const rawOnProjection=map.get(SAVE_KEY);failWrite=true
 assert(!state().chronicleAction(s=>payOnce(s).nextState));assert.equal(map.get(SAVE_KEY),rawOnProjection)
 assert.equal(read(state(),ref).phase,'projection');failWrite=false;mount(priorToGrant)
 assert(state().chronicleAction(s=>payOnce(s).nextState))
 assert.equal(read(state(),ref).phase,'body');assert.equal(read(state(),newBody).phase,'body');assert.equal(phantomStage(state(),wood),4)
 assert.equal(read(state(),old).owner,'pupil:'+pupil)
 const afterOne=snap(state()),repeat=payOnce(afterOne);assert.deepEqual(repeat.nextState,{});assert.equal(repeat.result.brokePhantom,false)
 const receipt={uid:ref,coexisting:newBody,source:origin,entitlement:received.result,extraStones:afterOne.spiritStones-priorToGrant.spiritStones,
   essence:afterOne.relicEssence-priorToGrant.relicEssence,journal:read(state(),ref).events,
   grantAgain:repeat,projectedStageBefore:phantomStage(priorToGrant,wood),realSiblingStageBefore:phantomStage(priorToGrant,wood,newBody),afterStage:phantomStage(afterOne,wood)}
 summary.namedRedemption=receipt;await save('named-redemption',{before:stable(priorToGrant),after:stable(afterOne),receipt})
 // Native nine-hand-guard sword art was a species cache. Exercise an ENTIRE
 // second live rite with two named bodies and a legal in-progress reload; try
 // both the new named switch and the old ambiguous species during the defence.
 mount({...beforeLoan,daoTiers:{...beforeLoan.daoTiers,gear_soul:6},everDaoTiers:{...beforeLoan.everDaoTiers,gear_soul:6}})
 const other=click({type:'growth',action:{kind:'smith',species:wood,method:'plain',keep:'all'}}).receipt.target
 life('bind',old);click({type:'growth',action:{kind:'inscribe',objectId:old,tier:'silver',payment:'stones'}})
 assert.equal(state().refiningTrial.original23,old)
 const hand=[]
 for(let i=0;i<9;i++){
   const tr=state().refiningTrial;assert(tr&&tr.strike===i)
   if(i===2){
     const rejected=api.previewOriginalAction23({type:'life',action:{kind:'equip',id:other}})
     assert.deepEqual(rejected,{ok:false,reason:'pending-choice'})
     assert.equal(state().equipRelicSlot('weapon',wood),false,'old unaddressed twin change must fail')
     const before=readLifetime(state()).slots.weapon
     mount(snap(state()));assert.equal(state().refiningTrial.original23,old);assert.equal(readLifetime(state()).slots.weapon,before)
   }
   state().tick(Math.max(0,state().refiningTrial.strikeTimeLeft-.12));state().defendRefinement('spirit')
   assert.equal(state().refiningTrial.guard,'spirit')
   hand.push({strike:i,original:state().refiningTrial.original23,guard:state().refiningTrial.guard})
   state().tick(state().refiningTrial.strikeTimeLeft+.000001)
 }
 assert(!state().refiningTrial);assert(state().refiningResult?.inscription);state().dismissRefinementResult()
 const observed=read(state(),old);assert(observed.guardedNine);assert(!read(state(),other).guardedNine)
 const withoutNine=s=>swordCombat({...s,swordTrials:{...s.swordTrials,nineThunderRelics:[]}}).poiseRate
 const originalRate=swordCombat(state()).poiseRate,baseRate=withoutNine(state());assert(originalRate>baseRate)
 life('equip',other);bout(23);life('switch',other)
 assert(!state().swordTrials.nineThunderRelics.includes(wood));assert.equal(swordCombat(state()).poiseRate,withoutNine(state()))
 const siblingRate=swordCombat(state()).poiseRate
 const oldBytes=stable(state());for(const o of oldBytes.relicLifetime.items)delete o.guardedNine
 oldBytes.swordTrials.nineThunderRelics=[wood]
 const ambiguous=parseSave(JSON.stringify(oldBytes),now);assert(ambiguous)
 assert(ambiguous.relicLifetime.unassignedNine.includes(wood));assert(!ambiguous.swordTrials.nineThunderRelics.includes(wood))
 assert(!read(ambiguous,old).guardedNine&&!read(ambiguous,other).guardedNine)
 life('equip',old);life('switch',old)
 assert(state().swordTrials.nineThunderRelics.includes(wood));assert.equal(swordCombat(state()).poiseRate,originalRate)
 summary.handGuard={official:hand,attemptedMidRiteTwin:'pending-choice',oldSpeciesChange:false,exact:old,other,originalPoise:originalRate,negativeWithoutMark:baseRate,
   siblingPoise:siblingRate,restoredPoise:swordCombat(state()).poiseRate,oldAmbiguousPreserved:ambiguous.relicLifetime.unassignedNine}
 await checkpoint('hand-guard-confirmed');await save('hand-guard-old-ambiguous',{input:oldBytes,loaded:stable(ambiguous)})
 // Faults on the real writer: failed purchase cannot modify the player's book or spend
 // anything; expired epoch cannot mint new histories; bad structure has no fallback grant.
 mount(beforeLoan);const raw=map.get(SAVE_KEY),q=api.previewOriginalAction23({type:'life',action:{kind:'lend',id:body.id,to:pupil}})
 assert(q.ok);failWrite=true
 assert.deepEqual(api.commitOriginalAction23(q.ticket,yes),{ok:false,reason:'write-not-committed'});assert.equal(map.get(SAVE_KEY),raw)
 assert.equal(read(state(),body.id).holder,'self');failWrite=false
 const fault=createSaveSession();failRead=true;assert.equal(fault.load().saveStatus,'unavailable');assert.equal(fault.write(raw),'unavailable');failRead=false
 const malformed=JSON.parse(raw),z=malformed.relicLifetime.items.find(x=>x.id===body.id)
 z.journal=[[ 'win',late.reincarnationCount+15,0,'tower:23' ]]
 const bad=JSON.stringify(malformed);assert.equal(parseSave(bad,now),null)
 map.set(SAVE_KEY,bad);assert.equal(fault.load().saveStatus,'invalid');assert.equal(fault.write(raw),'invalid');assert.equal(map.get(SAVE_KEY),bad)
 assert.equal(fault.write(raw,true),'ready');assert.equal(map.get(SAVE_KEY+':damaged'),bad)
 const backup=readGameBackup(JSON.stringify({...blank,schemaVersion:20}),now);assert(backup)
 assert.equal(backup.state.schemaVersion,21);assert.equal(read(backup.state,old).events.length,0)
 const older=JSON.parse(raw);for(const o of older.relicLifetime.items)delete o.journal
 assert(parseSave(JSON.stringify(older),now));assert.deepEqual(read(parseSave(JSON.stringify(older),now),body.id).events,[])
 summary.save={readFailure:'unavailable',writeFailure:'write-not-committed',walletAndBytesRetained:true,corrupt:'invalid',explicitDamagedBackupSha:sha(bad),v20MigratesTo:21,optionalOldV21:true,localCloudCodecRoundTrip:true,liveCloudService:false}
 await save('transactions',steps);await save('summary',summary);console.log(JSON.stringify(summary,null,2))
} finally {delete globalThis.window;delete globalThis.localStorage;await v.close()}
