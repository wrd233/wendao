/** Rebuild all seven+ specimens on one named, paid bamboo. No private/player save, no I/O by default.
 * Open realm, rite preparation and a deterministic redemption drop are labelled fixture inputs. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import { engine } from '../../V8-22B/combat/api.mjs';
const E=await engine(`
 export * from './src/store/natalCraft'
 export * from './src/engine/equipmentJourney/lifetime/appearance25'
 export * from './src/engine/equipmentJourney/lifetime/fightFeed25'
 export * from './src/engine/equipmentJourney/lifetime/playback25'
 export * from './src/engine/equipmentJourney/lifetime/opponent25'
 export * from './src/engine/equipmentJourney/lifetime/trial'
 export {createNineStormRun,prepareWorld} from './docs/development/V8-22B/identity/rites'
 export {useGameStore as store} from './src/store/useGameStore'
 export {canReincarnate,resetMortalLife} from './src/engine/prestigeEngine'
 export {grantTreasure} from './src/engine/gachaEngine'`);
const out=process.argv[2];
if(out){assert(isAbsolute(out),'pass an absolute, external evidence directory');await mkdir(out,{recursive:true})}
const write=async(name,value)=>{if(out)await writeFile(join(out,name+'.json'),JSON.stringify(value,null,2)+'\n')};
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const clock=1797631200000, wood='relic_wooden_sword', plan={form:'sword',stance:'A',auto:true};
const get=E.store.getState, raw=()=>E.serializeSave(get(),clock), snap=()=>E.parseSave(raw(),clock);
const mount=s=>{E.store.setState({...s,saveEpoch:get().saveEpoch+1,soundEnabled:false,saveStatus:'ready',saveNow:()=>{}})};
const assertOK=(v,ctx='')=>{assert(v.ok,ctx+': '+JSON.stringify(v));return v};
const txs=[], frames=[], samples=[];
function tx(action){
 const before=raw(), q=assertOK(E.previewOriginalAction23(action),'quote '+JSON.stringify(action));
 assert.equal(raw(),before,'quote mutated saved state');assert.equal(E.readOriginalDebit24(q.ticket),null);
 const r=assertOK(E.commitOriginalAction23(q.ticket,{deliberate:true}));
 const debit=E.readOriginalDebit24(q.ticket);assert(debit,'settled debit');
 assert(E.commitOriginalAction23(q.ticket,{deliberate:true}).duplicate);
 assert.deepEqual(E.readOriginalDebit24(q.ticket),debit);
 txs.push({action,debit,before:hash(before),after:hash(raw())});
 return r.receipt;
}
const saveClock=Date.now, saveRandom=Math.random;Date.now=()=>clock;Math.random=E.seededRandom(17);
try{
 const fresh=E.createInitialState(clock,E.seededRandom(17));
 // Controlled access/funds, but no original, use, contract, rite rights or battle result injected.
 const opening={...fresh,realmIndex:2,unlockedSystems:[...new Set([...fresh.unlockedSystems,'combat'])],
  spiritStones:1800,relicEssence:60,herbs:{...fresh.herbs,green_spirit_grass:8}};
 mount(opening);
 const id=tx({type:'growth',action:{kind:'smith',species:wood,method:'plain',keep:'all'}}).target;
 assert(id&&!id.startsWith('old:'));
 const life=(kind,extra={})=>tx({type:'life',action:{kind,id,...extra}});
 const observe=async(label)=>{const before=raw(),facts=E.readOriginalAppearance25(get(),id);
   assert.equal(facts?.id,id);assert.equal(raw(),before);let reload=E.parseSave(before,clock);assert(reload);
   assert.deepEqual(E.readOriginalAppearance25(reload,id),facts,label+' V21 restart');
   const signed={label,object:id,life:get().reincarnationCount+1,form:facts.form,phase:facts.phase,
     source:facts.journey.source,uses:facts.used,enhancement:facts.growth.enhancement,pact:facts.contract.current,
     rights:facts.journey.rights,activeSources:facts.active?.sources??[],file:label+'.json',sha:hash(facts)};
   samples.push(signed);await write(label,{facts,v21:JSON.parse(before)});return facts};
 const acquired=await observe('01-acquired');assert.equal(acquired.used,0);assert(acquired.journey.source.startsWith('smith:plain:'));
 tx({type:'growth',action:{kind:'enhance',objectId:id}});
 const trained=await observe('02-enhanced');assert.equal(trained.growth.enhancement,1);
 life('equip');const first=get().beginInk(plan,1);assert(first&&get().launchInk(first));const firstResult=E.runInkDuel(first);
 assert(firstResult.lastHit);assert(get().settleInk(first,firstResult));
 assert(E.readOriginalAppearance25(get(),id).used>0);
 life('bind');const bound=await observe('03-contracted');assert(bound.contract.current);assert.equal(bound.journey.rites.length,0);
 life('carry');
 // Prior retained on named 'carry', resolving ambiguity with the same-species original. Between rites
 // the old official fixture supplies cultivation prerequisites; it never sets an outcome or creates an opportunity.
 const run=E.createNineStormRun(snap(),undefined,id);mount(run.game);
 const subject=E.readOriginalAppearance25(get(),id);assert.equal(subject?.journey.rites.length,9,'same named physical sword kept over rebirths');
 assert(subject.journey.rites.every(r=>r.choice==='open'));assert(subject.journey.source===acquired.journey.source);
 assert.equal(subject.growth.enhancement,trained.growth.enhancement);
 const ids=subject.journey.rites.map(r=>r.id),retained=snap();
 // The gate for the remaining demonstrations is controlled, not naturally farmed.
 mount({...retained,unlockedSystems:[...new Set([...retained.unlockedSystems,'combat'])],bestTowerWave:59,
  spiritStones:200000,relicEssence:200,herbs:{...retained.herbs,green_spirit_grass:5},pendingDestinyChoices:[],
  tribulationResult:null,refiningResult:null,ascensionResult:null});
 if(!E.readOriginalAppearance25(get(),id).worn)life('equip');
 if(!E.readOriginalAppearance25(get(),id).contract.current)life('renew');
 const native={payload:'native',trigger:'return',aim:'origin',branches:0,tether:false,hold:0}, storm={...native,payload:'thunder'};
 tx({type:'forge',id,shape:native});const zero=await observe('04-nine-witnesses-zero-taken');
 assert.equal(zero.journey.rights.issued,9);assert.equal(zero.journey.rights.taken,0);assert.deepEqual(zero.active.sources,[]);
 // Non-natural, same physical original and genuine choices. No hidden lightning is installed on selection.
 const noThunder=snap(), selected=[5,0,7,1,2,3,4,6,8];
 for(const i of selected.slice(0,3))life('take',{rite:ids[i]});
 const beforeInstall=E.readOriginalAppearance25(get(),id);assert.deepEqual(beforeInstall.active.sources,[]);
 tx({type:'forge',id,shape:storm,sourceIds:selected.slice(0,3).map(i=>ids[i])});
 const three=await observe('05-three-taken-fitted');assert.equal(three.journey.rights.taken,3);assert.equal(three.active.sources.length,3);
 for(const i of selected.slice(3))life('take',{rite:ids[i]});
 assert.equal(E.readOriginalAppearance25(get(),id).active.sources.length,3);
 tx({type:'forge',id,shape:storm,sourceIds:ids});const nine=await observe('06-nine-taken-fitted');
 assert.equal(nine.active.sources.length,9);const nineWorld=snap();
 // Only the cross-life branch is brought to rebirth eligibility; never buff the battle comparison.
 mount({...nineWorld,realmIndex:6});
 // Named carry, authoritative transitions. The fixed candidate restores the projection: not a guaranteed natural drop.
 if(!get().inheritedRelicIds.includes(wood)||get().relicLifetime.carry?.[wood]!==id)life('carry');
 assert(E.canReincarnate(get()));const reborn=E.resetMortalLife(snap(),E.createInitialState(clock,E.seededRandom(87)),null,0);
 mount(reborn);const projection=await observe('07-carried-projection');assert.equal(projection.phase,'projection');assert.equal(projection.active,null);
 const granted=E.grantTreasure(snap(),{kind:'relic',itemId:wood,rarity:'rare'});
 assert(granted.result.brokePhantom);mount({...snap(),...granted.nextState});
 const regained=await observe('08-redeemed-body');assert.equal(regained.phase,'body');assert.equal(regained.journey.rights.taken,9);
 assert.equal(regained.journey.source,acquired.journey.source);
 // Honest same-opponent trial data/negative controls and one real, paid rematch.
 mount(noThunder);const req={type:'forge',id,shape:{...native,branches:1,route:'fold'}},q=assertOK(E.previewOriginalAction23(req));
 assert.equal(E.readOriginalDebit24(q.ticket),null);const probe={floor:59,plan,recordEvents25:true,tape:[{tick:1,input:{type:'aim',x:1,y:0}}]};
 const inputBytes=raw(), trial=assertOK(E.beginOriginalTrial23(probe,q.ticket));
 assert.equal(raw(),inputBytes);const pre=E.prepareOriginalRematch24(trial.trial,'after');
 assert.deepEqual(pre,{ok:false,reason:'not-confirmed'});
 const charged=assertOK(E.commitOriginalAction23(q.ticket,{deliberate:true}));assert(!charged.duplicate);
 const debit=E.readOriginalDebit24(q.ticket);
 assert(debit.changes.some(d=>d.resource==='herb:green_spirit_grass'&&d.change===-1));
 const committed=snap();
 for(const side of ['before','after']){
   const f=trial[side],b=E.readOriginalBout25(f);assert(b);assert.deepEqual(f.result,E.runInkDuel(trial.opening[side],probe.tape));
   assert.equal(b.terminal.tick,f.result.ticks);assert.equal(b.floor,probe.floor);
   assert.equal(b.order.filter(e=>e.track==='impact').length,f.hits.length);
   assert.equal(b.order.filter(e=>e.track==='relic').length,f.relicEvents.length);
   assert.deepEqual(b.impacts,f.hits);assert.deepEqual(b.traces,f.relicEvents);assert(b.participants.some(p=>p.id===id));
   const keys=[...new Map(b.traces.filter(e=>e.phase==='launch'&&e.objectId===id).map(e=>[[e.lane,e.root].join('/'),{objectId:id,lane:e.lane,root:e.root}])).values()];
   const moves=keys.map(k=>assertOK(E.readOriginalMove25(b,k)));assert(moves.length>0&&moves.every(m=>m.finished));
   const byCarrier=moves.reduce((n,m)=>n+m.contribution.hpDamage,0);
   const direct=b.traces.filter(t=>t.phase==='hit'&&t.objectId===id).reduce((n,t)=>n+t.amount,0);
   assert(Math.abs(byCarrier-direct)<.00001);assert(moves.some(m=>m.contribution.hits));
   assert.deepEqual(E.readOriginalMove25(b,{...keys[0],objectId:'old:'+wood}),{ok:false,reason:'unobserved-carrier'});
   const clip=moves.find(m=>m.contribution.hits)||moves[0], missed=moves.find(m=>m.strands.some(x=>x.misses.length))??null;
   const realCast=E.readNativeCast25(b,0);assert(realCast&&realCast.originalId===null);
   const playback=E.openOriginalPlayback25(trial,side), release=clip.events.find(e=>e.phase==='launch').tick;
   const playhead=[0,release,Math.min(release+1,playback.endTick),playback.endTick].map(t=>playback.frameAt(t));
   assert(playhead.at(-1).terminalMatches);assert.deepEqual(playback.frameAt(0),playhead[0]);
   assert.deepEqual(playback.frameAt(release),playhead[1]);
   await write('fight-'+side,{playhead,context:trial.encounter,resolvedOpening:trial.opening[side],actual:f.result,facts:f.facts,timeline:b,
     selectedClip:clip,missedClip:missed,nativeCue:realCast});
   frames.push({side,events:b.order.length,ticks:b.terminal.tick,floor:b.floor,cues:b.casts.length,impacts:b.impacts.length,
     traces:b.traces.length,decisions:b.decisions.length,moves:moves.length,closed:moves.every(m=>m.finished),hits:f.facts.hits,
     misses:b.traces.filter(e=>e.phase==='miss').length,carrierHp:Math.round(byCarrier*10000)/10000,
     result:f.result.reason,resultsDigest:hash(f.result),traceDigest:hash(b.traces)});
 }
 const handle=assertOK(E.prepareOriginalRematch24(trial.trial,'after'));assert.equal(handle.setup.floor,probe.floor);
 const beforeLive=E.readOriginalAppearance25(get(),id).used;assert(handle.launch());const live=E.runInkDuel(handle.setup,probe.tape);
 const accepted=assertOK(handle.settle(live));assert.deepEqual(accepted.attestation25,{floor:probe.floor,side:'after',ticks:live.ticks,comparison:'matched',sameTapeAndResult:true});
 const a1=accepted.readAcceptedTurn25();assert(a1);assert.deepEqual(a1.actual,live);assert.deepEqual(a1.view.impacts,trial.after.hits);
 const savedAfterLive=raw();a1.view.impacts[0].actual=-1;assert.deepEqual(accepted.readAcceptedTurn25().view.impacts,trial.after.hits);
 assert.equal(raw(),savedAfterLive,'view wrote game data');assert.deepEqual(handle.settle(live),{ok:false,reason:'closed'});
 assert.equal(E.readOriginalAppearance25(get(),id).used,beforeLive+1);
 const usesAfterFirst=E.readOriginalAppearance25(get(),id).used;
 // An accepted real fight that goes off the trial script MUST NOT inherit the rehearsed tape.
 const altQuote=assertOK(E.previewOriginalAction23({type:'growth',action:{kind:'enhance',objectId:id}}));
 const altTrial=assertOK(E.beginOriginalTrial23(probe,altQuote.ticket)),altHandle=assertOK(E.prepareOriginalRematch24(altTrial.trial,'before'));
 assert(altHandle.launch());
 const changedTape=[{tick:1,input:{type:'mode',mode:'manual'}},{tick:2,input:{type:'move',x:0,y:1}},{tick:180,input:{type:'q'}}];
 const altResult=E.runInkDuel(altHandle.setup,changedTape);const alternate=assertOK(altHandle.settle(altResult));
 assert.equal(alternate.comparison,'different-input');assert.equal(alternate.attestation25.sameTapeAndResult,false);
 const genuine=alternate.readAcceptedTurn25();assert(genuine&&genuine.source==='accepted-turn-replay');
 assert.deepEqual(genuine.view.inputs,changedTape);assert.deepEqual(genuine.actual,altResult);
 assert.notDeepEqual(genuine.view.impacts,altTrial.before.hits);
 assert.equal(E.readOriginalDebit24(altQuote.ticket),null); // A real 'before' replay never commits growth.
 await write('live-different-input',{probe,forecast:altTrial.before.result,sealed:altHandle.setup,receipt:alternate.attestation25,
   source:genuine.source,actual:genuine.actual,timeline:genuine.view});
 // Same state and an unavailable candidate are both unsuitable. Explicit selected floor is NEVER changed.
 const locked=E.measureShowcaseOpponent25(noThunder,nineWorld,probe.floor,{floor:150,plan},id);assert.equal(locked.offer,null);assert.equal(locked.selectedFloor,probe.floor);
 const same=E.measureShowcaseOpponent25(noThunder,noThunder,probe.floor,{floor:1,plan},id);assert.equal(same.offer,null);
 const candidate=E.measureShowcaseOpponent25(noThunder,committed,probe.floor,{floor:58,plan},id);assert.equal(candidate.selectedFloor,probe.floor);
 await write('transactions',txs);await write('rites',run.actions);await write('rematch',{probe,firstResult: {reason:firstResult.reason,ticks:firstResult.ticks},debit,accepted,usesBefore:beforeLive,usesAfter:usesAfterFirst,locked,same,candidate,sourceCountBeforeInstall:0,afterAcquiringRemainingSixNotInstalled:3});
 const summary={base:'2aa5b7a2642f356beebad39e4a5ac1768a948130',clock,origin:'paid plain smith; controlled budget/realm; nine official rites and a designated restoration drop; not elapsed natural progression',
 id,samples,frames,transactions:txs.length,rematch:accepted,advisory:{selected:probe.floor,inspected:58,recommended:candidate.offer!==null},
 offScript:{actualTicks:altResult.ticks,forecastTicks:altTrial.before.result.ticks,comparison:alternate.comparison,verifiedRealInput:true},
 counterexamples:['species used as if it were a UID => null','wrong twin on a genuine move => unobserved-carrier','unpaid rematch => not-confirmed','duplicate settlement => closed','closed or identical alternative => no offer']};
 await write('manifest',summary);
 console.log(JSON.stringify({id,frames,samples:samples.map(s=>[s.label,s.life,s.uses,s.rights.issued,s.rights.taken,s.activeSources.length]),advisory:summary.advisory,attestation:accepted,transactions:txs.length}));
}finally{Date.now=saveClock;Math.random=saveRandom}
