// Complement declared-closure accounting with ALL loopback network requests in a new context.
import {createRequire} from 'node:module';
import {resolve,join} from 'node:path';
import {mkdtemp,readFile,writeFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
import {preview} from 'vite';
const [distArg,baseline]=process.argv.slice(2),dist=resolve(distArg);
const out=resolve(process.env.V8_EVIDENCE||tmpdir());await mkdir(out,{recursive:true});
const dir=await mkdtemp(join(out,'network-'));const req=createRequire(import.meta.url);
const server=await preview({configFile:false,publicDir:false,build:{outDir:dist},preview:{host:'127.0.0.1',port:0,strictPort:true,open:false}});
const port=server.httpServer.address().port;assert(port<4100||port>4108);const origin='http://127.0.0.1:'+port;
const canon=s=>s.replace(/-[A-Za-z0-9_-]{8}(?=\.(?:css|js)$)/,'-HASH');
const old=baseline?JSON.parse(await readFile(baseline,'utf8')):null;
const report={observed:'document navigation through hub mounted then 3000ms without input; cache empty; SW disabled',views:[]};
let browser;
try{
  browser=await req(process.env.PW_PATH||'playwright').chromium.launch({executablePath:process.env.CHROME||undefined,args:['--disable-dev-shm-usage']});report.chromium=browser.version();
  for(const [width,height] of [[1280,800],[390,844]]){
    const mobile=width===390,c=await browser.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:mobile?2:1,serviceWorkers:'block',locale:'zh-CN',timezoneId:'Asia/Shanghai'});
    try{
      const p=await c.newPage(),rows=[],faults=[];
      await p.clock.setFixedTime(1798471800000);
      await c.addInitScript(()=>{let n=17;Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};});
      await c.route('**/*',r=>{if(new URL(r.request().url()).origin!==origin){faults.push('external origin');return r.abort();}return r.continue();});
      p.on('request',r=>rows.push({file:new URL(r.url()).pathname,type:r.resourceType()}));p.on('pageerror',e=>faults.push(e.message));
      await p.goto(origin,{waitUntil:'load'});await p.locator('.hub-mountain').waitFor();const atHub=rows.length;
      await p.waitForTimeout(3000);
      const keys=[...new Set(rows.map(r=>canon(r.file)))].sort(),prior=old?.views.find(v=>v.width===width)?.keys;
      const additions=prior?keys.filter(k=>!prior.includes(k)):[],removals=prior?prior.filter(k=>!keys.includes(k)):[];
      report.views.push({width,height,atHub,allRequests:rows.length,keys,additions,removals,rows,faults});
      assert.deepEqual(faults,[]);
    }finally{await c.close();}
  }
  if(old)for(const v of report.views)assert.deepEqual(v.additions,[],'unexpected new startup request: '+v.width);
  report.complete=true;
}finally{await browser?.close();await server.close();await writeFile(join(dir,'all-requests.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({path:dir,views:report.views.map(v=>({width:v.width,rows:v.allRequests,additions:v.additions,removals:v.removals}))}));}
