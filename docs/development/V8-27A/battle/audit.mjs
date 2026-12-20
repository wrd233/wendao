import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve,join,relative } from 'node:path';
import {createHash} from 'node:crypto';
const bytesHash=x=>createHash('sha256').update(x,'utf8').digest('hex');
import { arms } from '../../V8-26B/matrix/cases.mjs';
import { stock, opening, get, E,F } from '../../V8-26B/matrix/stock.mjs';
import { runOpened } from '../../V8-26B/matrix/sim.mjs';
import { engine } from '../../V8-22B/combat/api.mjs';
const C=await engine("export {createHuntBattleCoach27,readHuntBattleCosts27} from './src/engine/firstJourney/battleCoach27'; export {witnessTowerDefeat} from './src/engine/firstJourney/diagnosis'");
const schedule=JSON.parse(readFileSync(new URL('../../V8-26B/matrix/schedule.json',import.meta.url),'utf8')).schedule;
const picks=[
  {id:'heavy',floor:45,context:'armored-solo',rep:3},
  {id:'heavy',floor:65,context:'projectiles',rep:1},
  {id:'heavy',floor:81,context:'high-speed-chase',rep:0},
  {id:'heavy',floor:82,context:'high-speed-chase',rep:1},
];
const argv=process.argv.slice(2),negative=argv[0]==='--negative',check=argv[0]==='--check'?argv[1]:null;
const where=negative||check?null:argv[0]==='--emit'?argv[1]:argv[0];
assert(negative?argv.length===1:check?argv.length===2:argv.length<=1||argv.length===2&&argv[0]==='--emit','audit [--emit /new | --check /previous | --negative]');
const evidence=(name,value)=>{
 if(where)writeFileSync(join(where,name),JSON.stringify(value,null,2)+'\n');
 if(check)assert.deepEqual(JSON.parse(JSON.stringify(value)),JSON.parse(readFileSync(join(check,name),'utf8')),'battle.evidence.'+name);
};
if(where){assert(relative(process.cwd(),resolve(where)).startsWith('..')&&!existsSync(where),'new output directory outside checkout');mkdirSync(where,{recursive:true})}
const builds=stock('final',arms.filter(a=>picks.some(p=>p.id===a.id)));
const results=[];
for(const p of picks){
 const arm=arms.find(a=>a.id===p.id), row=builds.get(p.id);
 const spec=schedule.find(c=>c.context===p.context&&(c.validation===p.floor||c.heldout===p.floor))
   ?? schedule.find(c=>c.validation===p.floor||c.heldout===p.floor);
 assert(spec,'schedule context');
 const side=spec.validation===p.floor?'validation':'heldout',{setup,meta}=opening(row,p.floor,spec.realm);
 const fixed=runOpened(setup,meta,arm,side,p.rep,'fixed-adaptive'), moved=runOpened(setup,meta,arm,side,p.rep,'adaptive');
 assert.equal(fixed.row.play.tape,moved.row.play.tape,'same original input');assert.equal(fixed.row.enemy,moved.row.enemy);
 assert(fixed.z.won&&!moved.z.won,'frozen baseline reversal');
 const accepted=get().settleInk(setup,moved.z);assert(accepted);const witness=C.witnessTowerDefeat(get(),get().saveEpoch,setup,moved.z,accepted);assert(witness);
 get().leaveInk(setup);const bytes=()=>E.serializeSave(get(),F.now), held=bytes(),ep={setup,result:moved.z,witness,saveEpoch:get().saveEpoch};
 const coach=C.createHuntBattleCoach27(get,()=>({canStartBattle:true,floor:p.floor}));
 const report=await coach.inspect(ep,{preference:'manual',yieldTurn:async()=>{},study:{objectId:row.record.learner,sourceId:row.record.donorIds.heavy??Object.values(row.record.donorIds)[0]},forge:{species:'relic_venom_gourd',choice:{method:'field',keep:'all'}}});
 assert(report.ok,'real coach rejected: '+report.reason);assert(report.fitted.some(x=>x.key==='iron-set'));
 assert(report.cue,'missing visible cue');assert.equal(report.rows.unchanged.terminal.status,moved.z.reason==='timeout'?'timeout':'lose');
 assert.equal(report.rows.unchanged.terminal.tick,moved.z.ticks);
 assert.deepEqual(Object.keys(report.rows),['unchanged','stand','move','mistimed','hands-off']);
 assert(report.practice);const start=report.practice.view();assert.equal(start.status,'playing');
 assert(report.practice.input({type:'move',x:0,y:0}));const clip=report.practice.step(80);assert.equal(clip.inputs.length,1);assert.deepEqual(report.practice.replay(),start);
 const {practice,isCurrent,close,work,...measured}=report;assert(isCurrent());close();assert.equal(practice.view().status,'closed');assert.equal(bytes(),held,'practice wrote live data');
 const sharedEnd=Math.min(fixed.z.ticks,moved.z.ticks);
 const credited=tape=>tape.filter(x=>x.tick<=sharedEnd).length;
 const out={commonInputHorizon:sharedEnd,originalInputsAtCommonEnd:credited(fixed.z.tape),responsiveInputsAtCommonEnd:credited(moved.z.tape),
  policyExtraIssued:moved.row.play.adapted,pick:{...p,context:spec.context,side,realm:spec.realm},nativeBudget:row.record.remaining,bout:witness.settledBout,enemyHash:meta.enemyDigest,
  beforeReviewV21SHA256:bytesHash(held),afterPracticeV21SHA256:bytesHash(bytes()),oldFixed:{won:fixed.z.won,ticks:fixed.z.ticks,actions:fixed.z.tape.length,HP:fixed.z.hp,standing:fixed.row.studied},
  oldResponsive:{won:moved.z.won,ticks:moved.z.ticks,actions:moved.z.tape.length,HP:moved.z.hp,standing:moved.row.studied},review:{...measured,work:{ticks:work.ticks,cap:work.cap}}};
 evidence(p.id+'-F'+p.floor+'-r'+p.rep+'.json',out);
 results.push({floor:p.floor,rep:p.rep,preControls:[fixed.z.tape.length,moved.z.tape.length],outcomes:[fixed.z.won,moved.z.won],
  proposed:report.primary?.kind??null,reason:report.reason,arms:Object.fromEntries(Object.entries(report.rows).map(([k,v])=>[k,
  {status:v.terminal.status,tick:v.terminal.tick,taken:v.terminal.taken,enemy:v.terminal.enemyHp,standing:v.standingContacts,extra:v.issued}]))});
}
// Fresh native beginner defeat is a positive control against "never give any advice".
const newGame=E.createInitialState(1790000000000,E.seededRandom(3301));
newGame.bestTowerWave=newGame.towerPeakWave=9;newGame.spiritStones=270;F.reset(newGame);
const opening10=get().beginInk({form:'sword',stance:'A',auto:false},10);assert(opening10&&get().launchInk(opening10));
const native10=E.runInkDuel(opening10,[{tick:19,input:{type:'aim',x:-1,y:1}},{tick:35,input:{type:'guard'}}]);
assert(!native10.won);const paid10=get().settleInk(opening10,native10);assert(paid10);
const witness10=C.witnessTowerDefeat(get(),get().saveEpoch,opening10,native10,paid10);assert(witness10);get().leaveInk(opening10);
const before10=E.serializeSave(get(),F.now), c10=C.createHuntBattleCoach27(get);
const f10=await c10.inspect({setup:opening10,result:native10,witness:witness10,saveEpoch:get().saveEpoch},{yieldTurn:async()=>{}});
assert(f10.ok,'true first-life manual loss: '+f10.reason);assert.equal(f10.primary?.kind,'read-tell');assert.equal(f10.localAction?.claim,'paired-improvement');assert.deepEqual(f10.supporting?.samples.map(s=>s.terminal.status),['win','win','win']);
const clip10=f10.practice;assert(clip10);const start10=clip10.view();assert(clip10.input({type:'guard'}));clip10.step(60);assert.deepEqual(clip10.replay(),start10);
assert.equal(E.serializeSave(get(),F.now),before10);
evidence('manual-F10-positive.json',{seed:3301,floor:10,bout:witness10.settledBout,trueLoss:{ticks:native10.ticks,hp:native10.hp,enemy:native10.enemyHp},
  firstChoice:f10.primary,singleGesture:f10.localAction,knownRead:f10.supporting,incrementalForecast:f10.cue,rehearsalOnly:true,unchangedV21SHA256:bytesHash(before10)});f10.close();
assert.equal(results.length,4);
assert.equal(results.filter(x=>x.arms.unchanged.status==='win').length,negative?1:0,'battle.controls.unchanged.false-wins');
evidence('coach-summary.json',results);
console.log(JSON.stringify(results.map(r=>({floor:r.floor,status:r.arms.unchanged.status,proposed:r.proposed,reason:r.reason,physical:r.arms.move.standing}))));
