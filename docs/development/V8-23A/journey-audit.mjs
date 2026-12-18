// npm ci, then: node docs/development/V8-23A/journey-audit.mjs [--smoke | --negative]
// Full controls come ONLY from ba7ad3c… Git history. Nothing is installed, switched or staged.
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {openSync,closeSync} from 'node:fs';
import {mkdir,mkdtemp,symlink,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {summarize,seeds,holdouts,modes} from './life/report.mjs';
const base='ba7ad3c705db2a4af04114c78490096149667cf3';
const root=fileURLToPath(new URL('../../../',import.meta.url)), runner=fileURLToPath(new URL('./life/runner.mjs',import.meta.url)), hundred=fileURLToPath(new URL('./life/hundred.mjs',import.meta.url));
assert.equal(process.versions.node.split('.')[0],'24','use Node 24 and npm ci');
const [mode,previous]=process.argv.slice(2);
if(mode==='--check-evidence'){
  assert(previous,'supply prior evidence directory');const data=await summarize(resolve(previous));console.log(JSON.stringify(data));process.exit(0);
}
assert(mode===undefined||['--smoke','--negative'].includes(mode),'invalid run mode');
const smoke=!!mode, out=await mkdtemp(join(tmpdir(),'wendao-v823-journeys-')), original=join(out,'source');
console.log('Journey evidence: '+out);
const jobs=Number(process.env.JOURNEY_WORKERS??2);
assert(Number.isInteger(jobs)&&jobs>=1&&jobs<=6,'JOURNEY_WORKERS supports 1–6');
async function group(arr,fn){let i=0;await Promise.all(Array.from({length:Math.min(jobs,arr.length)},async()=>{
  while(i<arr.length){const j=i++;await fn(arr[j]);}
}));}
if(!smoke){
  await mkdir(original);
  const mode=spawnSync('git',['archive','-o',join(out,'source.tar'),base,'src'],{cwd:root,encoding:'utf8'});assert.equal(mode.status,0,mode.stderr);
  const unpack=spawnSync('tar',['xf',join(out,'source.tar'),'-C',original],{encoding:'utf8'});assert.equal(unpack.status,0,unpack.stderr);
  await symlink(join(root,'node_modules'),join(original,'node_modules'),'dir');
}
async function command(entry,args,path,env={}){
  const fd=openSync(path,'wx');
  try{await new Promise((yes,no)=>{
    const p=spawn(process.execPath,[entry,...args],{cwd:root,env:{...process.env,...env},stdio:['ignore',fd,fd]});
    p.on('error',no);p.on('close',code=>code===0?yes():no(new Error(path+' returned '+code)));
  });}finally{closeSync(fd);}
}
const cfg=(folder,policy,seed,role='active',hours=12,extra={})=>({folder,policy,seed,role,hours,extra});
async function run({folder,policy,seed,role,hours,extra}){
  const d=join(out,folder);await mkdir(d,{recursive:true});
  await command(runner,[role,'--life'],d+'.log',{JOURNEY_SOURCE:policy==='recommended'?root:original,JOURNEY_OUTPUT:d,
    JOURNEY_SEED:String(seed),JOURNEY_POLICY:policy,JOURNEY_RETURN_HOURS:String(hours),JOURNEY_MARKET_STREAM:'shared',...extra});
}
const roles=smoke?['keep','passive']:modes.slice(1),hours=smoke?[12]:[2,12];
const actives=hours.flatMap(h=>(smoke?[2]:[...seeds,...holdouts]).map(s=>cfg('current/active-'+s+'-'+h,'recommended',s,'active',h)));
await group([...actives,...hours.flatMap(h=>roles.map(r=>cfg('current/'+r+'-17-'+h,'recommended',17,r,h)))],run);
if(!smoke){
  const lanes=['existing','sparse','material'];
  await group(lanes.flatMap(p=>seeds.map(s=>cfg('cohorts/'+p+'-'+s,p,s))),run);
  await group([...lanes,'recommended'].map(p=>cfg('isolated/'+p,p,2,'active',12,{JOURNEY_MARKET_STREAM:'independent'})),run);
  await mkdir(join(out,'hundred'));await group(seeds,s=>command(hundred,[join(out,'cohorts','sparse-'+s,'checkpoint-before-hundred.json'),join(out,'hundred',s+'.json')],join(out,'hundred',s+'.log')));
  await run(cfg('rescued','recommended',2,'rescued',12,{JOURNEY_BRANCH:join(out,'cohorts','sparse-2','journey-active-save.json')}));
}
const results=await summarize(out,{smoke,negative:mode==='--negative'});
await writeFile(join(out,'results.json'),JSON.stringify(results,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({checkedBranches:results.checkedBranches,active:results.activeStats,failed:0}));
