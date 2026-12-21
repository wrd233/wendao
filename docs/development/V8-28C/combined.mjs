// This is a separate release gate. A successful isolated contract run cannot satisfy it.
import {preview} from 'vite';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const [dist,out]=process.argv.slice(2);
const {chromium}=createRequire(import.meta.url)(process.env.PW_PATH||'playwright');
const server=await preview({configFile:false,publicDir:false,build:{outDir:resolve(dist)},preview:{port:0,host:'127.0.0.1'}});
const url='http://127.0.0.1:'+server.httpServer.address().port;
const browser=await chromium.launch();
try{
 for(const lane of ['A','B']){
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const p=await ctx.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  const seed=JSON.parse(fs.readFileSync(out+'/arms.json'));
  seed.sceneIntrosSeen=seed.unlockedSystems;
  await p.clock.setFixedTime(seed.lastSavedAt);
  await p.addInitScript(s=>localStorage.setItem('wendao_changsheng_save_v1',JSON.stringify(s)),seed);
  await p.goto(url);await p.waitForSelector('.hub-mountain');
  if(lane==='A')await p.locator('button:has-text("仙途录")').last().tap();
  else{
    await p.locator('[data-hub-entry=dock-gear]').tap();
    await p.locator('.zz .blade').tap();
  }
  const target=p.locator('[data-bridge28='+lane+']').first();
  await target.locator('summary').tap({timeout:10000});
  await target.locator('[data-row28]').first().waitFor({timeout:10000});
  const text=await target.innerText();
  assert(text.length>3&&!text.includes('暂时办不了'),'fallback '+lane);
  await p.screenshot({path:out+'/combined-'+lane+'.jpg',quality:92});
  fs.writeFileSync(out+'/combined-'+lane+'.txt',text);
  assert.deepEqual(errors,[]);
  await ctx.close();
 }
}finally{await browser.close();await server.close()}
