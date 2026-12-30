#!/usr/bin/env node
// Disposable Chromium QA reference. Integrated mode is fail-closed; no product hooks.
// Read U15_PLAYWRIGHT_CHECKLIST.md before using a synthetic V22 manifest.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';

const here = dirname(fileURLToPath(import.meta.url));
const root = execFileSync('git', ['rev-parse', '--show-toplevel'], {cwd:here, encoding:'utf8'}).trim();
const sha = execFileSync('git', ['rev-parse', 'HEAD'], {cwd:root, encoding:'utf8'}).trim();
const srcTree=execFileSync('git',['rev-parse','HEAD:src'],{cwd:root,encoding:'utf8'}).trim();
const options = new Map();
for(let i=2;i<process.argv.length;i++) {
  const k = process.argv[i];
  assert(['--preview','--manifest','--mode'].includes(k), 'unknown argument '+k);
  assert(process.argv[i+1] && !process.argv[i+1].startsWith('--'), 'missing '+k);
  assert(!options.has(k), 'duplicate '+k);
  options.set(k, process.argv[++i]);
}
const mode = options.get('--mode') ?? 'strict';
assert(['strict','baseline','workbench','self-test'].includes(mode), 'invalid mode');
const require = createRequire(join(root,'package.json'));
assert.equal(require('playwright/package.json').version, '1.58.2', 'use repository lock');
const saveKey = 'wendao_changsheng_save_v1'; // src/saveKey.ts:2
const sha256 = x => createHash('sha256').update(x ?? '<absent>').digest('hex');
const out = await mkdtemp(join(tmpdir(),'v15-wave3-qa-'));
const report = {mode,sha,srcTree,playwright:'1.58.2',output:out,scenarios:[],pass:false};
console.log('evidence:',out);
const sizes = [{id:'phone',width:390,height:844,hasTouch:true,isMobile:true},
               {id:'desktop',width:1280,height:800,hasTouch:false,isMobile:false}];
const limits = {5:[3,10],15:[4,18],45:[6,34]};
const test = id => '[data-testid="'+id+'"]';
const fixtureIds = new Set(['f0-fresh','f64-wake','f99-to-100','f165-investment','first-rebirth','f600-ascension']);
// Proposed integrated contract, not present in baseline: data-v15-entry identifies
// a real top-level view (or independent fullscreen); exactly one is active.
// Entry count does not count an ordinary in-place drawer as a new surface.
const entrySelector = '[data-v15-entry][data-v15-active="true"]';
const prodURL = options.get('--preview') ?? 'http://127.0.0.1:5173/';
const url = new URL(prodURL);
assert(url.protocol==='http:' && ['127.0.0.1','[::1]','localhost'].includes(url.hostname)
       && url.port && !url.username && !url.password && url.pathname==='/' &&
       !url.search && !url.hash, 'explicit isolated loopback preview URL only');
const screenshot = async (page,item,label) => {
  const filename=join(out,item.id+'-'+label+'.png');
  await page.screenshot({path:filename,animations:item.motion==='reduce'?'disabled':'allow',timeout:10000});
  item.screens.push(filename);
};

function initProbe({raw,key,origin}) {
  if (location.origin !== origin && !(origin==='null' && location.protocol==='file:')) return;
  const storage = localStorage;
  const seedMarker='__wave3_fixture_loaded';
  if(raw !== null && !sessionStorage.getItem(seedMarker)) {
    if(storage.getItem(key)!==null) throw Error('isolated context unexpectedly already has a save');
    storage.setItem(key,raw);
    sessionStorage.setItem(seedMarker,'1');
  }
  const records = {inputs:[],writes:[],entries:[],ambiguous:[]};
  Object.defineProperty(window,'__wave3Probe',{value:records,enumerable:false});
  const record = (kind,e) => {
    if(!e.isTrusted) return;
    const el=e.target instanceof Element ? e.target.closest('button,a,input,textarea,select,[role=button]') : null;
    records.inputs.push({kind,target:el?.getAttribute('data-testid') ?? el?.getAttribute('aria-label') ?? null,key:e.key ?? null});
  };
  // One primary press per pointer action, never also charge synthesized click.
  addEventListener('pointerdown',e=>{if(e.isPrimary && e.button===0) record('pointer',e)},true);
  addEventListener('keydown',e=>{if(!e.repeat) record('key',e)},true);
  // A deliberately dispatched wheel step is one physical input; no hidden scroll via evaluate().
  let lastWheel = -Infinity;
  addEventListener('wheel',e=>{
    if(e.isTrusted && e.timeStamp-lastWheel>250) record('wheel',e);
    lastWheel=e.timeStamp;
  },true);
  for (const method of ['setItem','removeItem','clear']) {
    const native=Storage.prototype[method];
    Storage.prototype[method]=function(...args){
      const area=this===storage ? 'local' : 'session';
      // Keep only names, never emit user text or values.
      const result=native.apply(this,args);
      records.writes.push({method,area,key:String(args[0]??'*')});
      return result;
    };
  }
  let previous=null;
  const scan=()=>{
    const active=[...document.querySelectorAll('[data-v15-entry][data-v15-active="true"]')]
      .filter(el=>el.getClientRects().length && getComputedStyle(el).visibility==='visible');
    if(active.length>1) records.ambiguous.push(active.map(el=>el.dataset.v15Entry));
    if(active.length===1 && active[0].dataset.v15Entry!==previous) {
      previous=active[0].dataset.v15Entry;
      records.entries.push(previous);
    }
  };
  new MutationObserver(scan).observe(document,{subtree:true,childList:true,attributes:true,
    attributeFilter:['data-v15-entry','data-v15-active','hidden','open','style','class']});
  addEventListener('DOMContentLoaded',scan);
}

async function locate(page,selector) {
  const l=page.locator(selector);
  await l.waitFor({state:'visible',timeout:6000});
  assert.equal(await l.count(),1,'selector must resolve uniquely: '+selector);
  return l;
}
async function step(page,item,selector,{hitSize=true}={}) {
  const locator=await locate(page,selector);
  assert(await locator.isEnabled(),'disabled: '+selector);
  // No scrollIntoView here: hidden controls require a separately counted gesture.
  const hit=await locator.evaluate(el=>{
    const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
    const top=document.elementFromPoint(x,y);
    return {x,y,width:r.width,height:r.height,hit:!!top && el.contains(top),
      inView:x>=0 && x<innerWidth && y>=0 && y<innerHeight};
  });
  assert(hit.inView && hit.hit,'unreachable / center obscured: '+selector+': '+JSON.stringify(hit));
  if(hitSize) assert(hit.width>=44 && hit.height>=44,'target <44x44: '+selector);
  const prev=await page.evaluate(()=>window.__wave3Probe.inputs.length);
  if(item.size==='phone') await locator.tap(); else await locator.click();
  await page.waitForFunction(n=>window.__wave3Probe.inputs.length>n,prev,{timeout:3000});
  assert.equal(await page.evaluate(()=>window.__wave3Probe.inputs.length),prev+1,'must be one trusted input');
  item.actions.push({selector,...hit});
}
async function assertVisible(page,id) { return locate(page,test(id)); }
async function laidOut(page,item,label,strict) {
  const layout=await page.evaluate(()=>{
    const root=document.documentElement;
    const body=document.body;
    const dialog=[...document.querySelectorAll('dialog[open]')].map(d=>{
      const box=d.getBoundingClientRect();
      return {width:box.width,left:box.left,right:box.right,top:box.top,bottom:box.bottom};
    });
    return {viewport:[innerWidth,innerHeight],scroll:root.scrollWidth,
      outer:Math.max(root.scrollWidth,body.scrollWidth)-root.clientWidth,
      dialogs:dialog,reduce:matchMedia('(prefers-reduced-motion: reduce)').matches,
      animations:document.getAnimations().filter(a=>a.playState==='running').map(a=>({
        name:a.animationName??'web-animation',ms:a.effect?.getComputedTiming().duration,
        iterations:a.effect?.getTiming().iterations
      }))};
  });
  assert(layout.outer<=1,'outer horizontal overflow '+label+': '+layout.outer);
  for(const d of layout.dialogs) assert(d.left>=-1 && d.right<=layout.viewport[0]+1 && d.top>=-1 &&
    d.bottom<=layout.viewport[1]+1,'dialog outside viewport '+label);
  assert.equal(layout.reduce,item.motion==='reduce');
  // In reduced motion, the specific visual gold/ink/number transitions must be static.
  // Long-lived animation on contractual static markers is an error, not all native animations.
  if(strict && item.motion==='reduce'){
    await assertVisible(page,'v15-motion-mode');
    assert.equal(await page.locator(test('v15-motion-mode')).getAttribute('data-motion'),'static');
    assert.equal(await page.locator('[data-v15-motion]').evaluateAll(els=>
      els.filter(e=>e.getClientRects().length).flatMap(e=>[...e.getAnimations({subtree:true})])
      .filter(a=>a.playState==='running' && (a.effect?.getComputedTiming().duration??0)>100).length),0);
  }
  item.layouts.push({label,...layout});
  await screenshot(page,item,label);
}
async function snapshot(page) {
  const v=await page.evaluate(key=>({
    raw:localStorage.getItem(key),
    writes:window.__wave3Probe.writes.length,
    keyed:window.__wave3Probe.writes.filter(w=>w.area==='local' && (w.key===key||w.key==='*')).length,
    allKeys:Object.keys(localStorage).sort()
  }),saveKey);
  return {...v,digest:sha256(v.raw)};
}
async function unchanged(page,prior,label) {
  const next=await snapshot(page);
  assert.equal(next.raw,prior.raw,label+': raw game save changed');
  assert.equal(next.keyed,prior.keyed,label+': main key was written (even same bytes)');
  assert.equal(next.writes,prior.writes,label+': browser storage was written');
  return {label,sha256:next.digest,writes:next.writes};
}
async function escapeFocus(page,item,trigger,dialog) {
  // Focus the real trigger before opening; keyboard / pointer are tested separately.
  await step(page,item,trigger);
  await locate(page,dialog);
  const count=await page.evaluate(()=>window.__wave3Probe.inputs.length);
  await page.keyboard.press('Escape');
  await page.locator(dialog).waitFor({state:'hidden',timeout:5000});
  await page.waitForFunction(selector=>document.activeElement?.matches(selector),trigger,{timeout:3000});
  assert.equal(await page.evaluate(()=>window.__wave3Probe.inputs.length),count+1);
  item.actions.push({selector:'Escape',returnedFocus:trigger});
}
// v15-home denotes the current default landing/chrome, not ImmortalMountainMap.
// F0 lands at tower; mountain opens at F50 OR R2, or reincarnation/ascension/history.
// src/engine/disclosureEngine.ts:83-91; a new save has neither.
async function wallet(page,item,hasRelic,hasGap) {
  await assertVisible(page,'v15-home');
  const core=page.locator(test('wallet-core-item')+':visible');
  const ids=await core.evaluateAll(els=>els.map(e=>e.dataset.resource));
  assert.deepEqual([...ids].sort(),hasRelic?['qi','relicEssence','spiritStones']:['qi','spiritStones']);
  assert.equal(new Set(ids).size,ids.length);
  const gap=page.locator(test('wallet-gap')+':visible');
  assert.equal(await gap.count(),hasGap?1:0,'wrong gap cardinality');
  // The wallet barrier must classify every persistent currency in the header;
  // hiding a fourth currency simply by dropping testid fails this comparison.
  const persistent=await page.locator('[data-v15-persistent-resource]:visible').evaluateAll(els=>
    els.map(el=>el.dataset.v15PersistentResource).sort());
  assert.deepEqual(persistent,[...ids].sort());
  await laidOut(page,item,'wallet',true);
  await escapeFocus(page,item,test('wallet-core-item')+'[data-resource="spiritStones"]',test('wallet-detail')+':visible');
}
async function budget(page,item,fixture) {
  const expected=limits[fixture.minutes];
  assert(expected,'invalid minutes');
  const paths={
    wait: ['return-ledger-open','return-ledger-close','safe-exit'],
    full: ['return-ledger-open','return-ledger-close','return-go','basis-open','basis-close','today-confirm',
      'tower-link','enemy-detail','enemy-detail-close'],
    first: ['first-step','first-step-detail','first-step-close','first-step-confirm','safe-exit']
  };
  const plan=paths[fixture.plan];
  assert(plan,'invalid budget route');
  await assertVisible(page,fixture.plan==='first'?'v15-home':'return-card');
  if(fixture.plan==='wait') {
    await assertVisible(page,'return-wait-reason');
    assert.equal(await page.locator(test('return-go')+':visible').count(),0);
  }
  const ids=[...plan];
  if(fixture.plan==='full') {
    if(fixture.minutes>=15) ids.push('practice-entry','practice-change-one','practice-diff','practice-start','practice-pause','practice-resume','practice-result-review','practice-exit');
    if(fixture.minutes===45) ids.push('ready-open','ready-enemy','ready-weapon','ready-form','ready-diff',
      'ready-close-detail','ready-confirm','second-target','second-detail','second-route','second-start',
      'second-pause','second-resume','second-result-review','second-basis');
    ids.push('safe-exit');
  }
  for(const id of ids) {
    if(id==='practice-result-review') await page.locator(test('practice-result')).waitFor({state:'visible',timeout:120000});
    if(id==='second-result-review') await page.locator(test('second-result')).waitFor({state:'visible',timeout:120000});
    await step(page,item,test(id));
    if(id==='today-confirm') await assertVisible(page,'today-result');
  }
  await assertVisible(page,'v15-safe-stop');
  const facts=await page.evaluate(()=>({entries:window.__wave3Probe.entries,inputs:window.__wave3Probe.inputs,ambiguous:window.__wave3Probe.ambiguous,
    current:document.querySelectorAll('[data-v15-entry][data-v15-active="true"]').length}));
  assert.equal(facts.ambiguous.length,0,'two simultaneous top-level surfaces');
  assert.equal(facts.current,1,'missing visible top-level surface');
  assert(facts.entries.length>=1,'missing entry instrumentation');
  item.budget={...facts,minutes:fixture.minutes,limits:expected,profile:fixture.profile,plan:fixture.plan};
  assert(facts.entries.length<=expected[0], 'entry budget exceeded '+JSON.stringify(facts.entries));
  assert(facts.inputs.length<=expected[1], 'input budget exceeded: '+facts.inputs.length);
  await laidOut(page,item,'safe-stop',true);
}
// Manifest expectations are independently produced fixed vectors, not read from
// DOM hints. Exact dot paths refer to actual serialized V22 fields, no mutation.
function readPath(object,path) {
  const parts=path.split('.');
  assert(parts.every(k=>k && !['__proto__','constructor','prototype'].includes(k)),'invalid path');
  return parts.reduce((cur,key)=>{assert(cur!==null && cur!==undefined && Object.hasOwn(cur,key),'missing save field '+path); return cur[key]},object);
}
function expectedFields(raw,expected,label,required=[]) {
  assert(raw!==null,label+': save absent');
  assert(expected && typeof expected==='object' && !Array.isArray(expected),label+' fixed vector absent');
  for(const k of required) assert(Object.hasOwn(expected,k),label+' missing required '+k);
  const value=JSON.parse(raw);
  for(const [k,v] of Object.entries(expected)) assert.deepEqual(readPath(value,k),v,label+' '+k);
}
async function duty(page,item,f) {
  await assertVisible(page,'v15-home');
  const d=f.duty;
  assert(['alchemy','cave','boss'].includes(d),'invalid duty');
  // Real existing scene navigation (matches Wave 1 U2). Proposed test ID is
  // attached inside its original scene, NOT three forced home shortcuts.
  if(d==='boss'){
    await step(page,item,'[data-domain-tab="world"]');
    await step(page,item,'[data-world-card="world_boss"]');
    await locate(page,'dialog[data-sheet="shell:world-boss"]');
  }else{
    await step(page,item,'[data-mountain-building="'+d+'"]');
    await locate(page,'[data-scene="'+d+'"]');
  }
  const open=test('duty-'+d),sheet=test('duty-'+d+'-preview');
  const before=await snapshot(page);
  await escapeFocus(page,item,open,sheet);
  item.noWrite.push(await unchanged(page,before,d+' preview/cancel'));
  await step(page,item,open);
  await locate(page,sheet);
  const eligible=await page.locator(sheet).getAttribute('data-eligible');
  assert.equal(eligible,f.eligible?'yes':'no','fixture authoritative eligibility');
  const confirm=page.locator(test('duty-'+d+'-confirm'));
  if(!f.eligible){
    assert.equal(await confirm.count(),1,'missing disabled confirmation');
    assert(await confirm.isDisabled(),'unproved action can be confirmed');
    await page.keyboard.press('Escape');
    await locate(page,open);
    item.noWrite.push(await unchanged(page,before,d+' denied'));
  }else {
    await assertVisible(page,'duty-'+d+'-cost');
    await step(page,item,test('duty-'+d+'-cancel'));
    await locate(page,open);
    item.noWrite.push(await unchanged(page,before,d+' eligible cancel'));
    // The positive fixture includes independently constructed exact save vectors.
    // Alchemy confirms only a plan, then next real furnace boundary; cave/raid settle now.
    const required=d==='boss'?['worldBoss.tickets','worldBoss.crystals','worldBoss.records.red_furnace_lord.bestBarsBroken',
      'worldBoss.records.red_furnace_lord.lifeSlain','worldBoss.records.red_furnace_lord.everSlain']:
      d==='cave'?['spiritStones','caveGrid']:['herbs.green_spirit_grass','alchemy'];
    expectedFields(before.raw,f.before,d+' before',required);
    if(d==='boss'){
      assert.equal(f.before['worldBoss.tickets'],2);
      assert.equal(f.before['worldBoss.records.red_furnace_lord.bestBarsBroken'],8);
      assert.equal(f.after['worldBoss.tickets'],0);
      assert.equal(f.after['worldBoss.crystals']-f.before['worldBoss.crystals'],4);
      assert.equal(f.after['worldBoss.records.red_furnace_lord.bestBarsBroken'],8);
      for(const field of ['lifeSlain','everSlain']) assert.equal(f.after['worldBoss.records.red_furnace_lord.'+field],f.before['worldBoss.records.red_furnace_lord.'+field]);
    }
    await step(page,item,open);
    await step(page,item,test('duty-'+d+'-confirm'));
    await page.locator(test('duty-'+d+'-result')).waitFor({state:'visible',timeout:120000});
    const done=await snapshot(page);
    assert(done.keyed>before.keyed,'confirmed action never persisted');
    expectedFields(done.raw,f.after,d+' committed',required);
    if(d==='boss'||d==='cave') assert.equal(done.keyed-before.keyed,1,'batch must persist once');
    await laidOut(page,item,d+'-committed',true);
    await page.reload({waitUntil:'domcontentloaded'});
    await locate(page,'nav[aria-label="五域主导航"]');
    expectedFields((await snapshot(page)).raw,f.after,d+' refresh',required);
  }
}
async function reachDefeat(page,item){
  // Real battle, no fake store defeat or pre-canned result. The fixture producer
  // must supply a reproducible losing opponent/loadout.
  await step(page,item,'[data-domain-tab="tower"]');
  await step(page,item,'[data-guide="tower-enter"]');
  await page.locator(test('defeat-diagnosis')).waitFor({state:'visible',timeout:120000});
}
async function practice(page,item) {
  await reachDefeat(page,item);
  const diagnosis=await assertVisible(page,'defeat-diagnosis');
  const defeated=await diagnosis.getAttribute('data-encounter-id');
  assert(defeated,'defeat must identify the original opponent');
  const before=await snapshot(page);
  assert(before.raw!==null,'must start from an actual generated save');
  await step(page,item,test('practice-entry'));
  await assertVisible(page,'practice-ready');
  const source=await page.locator(test('practice-ready')).getAttribute('data-encounter-id');
  assert.equal(source,defeated,'practice must match the defeated opponent');
  await step(page,item,test('practice-start'));
  const stage=await assertVisible(page,'practice-stage');
  assert.equal(await stage.getAttribute('data-encounter-id'),source);
  assert.equal(await stage.getAttribute('data-encounter-mode'),'practice');
  await laidOut(page,item,'practice',true);
  await page.locator(test('practice-result')).waitFor({state:'visible',timeout:120000});
  assert.equal(await page.locator(test('practice-result')).getAttribute('data-reward'),'none');
  await screenshot(page,item,'practice-result');
  await step(page,item,test('practice-exit'));
  await assertVisible(page,'defeat-diagnosis');
  item.noWrite.push(await unchanged(page,before,'practice complete + exit'));
}
async function returnCard(page,item) {
  const c=await assertVisible(page,'return-card');
  assert.equal(await c.locator(test('return-go')+':visible').count()+
    await c.locator(test('return-wait-reason')+':visible').count(),1);
  assert(!/漏了\s*\d+\s*件/.test(await c.innerText()),'daily guilt');
  const before=await snapshot(page);
  await escapeFocus(page,item,test('return-ledger-open'),test('return-ledger')+':visible');
  item.noWrite.push(await unchanged(page,before,'return ledger preview only'));
  await laidOut(page,item,'return',true);
}
async function investment(page,item) {
  await reachDefeat(page,item);
  await step(page,item,test('investment-open'));
  // Force a real, currently selected Lv78 control; the selector is proposed.
  const btn=await assertVisible(page,'investment-level-78');
  await step(page,item,test('investment-level-78'));
  assert.equal(await btn.getAttribute('aria-pressed'),'true');
  const contrast=async ()=>{
    const sample=await btn.evaluate(el=>{
      const s=getComputedStyle(el);
      return {fg:s.color,bg:s.backgroundColor,image:s.backgroundImage};
    });
    const rgb=c=>{
      const m=c.match(/^rgba?\(([^)]+)\)$/);
      if(!m) throw new Error('unsupported CSS color '+c);
      const n=m[1].split(/[, /]+/).map(Number);
      if(n.length===4 && n[3]!==1) throw new Error('selected fill must be opaque');
      return n.slice(0,3);
    };
    assert.equal(sample.image,'none','opaque selected fill required; texture needs pixel comparison');
    const lum=c=>c.map(x=>x/255).map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4)
      .reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
    const q=[lum(rgb(sample.fg)),lum(rgb(sample.bg))].sort((a,b)=>a-b);
    const ratio=(q[1]+0.05)/(q[0]+0.05);
    assert(ratio>=4.5,'Lv78 selected contrast '+ratio);
    return {...sample,ratio};
  };
  item.contrast={selected:await contrast()};
  if(item.size==='desktop'){
    await btn.hover();
    item.contrast.hover=await contrast();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    assert.equal(await btn.evaluate(el=>el===document.activeElement),true,'Lv78 keyboard focus');
    item.contrast.focus=await contrast();
  }
  await laidOut(page,item,'investment-78',true);
}
const inviteIds=['core_tower_cultivation','star_call_altar','gear_form_compare','world_boss_1','nascent_clones','mahayana_ascension'];
async function invitation(page,item,f){
  // Producer creates one genuinely eligible exposure, and a complementary
  // budget-throttled case. Never replace active-time ledger with UI countdown.
  assert(inviteIds.includes(f.nodeId),'unknown invitation');
  const banner=page.locator(test('active-invite')+':visible');
  if(f.eligible){
    await locate(page,test('active-invite')+':visible');
    assert.equal(await banner.getAttribute('data-node-id'),f.nodeId);
    await laidOut(page,item,'invite-before',true);
    await step(page,item,test('invite-dismiss'));
    await banner.waitFor({state:'hidden'});
    await page.reload({waitUntil:'domcontentloaded'});
    await locate(page,'nav[aria-label="五域主导航"]');
    assert.equal(await page.locator(test('active-invite')+'[data-node-id="'+f.nodeId+'"]:visible').count(),0,
      'dismissed invitation returned after reload');
  }else{
    await locate(page,'nav[aria-label="五域主导航"]');
    await page.waitForTimeout(1500);
    assert.equal(await banner.count(),0,'invite shown despite zero throttle quota');
  }
  item.note='Actual eligible/suppressed node, skip/reload. Full active-time window boundary retained in engine QA checklist.';
}
async function baseline(page,item,f){
  await locate(page,'nav[aria-label="五域主导航"]');
  if(f.mature) {
    await locate(page,'[data-domain-tab="mountain"]');
    await step(page,item,'[data-domain-tab="mountain"]',{hitSize:false});
    await locate(page,'[aria-label="仙山圣境全景画卷，可拖动与缩放浏览殿堂"]');
    await laidOut(page,item,'legacy-mountain',false);
  } else {
    // The initial F0 state does NOT have a mountain entry; this is necessary
    // disambiguation, not an omitted test. Tower is the actual F0 default.
    assert.equal(await page.locator('[data-domain-tab="mountain"]').count(),0);
    await step(page,item,'[data-domain-tab="tower"]',{hitSize:false});
    await locate(page,'[data-scene="combat"]');
    await laidOut(page,item,'legacy-tower',false);
  }
  item.note='Baseline smoke only: no claim V22, wallet, invitation or delegation complete.';
}
async function workbench(page,item){
  await assertVisible(page,'v15-workbench');
  await step(page,item,'button[data-size="'+item.size+'"]',{hitSize:false});
  await step(page,item,'.testnav button[data-view="home"]',{hitSize:false});
  assert((await page.locator(test('wallet-core-item')+':visible').count())<=3);
  assert((await page.locator(test('wallet-gap')+':visible').count())<=1);
  await screenshot(page,item,'prototype-home');
  await step(page,item,'.testnav button[data-view="play"]',{hitSize:false});
  const controls=await page.locator('button[data-game]').evaluateAll(ss=>ss.map(e=>e.dataset.game).sort());
  assert.deepEqual(controls,['defense','poker','sect','star','sword']);
  const duties=await page.locator('button[data-duty]').evaluateAll(ss=>ss.map(e=>e.dataset.duty).sort());
  assert.deepEqual(duties,['alchemy','boss','cave']);
  await screenshot(page,item,'prototype-play');
  await step(page,item,'.testnav button[data-view="defeat"]',{hitSize:false});
  await screenshot(page,item,'prototype-defeat');
  item.note='Prototype only; never substitute for production acceptance.';
}
async function selfTest(page,item) {
  // Deliberate negative proof: absence doesn't silently skip.
  await page.setContent('<button style="width:50px;height:50px">self test</button>');
  await assert.rejects(()=>locate(page,test('never-present')),/timeout/i);
  await page.setContent('<div data-testid="wallet-core-item"></div><div data-testid="wallet-core-item"></div>');
  await assert.rejects(()=>locate(page,test('wallet-core-item')),/strict mode|uniquely/i);
  item.note='Synthetic negative test only.';
}

async function requireProductionPage(){
  const dist=await readFile(join(root,'dist','index.html'));
  const response=await fetch(url,{redirect:'error',cache:'no-store'});
  assert.equal(response.status,200,'production preview not ready');
  const served=Buffer.from(await response.arrayBuffer());
  assert.equal(sha256(served),sha256(dist),'served HTML is not current dist/index.html');
  assert(!served.toString().includes('/@vite/client'),'dev/HMR page rejected');
  report.productionIndexSHA256=sha256(dist);
}
async function sourceLoader(action) {
  const {createServer}=await import('vite');
  const ssr=await createServer({root,configFile:false,cacheDir:join(out,'vite-cache'),
    optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,ws:false,hmr:false,watch:null}});
  try {
    return await action(ssr);
  } finally { await ssr.close(); }
}
let fixtures=[];
let browser;
try {
  if(mode==='strict'){
    const manifestPath=options.get('--manifest');
    assert(manifestPath,'strict requires generated V22 manifest (see checklist)');
    assert(options.has('--preview'),'strict requires explicit production preview URL');
    const manifest=JSON.parse(await readFile(manifestPath,'utf8'));
    assert.equal(manifest.schema,'v15.generated-qa.v1');
    assert.equal(manifest.commit,sha,'test the same built commit and generated saves');
    assert.equal(manifest.srcTree,srcTree,'fixture source tree must match production');
    assert.equal(manifest.synthetic,true);
    assert(Array.isArray(manifest.cases));
    const manifestDir=dirname(resolve(manifestPath));
    const ids=new Set();
    const supported=new Set(['wallet','budget','duty','practice','return','investment','invite']);
    fixtures=await sourceLoader(async ssr=>{
      const save=await ssr.ssrLoadModule('/src/engine/saveEngine.ts');
      assert.equal(save.SCHEMA_VERSION,22,'production strict requires V22 only');
      return Promise.all(manifest.cases.map(async row=>{
        assert(/^[a-z0-9-]+$/.test(row.id) && !ids.has(row.id),'invalid / repeated case id');
        ids.add(row.id);
        assert(supported.has(row.kind),'unknown case type');
        assert(fixtureIds.has(row.fixtureId),'unknown recipe');
        assert(typeof row.savePath==='string' && !row.savePath.includes('..') && !row.savePath.startsWith('/'),'relative generated save required');
        assert(Number.isSafeInteger(row.clockMs)&&row.clockMs>0,'clockMs');
        assert.equal(row.sourceSHA,sha); assert.equal(row.srcTree,srcTree);
        assert.equal(row.saveVersion,22); assert.equal(row.roundtrip,'pass');
        assert(Number.isSafeInteger(row.seed),'fixture seed absent');
        assert(/^[0-9a-f]{64}$/.test(row.generatedSHA),'missing fixture SHA-256');
        const physical=await realpath(join(manifestDir,row.savePath));
        const rel=relative(await realpath(manifestDir),physical);
        assert(rel && !rel.startsWith('..') && !rel.startsWith('/'),'fixture escaped generated manifest directory');
        const raw=await readFile(physical,'utf8');
        assert.equal(sha256(raw),row.generatedSHA,'fixture bytes differ');
        const object=JSON.parse(raw);
        assert.equal(object.schemaVersion,22);
        const parsed=save.parseSave(raw,row.clockMs);
        assert(parsed && parsed.schemaVersion===22,'source engine rejected V22 fixture');
        const canon=save.serializeSave(parsed,row.clockMs);
        const again=save.parseSave(canon,row.clockMs);
        assert(again && again.schemaVersion===22,'independent serialize/parse failed');
        assert.equal(save.serializeSave(again,row.clockMs),canon,'canonical V22 roundtrip changed');
        // The matching approved fixture recipe must have run in the producer, not here.
        return {...row,raw};
      }));
    });
    for(const minutes of [5,15,45]) for(const profile of ['new','mature','poor']){
      const f=fixtures.filter(row=>row.kind==='budget'&&row.minutes===minutes&&row.profile===profile);
      assert.equal(f.length,1,'missing/duplicate required budget cell '+minutes+'/'+profile);
      assert.equal(f[0].plan,profile==='new'?'first':profile==='poor'?'wait':'full','do not replace measured route');
    }
    report.recipeCoverage=[...new Set(fixtures.map(f=>f.fixtureId))].sort();
    report.uncoveredRecipes=[...fixtureIds].filter(id=>!report.recipeCoverage.includes(id));
    for(const kind of ['practice','return','investment']) assert(fixtures.some(row=>row.kind===kind),'missing '+kind);
    for(const nodeId of inviteIds) assert(fixtures.some(r=>r.kind==='invite'&&r.nodeId===nodeId&&r.eligible===true),'missing qualified invite '+nodeId);
    assert(fixtures.some(r=>r.kind==='invite'&&r.eligible===false),'missing throttled invite');
    for(const duty of ['alchemy','cave','boss']) for(const eligible of [false,true]) assert(fixtures.some(row=>row.kind==='duty'&&row.duty===duty&&row.eligible===eligible),'missing duty case '+duty+'/'+eligible);
    for(const hasRelic of [true,false]) assert(fixtures.some(row=>row.kind==='wallet'&&row.hasRelic===hasRelic),'missing wallet ownership variant');
    for(const hasGap of [true,false]) assert(fixtures.some(row=>row.kind==='wallet'&&row.hasGap===hasGap),'missing gap presence variant');
  }else if(mode==='baseline'){
    fixtures=await sourceLoader(async ssr=>{
      const save=await ssr.ssrLoadModule('/src/engine/saveEngine.ts');
      // A new synthetic save, not a player's profile and not old-save migration.
      const now=Date.now();
      const s=save.createInitialState(now);
      const audit=await ssr.ssrLoadModule('/src/test/uiAuditFixtures.ts');
      const mature=audit.createUiAuditFixture('05_huashen_sect_star_cosmos',now);
      return [{id:'baseline-new',kind:'baseline',raw:save.serializeSave(s,now),clockMs:now,mature:false},
        {id:'baseline-mature',kind:'baseline',raw:save.serializeSave(mature,now),clockMs:now,mature:true}];
    });
  } else fixtures=[{id:mode,kind:mode,raw:null,clockMs:Date.now()}];
  if(mode==='strict'||mode==='baseline') await requireProductionPage();
  const executablePath=process.env.CHROMIUM_PATH;
  browser=await chromium.launch({headless:true,...(executablePath?{executablePath}:{})});
  report.browser=browser.version();
  for(const viewport of sizes) for(const motion of ['no-preference','reduce']) for(const f of fixtures){
    const item={id:[viewport.id,motion,f.id].join('-'),size:viewport.id,motion,scenario:f.id,screens:[],actions:[],layouts:[],noWrite:[],errors:[]};
    report.scenarios.push(item);
    const started=process.hrtime.bigint();
    const context=await browser.newContext({viewport:{width:viewport.width,height:viewport.height},
      isMobile:viewport.isMobile,hasTouch:viewport.hasTouch,reducedMotion:motion,serviceWorkers:'block'});
    try{
      await context.route('**/*',route=>{
        const target=new URL(route.request().url());
        if(mode==='workbench' && target.protocol==='file:') return route.continue();
        if(target.origin===url.origin || ['data:','blob:','about:'].includes(target.protocol)) return route.continue();
        item.errors.push('blocked non-isolated request: '+target.origin);
        return route.abort();
      });
      const page=await context.newPage();
      page.setDefaultTimeout(6000);
      page.on('pageerror',e=>item.errors.push('pageerror: '+e.message));
      page.on('console',m=>{if(m.type()==='error')item.errors.push('console: '+m.text())});
      // Close user data out completely: never use a persistent context.
      const dest=mode==='workbench'?pathToFileURL(join(here,'v15-ui-workbench.html')).href:url.href;
      if(mode!=='self-test'){
        const actualOrigin=mode==='workbench'?'null':url.origin;
        await page.addInitScript(initProbe,{raw:f.raw,key:saveKey,origin:actualOrigin});
        // Use game clock agreed by fixture producer; no arbitrary fast-forward,
        // practice must demonstrate native outcome. Existing ambient clock is not
        // allowed to write during zero-write paths; if it does, this test fails.
        if(mode==='strict') await page.clock.setFixedTime(new Date(f.clockMs));
        await page.goto(dest,{waitUntil:'domcontentloaded'});
      }
      if(mode==='baseline') {
        // baseline only: dismiss actual optional prologue using its own player control.
        const skip=page.getByRole('button',{name:'跳过',exact:true});
        await page.waitForTimeout(700);
        if(await skip.isVisible().catch(()=>false)) await skip.click();
        await baseline(page,item,f);
      } else if(mode==='self-test') await selfTest(page,item);
      else if(mode==='workbench') await workbench(page,item);
      else await ({wallet:()=>wallet(page,item,f.hasRelic,f.hasGap),budget:()=>budget(page,item,f),duty:()=>duty(page,item,f),
        practice:()=>practice(page,item),return:()=>returnCard(page,item),investment:()=>investment(page,item),invite:()=>invitation(page,item,f)}[f.kind])();
      assert.equal(item.errors.length,0,'Console / network errors: '+item.errors.join('\n'));
      item.pass=true;
    }catch(e){
      item.pass=false;item.failure=String(e);
      if(context.pages()[0]) {
        item.partialEvents=await context.pages()[0].evaluate(()=>window.__wave3Probe ?
          {entries:window.__wave3Probe.entries,inputs:window.__wave3Probe.inputs,ambiguous:window.__wave3Probe.ambiguous}:null).catch(()=>null);
      }
      if(context.pages()[0]) await screenshot(context.pages()[0],item,'FAIL').catch(()=>{});
      console.error(item.id,item.failure);
    }finally{item.elapsedMs=Number(process.hrtime.bigint()-started)/1e6;await context.close();}
  }
  report.pass=report.scenarios.length>0 && report.scenarios.every(s=>s.pass);
} catch(e) {
  report.failure=String(e);
  console.error(report.failure);
}finally{
  await browser?.close();
  await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
  console.log('report:',join(out,'report.json'));
}
if(!report.pass) process.exitCode=1;
