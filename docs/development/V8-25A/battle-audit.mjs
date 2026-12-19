// Sample inventory and original outcomes come from the unmodified V24 audit on the combined base.
// Run in a dedicated process. Never change a simulation loss into a paid victory.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdtemp,mkdir} from 'node:fs/promises';
import {join,resolve,relative} from 'node:path';
import {tmpdir} from 'node:os';
import {build} from 'esbuild';
const argv=process.argv.slice(2), arg=k=>argv.includes(k)?argv[argv.indexOf(k)+1]:null;
const input=arg('--originals');if(!input)throw Error('First run the pinned V24 battle-audit --recovery-only on the combined base and pass its --out as --originals.');
const external=arg('--out');
if(external)assert(relative(process.cwd(),resolve(external)).startsWith('..'),'evidence.outside');
const out=external?await mkdir(resolve(external),{recursive:false}).then(()=>resolve(external)):await mkdtemp(join(tmpdir(),'wendao-battle25-'));
console.log(out);
const samples=JSON.parse(await readFile(join(input,'recovery.json')));
assert.equal(samples.reports.length,130,'battle25.preserved-original-losses');
assert.deepEqual(samples.reports.reduce((a,r)=>(a[r.advice?.action.kind??'none']=(a[r.advice?.action.kind??'none']??0)+1,a),{}),{assist:63,guard:2,none:62,wear:3});
const imports={
 'src/store/useGameStore':'useGameStore','src/store/saveSession':'saveSession','src/engine/saveEngine':'createInitialState,serializeSave,encodeSave',
 'src/engine/firstJourney/battleCoach25':'createBattleCoach25','src/engine/firstJourney/diagnosis':'witnessTowerDefeat',
 'src/engine/towerInk':'createArena,stepArena,queueInput,inkResult','src/store/natalCraft':'previewOriginalAction23,commitOriginalAction23',
 'src/utils/random':'seededRandom','src/audio/inkSynth':'inkSynth','src/data/realms':'REALMS'};
const bundles=await build({stdin:{contents:Object.entries(imports).map(([p,v])=>'export {'+v+'} from "./'+p+'";').join('\n'),resolveDir:process.cwd()},
  bundle:true,platform:'node',format:'esm',target:'node24',write:false,define:{'process.env.NODE_ENV':'"production"','import.meta.env.DEV':'false'}});
const data=new Map();globalThis.window={matchMedia:()=>({matches:true})};globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
const e=await import('data:text/javascript;base64,'+Buffer.from(bundles.outputFiles[0].contents).toString('base64'));
const epoch=1790000000000;let now=epoch;Date.now=()=>now;e.inkSynth.enabled=false;e.saveSession.load();
const get=e.useGameStore.getState,bytes=()=>e.serializeSave(get(),now), hash=x=>createHash('sha256').update(x).digest('hex');
function install(s,seed){now=s.lastSavedAt;Math.random=e.seededRandom(seed);assert(get().importSaveBase64(e.encodeSave(JSON.stringify(s))),'native import');}
function play(floor,plan,tape){
 const setup=get().beginInk(plan,floor);assert(setup,'battle25.issue');assert(get().launchInk(setup),'battle25.launch');
 const a=e.createArena(setup);let at=0,taken=0;
 while(a.status==='running'){
  while(at<tape.length&&tape[at].tick===a.tick+1)e.queueInput(a,tape[at++].input);
  const n=a.log.length;e.stepArena(a);
  for(let j=n;j<a.log.length;j++)if(a.log[j].kind==='来')taken+=a.log[j].actual;
 }
 const result=e.inkResult(a);now+=Math.round(a.tick*1000/120);
 const accepted=get().settleInk(setup,result);assert(accepted,'battle25.once');assert(!get().settleInk(setup,result));get().leaveInk(setup);
 const terminal={tick:a.tick,hp:a.player.hp,enemyHp:result.enemyHp,hits:a.player.blows,taken,status:a.status};
 return {terminal,episode:{setup,result,saveEpoch:get().saveEpoch,witness:e.witnessTowerDefeat(get(),get().saveEpoch,setup,result,accepted)}};
}
const planOf=s=>({form:s.form,stance:s.stance,auto:s.auto});
const heal=()=>new Promise(r=>setImmediate(r));
const latency=[],slices=[],cases=[],wins=[],retained=argv.includes('--quick')?samples.reports.filter(r=>r.floor===5&&[17,42,73,449,1213].includes(r.seed)||r.floor===60&&r.seed===17):samples.reports;
const quick=argv.includes('--quick');const additions=[]; // Entire panel fixed before any scored recommendations were inspected.
for(const seed of [1709,2027,2467,3109,5323,6959])for(const floor of [5,20,60]){
 const s=e.createInitialState(epoch,e.seededRandom(seed));s.bestTowerWave=s.towerPeakWave=floor-1;s.spiritStones=seed%3===0?0:60;
 if(floor===20&&seed%3){s.realmIndex=1;s.unlockedSystems=[...e.REALMS[1].unlocksSystems];}
 const control={form:'sword',stance:'A',auto:floor===60&&seed%2===1};
 const taps=control.auto?[]:[{tick:34,input:{type:'guard'}},{tick:67,input:{type:'aim',x:1+(seed%3),y:-1}}];
 additions.push({floor,seed,input:s,episode:{setup:control},inputs:taps,fixture:'controlled-frozen-new-seed',holdout:true});
}
if(argv.includes('--default-latency')){
 const measurements=[];const q95=xs=>xs.toSorted((a,b)=>a-b)[Math.max(0,Math.ceil(.95*xs.length)-1)];
 for(const f of [5,10,20,60])for(const seed of [17,42,73]){
  const spec=JSON.parse(await readFile(join(input,'loss-'+f+'-'+seed+'.json')));install(spec.input,seed);
  const ep=play(f,planOf(spec.episode.setup),spec.inputs).episode;assert(!ep.result.won);
  const saved=bytes(),coach=e.createBattleCoach25(get),durations=[],waits=[];const timer=globalThis.setTimeout;let mark=performance.now();
  // Observe the production scheduler without replacing it with a fast, promise-only yield.
  // This process is isolated. Measurements include OS pre-emption and GC; they are not CPU or frame guarantees.
  globalThis.setTimeout=(fn,delay,...rest)=>{
   if(delay!==0)return timer(fn,delay,...rest);
   const start=performance.now();durations.push(start-mark);
   return timer((...args)=>{mark=performance.now();waits.push(mark-start);fn(...args);},delay,...rest);
  };
  const start=performance.now();let r;
  try{r=await coach.inspect(ep);}finally{globalThis.setTimeout=timer;}
  assert(r.ok);durations.push(performance.now()-mark);
  measurements.push({f,seed,elapsedMs:performance.now()-start,slicesMs:durations,waitsMs:waits,scheduled:r.work.yields,
    ticks:r.work.ticks});assert.equal(waits.length,r.work.yields);assert.equal(saved,bytes());coach.close();
 }
 const all=measurements.flatMap(r=>r.slicesMs),elapsed=measurements.map(r=>r.elapsedMs);
 const result={profiles:measurements.length,slices:all.length,p95:q95(all),max:Math.max(...all),
  elapsedP95:q95(elapsed),elapsedMax:Math.max(...elapsed),measurements};
 await writeFile(join(out,'default-latency.json'),JSON.stringify(result));console.log(JSON.stringify({...result,measurements:undefined}));process.exit(0);
}
if(argv.includes('--timing-sweep')){
 const trials=[];
 // Fixed set of taps around first charge, the second warning and late/ineffective actions.
 // This is a controlled teaching experiment, NOT an extra held-out population of independent players.
 const ticks=[336,348,356,365,380,400,420,450,470,490,512,521,530,542,546,558,575,590,620,650,670,689,699,710,715,750];
 for(const seed of [17,42,73,449]){const specimen=JSON.parse(await readFile(join(input,'loss-5-'+seed+'.json')));
  for(const type of ['art','q'])for(const tick of ticks){
   install(specimen.input,seed);const tape=[...specimen.inputs,{tick,input:{type}}].sort((a,b)=>a.tick-b.tick);
   const live=play(5,planOf(specimen.episode.setup),tape);
   trials.push({seed,type,tick,inputs:live.episode.result.tape,terminal:live.terminal,spent:live.episode.result.casts,
     interrupted:live.episode.result.interrupts,maxHp:live.episode.setup.enemy.hp,near:live.terminal.status==='lose'&&live.terminal.enemyHp<=live.episode.setup.enemy.hp*.20});
  }
 }
 const near=trials.filter(x=>x.near), early=trials.find(x=>x.type==='art'&&x.seed===17&&x.spent===1&&x.terminal.status==='lose'),
 good=trials.filter(x=>x.seed===17&&x.type==='art'&&[512,521,530].includes(x.tick));
 assert(near.length&&good.length===3&&good.every(x=>x.terminal.status==='win'),'battle25.intentional-timings');
 const custom={trials,near:near.length,severe:trials.filter(x=>x.terminal.status==='lose'&&x.terminal.enemyHp>=x.maxHp*.80).length,
    chosenEarly:early??null,threeCued:good,late:trials.find(x=>x.seed===17&&x.type==='art'&&x.tick===546)};
 await writeFile(join(out,'timing-sweep.json'),JSON.stringify(custom));console.log(JSON.stringify({realAttempts:trials.length,near:near.length,early:early?.tick??null,late:custom.late?.terminal,good:good.map(x=>x.terminal)}));process.exit(0);
}
if(argv.includes('--edges-only')){
 const evidence={};const funded=e.createInitialState(epoch,e.seededRandom(829));
 Object.assign(funded,{realmIndex:2,bestTowerWave:29,towerPeakWave:29,spiritStones:100,unlockedSystems:[...e.REALMS[2].unlocksSystems]});
 install(funded,829);const pc=play(30,{form:'sword',stance:'A',auto:true},[]),pcCoach=e.createBattleCoach25(get);
 assert(!pc.episode.result.won);
 const priced=await pcCoach.inspect(pc.episode,{preference:'assist',yieldTurn:heal});assert(priced.ok);
 const upgrade=priced.rows.find(row=>row.change.kind==='enhance');assert(upgrade&&upgrade.claim==='win');
 const q=e.previewOriginalAction23({type:'growth',action:{kind:'enhance',objectId:upgrade.change.id}});
 assert(q.ok);const cash=get().spiritStones;assert(e.commitOriginalAction23(q.ticket,{deliberate:true}).ok);
 const paid=cash-get().spiritStones;assert.equal(paid,upgrade.change.cost.stones);
 const live=play(30,planOf(pc.episode.setup),[]);sameFrame(live.terminal,upgrade.samples[0].terminal);
 evidence.funded={input:funded,setup:pc.episode.setup,loss:pc.terminal,quote:upgrade.change,actual:live.terminal,paid};pcCoach.close();
 const hard=e.createInitialState(epoch,e.seededRandom(997));
 Object.assign(hard,{realmIndex:10,bestTowerWave:99,towerPeakWave:99,unlockedSystems:[...e.REALMS[10].unlocksSystems],
  unlockedTalents:['body_root','body_indestructible','body_recover'],activeSchoolId:'jingang',schoolRank:5});
 const route=Array.from({length:120},(_,i)=>({tick:1+120*i,input:{type:'point',x:8.8*Math.cos(i*.4),y:5.1*Math.sin(i*.4)}}));
 install(hard,997);const tp=play(100,{form:'sword',stance:'A',auto:false},route);assert.equal(tp.episode.result.reason,'timeout');assert.equal(tp.terminal.tick,14400);
 const before=bytes(),coach=e.createBattleCoach25(get),signal=new AbortController(),c0=performance.now();
 const cancelled=await coach.inspect(tp.episode,{signal:signal.signal,yieldTurn:async()=>{signal.abort();await heal();}});
 assert.deepEqual(cancelled,{ok:false,reason:'cancelled'});const cancelledMs=performance.now()-c0;
 const rejected=await coach.inspect(tp.episode,{tickBudget:360,yieldTurn:heal});assert.deepEqual(rejected,{ok:false,reason:'budget'});
 if(global.gc)global.gc();const heap0=process.memoryUsage().heapUsed,begin=performance.now();let high=heap0,maxSlice=0,slice=begin;
 const measured=await coach.inspect(tp.episode,{yieldTurn:async()=>{high=Math.max(high,process.memoryUsage().heapUsed);maxSlice=Math.max(maxSlice,performance.now()-slice);await heal();slice=performance.now();}});
 const elapsed=performance.now()-begin;assert(measured.ok);assert.equal(bytes(),before);measured.practice?.close();coach.close();
 if(global.gc)global.gc();
 evidence.fullLimit={input:hard,tape:route,loss:tp.terminal,inspection:{primary:measured.primary?.change??null,claim:measured.primary?.claim??null,work:measured.work},
  elapsedMs:elapsed,peakDeltaSampledHeap:high-heap0,afterCloseHeapDelta:process.memoryUsage().heapUsed-heap0,explicitGc:!!global.gc,
  maxObservedSliceMs:Math.max(maxSlice,performance.now()-slice),cancelledMs,cancelled,budget:rejected};
 await writeFile(join(out,'edges.json'),JSON.stringify(evidence));console.log(JSON.stringify({paid:evidence.funded.paid,
  timeout:evidence.fullLimit.inspection,elapsedMs:elapsed,cancelledMs,peakDelta:high-heap0,afterClose:evidence.fullLimit.afterCloseHeapDelta}));process.exit(0);
}
const retainedFiles=[];for(const r of retained)retainedFiles.push(JSON.parse(await readFile(join(input,'loss-'+r.floor+'-'+r.seed+'.json'))));
function sameFrame(actual,expected){
 for(const k of ['tick','hp','enemyHp','hits','taken','status'])assert.equal(actual[k],expected[k],'battle25.native-full-replay.'+k);
}
function motionSummary(v){return {shift:v.shift,verified:v.observedInput,terminal:v.terminal,segment:v.segment};}
for(const spec of [...retainedFiles,...(quick?additions.slice(0,2):additions)]){
 const fresh=!spec.post;install(spec.input,spec.seed);const p=planOf(spec.episode.setup);
 const played=play(spec.floor,p,spec.inputs),ep=played.episode;
 if(ep.result.won){assert(fresh,'battle25.retained-loss-not-replaced');wins.push({floor:spec.floor,seed:spec.seed,terminal:played.terminal});continue;}
 if(!fresh){assert.deepEqual(ep.result,spec.episode.result,'battle25.unchanged-original-tape');assert.deepEqual(ep.setup.enemy,spec.episode.setup.enemy);}
 const post=bytes(), coach=e.createBattleCoach25(get);
 let span=process.memoryUsage().heapUsed,high=span,calls=0,mark=performance.now(),maxSliceMs=0;
 const preference=p.auto||argv.includes('--assist-paired')?'assist':'manual';
 const t=performance.now();const r=await coach.inspect(ep,{preference,yieldTurn:async()=>{
    maxSliceMs=Math.max(maxSliceMs,performance.now()-mark);high=Math.max(high,process.memoryUsage().heapUsed);calls++;await heal();mark=performance.now();}});
 assert(r.ok,r.reason);maxSliceMs=Math.max(maxSliceMs,performance.now()-mark);latency.push(performance.now()-t);slices.push(maxSliceMs);
 assert.equal(bytes(),post,'battle25.inspection-no-writes');
 const proof=r.primary,change=proof?.change;
 const obj={floor:spec.floor,seed:spec.seed,phase:fresh?'new-holdout':spec.holdout?'old-holdout':'old-development',
   fixture:spec.fixture,requestedPreference:preference,originalPreference:p.auto?'assisted':'manual',serializedBefore:hash(JSON.stringify(spec.input)),serializedLoss:hash(post),
   enemy:ep.setup.enemy,loadoutKey:ep.setup.fingerprint,nearLoss:ep.result.enemyHp<=ep.setup.enemy.hp*.20,severe:ep.result.enemyHp>=ep.setup.enemy.hp*.8,
   controlledOpening:spec.inputs,old:spec.advice?.action??null,recorded:played.terminal,control:r.control,
   primary:change??null,claim:proof?.claim??null,rows:r.rows.map(x=>({...x,samples:x.samples.map(motionSummary)})),blocked:r.blocked,work:r.work,
   computeMs:latency.at(-1),maxSliceMs,heapIncreaseAtYields:high-span,yields:calls,unusedKinds:r.limitations.untriedBodies,practice:null,live:null};
 if(r.practice){
   const clip=r.practice;
   const before=clip.view();assert.equal(before.status,'playing');
   const end=()=>{let v;do{v=clip.step(240);}while(v.status==='playing');assert.equal(v.status,'complete');return v;};
   const idle=end(),restarted=clip.replay();assert.deepEqual(restarted,before,'battle25.rewind-real-prefix');
   if(change&&'cue' in change){
     clip.step(change.tick-before.observed.tick-1);assert(clip.input(change.input));const tapped=end();
     if(r.source.currentKey===r.source.originalKey)assert.deepEqual(tapped.observed,proof.samples.find(x=>x.shift===0).segment,'battle25.real-short-input');
     obj.practice={start:before.observed.tick,cue:r.clipCue,end:r.practice.view().end,unchanged:idle.observed,tapped:tapped.observed,inputs:tapped.inputs};
     // Deliberately respond after the warned hit: it cannot erase the already recorded contact.
     clip.replay();const beforeLate=clip.step(change.cue.end-before.observed.tick);
     if(beforeLate.status==='playing'){
       assert(clip.input(change.input));const late=end();
       obj.practice.late={atImpact:beforeLate.observed,terminal:late.observed,inputs:late.inputs};
     }
   }else obj.practice={start:before.observed.tick,cue:r.clipCue,unchanged:idle.observed,inputs:[]};
   clip.close();assert.equal(clip.view().status,'closed');assert.equal(bytes(),post,'battle25.no-practice-world-effects');
 }
 if(change){
   const tape=[...spec.inputs];let plan=p;
   if('cue' in change)tape.push({tick:change.tick,input:change.input});
   if(change.kind==='assist'){plan={...p,auto:true};tape.length=0;}
   if(change.kind==='wear'||change.kind==='enhance'){
     const action=change.kind==='wear'?{type:'life',action:{kind:'equip',id:change.id}}:{type:'growth',action:{kind:'enhance',objectId:change.id}};
     const q=e.previewOriginalAction23(action);assert(q.ok,'battle25.current-store-quote');const before=get();
     assert(e.commitOriginalAction23(q.ticket,{deliberate:true}).ok,'battle25.explicit-purchase');
     assert.equal(before.spiritStones-get().spiritStones,change.cost.stones);assert.equal(before.relicEssence-get().relicEssence,change.cost.essence);
   }
   const live=play(spec.floor,plan,tape.sort((x,y)=>x.tick-y.tick));sameFrame(live.terminal,proof.samples.find(x=>x.shift===0).terminal);obj.live=live.terminal;
 }
 if(!p.auto&&(spec.seed===17||spec.seed===1709)){
   install(JSON.parse(post),spec.seed);
   // An imported world creates a NEW session; earn a new native loss before checking explicit assist.
   const again=play(spec.floor,p,spec.inputs);
   if(!again.episode.result.won){const assisted=await coach.inspect(again.episode,{preference:'assist',yieldTurn:heal});
     assert(assisted.ok);obj.explicitAssist=assisted.rows.find(x=>x.change.kind==='assist')?.samples[0].terminal??null;}
 }
 coach.close();cases.push(obj);
}
const per=(list,key)=>list.reduce((a,e)=>(a[key(e)]=(a[key(e)]??0)+1,a),{});
const pct=(xs,p)=>xs.toSorted((a,b)=>a-b)[Math.max(0,Math.ceil(p*xs.length)-1)];
const layers=[5,10,20,60].map(floor=>{const available=cases.filter(c=>c.floor===floor);return {floor,
 old:per(available.filter(x=>x.phase!=='new-holdout'),r=>r.old?.kind??'none'),retainedNew:per(available.filter(x=>x.phase!=='new-holdout'),r=>r.primary?.kind??'none'),additionalNew:per(available.filter(x=>x.phase==='new-holdout'),r=>r.primary?.kind??'none'),new:per(available,r=>r.primary?.kind??'none'),
 claims:per(available,r=>r.claim??'none')};});
const summary={schema:1,base:'2aa5b7a2642f356beebad39e4a5ac1768a948130',policy:argv.includes('--assist-paired')?'explicit-assist':'as-recorded',quick,retained:retainedFiles.length,
 additionalLosses:cases.filter(c=>c.phase==='new-holdout').length,newOpeningWins:wins,observed:cases.length,
 primary:per(cases,r=>r.primary?.kind??'none'),claims:per(cases,r=>r.claim??'none'),layers,
 originalPreference:per(cases,r=>r.originalPreference),nearLoss:cases.filter(r=>r.nearLoss).length,severe:cases.filter(r=>r.severe).length,
 nativeRetries:cases.filter(r=>r.live).length,explicitAssist:cases.filter(r=>r.explicitAssist).length,
 budgets:{maxTicks:Math.max(...cases.map(c=>c.work.ticks)),maxRecordsOneReplay:Math.max(...cases.map(c=>c.work.peakLog)),
  yieldsMax:Math.max(...cases.map(c=>c.work.yields)),heapIncreaseAtSampledYieldsBytesMax:Math.max(...cases.map(c=>c.heapIncreaseAtYields)),
  elapsedMs:{p50:pct(latency,.5),p95:pct(latency,.95),max:Math.max(...latency)},sliceMs:{p50:pct(slices,.5),max:Math.max(...slices)}}};
await writeFile(join(out,'cases.json'),JSON.stringify(cases));await writeFile(join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');
console.log(JSON.stringify(summary));if(!quick)assert.equal(cases.filter(c=>c.phase!=='new-holdout').length,130);
