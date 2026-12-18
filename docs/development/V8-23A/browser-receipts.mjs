// Independently bundle the production host as a thin audit page, not a replacement for ArenaPanel.
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,relative} from 'node:path';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import {preview} from 'vite';
import {compileInputs,setup,sha} from '../V8-21B/browser-shared.mjs';
const phase=process.argv[2];assert(['round1','round2'].includes(phase));
const base=resolve(process.env.V8_EVIDENCE||tmpdir());assert(relative(process.cwd(),base).startsWith('..'));
await mkdir(base,{recursive:true});
const dir=await mkdtemp(join(base,'receipt-'+phase+'-')),buildDir=await mkdtemp(join(tmpdir(),'receipt-host-'));
const vectors=await compileInputs(dir),req=createRequire(import.meta.url);
await build({entryPoints:['docs/development/V8-23A/browser-receipt-host.ts'],bundle:true,format:'iife',platform:'browser',minify:true,
  define:{'import.meta.env.DEV':'false','process.env.NODE_ENV':'"production"'},outfile:join(buildDir,'host.js')});
// Neutral audit presentation, deliberately no imitation of the game's player-facing screens.
await writeFile(join(buildDir,'index.html'),'<!doctype html><html lang="zh-CN"><meta charset=utf-8><meta name="viewport" content="width=device-width,initial-scale=1"><title>擂台接口验收</title><style>body{font:15px sans-serif;max-width:800px;margin:auto;padding:12px}button{min-height:44px}textarea{width:95%;height:32px}canvas{width:100%;height:auto;max-height:50vh;background:#16221e}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style><h1>擂台接口验收（非游戏页面）</h1><textarea aria-label="合成测试档"></textarea><button id=load>读入所选测试档</button><button id=challenge>挑战陆青松</button><button id=assist>开启现有战斗托管</button><button id=close>收起本场回执</button><button id=redeem>领取原排队首项</button> <output></output><ol id=facts aria-label="当前场实际收支"></ol><canvas width=800 height=480></canvas><pre></pre><script defer src="/host.js"></script></html>');
const server=await preview({configFile:false,publicDir:false,build:{outDir:buildDir},preview:{host:'127.0.0.1',port:0,strictPort:true,open:false}});
const port=server.httpServer.address().port;assert(port<4100||port>4108);const origin='http://127.0.0.1:'+port;
const report={scope:'audit consumer of formal Store, not production ArenaPanel',phase,hostSha:sha(await readFile(join(buildDir,'host.js'))),errors:[],warnings:[],profiles:[]};
let browser;
try{
  browser=await req(process.env.PW_PATH||'playwright').chromium.launch({executablePath:process.env.CHROME||undefined,args:['--disable-dev-shm-usage']});report.chromium=browser.version();
  await Promise.all([false,true].map(async phone=>{
    const name=phone?'phone':'desktop',io=await setup(browser,origin,dir,name,phone,vectors.fixtureTime,report.errors,report.warnings);
    report.profiles.push(io.profile);
    const read=async id=>{const r=JSON.parse(await io.at('pre').innerText());await writeFile(join(dir,name+'-'+id+'.json'),JSON.stringify(r,null,2)+'\n');await io.stateAt(id+'-V21');return r;};
    async function fight(id){
      await io.use('#challenge');await io.use('#assist');await io.shot(id+'-combat');
      await io.page.waitForFunction(()=>document.querySelector('output').value==='credited',null,{timeout:120000});
      const r=await read(id+'-receipt');await io.shot(id+'-receipt');assert.equal(r.result.state,'credited');return r;
    }
    try{
      await io.page.goto(origin);const gold=JSON.parse(vectors.fixtures.gold),prior=JSON.parse(vectors.fixtures['original-gold']).pendingCuratedPick;
      // The existing chest comes from the real draw fixture; keep it in the synthetic golden
      // character before entering the actual fight. No delayed opponent payment is manufactured.
      gold.pendingCuratedPick=prior;await io.at('textarea').fill(JSON.stringify(gold));await io.use('#load');
      const a=await read('before');assert.equal(a.actual.saved,'ready');assert.deepEqual(a.actual.head,prior);await io.shot('pre-fight');
      const b=await fight('first');assert.deepEqual([b.actual.stones-a.actual.stones,b.actual.tokens-a.actual.tokens,b.actual.essence-a.actual.essence],[520,2,16]);assert.deepEqual(b.actual.head,prior);
      assert.equal(b.result.receipt.newBoxes,0);assert.equal(b.result.receipt.entry.openNewChoice,false);
      await io.use('#close');const cleared=await read('close');assert.equal(cleared.result.state,'closed');
      await io.page.reload();const c=await read('reload');assert.deepEqual(c.actual,b.actual);assert.equal(c.result,null);
      const d=await fight('repeat');assert.deepEqual(d.actual,c.actual);assert.equal(d.result.receipt.newBoxes,0);await io.use('#close');
      await io.use('#redeem');const e=await read('old-redeemed');assert.equal(e.redemption.ok,true);assert.equal(e.actual.head,null);
      await io.use('#redeem');const twice=await read('duplicate-rejected');assert.deepEqual(twice.redemption,{ok:false,reason:'stale-choice'});assert.deepEqual(twice.actual,e.actual);await io.page.reload();const f=await read('redeemed-reload');assert.deepEqual(e.actual,f.actual);await io.shot('redeemed-refresh');
      io.profile.pass=true;
    }catch(e){report.errors.push([name,String(e)]);await io.shot('failure').catch(()=>{});console.error(name,e);}finally{await io.context.close();}
  }));
  assert.deepEqual(report.errors,[]);report.complete=true;
}finally{await browser?.close();await server.close();await writeFile(join(dir,'run.json'),JSON.stringify(report,null,2)+'\n');console.log({dir,complete:report.complete,errors:report.errors});}
