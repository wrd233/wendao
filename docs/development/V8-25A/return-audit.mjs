// Uses actual V21 sessions and Store.tick. Never changes baselines or writes in the checkout.
// --base <exact composite checkout>; --out <new external file> or --check <existing>; --inject window.
import { build } from 'esbuild';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { mkdir,mkdtemp,readFile,rm,writeFile } from 'node:fs/promises';
import { resolve,join,relative,dirname,isAbsolute } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
const here=fileURLToPath(new URL('.',import.meta.url)),root=resolve(here,'../../..'),tmp=await mkdtemp(join(tmpdir(),'v825-return-audit-'));
const baseSHA='2aa5b7a2642f356beebad39e4a5ac1768a948130',arg=k=>{const i=process.argv.indexOf(k);return i<0?null:process.argv[i+1]};
const file=arg('--out'),base=arg('--base'),inject=arg('--inject'),load=createRequire(import.meta.url);
if(inject && inject!=='window')throw Error('unknown return injection');
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
async function code(label,src){
  const text=(await readFile(join(here,'return-session.ts'),'utf8')).replaceAll('../../../src/',join(src,'src')+'/');
  const output=join(tmp,label+'.cjs');
  await build({stdin:{contents:text,resolveDir:src,loader:'ts'},bundle:true,platform:'node',format:'cjs',target:'node24',outfile:output,
    define:{'import.meta.env.DEV':'false','process.env.NODE_ENV':'"production"'}});
  return load(output);
}
function same(a,b,k){
  if(typeof a==='number'&&typeof b==='number'){
    const continuous=/\.(qi|spirit|temper|dew|seconds|progressSec|elapsedSec|sweepCarry|caveRemainder|dispatchRemainder)$/.test(k)||k.includes('.warmed.');
    if(!continuous || (Number.isInteger(a)&&Number.isInteger(b))){assert.equal(b,a,k);return;}
    assert.ok(Number.isFinite(a)&&Number.isFinite(b)&& Math.abs(a-b)<=1e-7+1e-12*Math.max(Math.abs(a),Math.abs(b)),k+': '+a+' / '+b);return;
  }
  if(a!==null&&b!==null&&typeof a==='object'&&typeof b==='object'){
    assert.deepEqual(Object.keys(b).sort(),Object.keys(a).sort(),k+'.fields');
    for(const field of Object.keys(a))same(a[field],b[field],k+'.'+field);
  }else assert.deepEqual(b,a,k);
}
try {
  const p=await code('current',root),hours=[8,7,8,9];
  const events=p.restart(hours,!!inject),control=p.restart([8,9]);
  assert.deepEqual(events.map(v=>v.sweeps),[120,120,120,135],'return.restart.paid-window.sweeps');
  assert.deepEqual(events.map(v=>v.stones),[571,571,571,633],'return.restart.paid-window.stones');
  assert.deepEqual(events.map(v=>v.elapsed),[28800,0,0,3600],'return.restart.next-hour');
  same(events[0].stocks,events[2].stocks,'return.restart.held');
  same(control[1].stocks,events[3].stocks,'return.restart.control');
  const modes=['rich','eco','still'],rows=[];
  for(const seed of [17,42,73])for(const hours of [1,8])for(const mode of modes){
    const row=p.parity(seed,hours,mode);
    for(const route of ['online','sliced','mixed'])same(row.whole,row[route],['return.parity',seed,hours,mode,route].join('.'));
    if(mode!=='rich')same(row.whole,rows.find(r=>r.seed===seed&&r.hours===hours&&r.power==='rich').whole,'return.profile');
    if(row.realInput)assert.ok(row.realInput.manualPulse.after>row.realInput.manualPulse.before,'return.manual.actual');
    rows.push(row);
  }
  assert.equal(new Set(rows.map(r=>r.whole.clock.seed)).size,3,'return.parity.distinct-native-streams');
  const cost=p.storageCost();
  assert.deepEqual(cost.statuses,Array(4).fill('ready'),'return.storage.writes');
  assert.equal(cost.writes.at(-1),1,'return.storage.identical-primary-probe');
  assert.equal(cost.witnessKeys,1,'return.storage.prune');
  const previousTZ=process.env.TZ, zones={};
  try{
    for(const tz of ['UTC','Asia/Kathmandu','America/Los_Angeles']){
      process.env.TZ=tz;const got=p.restart([24,22,24,25]);zones[tz]=got.map(x=>({hour:x.hour,sweeps:x.sweeps,stones:x.stones,offset:new Date(x.anchor).getTimezoneOffset()}));
      assert.deepEqual(got.map(x=>x.sweeps),[got[0].sweeps,got[0].sweeps,got[0].sweeps,got[0].sweeps+15],'return.time-zone');
    }
  }finally{if(previousTZ===undefined)delete process.env.TZ;else process.env.TZ=previousTZ;}
  assert.deepEqual([cost.budget.blocked,cost.budget.unchanged,cost.budget.retried,cost.budget.reopened],['unavailable',true,'ready',203],'return.storage.tight-budget');
  const cap=p.capBoundary();
  assert.equal(cap.one.periods[0].effective,cap.limit,'return.cap.legal');
  assert.equal(cap.one.periods[0].overflow,4*3600,'return.cap.overflow');
  assert.ok(cap.twoRealVisits.periods.every(i=>i.overflow===0),'return.cap.distinct-visits');
  assert.equal(cap.twoRealVisits.assets.sweeps-cap.one.assets.sweeps,60,'return.cap.four-extra-productive-hours');
  const faults=p.extremeAndFault();
  assert.deepEqual(faults.years.map(r=>r.sweeps),[0,15,15,30,30,45],'return.trusted-wrong-year');
  assert.deepEqual([faults.failure,faults.originalUntouched,faults.afterFailure,faults.retry,faults.reopen],
    ['unavailable',true,120,135,135],'return.primary-publication.quota');
  let before=null,beforeCost=null;
  if(base){
    const src=resolve(base);assert.equal(execFileSync('git',['-C',src,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),baseSHA,'return.base.sha');
    const engine=await code('base',src);before=engine.restart(hours);beforeCost=engine.storageCost();
    assert.deepEqual(before.map(r=>r.sweeps),[120,120,135,150],'return.base.reproduces');
    assert.deepEqual(before.slice(0,3).map(r=>r.stones),[571,571,633],'return.base.overpaid');
  }
  const stable={version:1,baseSHA,events,control,rows,zones,cost,faults,cap};
  const verify=arg('--check');
  if(verify){
    const saved=JSON.parse(await readFile(resolve(verify),'utf8'));
    for(const key of Object.keys(stable))assert.deepEqual(JSON.parse(JSON.stringify(stable[key])),saved[key],'return.archive.'+key);
    if(before){ assert.deepEqual(saved.before,JSON.parse(JSON.stringify(before)),'return.archive.base');assert.deepEqual(saved.beforeCost,JSON.parse(JSON.stringify(beforeCost)),'return.archive.base-cost'); }
  }
  if(file){
    const path=resolve(file),rel=relative(root,path);
    assert.ok(rel.startsWith('..'+String.fromCharCode(47))||isAbsolute(rel),'return.output.must-be-external');
    await mkdir(dirname(path),{recursive:true});await writeFile(path,JSON.stringify({...stable,before,beforeCost})+'\n',{flag:'wx'});
  }
  const direct=rows.filter(r=>r.power==='rich').map(r=>({seed:r.seed,hours:r.hours,cuts:r.cutsMs.length,runs:r.whole.sweeps,stones:r.whole.stones,herbs:r.whole.herbs,pills:r.whole.pills}));
  console.log(JSON.stringify({ok:true,before:before?.map(v=>[v.sweeps,v.stones])??null,events:events.map(v=>[v.sweeps,v.stones]),cases:rows.length,direct,stockHash:hash(rows.map(r=>r.whole)),zones,cost,beforeCost,faults,cap:{limit:cap.limit,wallHours:cap.wallHours,one:cap.one.periods,two:cap.twoRealVisits.periods},archiveChecked:!!verify},null,2));
} finally {await rm(tmp,{recursive:true,force:true});}
