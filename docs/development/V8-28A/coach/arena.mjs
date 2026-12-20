// Isolated test host. It pays and settles through the real Store; no player profile is read.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {resolve,join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
export const base='7b56af1abd1c46eb0532b5cd1229b96af355169a', now=1790000000000;
export const tree=resolve(process.env.V828_COACH_TREE||process.cwd());
export const old=process.argv.includes('--baseline');
export const H=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex');
const {build}=createRequire(join(tree,'package.json'))('esbuild');
const imports=`export {createInitialState,SAVE_KEY,serializeSave,parseSave} from './src/engine/saveEngine';
export {useWorldStore as store} from './src/store/worldStore';export {saveSession} from './src/store/saveSession';
export {seededRandom} from './src/utils/random';export {makeHordeSetup} from './src/engine/towerFusion';
export {ARENA_HZ,ARENA_LIMIT,createArena,stepArena,queueInput,inkResult,runInkDuel} from './src/engine/towerInk';
export {trialBattleFacts24} from './src/engine/equipmentJourney/lifetime/battleFacts';
export {readDrill26} from './src/engine/firstJourney/battleDrill26';
export {witnessTowerDefeat} from './src/engine/firstJourney/diagnosis';
export {createHuntBattleCoach27} from './src/engine/firstJourney/battleCoach27';
export {applyLifetime} from './src/engine/natalCraft/lifetime/actions';
export {commitOriginalAction23,previewOriginalAction23} from './src/store/natalCraft';`+(!old?`
export {readAcceptedTower28} from './src/store/hunt27/accepted28';
export {readCoach28,prepareCoach28} from './src/engine/journeyGuidance/coach28';`:'');
const adapter=process.argv.includes('--public-adapter')?`
export {create28} from './src/store/hunt27/guide28';
export {useGameStore} from './src/store/useGameStore';`:'';
const code=await build({absWorkingDir:tree,stdin:{resolveDir:tree,contents:imports+adapter},bundle:true,platform:'node',target:'node24',format:'esm',write:false,metafile:true,logLevel:'silent'});
const files=Object.keys(code.metafile.inputs).filter(p=>p.startsWith('src/')).sort();
export const sourceClosure={files:files.length,sha256:H(files.map(f=>[f,H(readFileSync(join(tree,f.split('?')[0]),'utf8'))])),
 packageLockSHA256:H(readFileSync(join(tree,'package-lock.json'),'utf8'))};
export const E=await import('data:text/javascript;base64,'+Buffer.from(code.outputFiles[0].contents).toString('base64'));
export const get=E.store.getState, quiet=async()=>{};
let lastDisk=null;const baseState=E.store.getInitialState();
Date.now=()=>now;Math.random=E.seededRandom(2804103);
export function mount(s) {
 const raw=typeof s==='string'?s:E.serializeSave(s,now), entries=new Map([[E.SAVE_KEY,raw]]);
 const localStorage={getItem:k=>entries.get(k)??null,setItem:(k,v)=>entries.set(k,v),removeItem:k=>entries.delete(k)};
 globalThis.localStorage=localStorage;globalThis.window={localStorage};lastDisk=entries;
 const init=E.saveSession.load();assert.equal(init.saveStatus,'ready');
 E.store.setState({...baseState,...init.state,saveEpoch:get().saveEpoch+1,saveStatus:'ready'},true);
}
export const disk=()=>lastDisk.get(E.SAVE_KEY);
export const snapshot=()=>E.serializeSave(get(),now);
export const round=n=>Math.round(n*1e4)/1e4;
// No input reads hidden spawns or a future random draw. Combat is deterministic.
// The ceiling is 16 explicit input commands for EVERY policy; assisted AI decisions are counted separately.
export const maxInputs=16;
export function blind28(seed){
 const rng=E.seededRandom(seed), rows=[];let t=2+Math.floor(rng()*10);
 for(let i=0;i<6;i++){
   const a=rng()*Math.PI*2,rad=1+rng()*5;
   const input=i===0||i===3?{type:'point',x:round(rad*Math.cos(a)),y:round(rad*Math.sin(a))}:
     i===1?{type:'aim',x:round(Math.cos(a)*4),y:round(Math.sin(a)*4)}:
     {type:['q','guard','dash'][Math.floor(rng()*3)]};
   rows.push({tick:t,input});t+=29+Math.floor(rng()*42);
 }
 return rows;
}
export function run(setup,tape){
 const a=E.createArena(setup);let i=0;
 while(a.status==='running'){while(tape[i]?.tick===a.tick+1)E.queueInput(a,tape[i++].input);E.stepArena(a);}
 const z=E.inkResult(a),f=E.trialBattleFacts24(a);
 const event=H(a.log.map(h=>[h.tick,h.kind,h.source,h.target,h.x,h.y,h.actual,h.hp,h.enemyHp,h.broken]));
 const roster=H(a.enemies.map(e=>[e.id,e.role,e.name,e.maxHp,e.wave??1]));
 assert(Math.abs(f.damage+z.enemyHp-a.enemies.reduce((sum,e)=>sum+e.maxHp,0))<.03);
 return {z,summary:{outcome:z.reason,ticks:z.ticks,dealt:f.damage,taken:f.damageTaken,contacts:f.incomingContacts,
   hp:round(z.hp),enemyHp:round(z.enemyHp),casts:z.casts,parries:z.counters,inputs:z.tape.length,autoDecisions:a.decisions.length,trace:event,roster}};
}
const live=()=>JSON.parse(snapshot());
export function stock(){
 const raw=E.createInitialState(now,E.seededRandom(2804));mount(raw);
 const journey=[],p={form:'sword',stance:'A',auto:true};
 for(let floor=1;floor<=5;floor++){
   const start=get().beginInk(p,floor);assert(start&&get().launchInk(start));
   const z=E.runInkDuel(start);assert(z.won&&get().settleInk(start,z));
   get().leaveInk(start);journey.push([floor,H(z),get().ownedRelics.length]);
 }
 return {opening:JSON.parse(E.serializeSave(raw,now)),five:live(),journey};
}
export function origin(stock,floor,kit){
 // Controlled access/stock, not an organic journey to these floors. The two extra blades came from
 // real F4 and F5 drops. No made-up defense/HP/attack; all derive from native V21 and official gear.
 const raw=structuredClone(kit?stock.five:stock.opening);
 const s=E.parseSave(JSON.stringify(raw),now);assert(s);
 return {...s,bestTowerWave:floor-1,towerPeakWave:Math.max(s.towerPeakWave,floor-1),realmIndex:kit?2:0,
   spiritStones:kit?85:0,relicEssence:kit?2:0,unlockedSystems:[...new Set([...s.unlockedSystems,'combat',...(kit?['gear']:[])])]};
}
export function lossCase(stock,caseId){
 const {floor,kit,rep}=caseId;
 const src=origin(stock,floor,kit);mount(src);
 const auto=rep%6===5,plan={form:'sword',stance:'A',auto};
 const S=get().beginInk(plan,floor);assert(S&&get().launchInk(S),'native issue/launch');
 const actual=run(S,blind28(280000+floor*500+kit*100+rep));
 const prior=get(),ok=prior.settleInk(S,actual.z);assert(ok,'native bank');
 const settled=get(),w=E.witnessTowerDefeat(settled,settled.saveEpoch,S,actual.z,ok);
 assert.equal(!!w,!actual.z.won);assert.equal(get().settleInk(S,actual.z),false,'cannot repeat bank');
 get().leaveInk(S);
 return {S,actual,pre:prior,settled,ep:{setup:S,result:actual.z,witness:w,saveEpoch:settled.saveEpoch},
   A:!old?E.readAcceptedTower28(get()):null,bank:disk()};
}
export function sortTape(original,extra) {
 return [...original,...extra].sort((a,b)=>a.tick-b.tick);
}
export async function policyFor(report,current,tape){
 const o=report.facts,why=o.reason;
 if(why==='retain-original-mode-no-extra-input')return {good:[],wrong:tape};
 if(why==='respond-to-visible-tell'){
   const d=await E.readDrill26(current,tape,0,quiet),late=d.responses.map(x=>({tick:x.cue.end+22,input:x.input}));
   return {good:d.result.tape,wrong:sortTape(tape,late),observed:d.responses.map(x=>[x.cue.start,x.tick,x.cue.end,x.input.type])};
 }
 if(['one-gesture-at-visible-cue','hold-position-at-visible-threat','leave-visible-threat'].includes(why)){
   const type=why==='one-gesture-at-visible-cue'?o.inputType:why==='hold-position-at-visible-threat'?'move':'point';
   const input=type==='move'?{type,x:0,y:0}:['aim','point'].includes(type)?{type,x:o.pointX,y:o.pointY}:{type};
   return {good:sortTape(tape,[{tick:o.inputTick,input}]),wrong:sortTape(tape,[{tick:o.cueEnd+22,input}]),
     observed:[[o.cueStart,o.inputTick,o.cueEnd,type]]};
 }
 return {good:tape,wrong:tape};
}
export function negativeFixture() {
 // For a stale-data probe only: this is not an organic timing observation.
 const sample=JSON.parse(gunzipSync(readFileSync(new URL('../../V8-27A/arena/seed17-golden-core.json.gz',import.meta.url))).toString());
 return E.parseSave(JSON.stringify(sample),now);
}
