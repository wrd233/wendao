import {preview} from 'vite';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {measure} from './metrics.mjs';

const [dist,out,...subset]=process.argv.slice(2);
const {chromium}=createRequire(import.meta.url)(process.env.PW_PATH||'playwright');
const server=await preview({configFile:false,publicDir:false,build:{outDir:resolve(dist)},preview:{port:0,host:'127.0.0.1'}});
const url='http://127.0.0.1:'+server.httpServer.address().port;
const browser=await chromium.launch();
mkdirSync(out,{recursive:true});
const rows=[];
const key='wendao_changsheng_save_v1';
const tests=['breath','old','contract','market','talents','sect','cave','rotation','keyboard','brief','long','arena'];
const fixture=id=>JSON.parse(readFileSync(new URL('fixtures/'+id+'.json',import.meta.url)));
for(const task of (subset.length?subset:tests)){
  const phone=task!=='keyboard';
  const viewport=phone?{width:360,height:740}:{width:1280,height:800};
  const ctx=await browser.newContext({viewport,serviceWorkers:'block',isMobile:phone,hasTouch:phone,reducedMotion:'reduce'});
  const p=await ctx.newPage();
  p.setDefaultTimeout(60000);
  const row={task,actions:[],shots:[],errors:[],ok:false};
  rows.push(row);
  p.on('pageerror',e=>row.errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')row.errors.push(m.text())});
  const click=async s=>{
    row.actions.push(String(s));
    const target=typeof s==='string'?p.locator(s).first():p.getByText(s).first();
    await target[phone?'tap':'click']();
  };
  const shot=async n=>{
    await p.waitForTimeout(420);
    const id=task+'-'+n;
    await p.screenshot({path:out+'/'+id+'.jpg',quality:90});
    const data=await p.evaluate(measure);
    const info=await p.evaluate(()=>({text:document.body.innerText,focus:document.activeElement.outerHTML.slice(0,200),
      size:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],viewport:[innerWidth,innerHeight]}));
    row.shots.push({id,...data,...info});
    assert.deepEqual(info.size,info.viewport);assert.deepEqual(data.outer,[0,0]);assert(data.dialogs<=1);
  };
  try{
    if(!['rotation','keyboard'].includes(task)){
      const s=fixture(task==='breath'?'noBreath.v21':task==='brief'?'return8h.v21':task==='contract'||task==='long'?'lessonUsed':task==='old'?'sword.v21':'sect0.v21');
      if(!['old','breath','brief'].includes(task)){
        s.unlockedSystems=[...new Set([...s.unlockedSystems,'combat','arena','gear','market','talents','sect','cave','alchemy'])];
        s.sceneIntrosSeen=s.unlockedSystems;
        if(task==='contract'||task==='long'){s.realmIndex=3;s.relicEssence=9;s.spiritStones=4000;s.herbs.green_spirit_grass=0}
      }
      await p.clock.setFixedTime(s.lastSavedAt+(task==='brief'?28800000:0));
      await p.addInitScript(({s,key})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(s))},{s,key});
    }
    await p.goto(url);
    await p.waitForSelector('.hub-mountain');
    await p.waitForTimeout(850);
    if(task==='breath'){
      await shot('hub');await click(/^仙途录/);await shot('scroll');
      await click('button:has-text("去吐纳一次")');await p.waitForSelector('[data-guide=dantian].guide-spotlight');
      await click('[data-guide=dantian]');await shot('paid');await click('.hub-origin');await shot('restored');
      assert(!await p.locator('[data-current-task=mastered-no-record]').count());
      assert.match(row.shots[0].text,/本世还未亲手吐纳/);
      assert.match(row.shots[1].text,/4\/5/);
      assert.match(row.shots.at(-1).text,/5\/5/);
      assert.match(row.shots.at(-1).focus,/button/);
    }else if(task==='keyboard'||task==='rotation'){
      await shot('home');
      const seat=p.locator('[data-guide=dantian]');
      if(phone)await click('[data-guide=dantian]');
      else {await seat.focus();await p.keyboard.press('Enter');row.actions.push('Enter')}
      await p.waitForFunction(()=>document.querySelector('.hub-quest-slip')?.innerText.includes('冲开'),null,{timeout:35000});
      if(phone)await click('.hub-quest-slip');else await p.locator('.hub-quest-slip').press('Enter');
      await p.waitForSelector('.sd-spot-frame');
      if(phone)await p.setViewportSize({width:740,height:360});
      await shot('point');
      if(phone)await p.setViewportSize(viewport);
      await p.keyboard.press('Escape');
      await p.waitForSelector('.sd-spot-frame',{state:'detached'});
      await shot('escape');
    }else if(task==='brief'){
      await p.waitForSelector('.return-briefing');await shot('first');
      await click('.return-ledger-toggle');await shot('detail');
    }else{
      const scene=['contract','old','long'].includes(task)?'gear':task;
      const dock='[data-hub-entry=dock-'+scene+']';
      if(await p.locator(dock).isVisible())await click(dock);
      else {await click('[data-hub-entry=gates]');await click('[data-route='+scene+']')}
      await p.waitForSelector('.scene-info-btn');
      await shot('enter');
      if(scene==='gear'){
        await p.waitForSelector('.zz');
        await click('.zz .blade');await shot('annals');
        if(task==='long'){
          const field=p.locator('.zz input[type=text],.zz input:not([type])').first();
          await field.fill('九霄青竹照影听雪长歌剑');await shot('name');
        }else if(task==='contract'){
          await click('[data-original="old:relic_wooden_sword"]');await click('[data-relic-tab=立契]');await shot('terms');await click('[data-relic-bind]');await shot('preview');
          await click('[data-relic-confirm]');await shot('bound');
          await click('[data-relic-tab=温养]');await click('summary:has-text("选材另铸")');await shot('missing');assert.match(row.shots.at(-1).text,/还差 1 株青灵草/);
        }else{
          await click('button:has-text("寻器与余位")');await p.waitForSelector('[data-hunt]');await shot('hunt');
        }
      }else if(task!=='arena'){
        await click('.scene-info-btn');
        await click(task==='cave'?'[data-course=observe]':/^在画面上指给我看$/);
        await p.waitForSelector('.guide-spotlight');await p.waitForSelector('.sd-spot-frame');
        await shot('spot');
        assert.equal(row.shots.at(-1).spot?.hit,true);
        assert.equal(row.shots.at(-1).spot?.overlap,0);
        await click('.guide-spotlight');await shot('after');
      }
    }
    assert.deepEqual(row.errors,[]); row.ok=true;
  }catch(e){row.error=e.message.slice(0,340);await shot('failure').catch(()=>{})}
  finally{await ctx.close();writeFileSync(out+'/report.json',JSON.stringify(rows));console.log(task,row.ok,row.error||'')}
}
await browser.close();await server.close();assert(rows.every(r=>r.ok));
