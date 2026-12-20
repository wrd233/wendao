// Node 24; no writes by default. Rerun both revisions with the same fixture, time and seeds.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {sampleGuidance} from './guidance-probe.mjs';
const dir=path.dirname(fileURLToPath(import.meta.url)),args=process.argv.slice(2);
const opt=k=>args.includes(k)?args[args.indexOf(k)+1]:undefined;
const repo=path.resolve(opt('--repo')??'.'),base=args.includes('--baseline'),full=args.includes('--full');
const out=opt('--out'),check=opt('--check'),negative=args.includes('--negative'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'journey26-read-'));
const build=createRequire(path.resolve(repo,'package.json'))('esbuild').build, define={'import.meta.env.DEV':'false','import.meta.env.PROD':'true'};
const load=async(text)=>{const r=await build({stdin:{resolveDir:repo,loader:'ts',contents:text},platform:'node',target:'node24',format:'esm',bundle:true,define,write:false});
 return import('data:text/javascript;base64,'+Buffer.from(r.outputFiles[0].contents).toString('base64'))};
try{
 const E=await load(`export {useWorldStore as store} from './src/store/worldStore';
 export {saveSession} from './src/store/saveSession';export {inkSynth} from './src/audio/inkSynth';
 export {createInitialState,serializeSave} from './src/engine/saveEngine';export {seededRandom} from './src/utils/random';
 export {REALMS} from './src/data/realms';export {gateRoute,cloneRoute,mainQuestStepRoute} from './src/engine/questEngine';
 export {calculateOfflineProgress} from './src/engine/offlineEngine';export {verifiedActiveLaws} from './src/engine/lawEngine';export {installedPocketIds} from './src/engine/pocketCosmosEngine';
 export {createJourneyGuide} from './src/engine/journeyGuidance/guide';
 ${base?'':"export {readRealmChoice26} from './src/engine/journey26/guidance'"}`);
 const rows=sampleGuidance(E,base,assert);
 function verifyRows(stored){assert.equal(stored.length,rows.length,'guidance.number');rows.forEach((r,i)=>{
   for(const k of Object.keys(r))assert.deepEqual(stored[i]?.[k],r[k],'guidance.'+r.id+'.'+k);
   assert.deepEqual(Object.keys(stored[i]).sort(),Object.keys(r).sort(),'guidance.keys');
 })}
 const read=p=>JSON.parse(fs.readFileSync(p,'utf8')), name='guidance.json', fixed=path.join(dir,base?'guidance-base.json':'guidance-fixed.json');
 if(check||negative||!out){const old=read(check?path.join(check,name):fixed);
  if(negative)old[0].current[0]='invented';verifyRows(old);}
 function checkHour(h){assert.deepEqual(h.seeds,[17,42,73],'seeds');assert.equal(h.rows.length,21,'hour.count');const ids=new Set();for(const r of h.rows){
  ids.add(r.seed+':'+r.policy);assert.deepEqual(r.snap.map(x=>x.at),[60,180,300,600,1200,1800,3600],'hour.checkpoints');
  assert.equal(r.firstReturn.at,32400,'hour.8h.reopen');assert(r.firstReturn.keyPresent);
  if(r.policy==='skipped-breath'){
   assert(r.snap.every(x=>x.manualRecord===null),'no invented receipt');
   assert.equal(r.firstReturn.afterDismiss?.kind??null,base?null:'cultivation','reopen-without-gesture');
  }
  if(r.policy==='freedom')assert(r.snap.every(x=>!x.primary),'no popup on opt-out');
 }assert.equal(ids.size,21,'distinct first-life inputs');}
 let hour;
 if(full||check){
  const source=fs.readFileSync(path.join(dir,'../V8-25A/guidance-hour.fixture.ts'),'utf8').replaceAll("'SRC/","'"+repo+"/src/");
  const file=path.join(temp,'hour.cjs');await build({stdin:{resolveDir:repo,contents:source,loader:'ts'},platform:'node',target:'node24',format:'cjs',bundle:true,define,outfile:file});
  hour=JSON.parse(execFileSync(process.execPath,[file],{cwd:repo,maxBuffer:40e6}));checkHour(hour);
  if(check)assert.deepEqual(read(path.join(check,'hour.json')),hour,'hour.native-replay');
 }
 if(out){assert(path.isAbsolute(out),'--out requires absolute directory');fs.mkdirSync(out,{recursive:true});
  const dest=fs.realpathSync(out),root=fs.realpathSync(repo);assert(dest!==root&&!dest.startsWith(root+path.sep),'external evidence only');
  const put=(n,x)=>fs.writeFileSync(path.join(dest,n),JSON.stringify(x,null,n==='hour.json'?0:2)+'\n',{flag:'wx'});
  put(name,rows);if(hour)put('hour.json',hour);
 }
 console.log(JSON.stringify({version:26,base,realmActions:rows.length,firstHourRoutes:hour?.rows.length??0,checkpoints:hour?.rows.reduce((s,r)=>s+r.snap.length,0)??0}));
}finally{fs.rmSync(temp,{recursive:true,force:true})}
