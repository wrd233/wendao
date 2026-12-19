import {build} from 'esbuild';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';import assert from 'node:assert/strict';
const a=process.argv.slice(2),arg=(id)=>a.includes(id)?a[a.indexOf(id)+1]:null;
const checkpoints=[60,180,300,600,1200,1800,3600];
function validate(box,role){
 assert.equal(box.rows.length,21,'opening.rows');
 for(const r of box.rows){
  const key=`opening.${role}.${r.seed}.${r.policy}`;
  assert.deepEqual(r.snap.map(x=>x.at),checkpoints,key+'.minute');
  assert(r.firstReturn.keyPresent&&r.firstReturn.stonesAfter>=r.firstReturn.stonesBefore,key+'.restart');
  assert.equal(r.firstReturn.elapsedSec,28800,key+'.eight-hours');assert.equal(r.firstReturn.localOwner,'return-summary',key+'.return-owner');
  if(r.policy==='freedom')assert(r.snap.every(x=>x.primary===null),key+'.quiet');
  if(r.policy==='skipped-breath'||r.policy==='idle'||r.policy==='freedom')
    assert(r.snap.every(x=>x.manualRecord===null)&&r.firstReturn.opening===null,key+'.never-faked-meditation');
  if(r.policy==='freedom'||r.policy==='idle')continue;
  assert(r.events.some(e=>e.event==='bout'&&e.floor===5),'missing native fight');
  assert(r.rematched&&r.events.some(e=>e.event==='comparison'),key+'.observed-rematch');
  const last=r.events.filter(e=>e.event==='bout'&&e.floor===5).at(-1);
  assert(last?.won&&last.delta.newIds.length===0&&Object.keys(last.delta.herbs).length===0,key+'.no-repeat');
  assert(r.cross.foundation.did!==null&&r.cross.foundation.did<3600,key+'.actual-foundation');
  if(role==='candidate')assert.notEqual(r.firstReturn.afterDismiss?.reason,'compare-gear',key+'.no-old-relic-recast-as-drop');
  if(role==='candidate'&&r.policy==='skipped-breath'){
   assert.equal(r.maxInterval.priorBreath,0,key+'.no-repeated-gesture');
   assert(r.snap.slice(-3).every(x=>x.primary?.reason==='cultivation-gap'),key+'.resume-after-foundation');
  }
  if(role==='candidate'&&r.policy==='paid-tracking'){
   const after=r.actions.find(a=>a.name==='claim-pinned').after;assert(after.primary?.status!=='complete',key+'.stale-pursuit');
  }
 }
}
function summary(x){
 return x.rows.map(r=>({seed:r.seed,policy:r.policy,checkpoints:r.snap.length,
  firstWin:r.events.find(e=>e.event==='bout'&&e.won)?.at??null,lost:r.cross['first-loss'].did,
  firstGear:r.cross['effective-drop'].did,foundation:r.cross.foundation.did,rematch:r.cross.rematch.did,
  staleSec:r.maxInterval.stale,noDecisionSec:r.maxInterval.noDecision,invalidResourceSec:r.maxInterval.noResource,
  deliberateQuietSec:r.maxInterval.closed,firstReturn:{floor:r.firstReturn.floor,stoneDelta:r.firstReturn.stonesAfter-r.firstReturn.stonesBefore}}));
}
function compact(all){
 const phases={};
 for(const role of ['base','candidate']){
  const rows=all[role].rows,byPolicy={};
  for(const policy of ['equip','keep','revert','paid-tracking','skipped-breath','idle','freedom']){
   const batch=rows.filter(r=>r.policy===policy);
   const max={};for(const field of Object.keys(batch[0].maxInterval))max[field]=Math.max(...batch.map(r=>r.maxInterval[field]));
   byPolicy[policy]={maxSeconds:max,firstFoundation:batch.map(r=>r.cross.foundation.did),
     afterReturn:batch.map(r=>r.firstReturn.afterDismiss?.reason??null)};
  }
  const example=rows.find(r=>r.seed===17&&r.policy==='equip');
  const fifth=example.events.filter(e=>e.event==='bout'&&e.floor===5&&e.won);
  phases[role]={routes:rows.length,actions:rows.reduce((n,r)=>n+r.actions.length,0),
    checkpoints:rows.reduce((n,r)=>n+r.snap.length,0),byPolicy,
    example:{cross:example.cross,gear:example.events.find(e=>e.event==='comparison'),fifthWins:fifth.map(t=>t.delta)}};
 }
 return {version:1,baseCommit:'2aa5b7a2642f356beebad39e4a5ac1768a948130',seeds:[17,42,73],minutes:checkpoints.map(x=>x/60),phases};
}
function checkFacts(f){
 assert.equal(f.baseCommit,'2aa5b7a2642f356beebad39e4a5ac1768a948130','opening.fixed-base');
 for(const [role,r] of Object.entries(f.phases)){
  assert.equal(r.routes,21,'opening.'+role+'.routes');assert.equal(r.checkpoints,147,'opening.'+role+'.checkpoints');
  assert.equal(r.byPolicy.freedom.maxSeconds.closed,3600,'opening.'+role+'.voluntary-freedom');
  assert.equal(r.example.fifthWins.length,2,'opening.'+role+'.two-real-victories');
  assert.deepEqual(r.example.fifthWins[1],{herbs:{},stones:0,newIds:[]},'opening.'+role+'.refight');
 }
 const {base:b,candidate:c}=f.phases;
 for(const [policy,key] of [['equip','noDecision'],['paid-tracking','stale'],['skipped-breath','priorBreath'],['skipped-breath','noDecision']]){
  assert(b.byPolicy[policy].maxSeconds[key]>0,'opening.base.control.'+policy+'.'+key);
  assert.equal(c.byPolicy[policy].maxSeconds[key],0,'opening.final.'+policy+'.'+key);
 }
 assert(b.byPolicy['skipped-breath'].afterReturn.every(x=>x==='compare-gear'),'opening.base.old-sword-control');
 assert(c.byPolicy['skipped-breath'].afterReturn.every(x=>x!=='compare-gear'),'opening.final.no-old-sword');
}
if(a.includes('--verify-summary')){
 const f=JSON.parse(await readFile(new URL('./guidance-facts.json',import.meta.url),'utf8'));checkFacts(f);
 console.log('opening-25: stored 42-route summary verified (raw: --check <hour-pair.json> --against-summary)');process.exit(0);
}
if(a.includes('--stars')){
 const root=process.cwd(),out=await mkdtemp(join(arg('--out')??tmpdir(),'guidance25-stars-'));
 const dest=join(out,'star.cjs'),source=await readFile(new URL('./guidance-stars.fixture.ts',import.meta.url),'utf8');
 await build({stdin:{resolveDir:root,contents:source.replaceAll("'SRC/","'"+root+"/src/"),loader:'ts'},bundle:true,platform:'node',
   format:'cjs',target:'node24',outfile:dest,logLevel:'silent',define:{'import.meta.env.DEV':'false'}});
 const raw=JSON.parse(execFileSync(process.execPath,[dest],{encoding:'utf8'}).trim().split('\n').at(-1));
 await writeFile(join(out,'star-check.json'),JSON.stringify(raw,null,2)+'\n');
 console.log(JSON.stringify({observed:raw.rows.length,declined:raw.rows.filter(r=>r.decision==='no-measurable-change').length,evidence:out}));process.exit(0);
}
if(arg('--check')){
 const all=JSON.parse(await readFile(arg('--check'),'utf8'));if(a.includes('--negative')){
  all.candidate.rows.find(r=>r.policy==='skipped-breath').snap[0].manualRecord='complete';
 }validate(all.base,'base');validate(all.candidate,'candidate');const f=compact(all);checkFacts(f);
 if(a.includes('--against-summary'))assert.deepEqual(f,JSON.parse(await readFile(new URL('./guidance-facts.json',import.meta.url),'utf8')),'opening.raw-vs-committed');
 console.log(a.includes('--print-summary')?JSON.stringify(f,null,2):'opening-25: 42 hour routes verified');process.exit(0);
}
if(!arg('--base'))throw Error('usage: node docs/development/V8-25A/guidance-audit.mjs --base <fixed-base-worktree> [--out <existing-outside-directory>]');
const out=await mkdtemp(join(arg('--out')??tmpdir(),'guidance25-'));console.log('evidence:',out);
const body=await readFile(fileURLToPath(new URL('./guidance-hour.fixture.ts',import.meta.url)),'utf8');
async function collect(root,label){
 const dest=join(out,label+'.cjs');
 await build({stdin:{resolveDir:root,contents:body.replaceAll("'SRC/","'"+root+"/src/"),loader:'ts'},bundle:true,platform:'node',
   format:'cjs',target:'node24',outfile:dest,logLevel:'silent',define:{'import.meta.env.DEV':'false'}});
 const raw=execFileSync(process.execPath,[dest],{encoding:'utf8',maxBuffer:48e6});
 const x=JSON.parse(raw.trim().split('\n').at(-1));await writeFile(join(out,label+'.json'),JSON.stringify(x));validate(x,label);return x;
}
const base=await collect(resolve(arg('--base')),'base'),candidate=await collect(process.cwd(),'candidate');
const pair={base,candidate};await writeFile(join(out,'hour-pair.json'),JSON.stringify(pair));
const short={base:summary(base),candidate:summary(candidate)};
await writeFile(join(out,'hour-summary.json'),JSON.stringify(short,null,2)+'\n');
console.log(JSON.stringify({rows:42,checkpoints:294,actions:[base,candidate].map(r=>r.rows.reduce((n,x)=>n+x.actions.length,0)),evidence:out}));
