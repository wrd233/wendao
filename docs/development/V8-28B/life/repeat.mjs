// Two physically separate output roots; fail if compared with itself, not just renamed symlinks.
import assert from 'node:assert/strict';import {existsSync,readFileSync,writeFileSync,lstatSync,realpathSync} from 'node:fs';import {resolve,join} from 'node:path';import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';import {fileURLToPath} from 'node:url';import {spawnSync} from 'node:child_process';import {policies} from './design.mjs';
const [mode,rawRoot,archive]=process.argv.slice(2);assert(['--full','--check'].includes(mode)&&rawRoot);
const root=resolve(rawRoot),orig=join(root,'candidate'),replay=archive?resolve(archive):join(root,'repeat'),bin=join(root,'bin/candidate.mjs'),home=fileURLToPath(new URL('.',import.meta.url));
if(mode==='--full'){const run=spawnSync(process.execPath,[join(home,'run.mjs'),bin,replay,'candidate','1','17'],{stdio:'inherit'});assert.equal(run.status,0);}
assert.notEqual(realpathSync(orig),realpathSync(replay),'cannot compare candidate to itself');assert.deepEqual(JSON.parse(readFileSync(join(orig,'inputs.json'))),JSON.parse(readFileSync(join(replay,'inputs.json'))),'replay inputs must be identical');
const h=x=>createHash('sha256').update(x).digest('hex'),rows=[];
for(const p of policies){
 const key='17-'+p,record=JSON.parse(gunzipSync(readFileSync(join(orig,key,'events.json.gz'))));assert.equal(record.policy,p);assert.equal(record.seed,17);assert.equal(record.days,30);
 const files=['events.json.gz',...record.snapshots.map(s=>s.file)],hashes={};for(const f of files){
  const a=join(orig,key,f),b=join(replay,key,f),sa=lstatSync(a),sb=lstatSync(b);assert(sa.isFile()&&sb.isFile()&&(sa.ino!==sb.ino||sa.dev!==sb.dev),'copied identity not permitted');const aa=gunzipSync(readFileSync(a)),bb=gunzipSync(readFileSync(b));assert(aa.equals(bb),key+'/'+f);hashes[f]=h(aa);
 }rows.push({policy:p,events:hashes['events.json.gz'],saveCount:files.length-1,bytesSHA:hashes});
}
const out={classification:'same-source-two-separate-policy-executions-not-extra-worlds',seed:17,closure:JSON.parse(readFileSync(bin+'.json')).closure,routes:4,savePairs:rows.reduce((n,r)=>n+r.saveCount,0),rows};writeFileSync(join(root,'repeat.json'),JSON.stringify(out)+'\n');console.log(JSON.stringify({routes:4,savePairs:out.savePairs}));
