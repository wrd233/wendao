import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {build} from 'esbuild';

export const heldSeeds=Object.freeze([3301,4759,6803,7109,8011,9919]); // declared before observing outcomes
export const epoch=1790000000000;
export const hash=value=>createHash('sha256').update(typeof value==='string'?value:JSON.stringify(value)).digest('hex');
export async function native26(){
 const imports={
 'src/store/useGameStore':'useGameStore','src/store/saveSession':'saveSession','src/engine/saveEngine':'createInitialState,serializeSave,encodeSave',
 'src/engine/firstJourney/battleCoach26':'createBattleCoach26','src/engine/firstJourney/battleCoach25':'createBattleCoach25',
 'src/engine/firstJourney/battleDrill26':'readDrill26','src/engine/firstJourney/diagnosis':'witnessTowerDefeat',
 'src/engine/towerInk':'createArena,stepArena,queueInput,inkResult,runInkDuel','src/engine/towerInk/geometry':'touches,primary',
 'src/store/natalCraft':'previewOriginalAction23,commitOriginalAction23',
 'src/utils/random':'seededRandom','src/audio/inkSynth':'inkSynth','src/data/realms':'REALMS'};
 const b=await build({stdin:{contents:Object.entries(imports).map(([p,n])=>'export {'+n+'} from "./'+p+'";').join('\n'),resolveDir:process.cwd()},
  bundle:true,format:'esm',platform:'node',target:'node24',write:false,define:{'process.env.NODE_ENV':'"production"','import.meta.env.DEV':'false'}});
 const disk=new Map(),store={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)};
 globalThis.window={localStorage:store,matchMedia:()=>({matches:true})};globalThis.localStorage=store;
 const e=await import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].contents).toString('base64'));
 let now=epoch; Date.now=()=>now;e.inkSynth.enabled=false;e.saveSession.load();
 const get=e.useGameStore.getState;
 const bytes=()=>e.serializeSave(get(),now);
 function install(s,seed){
   now=s.lastSavedAt;Math.random=e.seededRandom(seed);
   assert(get().importSaveBase64(e.encodeSave(JSON.stringify(s))),'battle26.import');
 }
 function play(floor,plan,tape,review,policy){
   const setup=get().beginInk(plan,floor);assert(setup,'battle26.issue');
   if(review)assert(review.bindRetry(setup),'battle26.bind-native-issue');
   assert(get().launchInk(setup),'battle26.launch');
   const a=e.createArena(setup);let at=0,extra=[];
   while(a.status==='running'){
     while(at<tape.length&&tape[at].tick===a.tick+1)e.queueInput(a,tape[at++].input);
     const act=policy?.(a,e);if(act){e.queueInput(a,act);extra.push({tick:a.tick+1,input:act});}
     e.stepArena(a);
   }
   now+=Math.round(a.tick*1000/120);
   const result=e.inkResult(a),settled=review?review.settleAndCompare(setup,result):{accepted:get().settleInk(setup,result)};
   assert(settled.accepted,'battle26.accepted-once');assert(!get().settleInk(setup,result),'battle26.duplicate');
   const witness=e.witnessTowerDefeat(get(),get().saveEpoch,setup,result,true);get().leaveInk(setup);
   return {setup,result,settled,contacts:a.player.blows,terminal:a.status,extra,witness,saveEpoch:get().saveEpoch};
 }
 function apply(change){
   if(change?.kind!=='wear'&&change?.kind!=='enhance')return null;
   const action=change.kind==='wear'?{type:'life',action:{kind:'equip',id:change.id}}:
    {type:'growth',action:{kind:'enhance',objectId:change.id}};
   const q=e.previewOriginalAction23(action);assert(q.ok,'battle26.real-quote');
   const old=get();assert(e.commitOriginalAction23(q.ticket,{deliberate:true}).ok,'battle26.real-debit');
   return {stones:old.spiritStones-get().spiritStones,essence:old.relicEssence-get().relicEssence};
 }
 return {e,get,bytes,install,play,apply,advance(seconds){now+=seconds*1000;get().tick(seconds);}};
}
export const planOf=({form,stance,auto})=>({form,stance,auto});
export const brief=b=>({setup:b.setup,result:b.result,contacts:b.contacts,settled:b.settled,terminal:b.terminal});
export const tick=()=>new Promise(r=>setImmediate(r));
export function randomResponse(seed,max){
 const rand=(()=>{let x=seed>>>0;return ()=>((x=Math.imul(1664525,x)+1013904223>>>0)/4294967296);})(),seen=new Set();
 let count=0;
 return (a,e)=>{
   if(count>=max)return null;
   const h=a.hazards.find(h=>!seen.has(h)&&a.tick-h.start>=30&&!h.barrage&&e.touches(h,a.player));
   if(!h)return null;
   seen.add(h);
   const p=a.player,t=a.tick+1,pool=[];
   if(a.mode==='manual'&&p.ready.guard<=t)pool.push('guard');
   if(a.mode==='manual'&&p.ready.dash<=t)pool.push('dash');
   if(p.ready.q<=t&&e.primary(a))pool.push('q');
   if(p.ready.art<=t&&p.charge>=100&&e.primary(a))pool.push('art');
   if(!pool.length)return null;
   count++;return {type:pool[Math.floor(rand()*pool.length)]};
 };
}
export function fixture(e,floor,seed,mode='held'){
 const s=e.createInitialState(epoch,e.seededRandom(seed));
 s.bestTowerWave=s.towerPeakWave=mode==='transfer'?(floor>=14?15:10):floor-1;
 if(mode==='additional'){
  s.spiritStones=seed%3===0?0:60;
  if(floor===20&&seed%3){s.realmIndex=1;s.unlockedSystems=[...e.REALMS[1].unlocksSystems];}
  const plan={form:'sword',stance:'A',auto:floor===60&&seed%2===1};
  const inputs=plan.auto?[]:[{tick:34,input:{type:'guard'}},{tick:67,input:{type:'aim',x:1+(seed%3),y:-1}}];
  return {input:s,floor,seed,phase:'previous-holdout',plan,inputs};
 }
 // Real official V21 and normal engine action; only starting frontier and price are synthetic.
 const variant=heldSeeds.indexOf(seed);
 if(variant%3===1){s.realmIndex=1;s.unlockedSystems=[...e.REALMS[1].unlocksSystems];}
 s.spiritStones=variant%3===2?0:12;
 const plan={form:'sword',stance:'A',auto:false};
 const inputs=[{tick:12+(seed%9),input:{type:'aim',x:-1,y:1}},{tick:27+seed%37,input:{type:'guard'}}];
 if(variant%2)inputs.push({tick:101+seed%53,input:{type:'move',x:0,y:1}});
 return {input:s,floor,seed,phase:mode,plan,inputs};
}
export async function evaluate(n,spec){
 const {e,get,bytes,install,play,apply}=n,{floor,seed,plan,inputs}=spec;
 const initial=()=>{install(spec.input,seed);return play(floor,plan,inputs);};
 const original=initial(),post=bytes(),id=floor+':'+seed+':'+spec.phase;
 if(original.result.won)return {id,floor,seed,phase:spec.phase,startingWin:true,original:brief(original),input:spec.input};
 const priorCoach=e.createBattleCoach25(get);
 const opts={preference:plan.auto?'assist':'manual',yieldTurn:tick};
 const prev=await priorCoach.inspect(original,opts);
 assert(prev.ok,'battle26.prev.'+prev.reason);const old=prev.primary;
 priorCoach.close();
 // createBattleCoach25 registers new sessions by host; construct the current owner last.
 const session=e.createBattleCoach26(get), since=performance.now();
 const r=await session.inspect(original,opts); assert(r.ok,'battle26.inspect.'+r.reason);
 const duration=performance.now()-since;
 const change=r.primary?.change,center=r.samples.find(x=>x.timing===0);
 const stateKey=hash(post);assert.equal(hash(bytes()),stateKey,'battle26.query-free');
 let rehearsal=null;
 if(r.practice?.view().status==='playing'&&change?.kind==='read-tell'){
  const p=r.practice;const origin=p.view(),mark=center.responses[0];
  p.step(mark.tick-origin.observed.tick-1);assert(p.input(mark.input),'battle26.real-touch');const tapped=p.step(720);
  p.replay();const ignored=p.step(720);p.replay();assert.deepEqual(p.view(),origin,'battle26.same-prefix');
  rehearsal={start:origin.start,end:tapped.end,first:mark,acted:tapped.observed,ignored:ignored.observed,
    acceptedInputs:tapped.inputs,unassistedInputs:ignored.inputs};
 }
 assert.equal(hash(bytes()),stateKey,'battle26.rehearsal-pure');
 const actTape=c=>c?.kind==='read-tell'?[...inputs,...center.responses.map(({tick,input})=>({tick,input}))].filter(r=>r.tick<=center.terminal.tick).sort((a,b)=>a.tick-b.tick):c?.kind==='assist'?[]:
   c&&'cue' in c?[...inputs,{tick:c.tick,input:c.input}].sort((a,b)=>a.tick-b.tick):inputs;
 const actPlan=c=>c?.kind==='assist'?{...plan,auto:true}:plan;
 const paid=apply(change);if(paid)assert.deepEqual(paid,change.cost);
 const adopt=play(floor,actPlan(change),actTape(change),r);
 assert(adopt.settled.reviewed,'battle26.native-result-review');
 if(change&&change.kind!=='collect')assert.equal(adopt.settled.relation,'sample-reproduced','battle26.native-result-match');
 const ignored=()=>{const x=initial();assert.equal(hash(bytes()),stateKey,'battle26.same-opportunity');return x;};
 r.close();session.close();
 ignored();const ignore=play(floor,plan,inputs);
 ignored();const predicted=old?.change,priorDebit=apply(predicted);const prior=play(floor,actPlan(predicted),actTape(predicted));
 ignored();const random=play(floor,plan,inputs,undefined,randomResponse(seed,
   change?.kind==='read-tell'?center.responses.length:1));
 const controls=Object.fromEntries(Object.entries({adopt,ignore,prior,random}).map(([key,value])=>[key,brief(value)]));
 return {id,seed,floor,phase:spec.phase,input:spec.input,inputHash:hash(spec.input),postHash:stateKey,
  original:brief(original),reference:r.control,old:old?{claim:old.claim,change:old.change}:null,
  primary:r.primary,diagnosis:r.diagnosis,source:r.source,rehearsal,controls,randomInputs:random.extra,paid,priorDebit,
  samples:r.samples.map(({timing,terminal,responses})=>{
    const tape=[...inputs,...responses.map(({tick,input})=>({tick,input}))].filter(r=>r.tick<=terminal.tick).sort((a,b)=>a.tick-b.tick);
    const result=e.runInkDuel(controls.ignore.setup,tape);
    assert.equal(result.ticks,terminal.tick,'battle26.detached-run-duration');
    assert.equal(result.enemyHp,terminal.enemyHp,'battle26.detached-run-enemy');
    return {timing,terminal,result,responses};
  }),
  work:{ticks:r.work.ticks,cap:r.work.cap},elapsedMs:duration};
}
