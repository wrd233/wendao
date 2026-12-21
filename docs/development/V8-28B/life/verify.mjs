import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';import {existsSync,mkdirSync,readFileSync,writeFileSync,mkdtempSync,cpSync,lstatSync} from 'node:fs';
import {resolve,join,dirname,isAbsolute} from 'node:path';import {fileURLToPath} from 'node:url';import {gunzipSync,gzipSync} from 'node:zlib';import {createHash} from 'node:crypto';import {tmpdir} from 'node:os';
import {short,long,capSeeds,policies} from './design.mjs';import {prepare,verifyRebuild} from './engine.mjs';import {check,native,trajectory,checkPressure,checkStance} from './audit.mjs';
const me=fileURLToPath(new URL('.',import.meta.url)),[mode='--quick',where,...args]=process.argv.slice(2),full=mode==='--full',quick=mode==='--quick';
assert(['--quick','--full','--check','--negative','--aux-ready'].includes(mode),'--quick|--full|--check|--negative|--aux-ready');const out=where?resolve(where):mkdtempSync(join(tmpdir(),'heirloom28-life-'));assert(where?isAbsolute(where):true,'provide absolute output dir');mkdirSync(out,{recursive:true});
const sha=b=>createHash('sha256').update(b).digest('hex');
function run(f,argv,opts={}){const r=spawnSync(process.execPath,[join(me,f),...argv],{stdio:opts.save?['ignore','pipe','inherit']:'inherit',encoding:opts.save?'utf8':undefined,maxBuffer:10e6});
 assert.equal(r.status,0,'child failed '+f+' '+String(r.signal??r.error??''));if(opts.save)writeFileSync(opts.save,r.stdout);return r.stdout}
const complete=(v,s,p)=>existsSync(join(out,v,s+'-'+p,'events.json.gz'));
async function aux(v,seeds,{onlyReady=false,sample=false}={}){
 const bin=join(out,'bin',v+'.mjs');
 for(const s of seeds.filter(s=>capSeeds.includes(s))){const d=join(out,'pressure',v,''+s);if(onlyReady&&!complete(v,s,'old'))continue;mkdirSync(d,{recursive:true});
 if(!existsSync(join(d,'pressure.json.gz')))run('pressure.mjs',[bin,join(out,v),d,v,''+s]);}
 if(!sample&&(seeds.includes(long[0])))run('cap-control.mjs',[onlyReady?'--ready':'--full',out,v]);
 if(complete(v,17,'old')&&!existsSync(join(out,'supply',v,'proof.json')))run('supply.mjs',['--full',out,v]);
 const ds=join(out,'stance',v);mkdirSync(ds,{recursive:true});
 if(!sample)for(const s of seeds){if(onlyReady&&(!complete(v,s,'balance')||!complete(v,s,'hunt')))continue;
 if(['balance','hunt'].some(p=>!existsSync(join(ds,s+'-'+p+'.json.gz'))))run('stance.mjs',[bin,join(out,v),ds,v,''+s]);}
 if(v==='candidate'&&existsSync(join(out,'pressure',v,'17','full.v21.json.gz'))&&!existsSync(join(out,'loop.json')))
  run('loop.mjs',[bin,join(out,'pressure',v,'17','full.v21.json.gz')],{save:join(out,'loop.json')});
}
function loopCheck(){
 const o=JSON.parse(readFileSync(join(out,'loop.json')));assert.equal(o.seed,17);assert.equal(o.classification,'chosen-pressure-12-reloads-not-natural-incidence');assert.deepEqual(o.delta,[-480,-12,24]);assert.equal(o.rows.length,12);
 assert.equal(new Set(o.rows.map(x=>x.chosen)).size,12);assert.equal(new Set(o.rows.map(x=>x.uid)).size,12);
 const L=o.rows[0].before;for(let i=0;i<o.rows.length;i++){const x=o.rows[i];assert.notEqual(x.chosen,x.sibling);assert.notEqual(x.chosen,x.uid);assert.equal(x.afterReload,384);if(i)assert.deepEqual(x.before,o.rows[i-1].after);
  assert.deepEqual(x.after,[L[0]-(i+1)*40,L[1]-(i+1),L[2]+(i+1)*2]);}return {rows:o.rows.length,delta:o.delta,duplicateCredits:0};
}
async function negative(){
 const g=await native(out,'candidate'),w=join(out,'candidate','17-old'),tmp=mkdtempSync(join(tmpdir(),'heirloom28-life-negative-'));const accepted=[];
 function damaged(name,expected,source,body,file,runFn){const d=join(tmp,name);cpSync(source,d,{recursive:true});let p=join(d,file);const obj=JSON.parse(gunzipSync(readFileSync(p)));body(obj,d);writeFileSync(p,gzipSync(JSON.stringify(obj)));
  let got;try{runFn(d)}catch(e){got=String(e.message)}assert.equal(got,'LIFE28:'+expected,'negative '+name+' got '+got);accepted.push({name,expected});}
 trajectory(g,w,'candidate',17,'old');const t=d=>trajectory(g,d,'candidate',17,'old');
 damaged('end-wallet','terminal-wallet',w,x=>{x.end.stones+=1},'events.json.gz',t);
 damaged('other-seed','world-signature',w,x=>{x.key=(x.key+1)>>>0},'events.json.gz',t);
 damaged('claimed-15-days','elapsed-world',w,x=>{x.days=15},'events.json.gz',t);
 damaged('semantic-copy-save','save-sha',w,(x,d)=>{const p=join(d,'terminal.v21.json.gz');const s=JSON.parse(gunzipSync(readFileSync(p)));s.spiritStones++;writeFileSync(p,gzipSync(JSON.stringify(s)))},'events.json.gz',t);
 damaged('missing-terminal','checkpoint-coverage',w,x=>{x.snapshots.pop()},'events.json.gz',t);
 const p=join(out,'pressure','candidate','17');const P=d=>checkPressure(g,d,out,'candidate',17);P(p);
 damaged('wrong-sibling','pressure-sibling',p,x=>{x.outcome.other=x.outcome.selected},'pressure.json.gz',P);
 damaged('double-refund','pressure-recovered',p,x=>{x.outcome.rebate=4},'pressure.json.gz',P);
 damaged('cheap-forge','pressure-debit',p,x=>{x.records[0][5][0]+=1},'pressure.json.gz',P);
 const f=join(out,'stance','candidate');if(existsSync(join(f,'17-hunt.json.gz'))){
 const S=d=>checkStance(g,d,out,'candidate',17,'hunt');S(f);damaged('other-source','stance-source',f,x=>{x.source='0'.repeat(64)},'17-hunt.json.gz',S);}
 const a=JSON.stringify({classification:'corrupted-private-copies',sourceClosure:JSON.parse(readFileSync(join(out,'candidate','inputs.json'))).closure,exampleSHA:sha(gunzipSync(readFileSync(join(w,'events.json.gz')))),pressureSHA:sha(gunzipSync(readFileSync(join(p,'pressure.json.gz')))),accepted},null,2)+'\n';writeFileSync(join(out,'negative.json'),a);console.log(a);
}
if(mode==='--negative'){await negative();}else if(mode==='--aux-ready'){
 const v=args[0]??'both';for(const key of v==='both'?['base','candidate']:[v])await aux(key,[...short,...long],{onlyReady:true});
}else {
 if(full||quick){for(const v of ['base','candidate']){const bin=join(out,'bin',v+'.mjs'),workers=process.env.LIFE28_WORKERS??'2';await prepare(v,bin);const versionRoot=join(out,v);mkdirSync(versionRoot,{recursive:true});
 if(full)run('run.mjs',[bin,versionRoot,v,workers,'all']);else{const {stamp}=await import('./stamp.mjs');stamp(bin,versionRoot,v);if(!complete(v,17,'old'))run('route.mjs',[bin,join(versionRoot,'17-old'),'17','old',v]);}
 await aux(v,quick?[17]:[...short,...long],{sample:quick});}}
 if(full||mode==='--check')run('repeat.mjs',[full?'--full':'--check',out]);
 const independentBuilds={};if(mode==='--check')for(const v of ['base','candidate'])independentBuilds[v]=await verifyRebuild(join(out,'bin',v+'.mjs'),v);
 const result=await check(out,{sample:quick});result.pressureRepeat=loopCheck();
 if(!quick){for(const v of ['base','candidate'])run('cap-control.mjs',['--check',out,v]);result.horizonProbe={classification:'separate-day-90-policy-controller-control',world:long[0],pairs:Object.fromEntries(['base','candidate'].map(v=>[v,policies.map(p=>JSON.parse(gunzipSync(readFileSync(join(out,'cap-control',v,long[0]+'-'+p+'.json.gz')))))]))};}if(mode==='--check')result.independentBuilds=independentBuilds;
  for(const v of ['base','candidate'])run('supply.mjs',['--check',out,v]);result.supplyCounterfactual=Object.fromEntries(['base','candidate'].map(v=>[v,JSON.parse(readFileSync(join(out,'supply',v,'proof.json')))]));
 const filename=quick?'smoke-summary.json':'life-summary.json';const display={};for(const [v,s] of Object.entries(result.baselineAndCandidate))display[v]={worlds:s.worlds,routes:s.routes,v21:s.archives};writeFileSync(join(out,filename),JSON.stringify(result)+'\n');
 run('report.mjs',[out,quick?'smoke':'full']);
 console.log(JSON.stringify({result:result.classification,versions:display,pressure:Object.fromEntries(Object.entries(result.supports).map(([v,s])=>[v,s.pressure.length])),reconstruction:filename,digest:sha(readFileSync(join(out,filename)))},null,2));
}
