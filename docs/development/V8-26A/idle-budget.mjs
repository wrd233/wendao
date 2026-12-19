// Each projected row executes native Store, tower fights and V21 saves. Archive
// comparison recomputes independently rather than trusting reported win counts.
import {build} from 'esbuild';import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile,mkdir} from 'node:fs/promises';import {tmpdir} from 'node:os';
import {resolve,relative,isAbsolute,dirname,join,sep} from 'node:path';import {fileURLToPath,pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {code} from '../V8-25A/lives/native-entry.mjs';import {prefix,run} from './idle-budget-world.mjs';
const checkout=resolve(dirname(fileURLToPath(import.meta.url)),'../../..'),baseSha='5fadb47ad9464a3531b5d9e5db7e52b7a120a13c';
const arg=k=>{const i=process.argv.indexOf(k);return i<0?undefined:process.argv[i+1]},tmp=await mkdtemp(join(tmpdir(),'wd26-budget-'));
const arms=['manual','assisted','observe','mixed'],seeds=[17,42,73],plan=[];
for(const minutes of [5,15,40])for(const visits of [1,2,6])for(const style of arms)
 plan.push({axis:'fixed-day',hours:24,minutes,visits,style,profile:'rich'});
for(const hours of [6,8,28,48])for(const style of arms)
 plan.push({axis:'fixed-attention',hours,minutes:15,visits:1,style,profile:'rich'});
for(const profile of ['rich','eco','still'])for(const style of ['observe','mixed'])for(const returnPath of ['cold','wake'])
 plan.push({axis:'repeat-profile',hours:8,minutes:15,visits:2,style,profile,returnPath,duplicate:true});
for(const background of ['sleep','visible'])plan.push({axis:'cap-control',hours:48,minutes:5,visits:1,style:'observe',profile:'rich',background});
for(const visits of [1,2,6])plan.push({axis:'after-real-loss',hours:24,minutes:15,visits,style:'after-loss',profile:'rich'});
async function gather(dir,label,seedsToUse=seeds,items=plan){
 const output=join(tmp,label+'.mjs');
 await build({stdin:{contents:code+`\nexport {SAVE_KEY} from './src/engine/saveEngine'; export {setPowerMode} from './src/utils/powerProfile';export {touches} from './src/engine/towerInk/geometry';`,
   resolveDir:dir},outfile:output,bundle:true,platform:'node',format:'esm',target:'node24',nodePaths:[join(checkout,'node_modules')],
   define:{'import.meta.env.DEV':'false','process.env.NODE_ENV':'"production"'}});
 const e=await import(pathToFileURL(output).href),rows=[],prefixes=[];
 for(const seed of seedsToUse){const p=prefix(e,seed);prefixes.push(p);for(const c of items)rows.push(run(e,p,c));}
 return {prefixes,rows};
}
function check(data,items=plan,sizes=seeds.length){
 const ids=new Set();assert.equal(data.rows.length,items.length*sizes,'idle26.dataset.exhaustive');
 for(const r of data.rows){
    const id=[r.seed,r.axis,r.hours,r.minutes,r.visits,r.style,r.profile,r.background,r.returnPath].join('/');
    assert(!ids.has(id),'idle26.duplicate-row');ids.add(id);
    assert.equal(r.wall,r.hours*3600000,'idle26.fixed-wall');assert.equal(r.active,r.minutes*60000,'idle26.fixed-attention');
    assert(r.ledger.every((x,i)=>x.wallMs>=0&&x.activeMs<=r.active&&(!i||x.wallMs>=r.ledger[i-1].wallMs)),'idle26.chronology');
    const sum={...r.opening};
    for(const line of r.ledger)for(const [k,d] of Object.entries(line.d))sum[k]=(sum[k]??0)+d;
    for(const key of new Set([...Object.keys(sum),...Object.keys(r.ending)])){
      assert(Math.abs((sum[key]??0)-(r.ending[key]??0))<=1e-7,'idle26.ledger.rollforward.'+key);}
    if(r.style==='after-loss'){let lost=false;for(const b of r.bouts){if(b.react)assert(lost&&!b.auto,'idle26.change-after-real-loss');if(b.outcome==='lost')lost=true;}}
    if(r.style==='observe')assert.equal(r.bouts.length,0,'idle26.no-forced-input');
    for(const b of r.bouts)if(b.outcome==='time-up-no-reward')assert.equal(b.receipt,undefined,'idle26.unfinished-no-loot');
 }
 for(const seed of new Set(data.rows.map(r=>r.seed))){
  const rr=data.rows.filter(r=>r.seed===seed);
  assert.equal(new Set(rr.map(x=>x.sharedSha)).size,1,'idle26.common-initial-bytes');
  const passive=rr.filter(r=>r.axis==='fixed-day'&&r.style==='observe');
  for(const r of passive.slice(1))for(const key of new Set([...Object.keys(r.ending),...Object.keys(passive[0].ending)])){
   const left=r.ending[key]??0,right=passive[0].ending[key]??0;
   if(['qi','spirit','dew'].includes(key))assert(Math.abs(left-right)<=1e-7+1e-12*Math.max(Math.abs(left),Math.abs(right)),'idle26.passive.cut.'+key);
   else assert.equal(left,right,'idle26.passive.discrete-cut.'+key);}
  for(const style of ['observe','mixed']){
   const a=rr.filter(r=>r.axis==='repeat-profile'&&r.style===style);
   // Compare cold opens with visible wakes as well as profiles. These fixtures
   // share both input and publication times, so even the final V21 must match.
   for(const x of a.slice(1)){
    assert.deepEqual(x.ending,a[0].ending,'idle26.return-and-profiles.same-rewards');
    assert.deepEqual(x.bouts,a[0].bouts,'idle26.return-and-profiles.same-fights');
    assert.equal(x.finalV21,a[0].finalV21,'idle26.return-and-profiles.same-v21');
   }
   for(const x of a){const noTime=x.ledger.filter(l=>l.op==='zero-time-reopen');
    assert.equal(noTime.length,x.visits,'idle26.duplicated-every-visit');
    assert(noTime.every(l=>Object.keys(l.d).length===0),'idle26.no-zero-time-delta');
   }
  }
 }
}
function headline(a){return a.rows.filter(r=>r.seed===17&&r.profile==='rich'&&((r.axis==='fixed-day'&&r.visits===1&&r.minutes===15)||r.axis==='cap-control'||(r.axis==='after-real-loss'&&r.visits===1)))
 .map(r=>({axis:r.axis,style:r.style,background:r.background??'sleep',activeMinutes:r.active/60000,worldHours:r.wall/3600000,
 won:r.bouts.filter(x=>x.outcome==='won').length,attempted:r.bouts.length,stones:r.ending.stones,sweeps:r.ending.sweeps,gear:r.ending.owned,dew:r.ending.dew}));}
try{
 const quick=process.argv.includes('--quick'),items=quick?[plan[0],plan[2],plan.at(-3)]:plan;
 const use=quick?[17]:seeds, candidate=await gather(checkout,'candidate',use,items);
 const held=[2039,5471,8821];
 const pair=plan.filter(r=>r.visits===1&&r.minutes===15&&((r.axis==='fixed-day'&&r.style==='manual')||r.axis==='after-real-loss'));
 const candidateBlind=quick?null:await gather(checkout,'candidate-blind',held,pair);
 if(candidateBlind)check(candidateBlind,pair,held.length);
 if(process.argv.includes('--negative'))candidate.rows[0].ending.sweeps++;
 check(candidate,items,use.length);
 const base=arg('--base');let baseline=null,baselineBlind=null;if(base){
   assert.equal(execFileSync('git',['-C',base,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),baseSha,'idle26.base.sha');
   baseline=await gather(base,'base',use,items);check(baseline,items,use.length);
   if(!quick){baselineBlind=await gather(base,'base-blind',held,pair);check(baselineBlind,pair,held.length);
     for(let i=0;i<baselineBlind.rows.length;i++)assert.equal(baselineBlind.rows[i].sharedSha,candidateBlind.rows[i].sharedSha,'idle26.holdout.common-origin');}
   for(let i=0;i<baseline.rows.length;i++)assert.equal(candidate.rows[i].sharedSha,baseline.rows[i].sharedSha,'idle26.before-after.shared-prefix');
 }
 const result={baseSha,version:2,seeds:use,plan:items,held,blindPlan:pair,candidate,baseline,candidateBlind,baselineBlind},file=arg('--out'),checkPath=arg('--check');
 if(checkPath){const archive=JSON.parse(await readFile(checkPath,'utf8'));assert.equal(archive.baseSha,baseSha);assert.deepEqual(archive.plan,items,'idle26.archive.design');assert.deepEqual(archive.candidate,candidate,'idle26.archive.replay');
    assert.deepEqual(archive.candidateBlind,candidateBlind,'idle26.archive.heldout');
    if(baseline){assert.deepEqual(archive.baseline,baseline,'idle26.archive.baseline');assert.deepEqual(archive.baselineBlind,baselineBlind,'idle26.archive.heldout-base');}else if(archive.baseline){check(archive.baseline,items,use.length);if(archive.baselineBlind)check(archive.baselineBlind,pair,held.length);}}
 if(file){assert(isAbsolute(file)&&relative(checkout,file).startsWith('..'+sep),'idle26.output-outside-checkout');await mkdir(dirname(file),{recursive:true});await writeFile(file,JSON.stringify(result)+'\n',{flag:'wx'});}
 console.log(JSON.stringify({ok:true,rows:candidate.rows.length,seeds:use,baseRows:baseline?.rows.length??null,heldout:candidateBlind?.rows.map(r=>[r.seed,r.style,r.bouts.filter(b=>b.outcome==='won').length,r.ending.stones]),headline:headline(candidate)}));
}finally{await rm(tmp,{recursive:true,force:true});}
