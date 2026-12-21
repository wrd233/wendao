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
 for(const phone of [true,false]){
 const id=phone?'phone':'desktop'
 const ctx=await browser.newContext({viewport:phone?{width:390,height:844}:{width:1280,height:800},isMobile:phone,hasTouch:phone,serviceWorkers:'block',reducedMotion:'reduce'})
 const p=await ctx.newPage();p.setDefaultTimeout(6000)
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 const seed=JSON.parse(fs.readFileSync('docs/development/V8-28C/fixtures/lessonUsed.json'))
 seed.unlockedSystems=[...new Set([...seed.unlockedSystems,'combat','gear'])];seed.sceneIntrosSeen=seed.unlockedSystems;seed.realmIndex=3;seed.spiritStones=4000;seed.relicEssence=9
 await p.clock.setFixedTime(seed.lastSavedAt)
 await p.addInitScript(s=>{if(!localStorage.getItem('wendao_changsheng_save_v1'))localStorage.setItem('wendao_changsheng_save_v1',JSON.stringify(s))},seed)
 const snap=async key=>{await p.waitForTimeout(450);await p.screenshot({path:out+'/'+id+'-'+key+'.jpg'})}
 const act=async l=>l[phone?'tap':'click']()
 const wallet=async()=>p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('wendao_changsheng_save_v1'));return [s.spiritStones,s.relicEssence,s.relicLifetime?.items.map(o=>[o.id,o.enhance,o.stars])]})
 await p.goto(url);await p.waitForSelector('.hub-mountain');await p.waitForTimeout(1100)
 await act(p.locator('[data-hub-entry=dock-gear]'));await act(p.locator('.zz .blade'))
 await act(p.getByText('寻器与余位',{exact:true}))
 const hunt=p.locator('[data-bridge28=A]').first()
 await act(hunt.locator('summary').first());await hunt.locator('[data-row28=source]').first().waitFor()
 const trail=await hunt.innerText();console.log(id,trail)
 assert(!/small_cycle|old:|tower:|spiritStones|king-trail|undefined/.test(trail))
 await hunt.locator('[data-row28=source]').first().scrollIntoViewIfNeeded();await snap('hunt');await act(p.getByText('收起详录',{exact:true}))
 const shelf=p.locator('[data-bridge28=B]').first()
 await act(shelf.locator('summary').first());await shelf.locator('[data-row28]').first().waitFor()
 console.log(id,await shelf.innerText())
 const button=shelf.locator('[data-operation=confirm]:enabled').filter({hasText:'温养'}).first()
 const before=await wallet();assert.equal(before[0],4000)
 await act(button);await snap('confirm')
 assert.match(await button.innerText(),/确认温养.*12 灵石/)
 await act(shelf.getByText('取消',{exact:true}));assert.deepEqual(await wallet(),before)
 await act(button);await act(button);await snap('paid')
 const paid=await wallet();console.log(before,paid);assert.equal(paid[0],3988)
 assert.equal(paid[2].find(x=>x[0]==='r1')[1],1)
 await p.reload();await p.waitForSelector('.hub-mountain');await p.waitForTimeout(900)
 assert.deepEqual(await wallet(),paid)
 await act(p.locator('button:has-text("仙途录")').last())
 await p.locator('[data-current-task]').waitFor()
 assert.equal(await p.locator('[data-current-task]').count(),1)
 assert.equal(await p.locator('[data-bridge28=A]').count(),0)
 await snap('quest');assert.deepEqual(errors,[]);await ctx.close()
 }
} finally {await browser.close();await server.close()}
