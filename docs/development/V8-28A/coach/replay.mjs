// From the repo root. --baseline runs identical externally located harness on a clean fixed-base clone.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync,appendFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {scores,validate,pairedDrift,validateEdges,validatePublic} from './stats.mjs';
const here=dirname(fileURLToPath(import.meta.url)), args=process.argv.slice(2), full=args.includes('--full'), quick=!full;
const outIndex=args.indexOf('--out'),out=outIndex>=0?resolve(args[outIndex+1]):mkdtempSync(join(tmpdir(),'wendao-coach28-'));
const H=x=>createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
function packRows(p){return gunzipSync(readFileSync(p)).toString().trim().split('\n').map(x=>JSON.parse(x));}
const checked=join(here,'matched-losses.ndjson.gz'), archive=join(here,'evidence.json');
if(args.includes('--check')||args.includes('--negative')){
 const edges=JSON.parse(readFileSync(join(here,'edges.json'),'utf8'));validateEdges(edges);
 const rows=packRows(checked), report=JSON.parse(readFileSync(archive,'utf8'));
 assert.equal(H(readFileSync(checked)),report.compressedSHA256,'coach.archive-digest');
 assert(rows.every(r=>r.officialAdoption),'coach.native-adoption-required');assert.deepEqual(validate(rows),report.measured,'coach.recomputed-distribution');
 assert.equal(H(readFileSync(join(here,'edges.json'))),report.edgeSHA256,'coach.edge-archive');
 assert.equal(H(readFileSync(join(here,'public.json'))),report.publicSHA256,'coach.public-archive');
 const published=JSON.parse(readFileSync(join(here,'public.json'),'utf8'));validatePublic(published);
 for(const n of ['samples.json','polish.json','frozen.json'])assert.equal(H(readFileSync(join(here,n))),report.supportingDigests[n],'coach.missing-supporting-observation');
 const pair=packRows(join(here,'baseline.ndjson.gz'));
 assert.equal(H(readFileSync(join(here,'baseline.ndjson.gz'))),report.baselineSHA256,'coach.baseline-archive');
 assert.equal(pair.length,rows.length,'coach.missing-baseline-row');
 for(let i=0;i<rows.length;i++)assert.deepEqual([pair[i].case,pair[i].identity,pair[i].arms.control.trace],[rows[i].case,rows[i].identity,rows[i].arms.control.trace],'coach.wrong-old-opponent');
 assert.deepEqual(validate(pair),report.baseMeasured,'coach.baseline-recomputed');
 for(const [k,v] of Object.entries(pairedDrift(pair,rows)))assert.deepEqual(report[k],v,'coach.changed-old-new-tradeoff');
 if(args.includes('--negative')){
  const forced=(edit,why)=>{const copy=structuredClone(rows);edit(copy);assert.throws(()=>validate(copy),why,'negative must fail for specified fact');};
  forced(a=>a.splice(0,a.length-1),/coach.missing-matched-losses/);
  forced(a=>{a[0].arms.reverse.roster='swapped-foe'},/coach.enemy-mismatch/);
  forced(a=>{a[1].identity=a[0].identity},/coach.duplicate-physical/);
  forced(a=>{a[0].officialLoss=false},/coach.not-an-accepted-loss/);
  forced(a=>{a[0].arms.adopt.outcome='slain';a[0].claim='win'},/coach.fake-win/);
  forced(a=>{a[0].cue=[[40,38,50,'dash']]},/coach.future-cue/);
  forced(a=>{const r=a.find(x=>x.claim==='improvement');r.arms.adopt.ticks=r.arms.control.ticks-1},/coach.false-improvement/);
  forced(a=>{a[0].inputBudget=17},/coach.different-input-budget/);
  const paid=structuredClone(edges);paid.examples.find(r=>r.label==='F30-pure-assist-wallet-12').offer.action='retry';
  assert.throws(()=>validateEdges(paid),/coach.silent-reserve-price/);
  const ownership=structuredClone(edges);ownership.examples.find(r=>r.label==='F20-accepted-F5-drop-not-catalogue').offer.objectId=null;
  assert.throws(()=>validateEdges(ownership),/coach.faked-owned-retry/);
  const routed=structuredClone(published);routed.rows[1].cases.inspect.target='combat';
  assert.throws(()=>validatePublic(routed),/coach.inspect-must-not-navigate/);
 }
 console.log(JSON.stringify({ok:true,mode:args.includes('--negative')?'eleven-specified-negative-controls':'independent-recalculation',pairs:rows.length,native:report.measured.nativeNewAdoptions}));process.exit(0);
}
const {E,get,stock,lossCase,old,now,quiet,blind28,run,policyFor,maxInputs,round,mount,snapshot,disk,base,sourceClosure}=await import('./arena.mjs');
const floors=[5,10,15,20,22,24,25,27,30,32,35,36,40,45,50,54,55];
const sch=[];for(let rep=0;rep<64;rep++)for(const floor of floors)for(const kit of [0,1])sch.push({floor,kit,rep});
const seen=new Set,rows=[],b=stock(),probes=[];let total=0,won=0,dup=0,failed=0;
const oldPath=process.env.V828_COACH_BASE_ROWS||(!old&&existsSync(join(here,'baseline.ndjson.gz'))?join(here,'baseline.ndjson.gz'):null);
const oldIndex=oldPath?new Map(packRows(oldPath).map(r=>[r.case,r])):null;
const command=process.argv.join(' ');mkdirSync(out,{recursive:true});
const raw=join(out,'matches.ndjson');assert(!existsSync(raw),'fresh output required');
const option=(floor,eventId,action,facts,objectId)=>({floor,eventId,action,facts,objectId});
for(const id of sch){
 if(rows.length>=(quick?4:576))break;
 const {floor,kit,rep}=id;total++;
 const {S,actual,settled,ep,A,bank}=lossCase(b,id);
 if(actual.z.won){won++;continue;}
 const identity=H([S.fingerprint,actual.summary.roster,actual.summary.trace]);
 if(seen.has(identity)){dup++;continue;}seen.add(identity);
 const ref=E.makeHordeSetup(get(),S,floor),tape=actual.z.tape;
 const blind=run(ref,blind28(112700+rep+floor*11+kit));
 // A different, visible-response manual policy reserves up to eight inputs. Native assist gets no manual presses.
 const manualSetup=E.makeHordeSetup(get(),{...S,auto:false},floor), assistSetup=E.makeHordeSetup(get(),{...S,auto:true},floor);
 for(const a of [ref,manualSetup,assistSetup])assert.deepEqual(a.enemy,S.enemy,'enemy changed with policy');
 const script=await E.readDrill26(manualSetup,tape,0,quiet),manual=run(manualSetup,script.result.tape),auto=run(assistSetup,[]);
 const same=run(ref,tape), beforeRead=snapshot();let offer,failure=null,baseReason=null;
 if(old){
  const c=E.createHuntBattleCoach27(get),v=await c.inspect(ep,{yieldTurn:quiet,preference:S.auto?'assist':'manual'});
  if(!v.ok){offer=option(floor,'','', {reason:v.reason,category:'insufficient'});failure=v.reason;}
  else{
   const why=v.supporting?'respond-to-visible-tell':v.localAction?.kind==='stand'?'hold-position-at-visible-threat':v.localAction?.kind==='move'?'leave-visible-threat':v.reason??'no-reliable-gain';
   const i=v.localAction?.input;
   offer=option(floor,'',v.primary?'retry':null,{reason:why,category:v.primary?'execution':'insufficient',...(i&&{inputTick:i.tick,pointX:i.input.x,pointY:i.input.y}),...(v.cue&&{cueStart:v.cue.observed,cueEnd:v.cue.until})});
   v.close();
  };c.close();
 }else{
  assert(A&&A.eventId,'missing actual accepted Store receipt');
  const reading=E.readCoach28(get(),A);assert(reading?.action==='inspect');
  const prepared=await E.prepareCoach28(get,E.readAcceptedTower28,A.eventId,{yieldTurn:quiet});
  if(!prepared.ok){failure=prepared.reason;failed++;}
  offer=prepared.ok?E.readCoach28(get(),A):option(floor,A.eventId,null,{category:'insufficient',reason:failure});
 }
 assert.equal(snapshot(),beforeRead,'coach mutated V21');assert.equal(disk(),bank,'coach touched disk');
 let policy=await policyFor(offer,ref,tape),adoptSetup=ref;
 if(offer.facts.reason==='owned-original-changes-outcome'){
  const q=E.applyLifetime(get(),{kind:'equip',id:offer.objectId});assert(q.ok);adoptSetup=E.makeHordeSetup({...get(),...q.patch},S,floor);
 }
 assert.deepEqual(adoptSetup.enemy,S.enemy,'candidate changed the foe');
 const adopt=run(adoptSetup,policy.good), reverse=run(ref,policy.wrong);
 if(offer.action==='navigate'||offer.action==='retry'){
  if(offer.facts.flipped!==undefined)assert.equal(adopt.z.won,offer.facts.flipped,'advice did not reproduce claimed win');
  if(offer.facts.candidateTicks!==undefined)assert.equal(adopt.z.ticks,offer.facts.candidateTicks,'advice did not reproduce claimed terminal');
 }
 // Confirm real native retry for EACH candidate arm, not only cherry-picked wins.
 let officialAdoption=null;
 if(!old){
  if(offer.action==='navigate'&&offer.objectId){
   const q=E.previewOriginalAction23({type:'life',action:{kind:'equip',id:offer.objectId}});assert(q.ok);assert(E.commitOriginalAction23(q.ticket,{deliberate:true}).ok);
  }
  const re=get().beginInk({form:S.form,stance:S.stance,auto:S.auto},floor);
  assert(re&&re.fingerprint===adoptSetup.fingerprint&&get().launchInk(re),'refused matched actual retry');
  const played=run(re,policy.good);assert.equal(played.summary.trace,adopt.summary.trace,'retry/rehearsal divergence');
  assert(get().settleInk(re,played.z));assert(!get().settleInk(re,played.z));get().leaveInk(re);
  officialAdoption=played.summary.trace;
 }
 const caseName=[floor,kit,rep].join(':'),prev=oldIndex?.get(caseName);
 if(oldIndex){assert(prev,'no paired frozen control');assert.equal(prev.identity,identity,'different observed trace from baseline');assert.equal(prev.arms.control.trace,same.summary.trace);baseReason=prev.offer;}
 const row={case:caseName,identity,setup:S.fingerprint,postSetup:ref.fingerprint,inputsHash:H(tape),
   plan:{form:S.form,stance:S.stance,auto:S.auto},split:floor%3===0?'holdout':'discovery',
   stratum:(kit?'earned-blades':'starter')+':'+(S.auto?'assisted':'manual')+':'+(floor<=20?'early':'deep'),
   ending:actual.z.reason,initial:actual.summary,arms:{control:same.summary,manual:manual.summary,auto:auto.summary,blind:blind.summary,adopt:adopt.summary,reverse:reverse.summary},
   inputBudget:maxInputs,officialLoss:true,officialAdoption,noWrite:true,sameKit:S.fingerprint===ref.fingerprint,pairedOld:!!prev,
   offer:offer.action?offer.facts.reason:'silent',category:offer.facts.category,
   claim:offer.action?(adopt.z.won?'win':'improvement'):'none',reason:offer.facts.reason,baseReason,
   cue:policy.observed??null,chosenId:offer.objectId??null,prepFailure:failure};
 validate([row],false);rows.push(row);appendFileSync(raw,JSON.stringify(row)+'\n');
 if(rows.length<5||!!row.officialAdoption&&row.claim==='win'&&probes.length<8)probes.push({case:caseName,tape,offer,summary:row.arms});
 if(rows.length%64===0)console.log(JSON.stringify({acceptedLosses:rows.length,attempted:total,elapsed:Math.floor(process.uptime())}));
}
const summary=validate(rows,full);
if(args.includes('--record-candidate'))assert(full&&outIndex>=0,'capture needs --full --out');
if(full&&!old&&!args.includes('--record-candidate')&&existsSync(checked))assert.deepEqual(rows,packRows(checked),'coach.full-records-changed');
writeFileSync(join(out,'matched.ndjson.gz'),gzipSync(readFileSync(raw),{level:9}));
writeFileSync(join(out,'summary.json'),JSON.stringify({protocol:1,base,old,sourceClosure,command:command.slice(command.indexOf('replay.mjs')),node:process.version,
   simulatedWorlds:false,attempted:total,startingWins:won,duplicatePhysicalLosses:dup,prepFailures:failed,seconds:round(process.uptime()),
   sourceFive:b.journey,method:'finite-V21-controlled-matched-losses',summary},null,2)+'\n');
writeFileSync(join(out,'examples.json'),JSON.stringify(probes,null,2)+'\n');
if(!old){const p=spawnSync(process.execPath,[join(here,'public.mjs')],{stdio:'inherit'});assert.equal(p.status,0,'coach.published-adapter-replay');}
if(full&&!old){const e=spawnSync(process.execPath,[join(here,'edges.mjs')],{stdio:'inherit'});assert.equal(e.status,0,'coach.full-targeted-edge-replay');}
console.log(JSON.stringify({out,cases:summary.pairs,accepted:summary.nativeNewAdoptions,offers:summary.offers,claims:summary.claims,arms:Object.fromEntries(['manual','auto','blind','adopt','reverse'].map(n=>[n,scores(rows,n).winFlip]))}));
