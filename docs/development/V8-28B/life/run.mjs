import {spawn} from 'node:child_process';import {gunzipSync} from 'node:zlib';import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';import {resolve,join} from 'node:path';import {fileURLToPath} from 'node:url';import assert from 'node:assert/strict';import {short,long,policies} from './design.mjs';
const [bin,dir,version,workers='3',selection='all']=process.argv.slice(2),home=fileURLToPath(new URL('.',import.meta.url)),out=resolve(dir);assert(bin&&dir&&['base','candidate'].includes(version));mkdirSync(out,{recursive:true});
const {stamp}=await import('./stamp.mjs');stamp(resolve(bin),out,version);
const width=Number(workers);assert(Number.isInteger(width)&&width>=1&&width<=32);const seeds=selection==='all'?[...short,...long]:selection.split(',').map(Number);assert(seeds.every(s=>short.includes(s)||long.includes(s)));
const queue=seeds.flatMap(seed=>policies.map(policy=>({seed,policy})));
const failures=[];async function lane(){for(;;){const row=queue.shift();if(!row)break;const {seed,policy}=row,d=join(out,seed+'-'+policy);if(existsSync(join(d,'events.json.gz'))){const e=JSON.parse(gunzipSync(readFileSync(join(d,'events.json.gz'))));if(e.v===2)continue;}
 const args=[join(home,'route.mjs'),resolve(bin),d,String(seed),policy,version];
 const r=await new Promise(res=>{const p=spawn(process.execPath,args,{stdio:['ignore','pipe','pipe']});let o='',e='';p.stdout.on('data',x=>o+=x);p.stderr.on('data',x=>e+=x);p.on('exit',code=>res({code,o,e}));});if(r.code!==0){failures.push(row);console.error(seed,policy,r.e.slice(-1800));writeFileSync(join(out,'error-'+seed+'-'+policy+'.txt'),r.e);}else console.log(r.o.trim());
 }}await Promise.all(Array.from({length:width},lane));assert.deepEqual(failures,[],'see named experiment errors');
