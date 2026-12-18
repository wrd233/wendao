// Regular mode never writes expected values. Optional ABSOLUTE external directory receives raw repro data.
import {createServer} from 'vite'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve,relative,isAbsolute} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const opt=process.argv[2],target=opt&&resolve(opt)
if(target&&(!isAbsolute(opt)||!relative(process.cwd(),target).startsWith('..')))throw Error('Use an absolute external output directory.')
if(typeof window!=='undefined'||typeof localStorage!=='undefined')throw Error('ephemeral Node without real browser storage only')
const v=await createServer({server:{middlewareMode:true,hmr:false},optimizeDeps:{noDiscovery:true,include:[]},logLevel:'error'})
try{
 const mod=p=>v.ssrLoadModule('/'+p),{createInitialState,serializeSave,parseSave,decodeSave,encodeSave}=await mod('src/engine/saveEngine.ts'),
 {useGameStore:g}=await mod('src/store/useGameStore.ts'),{runInkDuel}=await mod('src/engine/towerInk/index.ts'),
 {runBladeSetback}=await mod('docs/development/V8-22B/equipment/old-journey.ts'),
 {createNineStormRun,performRite,prepareWorld,wood,woodObject,makeRiteFixture,chooseNine,choose}=await mod('docs/development/V8-22B/identity/rites.ts'),
 {previewChange,openV21Laboratory}=await mod('src/engine/natalCraft/identity/index.ts'),
 {readLifetime}=await mod('src/engine/natalCraft/lifetime/core.ts'),{applyLifetime}=await mod('src/engine/natalCraft/lifetime/actions.ts'),
 {actLives,readLives}=await mod('src/engine/chronicle/lives.ts'),{canReincarnate}=await mod('src/engine/prestigeEngine.ts'),
 {grantTreasure}=await mod('src/engine/gachaEngine.ts'),api=await mod('src/store/natalCraft/index.ts')
 const stable=1798471800000,old='old:'+wood,plan={form:'sword',stance:'A',auto:true}
 const snap=s=>{const raw=serializeSave(s,stable),copy=parseSave(raw,stable);assert(copy,'snapshot valid');return copy}
 const steps=[],snapshots={},timeline=[],matrix=[],sha=o=>createHash('sha256').update(JSON.stringify(o)).digest('hex')
 const retain=(id,s)=>{snapshots[id]=JSON.parse(serializeSave(s,stable))}
 // Public game actions start from the actual untouched new-game default. No currency, unlock, stat, floor or inventory edits.
 const mount=s=>g.setState({...s,soundEnabled:false,saveStatus:'ready',saveEpoch:(g.getState().saveEpoch??0)+1,saveNow:()=>{}})
 const game=()=>g.getState(),lookup=(s,id)=>readLifetime(s).items.find(o=>o.id===id)
 const click=(request,dupe=true)=>{
  const a=api.previewOriginalAction23(request);assert(a.ok,'offer '+JSON.stringify(request)+' '+JSON.stringify(a))
  const z=api.commitOriginalAction23(a.ticket,{deliberate:true});assert(z.ok,'write '+JSON.stringify(z))
  if(dupe){const before=sha(snap(game()).relicLifetime),q=api.commitOriginalAction23(a.ticket,{deliberate:true});assert(q.ok&&q.duplicate);assert.equal(sha(snap(game()).relicLifetime),before)}
  timeline.push({request,receipt:z.receipt,slots:game().relicLifetime?.slots,contract:game().relicLifetime?.contract,stones:game().spiritStones,essence:game().relicEssence})
  return z
 }
 mount(createInitialState(stable));retain('00-fresh',game())
 for(let floor=1;floor<=5;floor++){
   const s=game().beginInk(plan,floor);assert(s&&game().launchInk(s));const r=runInkDuel(s);assert(game().settleInk(s,r)&&r.won);
   const fitted=lookup(game(),old);assert.equal(fitted.used,floor);steps.push({floor,ticks:r.ticks,won:r.won,tape:r.tape,slot:readLifetime(game()).slots.weapon,
    owned:[...game().ownedRelics],use:fitted.used,source:readLifetime(game()).items.map(i=>[i.id,i.source])})
 }
 retain('01-real-floor-five',game())
 const cleaver=readLifetime(game()).items.find(o=>o.species==='relic_iron_cleaver').id
 let q=api.previewOriginalAction23({type:'life',action:{kind:'equip',id:cleaver}});assert(q.ok,JSON.stringify(q));assert(api.cancelOriginalAction23(q.ticket));assert.equal(readLifetime(game()).slots.weapon,old)
 click({type:'life',action:{kind:'equip',id:cleaver}})
 // Same genuine new-game branch. Progress exactly one offered floor at a time, no injection, until an actual defeat.
 const setback=runBladeSetback(snap(game()));assert(!setback.defeat.bout.won&&setback.defeat.bout.verified&&setback.retry.bout.verified)
 mount(setback.retry.after);assert.equal(readLifetime(game()).slots.weapon,old);retain('02-after-loss-return-retry',game())
 click({type:'life',action:{kind:'rename',id:old,name:'归篁'}})
 if(target){await mkdir(target,{recursive:true});await writeFile(resolve(target,'02b-natural-titled.json'),serializeSave(game(),stable))}
 // The declared late-gate fixture raises bestTowerWave to meet the realm gates. A request to re-challenge
 // the former frontier is no longer its frontier: release just this stale request, never add a win or payout.
 const confirmed=snap(game())
 const nine=createNineStormRun({...confirmed,towerInk:{...confirmed.towerInk,requested:null,trusted:null}});const base=snap(nine.game),o=lookup(base,old);assert.equal(o.scars.length,9);assert.equal(o.name,'归篁')
 assert(o.scars.every(s=>s.choice==='open'&&s.kind==='breakthrough'));assert.equal(new Set(o.scars.map(x=>x.id)).size,9)
 const ids=o.scars.map(x=>x.id);retain('03-nine-unspent',base)
 let duplicates=0
 for(let mask=0;mask<512;mask++){
  let s=base;const order=[0,1,2,3,4,5,6,7,8].sort((a,b)=>((a*5+mask)%9)-((b*5+mask)%9))
  for(const i of order){
   const action={id:old,rite:ids[i],kind:(mask&(1<<i))?'take':'decline'}
   const x=applyLifetime(s,action);assert(x.ok);s={...s,...x.patch}
   const y=applyLifetime(s,action);assert(!y.ok&&y.reason==='closed-choice');duplicates++
  }
  const taken=lookup(s,old).scars.filter(c=>c.choice==='taken').map(c=>c.id)
  assert.deepEqual(taken,ids.filter((_,i)=>mask&(1<<i)));assert.equal(base.relicEssence-s.relicEssence,taken.length)
  assert.equal(base.spiritStones-s.spiritStones,2*taken.length)
  assert.deepEqual(lookup(s,old),lookup(decodeSave(encodeSave(serializeSave(s,stable))),old))
  matrix.push({mask,taken:ids.map(id=>Number(taken.includes(id))).join(''),count:taken.length,stones:2*taken.length,essence:taken.length})
 }
 // A tenth real event is neither an automatic option nor a permanent nine-slot cap.
 const tenth=performRite(prepareWorld(base,'breakthrough',3),nine.ledger,woodObject,wood,'formal-tenth',{kind:'breakthrough',guard:'manual',withReload:true})
 assert.equal(lookup(tenth.game,old).scars.length,10);assert.equal(lookup(tenth.game,old).scars[9].choice,'open')
 const boundaries=[]
 for(const kind of ['breakthrough','refinery','ascension'])for(const pass of [true,false]){
  const r=makeRiteFixture(wood,kind,{fail:!pass,withReload:true})
  const item=r.game.relicLifetime?.items.find(z=>z.id===old)
  assert.equal(item?.scars.length??0,Number(pass),kind+' result witness')
  boundaries.push({kind,pass,oldId:old,scars:item?.scars??[],retention:item?.phase??'not-present',manual:r.rows,receipt:r.ledger.completed.at(-1),
    started:JSON.parse(serializeSave(r.started,stable)),mid:JSON.parse(r.midway.v21),after:JSON.parse(serializeSave(r.game,stable))})
 }
 mount({...base,tribulationResult:null,realmCelebration:null,
  /* declared LATE material budget: names, UID, scars, contracts, crop RNG, level/slots are preserved */spiritStones:6800,relicEssence:80,herbs:{...base.herbs,green_spirit_grass:50}})
 // Explicit request: nine scars do not require consuming all nine. Same account/pupil/mechanic.
 click({type:'life',action:{kind:'defer',id:old,rite:ids[0]}})
 click({type:'life',action:{kind:'take',id:old,rite:ids[0]}})
 if(game().realmIndex<2)throw Error('should be eligible at end-of-rite checkpoint')
 if(readLifetime(game()).contract!==old)click({type:'life',action:{kind:'bind',id:old}})
 if(game().inheritedRelicIds.includes(wood))click({type:'life',action:{kind:'uncarry',id:old}})
 let twin
 for(let attempt=0;attempt<12&&!twin;attempt++){
  const r=click({type:'growth',action:{kind:'smith',species:wood,method:'directed',target:'twin',keep:'special'}})
  if(r.receipt?.trait==='twin')twin=r.receipt.target
 }
 assert(twin&&twin!==old)
 const third=click({type:'growth',action:{kind:'smith',species:wood,method:'plain',keep:'all'}}).receipt.target
 click({type:'life',action:{kind:'rename',id:twin,name:'双节'}})
 click({type:'growth',action:{kind:'star',objectId:twin}})
 click({type:'life',action:{kind:'equip',id:twin}});assert.equal(readLifetime(game()).contract,old);assert.equal(game().natalWeaponId,null)
 click({type:'life',action:{kind:'equip',id:old}});assert.equal(game().natalWeaponId,wood)
 assert.equal(lookup(game(),twin).scars.length,0);assert.equal(lookup(game(),old).stars,base.relicLifetime.items.find(o=>o.id===old).stars)
 retain('04-three-independent-bodies',game())
 const pupil=readLives(game()).candidates.find(p=>p.persona==='qingxuan')?.id??readLives(game()).students.find(p=>!p.gift)?.id
 assert(pupil);if(!readLives(game()).students.some(p=>p.id===pupil))assert(game().chronicleAction(s=>actLives(s,{type:'admit',id:pupil})))
 assert(game().chronicleAction(s=>actLives(s,{type:'teach',id:pupil,item:'tech_qingyun_sword'})))
 click({type:'life',action:{kind:'gift',id:old,to:pupil}});retain('05-identifiable-gift',game())
 const originalReceipt=game().lives.students.find(p=>p.id===pupil).gift
 assert.equal(originalReceipt.originalId,old);assert.equal(lookup(game(),old).holder,'pupil:'+pupil);assert.equal(readLifetime(game()).contract,null)
 click({type:'life',action:{kind:'carry',id:twin}});const past=snap(game())
 // Prepared official eligibility checkpoint: advance only realm fields required for a later rebirth; never alter an original or a pupil.
 mount({...past,realmIndex:6,tribulationResult:null,realmCelebration:null});assert(canReincarnate(game()));retain('05b-pre-cross-eligible',game())
 assert(game().performReincarnation(),'public Store departure');const next=snap(game());retain('06-crossed-pupil-and-projection',next)
 assert.equal(lookup(next,twin).phase,'projection');assert.equal(lookup(next,third).phase,'absent')
 assert(next.pendingDestinyChoices.length>0);game().chooseDestiny(next.pendingDestinyChoices[0]);const afterDestiny=snap(game());assert.equal(afterDestiny.pendingDestinyChoices.length,0)
 const echo=readLives(afterDestiny).echoes.find(e=>e.student.id===pupil);assert(echo)
 const seen=snap({...afterDestiny,...actLives(afterDestiny,{type:'visit',id:echo.id})});assert(seen.lives.visits[echo.id])
 const award=grantTreasure(seen,{kind:'relic',itemId:wood,rarity:'rare'},{source:'tower',sourceId:'5',eventKey:'carry-redemption:'+seen.reincarnationCount})
 const restored=snap({...seen,...award.nextState});retain('07-reunion-and-redemption',restored)
 assert.equal(lookup(restored,twin).phase,'body');assert.equal(lookup(restored,old).holder,'pupil:'+pupil)
 assert.equal(lookup(restored,old).scars.length,9);assert.equal(lookup(restored,twin).scars.length,0)
 const learned=actLives(restored,{type:'learn',id:echo.id});assert(learned);const afterLearn=snap({...restored,...learned})
 assert(afterLearn.techniqueMasteryExp.tech_qingyun_sword>=(restored.techniqueMasteryExp.tech_qingyun_sword??0))
 const fork={...base,tribulationResult:null,realmCelebration:null};const a=applyLifetime(fork,{kind:'take',id:old,rite:ids[0]});assert(a.ok)
 const u=applyLifetime({...fork,...a.patch},{kind:'undo',id:old,rite:ids[0]});assert(u.ok);assert.equal(u.patch.spiritStones,fork.spiritStones)
 const side=chooseNine(nine.ledger,1);assert(!previewChange(side,side.header.hero,'revert',{kind:'undo',object:woodObject,rite:nine.ids[0]}).allowed)
 const lv=makeRiteFixture(wood,'refinery',{policy:'life-vow'}).ledger,ack=choose(lv,'comparison-take',{kind:'take',object:woodObject,rite:'attempt-1'}),undo=choose(ack,'comparison-undo',{kind:'undo',object:woodObject,rite:'attempt-1'});assert.deepEqual(lv.budget,undo.budget);
 const lapse=choose(lv,'comparison-next-life',{kind:'life',carry:[woodObject]});assert.equal(lapse.evidence[0].choice,'lapsed');
 const deferred=choose(choose(nine.ledger,'comparison-later',{kind:'defer',object:woodObject,rite:nine.ids[0]}),'comparison-cross',{kind:'life',carry:[woodObject]});assert.equal(deferred.evidence[0].choice,'later');
 const policy={archive:{keptDelay:deferred.evidence[0].choice,name:openV21Laboratory(base,'p1','p','archive').header.policy,undo:false},lifeVow:{name:lv.header.policy,undoBudgetRestored:true,nextLifeUntaken:lapse.evidence[0].choice},
 default:{accepted:true,reversibleBeforeNextVow:true,carriedDelaysPersist:true,otherObjectsRetainHistoricalDecisionNotAuthority:true}}
 const summary={natural:{floorFive:steps.at(-1).floor,capturedUid:old,timeSteps:steps.map(s=>s.ticks),defeat:setback.defeat.bout.floor,retryWon:setback.retry.bout.won,
   naturalUntil:'first loss → return and replay; no inventory, combat or gate overrides'},nine:{worlds:new Set(o.scars.map(x=>x.life)).size,sourceIds:ids,
   nativeMirrorWins:nine.actions.filter(x=>x.proof.mirror).length,authenticBolts:nine.actions.filter(x=>x.kind==='breakthrough').reduce((n,x)=>n+x.proof.inputs.length,0),
   choices:512,duplicateRefusals:duplicates,sha256:sha(matrix),tenth:10},riteKinds:boundaries.map(b=>[b.kind,b.pass,b.scars.length]),
   three:{old,twin,third,oldScars:lookup(restored,old).scars.length,twinScars:lookup(restored,twin).scars.length,twinAfterStars:lookup(restored,twin).stars,pupil,originalReceipt,visited:echo.id},
   policies:policy,scope:'isolated native Store and engine. Only browser evidence is in the separate Chromium pack. Late gates/resources explicitly prepared.'}
 if(target){await mkdir(target,{recursive:true});for(const [f,d] of Object.entries({'summary.json':summary,'fresh-native-f1-f5.json':steps,'native-loss-and-return.json':setback,'nine-official-starts.json':nine.actions,'512-choices.json':matrix,'rite-positive-negative.json':boundaries,'confirmed-transactions.json':timeline,...Object.fromEntries(Object.entries(snapshots).map(([k,v])=>[k+'.json',v]))}))await writeFile(resolve(target,f),JSON.stringify(d,null,2)+'\n')}
 console.log(JSON.stringify(summary,null,2))
}finally{await v.close()}
