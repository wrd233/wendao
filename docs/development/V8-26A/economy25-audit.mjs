// Audit immutable V8-25A facts against the original transaction envelope, not a gzip implementation.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync, symlinkSync, existsSync, realpathSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, resolve, join, relative, isAbsolute, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync, gunzipSync} from 'node:zlib';
import {verifyEconomy25} from './economy25-invariants.mjs';
import {loadNative, poolFrames, poolProbe, nativeActions} from '../V8-25A/economy-probe.mjs';

const here=dirname(fileURLToPath(import.meta.url)), root=resolve(here,'../../..'), old=resolve(here,'../V8-25A');
const predecessor='2aa5b7a2642f356beebad39e4a5ac1768a948130', released='df3db3a169e935354cc6640b2f2f2adbd7d4dc9e';
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const historical=JSON.parse(readFileSync(join(old,'economy-results.json'),'utf8'));
const rawHash='1559e9385e3909f086a6015136b62a7e2b973f44dd6352ce8c828b6dba46f03a';
const rawBytes=4168083, count=24576, txBytes=79578;
const argv=process.argv.slice(2);
const value=flag=>{let i=argv.indexOf(flag);if(i<0)return null;assert(argv[i+1]&&!argv[i+1].startsWith('--'),'missing value: '+flag);return argv[i+1]};
const source=value('--check'), dest=value('--full'), erroneous=value('--negative');
const self=argv.includes('--self-test');
assert(!(source&&dest),'--check and --full are alternatives');
const oldVerifier=readFileSync(join(old,'economy-audit.mjs'),'utf8');
const body=oldVerifier.slice(oldVerifier.indexOf('const target='),oldVerifier.indexOf('if(checkOnly){'));
assert(body.length>6000&&readFileSync(join(here,'economy25-invariants.mjs'),'utf8').includes(body),'economy25.frozen.numeric-assertions');

function frozen(dir,sha){
  const work=join(dir,sha);mkdirSync(work);
  const archive=join(work,'src.tar');
  execFileSync('git',['archive','-o',archive,sha,'src'],{cwd:root});
  execFileSync('tar',['-xf',archive,'-C',work]);rmSync(archive);
  symlinkSync(join(root,'node_modules'),join(work,'node_modules'));
  return work;
}
async function generate(){
  const cwd=mkdtempSync(join(tmpdir(),'v826-history-'));
  try{
    const b=await loadNative(frozen(cwd,predecessor),false), c=await loadNative(frozen(cwd,released),true);
    const bf=poolFrames(b),cf=poolFrames(c),lines=[];
    for(let s=0;s<12288;s++){
      const before=poolProbe(b,bf,s), after=poolProbe(c,cf,s);
      for(let i=0;i<2;i++){
        const x=before[i],y=after[i];assert.deepEqual(x.raw,y.raw,'economy25.base-lottery');
        lines.push(JSON.stringify({s,f:x.field,raw:x.raw,b:x.paid,c:y.paid,ba:x.trail,ca:y.trail}));
      }
    }
    const raw=Buffer.from(lines.join('\n')+'\n');
    const tx=Buffer.from(JSON.stringify({base:nativeActions(b,false),final:nativeActions(c,true)},null,1)+'\n');
    return packed(raw,tx,9);
  }finally{rmSync(cwd,{recursive:true,force:true})}
}
function packed(raw,tx,level){
  const zipped=gzipSync(raw,{level});
  return {zipped,tx,summary:{...historical,hash:digest(zipped),transactionHash:digest(tx)}};
}
function input(dir){
  return {zipped:readFileSync(join(dir,'paired.jsonl.gz')),tx:readFileSync(join(dir,'transactions.json')),summary:JSON.parse(readFileSync(join(dir,'summary.json'),'utf8'))};
}
function verify({zipped,tx,summary}){
  assert.equal(digest(zipped),summary.hash,'economy25.transport.gzip');
  assert.equal(digest(tx),summary.transactionHash,'economy25.transport.transactions');
  const raw=gunzipSync(zipped), str=raw.toString('utf8');
  assert(str.endsWith('\n'),'economy25.row.newline');
  const rows=str.slice(0,-1).split('\n').map(s=>JSON.parse(s));
  assert.equal(rows.length,count,'economy25.row.count');
  for(let i=0;i<rows.length;i++){
    const r=rows[i];
    assert.deepEqual([r.s,r.f],[Math.floor(i/2),i%2?26:6],'economy25.row.order.'+i);
    assert.deepEqual(Object.keys(r),['s','f','raw','b','c','ba','ca'],'economy25.row.fields.'+i);
  }
  assert.equal(digest(raw),rawHash,'economy25.row.bytes');
  assert.equal(raw.length,rawBytes,'economy25.row.byte-length');
  const acts=JSON.parse(tx);assert.deepEqual(Object.keys(acts).sort(),['base','final']);
  assert.equal(digest(tx),historical.transactionHash,'economy25.transaction.facts');
  assert.equal(tx.length,txBytes,'economy25.transaction.bytes');
  const cases=Object.fromEntries(Object.entries(acts).map(([k,a])=>[k,a.length]));
  assert.deepEqual(cases,summary.fullStoreCases,'economy25.cases');
  const pools=verifyEconomy25(rows,acts); // every old numerical assertion; also recomputes held-out windows
  assert.deepEqual(pools,summary.pools,'economy25.summary.pools');
  assert.deepEqual({...summary,hash:historical.hash},historical,'economy25.historical.summary');
  return {rows:rows.length,cases,rawBytes:raw.length,rawSHA256:digest(raw),transactionsSHA256:digest(tx),gzipBytes:zipped.length,gzipSHA256:digest(zipped)};
}
function mutate(sample,kind){
  const obj={...sample,summary:structuredClone(sample.summary)};
  if(kind==='transport'){
    obj.zipped=Buffer.from(obj.zipped);obj.zipped[obj.zipped.length-1]^=1;return obj;
  }
  if(kind==='pools'){obj.summary.pools[6].holdout.base.effectiveAtSite++;return obj;}
  if(kind==='transaction'){
    const a=JSON.parse(obj.tx);a.final[0].afterSix.stones++;
    obj.tx=Buffer.from(JSON.stringify(a,null,1)+'\n');obj.summary.transactionHash=digest(obj.tx);return obj;
  }
  const rows=gunzipSync(obj.zipped).toString('utf8').trimEnd().split('\n');
  if(kind==='order')[rows[1],rows[2]]=[rows[2],rows[1]];
  else if(kind==='row-count')rows.splice(34,1);
  else if(kind==='row'){let r=JSON.parse(rows[34]);r.ba[7]+=1;rows[34]=JSON.stringify(r);}
  else throw Error('unknown negative: '+kind);
  obj.zipped=gzipSync(rows.join('\n')+'\n',{level:1});obj.summary.hash=digest(obj.zipped);return obj;
}
const original=source?input(resolve(source)):await generate();
if(erroneous){verify(mutate(original,erroneous));throw Error('negative unexpectedly accepted')}
const result=verify(original);
if(dest){
  assert(isAbsolute(dest),'--full expects an absolute new external directory');
  assert(!existsSync(dest),'--full never overwrites evidence');
  const path=join(realpathSync(dirname(resolve(dest))),resolve(dest).split(sep).at(-1));
  const rel=relative(realpathSync(root),path);assert(rel==='..'||rel.startsWith('..'+sep),'external evidence only');
  mkdirSync(path);
  for(const [name,value] of Object.entries({'paired.jsonl.gz':original.zipped,'transactions.json':original.tx,'summary.json':JSON.stringify(original.summary,null,2)+'\n','identity.json':JSON.stringify(result,null,2)+'\n'}))writeFileSync(join(path,name),value,{flag:'wx'});
}
if(self){
  const raw=gunzipSync(original.zipped), variants=[1,6,9].map(level=>({level,...verify(packed(raw,original.tx,level))}));
  assert(new Set(variants.map(v=>v.gzipSHA256)).size>=2);
  assert(new Set(variants.map(v=>v.rawSHA256)).size===1);
  const negatives={transaction:'economy25.transaction.facts',order:'economy25.row.order.1','row-count':'economy25.row.count',row:'economy25.row.bytes',pools:'economy25.summary.pools',transport:'economy25.transport.gzip'};
  for(const [key,field] of Object.entries(negatives))assert.throws(()=>verify(mutate(original,key)),e=>e instanceof assert.AssertionError&&e.message.includes(field),'wrong rejection '+key);
  console.log(JSON.stringify({variants,negatives}));
}
console.log(JSON.stringify(result));
