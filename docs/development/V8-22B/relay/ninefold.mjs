// Independent reviewer: consume *captured* synthetic input, permute the nine choices,
// then rerun a direct original duel vs. a stopped/reloaded laboratory cursor. Does not bootstrap a live Store.
import {build} from 'esbuild';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../../../',import.meta.url)),[sidecar,v21,externalMatrix]=process.argv.slice(2);if(!sidecar||!v21||!externalMatrix)throw Error('pass sidecarBefore.json nine-after-v21.json matrix.json');
const js=await build({stdin:{contents:`export * from './src/engine/natalCraft/identity';export * from './src/engine/natalCraft/combat';export {makeHordeSetup} from './src/engine/towerFusion';export {parseSave} from './src/engine/saveEngine';export {runInkDuel} from './src/engine/towerInk';`,resolveDir:root},bundle:true,platform:'node',format:'esm',write:false,define:{'import.meta.env.DEV':'false'}});
const g=await import('data:text/javascript;base64,'+Buffer.from(js.outputFiles[0].contents).toString('base64'));
const [raw,game,ref]=await Promise.all([sidecar,v21,externalMatrix].map(s=>readFile(s,'utf8')));
const hash=v=>createHash('sha256').update(typeof v==='string'?v:JSON.stringify(v)).digest('hex');
const header=JSON.parse(raw).header, right={scope:header.scope,who:header.hero,deliberate:true};
const start=g.restoreIdentity(raw,header.scope);assert(start);assert.equal(g.restoreIdentity(raw,'unrelated-deidentified-lab'),null);
const ev=start.evidence.filter(x=>x.kind==='breakthrough'),oid=ev[0].object;assert.equal(ev.length,9);assert.equal(new Set(ev.map(e=>e.rite)).size,9);assert(ev.every(e=>e.object===oid));
const refmap=new Map(JSON.parse(ref).map(r=>[r.mask,r]));const choices=[],digests=new Set(),pop=[]; let oneLedger,zeroLedger;
for(let mask=0;mask<512;mask++){
 let cur=start; const permutation=[4,8,0,6,2,5,1,7,3]; // neither forward nor backward, freshly encode after the third choice
 for(const [slot,n] of permutation.entries()){
  const row=ev[n],op={kind:mask>>n&1?'take':'decline',object:oid,rite:row.rite},q=g.previewChange(cur,header.hero,'review/'+n,op);assert(q.allowed);
  if(slot===0 && mask%64===0){const reject=g.confirmChange(cur,q,right,()=>false);assert(!reject.ok);assert.equal(reject.ledger,cur);assert(!g.confirmChange(cur,q,{...right,deliberate:false}).ok);}
  const next=g.confirmChange(cur,q,right);assert(next.ok);const dup=g.confirmChange(next.ledger,q,right);assert(dup.ok && dup.duplicate);cur=next.ledger;
  if(slot===2){cur=g.restoreIdentity(g.serializeIdentity(cur),header.scope);assert(cur);}
 }
 const f=g.readCraftFacts(cur,oid),expect=ev.filter((_,n)=>mask>>n&1).map(x=>x.rite);assert.deepEqual(f.thunderSources,expect);assert.deepEqual(f.scars,ev.map(x=>x.rite));assert.equal(f.owner,header.hero);
 assert.equal(cur.budget.essence,start.budget.essence-expect.length);assert.equal(cur.budget.stones,start.budget.stones-2*expect.length);
 if(mask===16)oneLedger=cur; if(mask===0)zeroLedger=cur;
 assert.deepEqual(expect,refmap.get(mask).sourceIds);assert.equal(refmap.get(mask).declined,9-expect.length);assert.equal(refmap.get(mask).stonesRemaining,cur.budget.stones);
 assert.deepEqual(refmap.get(mask).owner,f.owner);assert.equal(refmap.get(mask).essenceRemaining,cur.budget.essence);const digest=hash(expect);assert(!digests.has(digest));digests.add(digest);
 pop[expect.length]=(pop[expect.length]??0)+1;choices.push({mask,sources:expect,stones:cur.budget.stones,essence:cur.budget.essence});
}
assert.deepEqual(pop,[1,9,36,84,126,126,84,36,9,1]);assert.equal(g.serializeIdentity(start),raw.trim());
const packed=JSON.parse(game);assert.equal(packed.schemaVersion,21);const s=g.parseSave(game,packed.lastSavedAt);assert(s);const before=hash(s);
const req={floor:41,plan:{form:'sword',stance:'A',auto:false},tape:[{tick:4,input:{type:'hold',hold:true}},{tick:43,input:{type:'hold',hold:false}},{tick:173,input:{type:'hold',hold:true}}]};
const setup=g.makeHordeSetup(s,req.plan,req.floor);const native=g.runInkDuel(setup,req.tape);const laboratory=g.replayTower(s,req);assert.deepEqual(native,laboratory.result);
const invariance={};for(const profile of ['rich','eco','still']){
 const v=g.replayTower(s,{...req,profile});assert.deepEqual(v.result,native);assert.equal(v.trace.length,0);
 invariance[profile]={result:hash(v.result),metrics:hash(v.metrics),time:v.result.ticks};
}
let running=g.stepReplay(g.startReplay(s,req),61),cp=structuredClone(g.checkpoint(running));const loaded=g.restoreReplay(s,req,cp);const final=g.finishReplay(g.stepReplay(loaded,14_400));
assert.deepEqual(final.result,native);assert.deepEqual(final.log,laboratory.log);assert.throws(()=>g.restoreReplay(s,{...req,plan:{...req.plan,stance:'B'}},cp));assert.equal(hash(s),before);
const shape={payload:'thunder',trigger:'return',aim:'origin',hold:0,branches:0,tether:false};
const w=g.openWorkshop(s,oneLedger),q=g.quoteShape(s,oneLedger,w,header.hero,oid,shape,'relay-one-rendition');
assert.deepEqual(q.issues,[]);assert(q.gain?.sources.length===1); const failed=g.confirmShape(s,oneLedger,w,q,right,()=>false);assert(!failed.ok);assert.equal(failed.workshop,w);
const made=g.confirmShape(s,oneLedger,w,q,right);assert(made.ok && !made.duplicate);const dupe=g.confirmShape(s,oneLedger,made.workshop,q,right);assert(dupe.ok && dupe.duplicate);assert.equal(made.workshop.log.length,1);
const notTaken=g.quoteShape(s,zeroLedger,g.openWorkshop(s,zeroLedger),header.hero,oid,shape,'relay-no-evidence');assert(notTaken.issues.length && !notTaken.gain);
assert.throws(()=>g.replayBoundTower(s,zeroLedger,made.workshop,header.hero,oid,req));
const visible={};let expected,expTrace;
for(const profile of ['rich','eco','still']){
 const r=g.replayBoundTower(s,oneLedger,made.workshop,header.hero,oid,{...req,profile});assert(r.trace.length>0);
 const val=hash(r.result),tr=hash(r.trace);if(expected)assert.equal(val,expected);else expected=val;if(expTrace)assert.equal(tr,expTrace);else expTrace=tr;
 visible[profile]={ticks:r.result.ticks,won:r.result.won,allTraceEvents:r.trace.length,visiblePackets:r.view.frames.reduce((n,f)=>n+f.events.length,0),logicalTrace:tr,outcome:val};
}
assert(visible.rich.visiblePackets>visible.still.visiblePackets);assert.equal(hash(s),before);
console.log(JSON.stringify({nature:'synthetic fixed V21 and experimentally captured history, native unmodified duel as control; no app UI or formal progression claim',
 handoff:{identityInput:hash(raw),v21Input:hash(game),referenceMatrix:hash(ref)},scope:header.scope,object:oid,distinctRites:ev.length,accountedMasks:digests.size,allSourceSetsUnique:true,countsByThunder:pop,
 cost:{stonesPerSource:2,essencePerSource:1,onlyExperimental:true},thirdStepRoundtrips:512,idempotentConfirms:512*9,wrongScopeRejected:true,injectedPersistenceFailureKeptOriginal:true,authorMatrixAll512Matched:true,normalizedReviewDigest:hash(choices),
 oneSourceShapedReplay:{source:q.gain.sources,zeroSourceRejected:true,failedPersistenceNoDebit:true,duplicateNoSecondLog:true,profiles:visible},
 independentDuel:{replayInput:req,nativeWon:native.won,ticks:native.ticks,checkpoint:cp.tick,alteredCheckpointInputRejected:true,observedRenderProfiles:invariance,nativeLogDigest:hash(laboratory.log),inputUnchanged:true}},null,2));
