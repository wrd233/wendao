import {preview} from 'vite';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,statSync} from 'node:fs';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const [base,dist,out]=process.argv.slice(2);
const {chromium}=createRequire(import.meta.url)(process.env.PW_PATH||'playwright');
const audit=spawnSync(process.execPath,['docs/development/V8-22B/qa/audit-cold.mjs',base,dist],{encoding:'utf8'});
const data=JSON.parse(audit.stdout);
const browser=await chromium.launch();
try{
 for(const [kind,path] of [['baseline',base],['candidate',dist]]){
  const srv=await preview({configFile:false,publicDir:false,build:{outDir:resolve(path)},preview:{port:0,host:'127.0.0.1'}});
  try{
   const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
   const p=await ctx.newPage(), requests=[],errors=[];
   p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
   p.on('request',r=>{const u=new URL(r.url());if(u.protocol==='http:')requests.push(decodeURIComponent(u.pathname.slice(1))||'index.html')});
   await p.goto('http://127.0.0.1:'+srv.httpServer.address().port);
   await p.waitForSelector('.hub-mountain');await p.waitForTimeout(5000);
   const files=[...new Set(requests)].map(name=>({name,bytes:statSync(resolve(path,name)).size}));
   const bytes=files.reduce((a,b)=>a+b.bytes,0);
   data[kind].idle={files,bytes,errors};data[kind].root=kind;
   await ctx.close();
  }finally{await srv.close()}
 }
}finally{await browser.close()}
data.idleDelta=data.candidate.idle.bytes-data.baseline.idle.bytes;
writeFileSync(out,JSON.stringify(data,null,2));
console.log(data.delta,data.idleDelta);
assert.equal(audit.status,0);assert(data.rawPass&&data.chunkPass);assert(data.idleDelta<=0,'immediate network regression');
for(const k of ['baseline','candidate'])assert.deepEqual(data[k].idle.errors,[]);
