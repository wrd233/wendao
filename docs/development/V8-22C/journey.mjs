import {createRequire} from 'node:module';
import {preview} from 'vite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
const [dist,out,choice='equip']=process.argv.slice(2);
const {chromium}=createRequire(import.meta.url)(process.env.PW_PATH);
const server=await preview({configFile:false,publicDir:false,build:{outDir:resolve(dist)},preview:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch();
fs.mkdirSync(out,{recursive:true});
async function walk(phone){
 const viewport=phone?{width:390,height:844}:{width:1280,height:800};
 const ctx=await browser.newContext({viewport,hasTouch:phone,isMobile:phone,serviceWorkers:'block',recordVideo:{dir:out,size:viewport}});
 const p=await ctx.newPage(),log=[],errors=[];
 const path=out+'/'+(phone?'phone':'desktop');
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:')?r.continue():r.abort());
 const snap=async name=>{
   await p.waitForTimeout(410);
   await p.screenshot({path:path+'-'+name+'.jpg',quality:85});
   const data=await p.evaluate(()=>({text:document.body.innerText,save:{...localStorage},focus:document.activeElement.outerHTML.slice(0,150),scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],cuts:[...document.querySelectorAll('button,summary')].filter(e=>e.offsetWidth&&e.scrollWidth>e.clientWidth+3&&e.innerText).map(e=>e.innerText)}));
   log.push({name,...data});console.log(phone,name,data.text.slice(-90).replaceAll('\n',' '),data.cuts);
   assert.deepEqual(data.scroll,[viewport.width,viewport.height]);
 };
 const click=async s=>{log.push({click:s.toString()});await (typeof s==='string'?p.locator(s):p.getByText(s)).first()[phone?'tap':'click']({timeout:12000})};
 try{
 await p.goto('http://127.0.0.1:'+server.httpServer.address().port);
 await p.waitForSelector('.hub-quest-slip');await snap('home');
 await click('[data-guide=dantian]');await snap('qi');
 await p.waitForFunction(()=>document.querySelector('.hub-quest-slip')?.innerText.includes('穴')&&!document.querySelector('.hub-quest-slip')?.innerText.includes('吐纳'));
 await click('.hub-quest-slip');await p.waitForSelector('[data-inner-act=unseal]:enabled');await snap('node');
 await click('[data-inner-act=unseal]');await snap('opened');await click(/^归山$/);await snap('back');
 await click('.hub-quest-slip');await p.waitForSelector('[data-guide=tower-enter]');await snap('tower');
 await click('[data-guide=tower-enter]');await snap('fight');
 await p.waitForSelector('[data-try-relic][data-pick=true]',{timeout:180000});await snap('five');
 await click('[data-try-relic][data-pick=true]');await snap('compare');
 if(choice==='keep'){
   await click('.trial-battle button[aria-label^=查看]');await snap('identity');
   await click('.trial-battle dialog[open] button');await p.waitForSelector('.trial-battle[open]');
   assert.equal(await p.locator('.trial-battle dialog[open]').count(),0);
 }
 await click('[data-trial='+ (choice==='keep'?'keep':'equip') +']');await snap('decision');
 if(choice==='undo'){await click('[data-trial=undo]');await snap('undo')}
 await click('[data-trial=retry]');await snap('retry');
 await p.waitForSelector('[data-tower=rematch]',{timeout:120000});await snap('result');
 assert.equal(await p.locator('[data-try-relic]').count(),0);
 await click(/^归山$/);await snap('homeAgain');await click(/^仙途录/);await snap('quests');
 assert.deepEqual(errors,[]);
 }catch(e){await snap('failure').catch(()=>{});throw e}
 finally{fs.writeFileSync(path+'.json',JSON.stringify({log,errors}));await ctx.close();await p.video().saveAs(path+'.webm');await p.video().delete()}
}
try{for(const x of await Promise.allSettled([walk(false),walk(true)]))if(x.reason)throw x.reason}
finally{await browser.close();await server.close()}
