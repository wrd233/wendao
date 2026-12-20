/** Independent, controlled 26B wardrobe. Classify every known win↔loss flip, not all Tower players. */
import assert from 'node:assert/strict';
import {existsSync,readFileSync,writeFileSync,appendFileSync,mkdirSync} from 'node:fs';
import {join,resolve,relative} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {arms,hash} from '../../V8-26B/matrix/cases.mjs';
import {stock,opening,E,get,F} from '../../V8-26B/matrix/stock.mjs';
import {runOpened} from '../../V8-26B/matrix/sim.mjs';
import {engine} from '../../V8-22B/combat/api.mjs';
const dir=resolve(process.argv[2]??''),out=resolve(process.argv[3]??''),follow=process.argv.includes('--follow');
assert(relative(process.cwd(),out).startsWith('..')&&!existsSync(out),'new outside output directory');mkdirSync(out,{recursive:true});
if(!follow)assert(existsSync(join(dir,'summary.json')),'complete the independent matrix first');
const C=await engine("export {witnessTowerDefeat} from './src/engine/firstJourney/diagnosis';export {compareWitnessedTapes27} from './src/engine/firstJourney/battleCoach27Replay'");
const selected=arms.filter(a=>a.tag==='studied'||a.tag==='hybrid'), builds=stock('final',selected),seen=new Map();
const seenRows=new Set(),total={scheduledLosses:0,scheduledWins:0,uniqueLosses:0,uniqueWins:0,suppressMove:0,
 freeControlWins:0,actions:{stand:0,move:0,silent:0},exclusions:{},matchedPhysicalRows:0};
let at=0;
while(true){
 const lines=readFileSync(join(dir,'pairs.jsonl'),'utf8').split('\n').slice(0,-1);
 for(;at<lines.length;at++){
  const raw=JSON.parse(lines[at]);if(raw.change==='same')continue;
  const key=[raw.id,raw.realm,raw.floor,raw.rep,raw.seed].join(':');
  const rowTag=[key,raw.context,raw.split].join(':');assert(!seenRows.has(rowTag));seenRows.add(rowTag);
  if(raw.responsive.won)total.scheduledWins++;else total.scheduledLosses++;
  if(seen.has(key)){
    const prev=seen.get(key);assert.equal(raw.responsive.native,prev,'physical duplicate changed');
    appendFileSync(join(out,'judgments.jsonl'),JSON.stringify({rowTag,samePhysicalAs:key,verifiedTrace:prev})+'\n');continue;
  }
  seen.set(key,raw.responsive.native);
  const arm=selected.find(a=>a.id===raw.id),built=builds.get(arm.id),{setup,meta}=opening(built,raw.floor,raw.realm);
  const {z,row}=runOpened(setup,meta,arm,raw.split,raw.rep,'adaptive');
  assert.equal(row.native,raw.responsive.native);assert.equal(row.enemy,raw.enemy);
  const accepted=get().settleInk(setup,z);assert(accepted);const witness=C.witnessTowerDefeat(get(),get().saveEpoch,setup,z,accepted);
  get().leaveInk(setup);const pre=E.serializeSave(get(),F.now);
  if(z.won){
    assert.equal(witness,null);total.uniqueWins++;appendFileSync(join(out,'judgments.jsonl'),JSON.stringify({key,rowTag,won:true,notADefeatWitness:true})+'\n');continue;
  }
  assert(witness);total.uniqueLosses++;const current=E.makeHordeSetup(get(),setup,raw.floor);
  assert.equal(current.fingerprint,witness.retryLoadout25.fingerprint);
  const proof=await C.compareWitnessedTapes27(current,z.tape,async()=>{});
  assert.equal(E.serializeSave(get(),F.now),pre);assert.equal(proof.fingerprint,current.fingerprint);
  const r=proof.rows,result=r.unchanged.terminal;
  if(current.fingerprint===setup.fingerprint){assert.equal(result.tick,z.ticks);assert.equal(result.status,z.reason==='timeout'?'timeout':'lose');total.matchedPhysicalRows++;}
  if(proof.avoidMovingForStanding){assert.notEqual(proof.primary?.kind,'move');total.suppressMove++;}
  if(r['hands-off'].terminal.status==='win'||result.status==='win'){assert.equal(proof.primary,null);total.freeControlWins++;}
  if(proof.primary){assert(r[proof.primary.kind].issued);assert.equal(proof.timing.length,2);}
  total.actions[proof.primary?.kind??'silent']++;
  if(proof.reason)total.exclusions[proof.reason]=(total.exclusions[proof.reason]??0)+1;
  const rowOut={key,rowTag,targets:proof.fitted.map(x=>x.key),enemy:meta.enemyDigest,setup:setup.fingerprint,current:current.fingerprint,
    old:{ticks:z.ticks,kind:z.reason,hp:z.hp,enemyHp:z.enemyHp},rows:Object.fromEntries(Object.entries(r).map(([k,v])=>[k,
    [v.terminal.status,v.terminal.tick,v.terminal.hp,v.terminal.enemyHp,v.terminal.hits,v.standingContacts,v.issued]])),
    cue:proof.cue,discardHarmfulMovement:proof.avoidMovingForStanding,primary:proof.primary,reason:proof.reason,noWrite:hash(pre)};
  appendFileSync(join(out,'judgments.jsonl'),JSON.stringify(rowOut)+'\n');
  if(total.uniqueLosses%25===0){console.log('distinct-loss',total.uniqueLosses);writeFileSync(join(out,'partial.json'),JSON.stringify(total)+'\n');}
 }
 if(existsSync(join(dir,'summary.json')) && at===1920)break;
 if(!follow)throw Error('battle.matrix.incomplete');await sleep(3000);
}
assert.equal(total.scheduledLosses,315);assert.equal(total.scheduledWins,26);
assert.equal(total.actions.silent+total.actions.move+total.actions.stand,total.uniqueLosses);
writeFileSync(join(out,'summary.json'),JSON.stringify(total,null,2)+'\n');console.log(JSON.stringify(total));
