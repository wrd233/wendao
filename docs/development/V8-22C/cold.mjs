import {createRequire} from 'node:module';
import {preview} from 'vite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {gzipSync,brotliCompressSync} from 'node:zlib';
const {chromium}=createRequire(import.meta.url)(process.env.PW_PATH);
const browser=await chromium.launch();
async function measure(dir){
  const html=fs.readFileSync(dir+'/index.html','utf8');
  const paths=new Set([...html.matchAll(/(?:<script\b[^>]* src|<link\b[^>]* href)="\/?([^"]+\.(?:js|css))"/g)].map(m=>m[1]));
  const files=[],net=[];
  for(const name of paths){
    const raw=fs.readFileSync(dir+'/'+name);
    files.push({name,raw:raw.length,gzip:gzipSync(raw,{level:9}).length,br:brotliCompressSync(raw).length});
    for(const m of raw.toString().matchAll(/(?:from\s*|import\s*)["']\.\/([\w.-]+\.js)["']/g))paths.add('assets/'+m[1]);
  }
  const server=await preview({configFile:false,publicDir:false,build:{outDir:resolve(dir)},preview:{host:'127.0.0.1',port:0}});
  try{
    for(const phone of [false,true]){
      const p=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1280,height:800},hasTouch:phone,isMobile:phone,serviceWorkers:'block'});
      const origin='http://127.0.0.1:'+server.httpServer.address().port;
      const requests=[];
      p.on('request',r=>requests.push(r.url().replace(origin,'')));
      await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
      await p.goto(origin);
      await p.waitForSelector('.hub-mountain');
      await p.waitForTimeout(5000);
      const data=await p.evaluate(()=>[...performance.getEntriesByType('navigation'),...performance.getEntriesByType('resource')].map(r=>[new URL(r.name).pathname,r.transferSize,r.decodedBodySize,Math.round(r.startTime)]));
      net.push({phone,count:requests.length,requests,transfer:data.reduce((a,r)=>a+r[1],0),data});
      await p.close();
    }
  }finally{await server.close()}
  return {files,totals:['raw','gzip','br'].map(k=>files.reduce((a,r)=>a+r[k],0)),net};
}
try{
 const [a,b]=process.argv.slice(2);
 const baseline=await measure(a),final=await measure(b);
 console.log(JSON.stringify({baseline,final},null,2));
 assert(final.totals[0]<=baseline.totals[0]);
}finally{await browser.close()}
