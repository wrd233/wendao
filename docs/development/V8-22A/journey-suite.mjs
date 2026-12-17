// Node 24. This consumer never writes expected values or reaches a real save.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFile, writeFile, mkdir, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root=fileURLToPath(new URL('../../../',import.meta.url));
const cli=fileURLToPath(new URL('journey-audit.mjs',import.meta.url));
const expected=JSON.parse(await readFile(new URL('fixtures/journey-expected.json',import.meta.url),'utf8'));
const provided=process.argv.slice(2);
assert(provided.length===0 || (provided.length===2 && provided[0]==='--out'),'usage: node journey-suite.mjs [--out NEW_EXTERNAL_DIRECTORY]');
const out=provided.length ? resolve(provided[1]) : await mkdtemp(join(tmpdir(),'wendao-first-journey-'));
if(provided.length){
  assert(relative(root,out).startsWith('..'+sep),'the output directory must be outside the repository');
  await mkdir(out); // fail, rather than mix a new run into an existing export
}
const read=async(name,at=out)=>JSON.parse(await readFile(join(at,name),'utf8'));
const digest=s=>createHash('sha256').update(s).digest('hex');
const rounds={};
const runner=(role,argv=[],source=null,folder=out,visitHours=12)=>{
  const env={...process.env,JOURNEY_OUTPUT:folder,JOURNEY_SEED:String(expected.seed),JOURNEY_RETURN_HOURS:String(visitHours)};
  if(source)env.JOURNEY_BRANCH=join(out,source);else delete env.JOURNEY_BRANCH;
  const result=spawnSync(process.execPath,[cli,role,...argv],{cwd:root,env,encoding:'utf8',maxBuffer:8*1024*1024});
  if(result.error)throw result.error;
  if(result.status!==0)throw Error(role+' failed ('+result.status+'): '+(result.stderr??'').split('\n').map(s=>s.length<750?s:'[bundled code elided]').slice(-12).join('\n'));
  return JSON.parse(result.stdout);
};
const first=['active','idle','tower','explore','keep','revert'];
for(const role of first)rounds[role]=runner(role,['--life']);
rounds.second=runner('second',[],'journey-active-fork.json');
rounds.returned=runner('returned',[],'journey-active-upper.json');
rounds['fork-ascend']=runner('fork-ascend',[],'journey-active-fork.json');
const firstLife=rounds.active, mark=(r,s)=>r.frames.find(x=>x.label===s), paths={};
for(const [role,r] of Object.entries(rounds)){
  const trace=await read('journey-'+role+'-trace.json');
  const proposals=await read('journey-'+role+'-goals.json');
  const save=await read('journey-'+role+'-save.json');
  assert.equal(r.traceHash,digest(JSON.stringify(trace)),role+' action bytes');
  assert.equal(r.goalHash,digest(JSON.stringify(proposals)),role+' proposal bytes');
  for(let i=1;i<trace.length;i++)assert(trace[i].atMs>=trace[i-1].atMs,role+' clock reversal');
  assert(r.goalReads>=trace.length,role+' each accepted action is reconsidered');
  assert.equal(save.schemaVersion,21);
  if(role!=='fork-ascend'){
    for(const minutes of [5,15,30,60])assert.equal(mark(r,minutes+'min')?.t,minutes*60,role+'/'+minutes);
    assert.deepEqual(r.mutants,expected.mutants,role+' deliberate bad implementations');
  }
  if(first.includes(role)){
    assert.equal(mark(r,'new').life,1,role);
    assert.equal(mark(r,'new').realm[0],0,role);
    assert.equal(mark(r,'first-comparable').floor>0,true);
    if(role!=='tower'){
      assert.equal(save.realmIndex,11,role+' ascension');
      assert.equal(save.ascensionCount,1);
      assert.equal(save.reincarnationCount,0);
      assert(trace.some(e=>e.action==='mirror-fight'&&e.result==='victory'));
      assert(trace.some(e=>e.action==='guard'&&e.strike>=8));
      assert(trace.some(e=>e.action==='buy-wonder'));
      assert(trace.some(e=>e.action==='install-second'));
    }
  }
  paths[role]={from:r.source,until:r.end.time,realm:r.end.realm,life:save.reincarnationCount+1,
    firstDrop:mark(r,'first-drop')?.t??null,firstCompare:mark(r,'first-comparable')?.t??null,
    firstDefeat:mark(r,'first-defeat')?.t??null,foundation:mark(r,'first-major')?.t??null,
    goldenCore:mark(r,'golden-core')?.t??null,ascension:mark(r,'ascension')?.t??null,
    actionCount:r.events,proposalReads:r.goalReads,proposalChanges:r.goalTransitionCount,
    traceHash:r.traceHash,proposalHash:r.goalHash,
    seconds:{combat:+r.combatSeconds.toFixed(3),foreground:+r.foregroundSeconds.toFixed(3),includingRitual:+r.stageTimerSeconds.toFixed(3),away:r.waitSeconds}};
}
for(const [markId,exp] of Object.entries(expected.activeEarly)){
  const f=mark(firstLife,markId);assert(f,markId);assert.deepEqual([f.t,...f.realm,f.floor],exp,markId);
}
assert.equal(rounds.idle.counters.meditate??0,0);
assert.equal(mark(rounds.idle,'5min').floor,0);
assert(mark(rounds.idle,'first-major').realm[0]===2);
assert.equal(rounds.keep.counters.equip??0,0);
assert.equal(rounds.keep.counters.revert??0,0);
assert.equal(rounds.keep.trackingEvents.at(-1).after,'off');
assert.equal(rounds.explore.counters['chapter-choice'],1);
assert.equal(rounds.explore.trackingEvents.at(-1).after,'gates');
assert.equal(rounds.revert.counters.revert,1);
const reverted=(await read('journey-revert-trace.json')).find(e=>e.action==='gear-decision');
assert.deepEqual([reverted.id,reverted.equipped,reverted.decision],expected.reverted);
const towerTrace=await read('journey-tower-trace.json');
const failed=towerTrace.findIndex(e=>e.action==='bout'&&!e.win),loss=towerTrace[failed];
const retry=towerTrace.slice(failed+1).find(e=>e.action==='bout');
assert.deepEqual([loss.floor,loss.win,loss.auto,retry.floor,retry.win,retry.auto],expected.towerRetry);
assert.equal(rounds.tower.end.best,100);
// The accepted witness proves the outcome, not *why* the player died. Retry is actionable while its underlying cause is unknown.
assert.equal(mark(rounds.tower,'first-defeat').block,'unknown');
assert.equal(mark(rounds.tower,'first-defeat').failureRetry,15);
assert(mark(firstLife,'first-rite-timer').forcedWaitSec>0);
assert(towerTrace.some(e=>e.action==='recovery'&&e.subject===15&&e.offeredAction==='retry-same-floor'&&e.cause===null));
assert(towerTrace.some(e=>e.action==='scope-control'&&e.elapsedSeconds===43200));
assert(mark(rounds.tower,'voluntary-scope-stop'));
for(const id of ['pocket','laws'])assert(rounds.tower.end.gaps.some(g=>g[0]===id&&g[1]===0));
const fork=await read('journey-active-fork.json'),upper=await read('journey-active-upper.json');
assert.equal(digest(fork.bytes),fork.sha);
assert.equal(digest(upper.bytes),upper.sha);
assert.equal(rounds.second.source,fork.sha);
assert.equal(rounds['fork-ascend'].source,fork.sha);
assert.equal(rounds.returned.source,upper.sha);
assert.equal(paths.second.life,2);
assert.equal(paths.returned.life,2);
assert.equal(mark(rounds.second,'new').era,0);
assert.equal(mark(rounds.returned,'new').era,1);
assert.equal(rounds['fork-ascend'].end.realm,11);
const reopenedUpper=await read('journey-fork-ascend-upper.json');
for(const id of ['sha','bytes','now','rng'])assert.equal(reopenedUpper[id],upper[id],'continuous and resumed ascension must match: '+id);
const sow=await read('journey-sowing-control.json');assert(sow.geometryUnchanged&&sow.noChargeOnRepeat);
assert.equal(sow.syntheticFork,fork.sha);
// Run the full first lifetime a SECOND time in another process with a fresh localStorage.
const secondDir=join(out,'repeat-active');await mkdir(secondDir);
const repeated=runner('active',['--life'],null,secondDir);
assert.deepEqual(repeated,firstLife,'independent full-life replay diverged');
// One changed host policy, NOT a buff or change to a player's economy: revisit every 2h instead of 12h.
const alternativeDir=join(out,'two-hour-returns');await mkdir(alternativeDir);
const alternative=runner('active',['--life'],null,alternativeDir,2);
assert.equal(alternative.end.realm,11,'two-hour visits must earn ascension');
assert.deepEqual(alternative.frames.filter(x=>x.t<=3600),firstLife.frames.filter(x=>x.t<=3600),'changing future visits cannot change early play');
const visits=[firstLife,alternative].map(x=>({intervalHours:x.visitHours,ascensionAt:x.end.time,netAwaySeconds:x.waitSeconds,
  activeCommands:x.frames.at(-1).hostActions,shopRerolls:x.counters['browse-market'],paidWonder:x.counters['buy-wonder'],terminalQi:x.end.qi}));
const manifest={schema:1,base:expected.base,seed:expected.seed,hostStartMs:expected.hostStartMs,scope:'isolated-v21-true-actions',
  commonForkSha256:fork.sha,postAscensionSha256:upper.sha,forkResumeByteEqual:true,terminalHostRng:upper.rng,sowingControl:sow,
  checkpointMinutes:[5,15,30,60],deterministic:true,mutants:expected.mutants,paths,visits};
await writeFile(join(out,'journey-index.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({evidenceDirectory:out,...manifest},null,2));
