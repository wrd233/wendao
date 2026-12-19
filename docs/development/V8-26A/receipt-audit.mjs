// Native V21 parser, clock, save session and settlement. The external UTF-16
// disk counts keys + values, not gzip or heap. No live localStorage is touched.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, writeFile, rm, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve, isAbsolute, relative } from 'node:path';

const baseSha='5fadb47ad9464a3531b5d9e5db7e52b7a120a13c';
const here=dirname(fileURLToPath(import.meta.url)),checkout=resolve(here,'../../..'),tmp=await mkdtemp(join(tmpdir(),'wd26-receipts-'));
const arg=k=>{const i=process.argv.indexOf(k);return i<0?undefined:process.argv[i+1]};
const hash=s=>createHash('sha256').update(s,'utf16le').digest('hex');
const external=p=>{assert(p&&isAbsolute(p)&&relative(checkout,p).startsWith('..'+(process.platform==='win32'?'\\':'/')),'receipt.output.outside-checkout');return p};
const T=1_800_000_000_000,H=3_600_000;
const shape=rows=>rows.map(({sweepSerial,spiritStones,lastSavedAt})=>[sweepSerial,spiritStones,(lastSavedAt-T)/H]);
async function loadCode(dir,label){
  const filename=join(tmp,label+'.mjs');
  await build({bundle:true,platform:'node',format:'esm',target:'node24',outfile:filename,
    stdin:{resolveDir:dir,contents:`export {createSaveSession} from './src/store/saveSession';
      export {SAVE_KEY,createInitialState,serializeSave} from './src/engine/saveEngine';
      export {REALMS} from './src/data/realms'; export {seededRandom} from './src/utils/random';
      export {restart,storageCost} from './docs/development/V8-25A/return-session.ts';`},
    nodePaths:[join(checkout,'node_modules')],define:{'import.meta.env.DEV':'false','process.env.NODE_ENV':'"production"'}});
  return import(pathToFileURL(filename).href);
}
function diskModel(e) {
  const disk=new Map(),key=e.SAVE_KEY,ops=[];let issue;
  const name=k=> k===key?'primary':k===key+':paid-slots'?'directory':k.startsWith(key+':paid:')?'witness':k.slice(key.length+1);
  const storage={get length(){return disk.size},key:i=>[...disk.keys()][i]??null,
    getItem:k=>disk.get(k)??null,setItem:(k,v)=>{ops.push(['write',name(k)]);if(issue===name(k))throw Error('injected '+issue);disk.set(k,v);},
    removeItem:k=>{ops.push(['remove',name(k)]);if(issue==='cleanup')throw Error('injected cleanup');disk.delete(k)}};
  Object.defineProperties(globalThis,{window:{value:{},configurable:true},localStorage:{value:storage,configurable:true}});
  Date.now=()=>T;Math.random=e.seededRandom(42);
  const s=e.createInitialState(T,e.seededRandom(17));
  s.realmIndex=4;s.unlockedSystems=[...e.REALMS[4].unlocksSystems];
  s.bestTowerWave=s.towerPeakWave=s.towerRewardWave=s.imprintedSweepWave=10;s.herbs={green_spirit_grass:15};s.towerAuto.enabled=false;s.soundEnabled=false;
  const initial=e.serializeSave(s,T);disk.set(key,initial);disk.set(key+':beforeReplace',initial);
  const open=t=>{Date.now=()=>T+t*H;const session=e.createSaveSession(),r=session.load();assert.equal(r.saveStatus,'ready','receipt.open');
    return {session,state:r.state,write:()=>session.write(e.serializeSave(r.state,Math.max(Date.now(),r.state.lastSavedAt)))};};
  return {key,disk,s,initial,ops,open,fail:x=>issue=x};
}
function run(e,modern){
 const now=Date.now,rng=Math.random;
 try{
  const curve=e.restart([8,7,8,9]).map(r=>[r.hour,r.sweeps,r.stones,r.elapsed,r.anchor,hash(r.savedRaw)]);
  const cost=e.storageCost(), faults=[];
  for(const fail of ['directory','witness','primary','cleanup']){
   if(fail==='directory'&&!modern)continue;
   const {open,disk,key,ops,fail:inject}=diskModel(e);
   assert.equal(open(8).write(),'ready');const old=disk.get(key),backup=disk.get(key+':beforeReplace');
   const step=open(9);inject(fail);const n=ops.length,status=step.write(),during=ops.slice(n);
   const held=disk.get(key)===old,observed=shape([open(7).state])[0];
   inject();const retry=open(9).write(),reopen=shape([open(9).state])[0];
   faults.push({fail,status,held,observed,retry,reopen,operations:during,beforeReplaceIntact:disk.get(key+':beforeReplace')===backup});
  }
  const m=diskModel(e);
  assert.equal(m.open(8).write(),'ready');
  const raw=m.disk.get(m.key),backup=m.disk.get(m.key+':beforeReplace');
  for(const k of [...m.disk.keys()])if(k.startsWith(m.key+':paid:')||k===m.key+':paid-slots')m.disk.delete(k);
  m.disk.set(m.key+':paid:'+raw,'0'); // known 25A wire format; main bytes produced by native 8 h settlement
  const migrated=m.open(7),at7=shape([migrated.state])[0],status=migrated.write();
  const migration={at7,status,legacyRetained:m.disk.has(m.key+':paid:'+raw),retainedBackup:m.disk.get(m.key+':beforeReplace')===backup,at9:shape([m.open(9).state])[0]};
  const threshold=[];
  for(const deltaMs of [-1,0,1]) {
    const h=diskModel(e),high=T+32*24*H+deltaMs;
    h.disk.set(h.key,e.serializeSave(h.s,high-1));Date.now=()=>high;
    const sess=e.createSaveSession(),v=sess.load();assert.equal(sess.write(e.serializeSave(v.state,high)),'ready');
    const reopened=h.open(0);threshold.push({deltaMs,lastSavedAt:reopened.state.lastSavedAt,sweeps:reopened.state.sweepSerial});
  }
  // Both writers submit identical V21 bytes at the same real time but disagree
  // on whether the first or the first+second half-hour was already settled.
  const c=diskModel(e),a=c.open(0),b=c.open(0);Date.now=()=>T+H;
  const same=e.serializeSave(c.s,T+H);let raced=false,winner=null;
  const originalSet=localStorage.setItem.bind(localStorage);
  localStorage.setItem=(k,v)=>{
    if(!raced&&(modern?k===c.key+':paid-slots':k.startsWith(c.key+':paid:'))){raced=true;winner=b.session.write(same,false,T+H/2);}
    originalSet(k,v);
  };
  const loser=a.session.write(same,false,T);
  const fresh=c.open(1);
  const race={raced,winner,loser,primaryMatches:c.disk.get(c.key)===same,elapsed:fresh.state.pendingOfflineSummary?.elapsedSec,
    sweeps:fresh.state.sweepSerial};
  return {curve,cost,faults,migration,threshold,race};
 }finally{Date.now=now;Math.random=rng;}
}
function verify(r,modern) {
 assert.deepEqual(r.curve.map(x=>x.slice(1,4)),[[120,571,28800],[120,571,0],[120,571,0],[135,633,3600]],'receipt.restart.sweeps-stones');
 assert.deepEqual(r.cost.statuses,Array(4).fill('ready'),'receipt.storage.actual-writes');
 assert.equal(r.cost.writes[2],1,'receipt.storage.required-primary-probe');
 assert.equal(r.cost.witnessKeys,1,'receipt.storage.active-count');
 assert.deepEqual([r.cost.budget.blocked,r.cost.budget.unchanged,r.cost.budget.retried,r.cost.budget.reopened],['unavailable',true,'ready',203],'receipt.quota.retry');
 assert.equal(r.faults.length,modern?4:3);
 assert.deepEqual(r.race,{raced:true,winner:'ready',loser:'stale',primaryMatches:true,elapsed:modern?1800:3600,sweeps:modern?7:15},'receipt.race.same-bytes.authoritative-horizon');
 for(const x of r.faults) {
  const clean=x.fail==='cleanup';
  assert.deepEqual([x.status,x.held,x.observed,x.retry,x.reopen,x.beforeReplaceIntact],[clean?'ready':'unavailable',!clean,clean?[135,633,9]:[120,571,8],'ready',[135,633,9],true],'receipt.fault.'+x.fail);
 }
 assert.deepEqual(r.migration,{at7:[120,571,8],status:'ready',legacyRetained:!modern,retainedBackup:true,at9:[135,633,9]},'receipt.migration');
 assert.deepEqual(r.threshold.map(x=>[x.lastSavedAt,x.sweeps]),[[T+32*24*H-1,0],[T+32*24*H,0],[T,0]],'receipt.clock.cutoff');
}
try {
 let baseline=null;
 const original=arg('--base');
 if(original) {
   assert.equal(execFileSync('git',['-C',original,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),baseSha,'receipt.base');
   baseline=run(await loadCode(original,'baseline'),false);verify(baseline,false);
 }
 const candidate=run(await loadCode(checkout,'candidate'),true);
 if(process.argv.includes('--negative'))candidate.curve[2][1]++;
 verify(candidate,true);
 const frozen=baseline?.cost??{steadyUTF16:962294,peakUTF16:1284542};
 assert(candidate.cost.steadyUTF16<frozen.steadyUTF16&&candidate.cost.peakUTF16<frozen.peakUTF16,'receipt.storage.full-file.peak-and-steady');
 const result={baseSha,candidate,baseline};
 const checking=arg('--check');if(checking){const saved=JSON.parse(await readFile(checking,'utf8'));assert.equal(saved.baseSha,baseSha,'receipt.archive.base');assert.deepEqual(saved.candidate,candidate,'receipt.archive.candidate');if(baseline)assert.deepEqual(saved.baseline,baseline,'receipt.archive.fixed-base');else if(saved.baseline)verify(saved.baseline,false);}
 const out=arg('--out');if(out){external(out);await mkdir(dirname(out),{recursive:true});await writeFile(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});}
 console.log(JSON.stringify({ok:true,scope:'native session / synthetic disk',steady:[frozen.steadyUTF16,candidate.cost.steadyUTF16],peak:[frozen.peakUTF16,candidate.cost.peakUTF16],curve:candidate.curve.map(x=>x.slice(0,3)),faults:candidate.faults.map(x=>[x.fail,x.status,x.reopen[0]]),baselineReran:!!baseline,checked:!!checking}));
} finally { await rm(tmp,{recursive:true,force:true}); }
