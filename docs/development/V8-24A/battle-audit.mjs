// All scored outcomes are issued, launched and accepted by the real Store. Detached controlled
// checkpoints are labelled. The controller never sets a battle result, pays its own prizes, or
// modifies costs. --negative must fail. --base PATH runs the same ecology controls against the pin.
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';import {join,resolve,relative} from 'node:path';
import {createHash} from 'node:crypto';import {spawnSync} from 'node:child_process';import {build} from 'esbuild';
const ap=process.argv.slice(2), val=k=>ap.includes(k)?ap[ap.indexOf(k)+1]:null;
const prev=val('--base'),src=resolve(prev??'.'), out=val('--out')?resolve(val('--out')):await mkdtemp(join(tmpdir(),'wendao-battle24-'));
if(val('--out')) await mkdir(out,{recursive:false});assert(relative(src,out).startsWith('..'),'evidence lives outside checkout');
console.log('Battle evidence: '+out);
if(prev)assert.equal(spawnSync('git',['rev-parse','HEAD'],{cwd:src,encoding:'utf8'}).stdout.trim(),'4ca73f8ef74a70dbdc642601342ebc9c16c48a4a');
const save=(n,x)=>writeFile(join(out,n+'.json'),JSON.stringify(x)+'\n',{flag:'wx'}),hash=x=>createHash('sha256').update(x).digest('hex');
const imports={'src/store/useGameStore':'useGameStore','src/store/saveSession':'saveSession',
 'src/engine/saveEngine':'createInitialState,parseSave,serializeSave,encodeSave','src/utils/random':'seededRandom','src/audio/inkSynth':'inkSynth',
 'src/engine/towerInk':'createArena,queueInput,stepArena,inkResult,runInkDuel','src/engine/towerFusion':'makeHordeSetup',
 'src/engine/journeyGuidance/recovery':'proveTowerRecovery','src/engine/firstJourney/diagnosis':'witnessTowerDefeat',
 'src/engine/natalCraft/lifetime/core':'readLifetime','src/engine/natalCraft/lifetime/actions':'applyLifetime',
 'src/engine/natalCraft/growth':'applyGrowth','src/store/natalCraft':'previewOriginalAction23,commitOriginalAction23',
 'src/engine/equipmentCollection':'collectRelics','src/engine/lootReceipt':'readTowerSettlement','src/data/herbs':'HERB_MAP',
 'src/data/relicsAndTechniques':'RELIC_MAP','src/data/realms':'REALMS',
 ...(!prev?{'src/engine/battleRewards/pursuit24':'readBattlePursuit'}:{})};
const bundled=await build({stdin:{contents:Object.entries(imports).map(([p,n])=>'export {'+n+'} from "./'+p+'";').join('\n'),resolveDir:src},
 bundle:true,platform:'node',format:'esm',target:'node24',write:false,define:{'process.env.NODE_ENV':'"production"','import.meta.env.DEV':'false'}});
const mem=new Map();globalThis.localStorage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)};
globalThis.window={matchMedia:()=>({matches:true})};
const epoch=1790000000000;let now=epoch;Date.now=()=>now;
const e=await import('data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].contents).toString('base64'));e.inkSynth.enabled=false;
e.saveSession.load();const get=e.useGameStore.getState, bytes=()=>e.serializeSave(get(),now), deterministic=n=>(Math.random=e.seededRandom(n));
const wood='relic_wooden_sword',silk='relic_silk_sword',heavy='relic_iron_cleaver';
function install(s,seed){now=epoch;deterministic(seed);assert(get().importSaveBase64(e.encodeSave(e.serializeSave(s,now))));}
const stock=s=>({essence:s.relicEssence,stones:s.spiritStones,herbs:{...s.herbs},frontier:s.bestTowerWave,
  fixed:s.towerRewardWave,boxes:[s.pendingCuratedPick,s.queuedCuratedPicks],property:e.readLifetime(s).items.map(o=>[o.id,o.species,o.owner,o.holder,o.source])});
const wallet=(a,b)=>({stones:b.spiritStones-a.spiritStones,essence:b.relicEssence-a.relicEssence,
 herbs:Object.fromEntries([...new Set([...Object.keys(a.herbs),...Object.keys(b.herbs)])].map(id=>[id,(b.herbs[id]??0)-(a.herbs[id]??0)]).filter(x=>x[1]))});
function record(setup,input) {
 const arena=e.createArena(setup);let i=0;
 while(arena.status==='running'){while(i<input.length&&input[i].tick===arena.tick+1)e.queueInput(arena,input[i++].input);e.stepArena(arena);}
 return e.inkResult(arena);
}
function bout(floor,plan={form:'sword',stance:'A',auto:true},input=[]) {
 const t=get().beginInk(plan,floor);assert(t,'issue '+floor);assert(get().launchInk(t),'launch '+floor);
 const before=get(),r=record(t,input);now+=Math.round(1000*r.ticks/120);
 assert(get().settleInk(t,r),'accepted '+floor);const after=get();assert.equal(after.settleInk(t,r),false,'one ticket once');
 const leg=e.readTowerSettlement(before,after,{floor,won:r.won})?.leg;
 after.leaveInk(t);
 return {before,after,leg,setup:t,result:r,witness:e.witnessTowerDefeat(after,after.saveEpoch,t,r,true),saveEpoch:after.saveEpoch};
}
const short=r=>({won:r.won,reason:r.reason,ticks:r.ticks,hp:r.hp,enemyHp:r.enemyHp,counters:r.counters,interrupts:r.interrupts});
function actualChange(a) {
 if(a.kind!=='enhance'&&a.kind!=='wear')return;
 const cmd=a.kind==='wear'?{type:'life',action:{kind:'equip',id:a.id}}:{type:'growth',action:{kind:'enhance',objectId:a.id}};
 const q=e.previewOriginalAction23(cmd);assert(q.ok,'native quote');assert(e.commitOriginalAction23(q.ticket,{deliberate:true}).ok,'native commit');
}
function replayProof(row,ep) {
 const a=row.action;actualChange(a);
 const input=a.kind==='assist'?[]:[...(ep.result.tape??[])];
 if(a.kind==='guard'){input.push({tick:a.tick,input:{type:'guard'}});input.sort((x,y)=>x.tick-y.tick);}
 const live=bout(ep.setup.floor,row.plan,input);
 assert.equal(live.setup.fingerprint,row.setupKey,'actual setup not projected variant');assert.deepEqual(short(live.result),row.result,'actual result not forecast');
 return live;
}
// Calibration includes the discarded first validation panel, kept here for direct comparison.
// prospective input times and test fixture provenance are kept so correlated portraits stay visible.
const cal=Object.freeze([17,42,73,101,113,131,149,163,179,191,211,227,241,257,277]);
const extraCal=Object.freeze([443,449,457,461]);
const priorProbe=[307,337,367,397,431,463,467,479];
// New panel frozen before opening any of its results. Never use it to alter recommendations.
const hold=Object.freeze([1103,1123,1153,1181,1213,1237,1277,1297]);const floors=[5,10,20,60];
async function cases(){
 const reports=[], skipped=[];
 for(const floor of floors)for(const [i,seed] of [...cal,...extraCal,...priorProbe,...hold].entries()){
  const natural=floor===5&&i<3;
  const s=e.createInitialState(epoch,e.seededRandom(seed));
  if(!natural){
   s.bestTowerWave=floor-1;s.towerPeakWave=floor-1;
   // Construct only starting positions and test-owned inventory, never an outcome/claimed reward.
   if(i%5!==0) Object.assign(s,e.collectRelics(s,[silk,...(i%3===0?[heavy]:[]),...(i%7===0?['relic_taichu_edge']:[])]));
   if(floor>5 && i%3!==0 && !extraCal.includes(seed)&&![463,467,479].includes(seed)){s.realmIndex=i%4===0?3:1;s.unlockedSystems=[...e.REALMS[s.realmIndex].unlocksSystems]}
   if(i%4===2)s.spiritStones=0;else s.spiritStones=12+i;
  }
  install(s,seed);
  if(natural)for(let n=1;n<=4;n++)assert(bout(n).result.won,'fresh actual unlocks');
  // Include the specified worn-silk/retained-bamboo cases, both using the real item API.
  if(floor===5 && (i===0||i===2 || i>2&&i%5===1)){
   const o=e.readLifetime(get()).items.find(x=>x.species===silk);if(o)actualChange({kind:'wear',id:o.id});
  }
  const openingAuto=floor>=20 && (seed%3===1||seed===443||seed===467);
  const early=[{tick:1+(seed%15),input:{type:'aim',x:(seed%5)-2,y:2}},{tick:25+seed%43,input:{type:'guard'}}];
  if(i%3===1)early.push({tick:99+seed%67,input:{type:'move',x:0,y:1}});
  // If this legal manual opening wins, retain it as a non-failure; try a different unattended
  // encounter in the same seeded stratum. Never turn a real victory into an invented defeat.
  const start=bytes();
  let ep=bout(floor,{auto:openingAuto,form:'sword',stance:'A'},openingAuto?[]:early);
  if(ep.result.won){
   skipped.push({floor,seed,reason:'first-opening-won',result:short(ep.result)});
   install(JSON.parse(start),seed);ep=bout(floor,{auto:false,form:'sword',stance:'A'},[]);
  }
  if(ep.result.won){
    skipped.push({floor,seed,reason:'idle-also-won',result:short(ep.result)});continue;
  }
  const before=bytes(),t0=performance.now(),proof=e.proveTowerRecovery(get(),ep,{canStartBattle:true,detailed:true});
  const computeMs=Number((performance.now()-t0).toFixed(3));
  assert.equal(bytes(),before,'inspection must not change world bytes');
  const sample={floor,seed,computeMs,holdout:hold.includes(seed),fixture:natural?'original-newborn':'controlled-opening',
   entry:hash(start),post:hash(before),inputs:ep.result.tape,outcome:short(ep.result),enemy:ep.setup.enemy,
   legacy:proof.reason,trainingBlocks:[],advice:null,actual:null,retry:null};
  if(!prev){
   const d=proof.inspection;assert(d,'verified defeat must be inspectable');
   sample.trainingBlocks=d.unavailable;sample.observed=d.observed;sample.rows=d.alternatives;sample.advice=d.primary;
   const row=d.primary && d.alternatives.find(r=>JSON.stringify(r.action)===JSON.stringify(d.primary.action));
   if(row){
    const pre=get(), r=replayProof(row,ep);const paid=wallet(pre,r.before);
    assert.equal(-paid.stones||0,row.cost.stones,'actual stones');assert.equal(-paid.essence||0,row.cost.essence,'actual essence');
    sample.actual=short(r.result);
   }else{const row=d.alternatives[0],r=replayProof(row,ep);sample.retry=short(r.result);}
   assert.equal(e.proveTowerRecovery(get(),ep,{canStartBattle:true,detailed:true}).inspection,null,'settled another bout invalidates proof');
  }
  await save('loss-'+floor+'-'+seed,{input:JSON.parse(start),defeat:JSON.parse(before),episode:{setup:ep.setup,witness:ep.witness,result:ep.result},...sample});
  reports.push(sample);
 }
 const cells=floors.map(floor=>({floor,training:reports.filter(x=>x.floor===floor&&!x.holdout).length,holdout:reports.filter(x=>x.floor===floor&&x.holdout).length}));
 await save('recovery',{cal:[...cal,...extraCal,...priorProbe],hold,cells,reports,skipped});
 const kinds=Object.fromEntries([...new Set(reports.map(x=>x.advice?.action.kind??'none'))].map(k=>[k,reports.filter(x=>(x.advice?.action.kind??'none')===k).length]));
 console.log(JSON.stringify({cells,kinds,skipped:skipped.length}));assert(cells.every(x=>x.training>=15&&x.holdout>=5),'80 actual losses: 60 calibration + 20 frozen holdout');
 if(!prev){
  const natural=reports.filter(s=>s.fixture==='original-newborn');assert.deepEqual(natural.map(x=>x.seed),[17,42,73]);
  const withAdvice=reports.filter(x=>x.advice);assert(withAdvice.length>0&&withAdvice.length<reports.length);
  if(ap.includes('--negative')){
   const unsuitable=reports.find(r=>!r.advice&&!r.retry?.won);assert(unsuitable);
   const forged={...unsuitable,advice:{action:{kind:'retry'},claim:'will-win'},actual:unsuitable.retry};
   await save('deliberately-unsupported',{floor:forged.floor,seed:forged.seed,advice:forged.advice,actual:forged.actual});
   withAdvice.push(forged);
  }
  for(const r of withAdvice)assert(r.actual?.won,'battle.recommendation.same-enemy.actual-win');
 }
}
if(!ap.includes('--ecology-only')&&!ap.includes('--edges-only'))await cases();

async function ecology(){
 const checkpoints=[5,10,19,30,60,100], rows=[], totals=[], specimens=[];
 for(const control of ['fresh','frontier-lab']){
  for(const seed of [17,42,73]){
   const initial=e.createInitialState(epoch,e.seededRandom(seed));
   // The frontier lab receives combat capacity, never credited clears, loot, entitlement or an outcome.
   if(control==='frontier-lab') Object.assign(initial,{realmIndex:10,unlockedSystems:[...e.REALMS[10].unlocksSystems],
     bodyTemperExp:2_000_000,daoUpgrades:{dao_sword_mult:24},spiritStones:100});
   install(initial,seed);const received=[], used=[], deltas={}, sourceRows=[], frontier=[], alternatives=[];
   let idle=0, sameSpecies=0, blockedAt=null;
   // No cheap price modifications: all these witnesses are from actual victories and native grants.
   for(let floor=1;floor<=100;floor++){
    const before=get(),oldBook=e.readLifetime(before);
    const p=bout(floor);
    if(!p.result.won){blockedAt=floor;break}
    const after=get(),newBook=e.readLifetime(after);
    const fresh=newBook.items.filter(o=>o.phase==='body'&&!oldBook.items.some(x=>x.id===o.id&&x.phase==='body'));
    for(const o of fresh){
     if(received.some(x=>x.species===o.species)||oldBook.items.some(x=>x.species===o.species&&x.phase==='body'))sameSpecies++;
     received.push({floor,species:o.species,original:o.id,source:o.source});assert(!o.source.startsWith('unknown'),'first clear requires true origin');
    }
    const amounts=wallet(before,after);
    for(const [k,n] of Object.entries(amounts.herbs))deltas[k]=(deltas[k]??0)+n;
    deltas.essence=(deltas.essence??0)+amounts.essence;
    const rcpt=p.leg.bouts.at(-1).receipt;
    for(const [id,delta] of Object.entries(amounts.herbs))assert(rcpt.amounts.some(x=>x.kind==='herb'&&x.id===id&&x.delta===delta),'actual plant missing from receipt');
    sourceRows.push({floor,life:after.reincarnationCount,ticks:p.result.ticks,new:fresh.map(o=>[o.id,o.species]),amounts});
    // Compare each fresh original against precisely its current slot, against THIS floor, the same
    // 120 Hz assisted strategy. A tie or exchanging speed for survival is not a dominance claim.
    if(fresh.length) {
     const plan={form:'sword',stance:'A',auto:true},base=e.makeHordeSetup(after,plan,floor),unchanged=short(record(base,[]));
     const trials=[];
     for(const o of fresh){
      const change=e.applyLifetime(after,{kind:'equip',id:o.id});if(!change.ok){trials.push({id:o.id,blocked:change.reason});continue;}
      const v=e.makeHordeSetup({...after,...change.patch},plan,floor);assert.deepEqual(v.enemy,base.enemy);
      const t=short(record(v,[]));
      const useful=t.won&&(!unchanged.won||t.ticks<unchanged.ticks&&t.hp>=unchanged.hp||t.hp>unchanged.hp&&t.ticks<=unchanged.ticks);
      trials.push({id:o.id,species:o.species,unchanged,variant:t,useful});if(useful)used.push({floor,id:o.id,species:o.species});
     }
     const equip=trials.find(r=>r.useful);if(equip)actualChange({kind:'wear',id:equip.id});
     const afterUse=new Set(Object.values(e.readLifetime(get()).slots));
     idle+=fresh.filter(o=>!afterUse.has(o.id)).length;
     alternatives.push({floor,trials,selected:equip?.id??null});
    }
    frontier.push(floor);
    if(checkpoints.includes(floor)){
     const ss=get(),a=stock(ss);const raw=bytes();assert.equal(e.parseSave(raw,now).bestTowerWave,floor);
     totals.push({seed,control,through:floor,firstUseful:used[0]??null,effective:used.length,sameSpecies,
       immediatelyUnused:idle,received:received.length,cumulativeMaterials:{...deltas},purse:a.stones,receiptKey:hash(raw)});
     // Repetition can update practice and history, but must not award the same goods.
     const fixed=a.fixed,shops=a.boxes;const q=bout(floor);assert(q.result.won,'repeat');const want=wallet(ss,get());
     assert.deepEqual(want,{stones:0,essence:0,herbs:{}},'no gear, coins, material for repeat');
     assert.equal(stock(get()).fixed,fixed);assert.deepEqual(stock(get()).boxes,shops);
     assert.deepEqual(stock(get()).property.map(x=>x.slice(0,2)),a.property.map(x=>x.slice(0,2)));
    }
   }
   if(control==='frontier-lab')assert(frontier.includes(100),'controlled advanced capacity must legally reach 100');
   if(control==='fresh'){
    const pair=received.filter(x=>x.floor<=5).map(x=>x.species);
    assert.deepEqual(pair,[silk,heavy],'two actual first five originals');
   } else if(seed===17) {
    const before=stock(get());assert(get().performReincarnation(),'actual next life');const newborn=get();
    if(newborn.pendingDestinyChoices.length)newborn.chooseDestiny(newborn.pendingDestinyChoices[0]);
    const newlife=[];
    for(let n=1;n<=5;n++){const act=bout(n);assert(act.result.won);newlife.push({n,actual:wallet(act.before,act.after),gear:stock(act.after).property});}
    assert(get().reincarnationCount>initial.reincarnationCount);
    assert(stock(get()).fixed===before.fixed,'prior paid milestone never recredited');
    await save('rebirth',{prior:before,opening:stock(newborn),afterFive:stock(get()),newlife});
   }
   rows.push({control,seed,through:frontier.at(-1),blockedAt,received,alternatives,sourceRows});
   if(!prev&&seed===17)specimens.push({control,sources:Object.keys(e.RELIC_MAP).map(id=>e.readBattlePursuit(get(),id))});
  }
 }
 await save('ecology',{checkpoints,totals,rows,specimens});
 console.log(JSON.stringify({economy:rows.map(({seed,control,through,blockedAt})=>({seed,control,through,blockedAt})),checkpoints:totals.length}));
}
if(!ap.includes('--recovery-only')&&!ap.includes('--edges-only'))await ecology();

// Additional separately labelled controls. Never pool these discovered boundary cases into holdout.
async function edges(){
 const seed=829,training=e.createInitialState(epoch,e.seededRandom(seed));
 Object.assign(training,{realmIndex:2,bestTowerWave:29,towerPeakWave:29,spiritStones:100,unlockedSystems:[...e.REALMS[2].unlocksSystems]});
 install(training,seed); const ep=bout(30); assert(!ep.result.won); const before=bytes();
 const p=e.proveTowerRecovery(get(),ep,{canStartBattle:true,detailed:true}).inspection;
 assert.equal(bytes(),before); assert.equal(p.primary.action.kind,'enhance'); assert.equal(p.primary.cost.stones,12);
 const row=p.alternatives.find(a=>a.action.kind==='enhance'), funds=get().spiritStones, trial=replayProof(row,ep);
 assert.equal(funds-trial.before.spiritStones,12);
 await save('paid-edge',{fixture:'assigned-frontier-and-funds; actual purchase, original and replay',input:training,control:short(ep.result),actual:short(trial.result),comparison:p});
 const t=e.createInitialState(epoch,e.seededRandom(997)); Object.assign(t,{realmIndex:10,bestTowerWave:99,towerPeakWave:99,towerRewardWave:0,
  unlockedSystems:[...e.REALMS[10].unlocksSystems],unlockedTalents:['body_root','body_indestructible','body_recover'],activeSchoolId:'jingang',schoolRank:5});
 const route=Array.from({length:120},(_,i)=>({tick:1+120*i,input:{type:'point',x:8.8*Math.cos(i*.40),y:5.1*Math.sin(i*.40)}}));
 install(t,997);const tm=bout(100,{form:'sword',stance:'A',auto:false},route);
 const tp=e.proveTowerRecovery(get(),tm,{canStartBattle:true,detailed:true}).inspection;
 assert.equal(tm.result.reason,'timeout');assert.equal(tm.result.ticks,14400);assert.equal(tp.observed.outcome,'timeout');assert(tm.result.hp>0);
 await save('timeout-edge',{fixture:'assigned-frontier, defensive school and talents; arena ran to 14400',initial:t,inputs:route,verified:short(tm.result),observed:tp.observed});
 const twins=e.createInitialState(epoch,e.seededRandom(883));twins.bestTowerWave=4;twins.towerPeakWave=4;
 // The first pattern is a synthetic receipt. A second copy comes from a real quoted smith job.
 twins.spiritStones=90;twins.herbs={...twins.herbs,corrosive_vine:3};
 Object.assign(twins,e.collectRelics(twins,[silk],{source:'arena',sourceId:'bench',eventKey:'specimen-A'}));
 install(twins,883);const cmd={type:'growth',action:{kind:'smith',species:silk,method:'plain',keep:'all'}};
 const q=e.previewOriginalAction23(cmd);assert(q.ok,'funded smith');assert(e.commitOriginalAction23(q.ticket,{deliberate:true}).ok);
 const tw=bout(5,{form:'sword',stance:'A',auto:false}),post=bytes();
 const ta=e.proveTowerRecovery(get(),tw,{canStartBattle:true,detailed:true}).inspection, originals=e.readLifetime(get()).items.filter(o=>o.species===silk);
 assert.equal(originals.length,2);assert.equal(new Set(originals.map(o=>o.id)).size,2);
 for(const o of originals)assert(ta.alternatives.some(a=>a.action.kind==='wear'&&a.action.id===o.id));assert.equal(bytes(),post);
 await save('twin-edge',{fixture:'one controlled original and one actually forged sibling; native B actions, homolog comparison and fight',initial:twins,originals,comparisons:ta.alternatives.filter(x=>x.action.kind==='wear')});
 console.log('battle.edges: one paid win, actual timeout, two named bodies');
}
if(!prev && !ap.includes('--recovery-only') && !ap.includes('--ecology-only'))await edges();
