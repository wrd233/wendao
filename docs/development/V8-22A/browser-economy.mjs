// Actual Chromium of the two temporary, unsigned experimental builds only.
// This does not touch or load a public site and never changes the current game.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {basename,join,resolve} from 'node:path';
import {mkdir,readFile,mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {preview} from 'vite';
import {compileInputs,projection,setup,sha} from '../V8-21B/browser-shared.mjs';

const dist=resolve(process.argv[2]);
const lab=JSON.parse(await readFile(join(dist,'LAB-ONLY.json'),'utf8'));
assert(lab.experimental && ['direct','encounter'].includes(lab.policy) && lab.changesToCheckout===0);
const output=resolve(process.env.V8_EVIDENCE || tmpdir());
await mkdir(output,{recursive:true});
const dir=await mkdtemp(join(output,'isolated-'+lab.policy+'-'));
const report={lab,indexSha256:sha(await readFile(join(dist,'index.html'))),profiles:[],errors:[],warnings:[]};
const server=await preview({configFile:false,publicDir:false,build:{outDir:dist},preview:{host:'127.0.0.1',port:0,strictPort:true,open:false}});
const port=server.httpServer.address().port;
assert(port<4100||port>4108);
const origin='http://127.0.0.1:'+port;
const req=createRequire(import.meta.url);
const seed=await compileInputs(dir);
let browser;
try {
  browser=await req(process.env.PW_PATH||'playwright').chromium.launch({executablePath:process.env.CHROME||undefined,args:['--disable-dev-shm-usage']});
  report.chromium=browser.version();
  await Promise.all([false,true].map(async(phone)=>{
    const name=phone?'phone':'desktop';
    const io=await setup(browser,origin,dir,name,phone,seed.fixtureTime,report.errors,report.warnings);
    report.profiles.push(io.profile);
    const {page, at, use, button, shot, stateAt, main, step}=io;
    async function arena(){
      await use('[data-hub-entry=gates]');await use(button('论道台'));await at('[data-guide=arena-ladder]').waitFor();
    }
    async function win(tag) {
      await use('[data-guide=arena-ladder]');await at('canvas.duel-canvas').waitFor();await use('[aria-label="开启辅助托管"]');
      await shot(tag+'-actual-duel');
      const result=at('.duel-result-overlay');
      await result.waitFor({timeout:120000});assert.equal(await result.getAttribute('aria-label'),'论道大捷');
      if(await at('.curated-card').first().isVisible())await use(button('暂缓择取'));
      await shot(tag+'-actual-result');
      return projection(await stateAt(tag+'-settled'));
    }
    try {
      await io.importSave(seed.fixtures.gold);
      const before=projection(await stateAt('start'));
      assert.equal(before.head,null);
      await arena();const first=await win('first');
      assert.deepEqual([first.stones-before.stones,first.tokens-before.tokens],[520,2]);
      assert(first.cores.includes('fortune_core'));
      if(lab.policy==='encounter'){
        assert.equal(first.head,null);
        assert.equal(first.essence-before.essence,16);
      }
      await page.reload();await at('.hub-mountain').waitFor();
      assert.deepEqual(projection(await main()),first);
      await arena();await use('[data-arena-id=lu_qingsong]');await at('.arena-replay-note').waitFor();
      const repeated=await win('rematch');
      assert.deepEqual(repeated,first,'ordinary rematch must not repeat any payment');
      await page.reload();assert.deepEqual(projection(await main()),first);
      step('verified-victory-reload-rematch',{before,first,repeated});
      io.profile.pass=true;
    }catch(error){
      await shot('failure').catch(()=>{});
      report.errors.push([name,error instanceof Error?error.message:String(error)]);
    }finally{await io.context.close();}
  }));
  assert.deepEqual(report.errors,[]);
  report.complete=true;
}finally{
  await browser?.close();await server.close();
  await writeFile(join(dir,'run.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({folder:basename(dir),policy:lab.policy,complete:!!report.complete,errors:report.errors}));
}
