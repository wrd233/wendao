// Isolated V21 derived from A's sword proof. Discovery and focus only, never a progression claim.
import {createRequire} from 'node:module';
import {preview} from 'vite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
const [dist,fixtures,out,...subset]=process.argv.slice(2);
const {chromium}=createRequire(import.meta.url)(process.env.PW_PATH);
const server=await preview({configFile:false,publicDir:false,build:{outDir:resolve(dist)},preview:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch();
const url='http://127.0.0.1:'+server.httpServer.address().port;
fs.mkdirSync(out,{recursive:true});
const systems='meridian combat gear arena school alchemy clones sect cave market codex refining talents laws prestige'.split(' ');
const seed={...JSON.parse(fs.readFileSync(fixtures+'/sword.v21.json')),sceneIntrosSeen:systems,unlockedSystems:systems,realmIndex:11,ascensionCount:1,immortalRank:5};
const rows=[];
try{
for(const phone of [false,true]){
 const ctx=await browser.newContext({viewport:phone?{width:390,height:844}:{width:1280,height:800},hasTouch:phone,isMobile:phone,reducedMotion:'reduce',serviceWorkers:'block'});
 const p=await ctx.newPage();
 p.setDefaultTimeout(6000);
 await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 await p.clock.setFixedTime(seed.lastSavedAt);
 await p.addInitScript(s=>localStorage.setItem('wendao_changsheng_save_v1',JSON.stringify(s)),seed);
 p.on('pageerror',e=>console.log(e.message));
 const act=async l=>{if(phone)await l.tap();else {await l.focus();await p.keyboard.press('Enter')}};
 for(const id of subset.length?subset:systems){
 const row={phone,id}; rows.push(row);
 try{
 await p.goto(url);await p.waitForSelector('.hub-mountain');
 if(!rows.length||id==='meridian')await p.screenshot({path:out+'/end-'+phone+'.jpg'});
 const dock=p.locator('[data-hub-entry=dock-'+id+']');
 if(await dock.isVisible())await act(dock);
 else {await act(p.locator('[data-hub-entry=gates]'));await act(p.locator('[data-route='+id+']'))}
 const info=p.locator('.scene-info-btn');await info.waitFor();await p.waitForTimeout(350);
 if(await p.locator('dialog[open]').count())await p.keyboard.press('Escape');
 await act(info);await p.waitForSelector('dialog[open]');
 await p.screenshot({path:out+'/'+id+phone+'-help.jpg'});
 if(id!=='prestige'){
 await act(p.getByText('在画面上指给我看'));await p.waitForSelector('.guide-spotlight');
 row.anchor=await p.locator('.guide-spotlight').evaluate(el=>({class:el.className,tag:el.tagName,guide:el.dataset.guide,focus:el.contains(document.activeElement),count:document.querySelectorAll('dialog[open]').length}));
 assert.equal(row.anchor.count,0);
 await p.screenshot({path:out+'/'+id+phone+'-spot.jpg'});
 }
 await p.keyboard.press('Escape');
 await p.waitForSelector('.guide-spotlight',{state:'detached'});
 await act(info);await p.waitForSelector('dialog[open]');await p.keyboard.press('Escape');
 await p.waitForSelector('dialog[open]',{state:'detached'});
 row.focus=await p.evaluate(()=>document.activeElement.className);
 row.ok=true;
 }catch(e){row.error=e.message.slice(0,220);row.screen=(await p.locator('body').innerText()).slice(-120);await p.screenshot({path:out+'/'+id+phone+'-error.jpg'}).catch(()=>{})}
 console.log(JSON.stringify(row));fs.writeFileSync(out+'/report.json',JSON.stringify(rows,null,2));
 }
 await ctx.close();
}
assert(rows.every(r=>r.ok));
}finally{await browser.close();await server.close()}
