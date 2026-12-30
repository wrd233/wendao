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
// Round 1.6: authoritative fixed Dot1 design, not current runtime.
const combatDesignSHA='75d20056dd02ad269729336f8475342de2c3379c';
let avRules;
function combatRules(){
  if(avRules)return avRules;
  const get=f=>JSON.parse(execFileSync('git',['show',combatDesignSHA+':docs/design/v15-combat/'+f],{cwd:root,encoding:'utf8',maxBuffer:8*1024*1024}));
  const c3=get('c3-interactive-windows.json'),c4=get('c4-48-exams-and-fixes.json'),c5=get('c5-audiovisual-lexicon.json');
  assert.equal(c3.hz,120);assert.equal(c4.hz,120);assert.equal(c5.hz,120);
  assert.equal(c3.windows.length,8);assert.equal(c5.cues.length,8);assert.equal(c4.exams.length,48);
  const rows=new Map(c3.windows.map(w=>{
    const v=c5.cues.find(c=>c.examId===w.examId);
    assert(v&&v.windowId===w.windowId&&v.cueId===w.visualCueRef);
    for(const k of ['openTick','closeTick','windowTicks','telegraphTicks'])assert.equal(v[k],w[k]);
    return [w.examId,{w,v}];
  }));
  for(const e of c4.exams){const r=rows.get(e.questionId);assert(r&&r.w.windowId===e.windowId&&r.v.cueId===e.cueId&&e.timing.firstTellTick>=120);}
  return avRules={c4,c5,rows};
}
const avFields=['attemptID','waveID','phaseID','castUID','rootEventID','windowId','targetUID','partUID'];
function avKey(o){
  assert(o&&typeof o==='object','missing context');
  for(const k of avFields)assert(Object.hasOwn(o,k)&&((['targetUID','partUID'].includes(k)&&o[k]===null)||(typeof o[k]==='string'&&o[k].length)),'invalid context '+k);
  return JSON.stringify(avFields.map(k=>o[k]));
}
function avSame(o,k){return ['attemptID','phaseID','castUID','rootEventID'].every(x=>o[x]===k[x]);}
function avWitness(q,w,x,obs){
  assert(avKey(x.context)===avKey(w.context),'witness wrong target');
  const key=w.context,p=obs[x.observationIndex],rule=combatRules().rows.get(q).v;
  assert(p&&p.accepted===true&&p.type===rule.states.feedback.accepted.observationType&&avSame(p,key),'accepted stamp lacks matching Observation');
  assert(Number.isSafeInteger(x.contactTick)&&x.contactTick>=w.openTick&&x.contactTick<w.closeTick,'contact outside half-open logic window');
  assert(Number.isSafeInteger(p.tick)&&p.tick>=x.contactTick,'stamp before contact');
  if(q!=='Q8')assert(p.tick<w.closeTick&&p.targetUID===key.targetUID&&p.partUID===key.partUID,'late or wrong target effect');
  assert(Array.isArray(x.evidenceIndices)&&x.evidenceIndices.length&&new Set(x.evidenceIndices).size===x.evidenceIndices.length,'missing evidence');
  const es=x.evidenceIndices.map(i=>{const o=obs[i];assert(o&&o.accepted&&avSame(o,key),'wrong causal evidence');return o;});
  const exact=es.filter(o=>o.targetUID===key.targetUID&&o.partUID===key.partUID);
  const inside=o=>o.tick>=w.openTick&&o.tick<w.closeTick;
  const decrease=o=>Number.isFinite(o.before)&&Number.isFinite(o.after)&&o.before>o.after;
  const castDead=exact.some(o=>o.type==='exam.evidence.cast-cancel'&&o.before===1&&o.after===0);
  const partDead=exact.some(o=>o.type==='exam.evidence.part-life'&&o.before>0&&o.after===0);
  const truth=x.truth;
  assert(truth&&typeof truth==='object','missing authority facts');
  switch(q){
    case 'Q1':{
      const victims=new Set(es.filter(o=>o.type==='exam.evidence.live-hit'&&inside(o)&&decrease(o)&&o.before>0).map(o=>o.targetUID));
      assert(victims.size>=3&&!victims.has(null)&&truth.sameCohort===true&&truth.sameNativeAction===true,'Q1 repeats or false targets');break;
    }
    case 'Q2':assert(castDead,'rear cast not canceled');break;
    case 'Q3':assert(exact.some(o=>o.type==='exam.evidence.shell'&&o.before>0&&o.after===0)&&exact.some(o=>o.type==='exam.evidence.exposed'&&o.before===0&&o.after===1),'no true exposed gate');break;
    case 'Q4':assert(castDead&&exact.some(o=>o.type==='exam.evidence.real-body-hit'&&decrease(o))&&truth.realBody===true&&truth.shadow===false,'shadow/side-step is not reversal');break;
    case 'Q5':assert(exact.some(o=>o.type==='exam.evidence.exposed-hit'&&decrease(o))&&truth.exposed===true,'no exposed hit');break;
    case 'Q6':assert(partDead||castDead,'no real part/cast stopped');assert(Number.isSafeInteger(truth.partsRemaining)&&Number.isSafeInteger(truth.partsTotal)&&truth.partsRemaining>=0&&truth.partsRemaining<=truth.partsTotal&&truth.allParts===(truth.partsRemaining===0),'partial falsely called complete');break;
    case 'Q7':assert((partDead||castDead)&&truth.effectApplied===false,'already-applied heal is not interruption');break;
    case 'Q8':{
      const intercept=es.find(o=>o.type==='exam.evidence.projectile-intercept'&&inside(o)&&o.targetUID===key.targetUID&&o.before===1&&o.after===0);
      const core=es.find(o=>o.type==='exam.evidence.return-core-hit'&&o.origin==='derived'&&o.targetUID===truth.coreUID&&decrease(o));
      assert(intercept&&core&&core.tick>=intercept.tick&&core.tick<=p.tick&&core.targetUID===p.targetUID&&truth.coreAlive===true&&truth.refunded===false&&truth.coreUID!==key.targetUID,'Q8 intercepted is not actual core hit');break;
    }
    default:assert.fail('unknown question');
  }
  return p;
}


function verifyAvTrace(t,f,item,selected){
  const {c4,c5,rows}=combatRules(),exam=c4.exams.find(e=>e.floor===f.floor),rule=rows.get(f.questionId);
  assert(exam&&rule&&exam.questionId===f.questionId,'not pinned C4 floor/question');
  assert(t&&t.schema==='v15.exam-trace.v1'&&t.authority==='engine-observation','real trace schema absent');
  assert.equal(t.sourceSHA,sha);assert.equal(t.srcTree,srcTree);assert.equal(t.hz,120);
  assert.equal(t.encounterMode,'practice');assert.equal(t.floor,f.floor);assert.equal(t.examId,f.questionId);
  assert(t.complete===true&&t.truncated===false&&t.attemptID&&t.setupFingerprint&&t.inputTapeHash&&t.rulesVersion,'trace incomplete');
  for(const k of ['windows','frames','observations','intents','witnesses','audio','lifecycle','consumptions'])assert(Array.isArray(t[k]),'trace lacks '+k);
  const ws=new Map(),spent=new Set(),proof=new Map();
  for(const w of t.windows){
    const k=avKey(w.context);
    assert(!ws.has(k)&&w.context.attemptID===t.attemptID&&w.context.windowId===rule.w.windowId,'stale/duplicate root window');
    assert(Number.isSafeInteger(w.t0)&&w.t0>=exam.timing.firstTellTick,'tell during opening');
    assert.equal(w.openTick,w.t0+rule.w.openTick);assert.equal(w.closeTick,w.t0+rule.w.closeTick);
    assert(w.closeTick-w.openTick>=72&&w.closeTick-w.openTick<=144);
    if(w.terminal==='missed')assert(w.legitimate===true&&w.inflight===false&&w.terminalTick>=w.closeTick,'unknown/inflight falsely missed');
    ws.set(k,w);
  }
  const sel=avKey(selected);assert(ws.has(sel),'DOM window not authoritative');
  for(const o of t.observations){
    assert.equal(o.sourceSHA,sha);assert.equal(o.srcTree,srcTree);assert.equal(o.attemptID,t.attemptID);
    assert.equal(o.encounterMode,'practice');assert.equal(o.setupFingerprint,t.setupFingerprint);
    assert(Number.isSafeInteger(o.tick)&&o.tick>=0&&['native','derived'].includes(o.origin)&&typeof o.accepted==='boolean');
    for(const k of ['saveEpoch','inputTapeHash','rootEventID','sourceUID','phaseID','castUID','targetUID','partUID','unit','family','type','causeID','before','after','terminal','rejection','parentID'])assert(Object.hasOwn(o,k),'missing Observation '+k);
  }
  for(const c of t.consumptions){
    assert(c.attemptID===t.attemptID&&c.origin==='native'&&!spent.has(c.rootEventID),'duplicate/derived root spend');
    assert(c.energyRefund===0&&c.mintedRoots===0&&c.permanentMultiplierAdded===0&&c.rewardAdded===0,'protection fields violated');
    assert(t.observations.some(o=>o.rootEventID===c.rootEventID&&o.origin==='native'&&o.accepted===true),'no native root');
    spent.add(c.rootEventID);
  }
  for(const x of t.witnesses){
    const k=avKey(x.context);assert(ws.has(k)&&!proof.has(k)&&spent.has(x.context.rootEventID),'unbound/double witness');
    proof.set(k,avWitness(f.questionId,ws.get(k),x,t.observations));
  }
  let prev=null,opening=false,afterOpening=false,tell=false,open=false,accepted=false;
  const fm=new Map(),cap=c5.renderBudget.hardCaps,maxExtra=c5.renderBudget.extraMaxPerFrame;
  for(const r of t.frames){
    assert(Number.isSafeInteger(r.tick)&&Number.isSafeInteger(r.frameID));
    if(prev)assert(r.tick>=prev.tick&&r.frameID>prev.frameID,'reversed frame clock');
    assert.equal(r.motionReduced,item.motion==='reduce');
    if(r.tick<120&&r.opening){
      assert.equal(r.opening.seal,rule.v.opening.seal);assert.equal(r.opening.cueId,rule.v.cueId);
      assert(r.opening.capturesPointer===false&&r.opening.blocksInput===false,'opening masks input');
      if(item.motion==='reduce')assert(r.opening.alpha===1&&r.opening.scale===1,'reduced opening moves');
      else {
        const curve=c5.presentation.openingCurve,idx=curve.ticks.findIndex((tick,i)=>i>0&&r.tick<tick)-1;
        assert(idx>=0,'opening curve slice absent');
        const u=(r.tick-curve.ticks[idx])/(curve.ticks[idx+1]-curve.ticks[idx]),ease=u*u*(3-2*u);
        for(const channel of ['alpha','scale'])assert(Math.abs(r.opening[channel]-(curve[channel][idx]+ease*(curve[channel][idx+1]-curve[channel][idx])))<=.02,'opening curve '+channel);
      }
      opening=true;
    }else if(r.tick>=120){assert(!r.opening,'opening after 120');afterOpening=true;}
    for(const k of Object.keys(cap)){
      const max=k==='particles'?(item.motion==='reduce'?0:item.size==='phone'?32:cap[k]):cap[k];
      assert(Number.isSafeInteger(r.drawUsed[k])&&r.drawUsed[k]>=0&&r.drawUsed[k]<=max,'draw cap '+k);
      assert(Number.isSafeInteger(r.avExtra[k])&&r.avExtra[k]>=0&&r.avExtra[k]<=maxExtra[k]&&r.avExtra[k]<=r.drawUsed[k],'C5 extra '+k);
    }
    assert(r.visiblePinCount===0||r.visiblePinCount===1,'multiple response pins');
    if(r.pin){
      assert.equal(r.visiblePinCount,1);
      const k=avKey(r.pin.context),w=ws.get(k);assert(w&&avKey(r.pin.outlineContext)===k&&avKey(r.pin.labelContext)===k,'retargeted ring/label');
      assert.equal(r.pin.cueId,rule.v.cueId);
      if(prev?.pin&&['telegraph','open'].includes(prev.pin.phase)){
        const old=ws.get(avKey(prev.pin.context));if(r.tick<old.closeTick&&(old.terminalTick==null||r.tick<old.terminalTick))assert.equal(k,avKey(prev.pin.context),'target switched mid-window');
      }
      if(r.pin.phase==='telegraph'){
        assert(r.tick>=w.t0&&r.tick<w.openTick&&r.pin.style==='dashed'&&r.pin.icon===rule.v.states.telegraph.icon,'tell timing/shape');if(k===sel)tell=true;
      }else if(r.pin.phase==='open'){
        assert(r.tick>=w.openTick&&r.tick<w.closeTick&&r.pin.style===rule.v.states.open.style&&r.pin.label===rule.v.states.open.label&&r.pin.icon===rule.v.states.open.icon,'open timing/shape');
        if(k===sel)open=true;
      }else if(r.pin.phase==='inflight')assert(f.questionId==='Q8'&&!r.pin.missed,'inflight falsely missed');
      else if(r.pin.phase==='accepted'){
        const p=proof.get(k);assert(p&&r.tick>=p.tick&&r.tick<p.tick+36&&r.pin.label===rule.v.states.feedback.accepted.label,'stamp without proof');if(k===sel)accepted=true;
      }else assert(['closed','resolved','withdrawn'].includes(r.pin.phase),'unknown phase');
      if(item.motion==='reduce'&&['telegraph','open'].includes(r.pin.phase))assert(r.pin.arcMotion===false&&Number.isInteger(r.pin.segments)&&r.pin.segments>=1&&r.pin.segments<=3,'reduce not static segments');
    }
    if(r.result){
      const k=avKey(r.result.context),w=ws.get(k);assert(w,'wrong result');
      if(['accepted','partial'].includes(r.result.result))assert(proof.has(k)&&r.tick>=proof.get(k).tick,'unproved result');
      else if(r.result.result==='missed')assert(w.terminal==='missed'&&w.inflight===false&&!proof.has(k),'false missed');
      else assert(r.result.result==='safe'&&w.terminal==='safe','unknown silently closes');
    }
    fm.set(r.frameID,r);prev=r;
  }
  assert(opening&&afterOpening&&tell&&open,'actual opening/tell/open not observed');
  const intents=t.intents.filter(i=>i.kind==='examRespond');
  for(const i of intents){const w=ws.get(avKey(i.context));assert(w&&Number.isSafeInteger(i.tick));
    if(i.tick<w.openTick||i.tick>=w.closeTick||i.paused||i.hidden||i.repeated)assert(i.accepted===false,'invalid intent accepted');}
  const ii=intents.filter(i=>avKey(i.context)===sel&&i.origin==='player');
  assert(intents.every(i=>['player','auto'].includes(i.origin)),'intent authority not declared');
  if(f.avAnswer==='hit'){assert.equal(ii.length,1,'one physical activation one player command');assert.equal(ii.filter(i=>i.accepted===true).length,1);assert(proof.has(sel)&&accepted,'actual hit not rendered');}
  else if(f.avAnswer==='late'){assert.equal(ii.filter(i=>i.accepted===true).length,0);assert(!proof.has(sel)&&!accepted,'late/paused awarded');}
  else {assert.equal(f.avAnswer,'auto');assert.equal(ii.length,0);assert(proof.has(sel)&&accepted,'auto proof absent');}
  avAudioGuard(t.audio,f.muted);
  const framesUsed=new Set(),ticksUsed=new Set(),edges=new Set(),names=new Map();let last=-Infinity,openSound=false;
  for(const a of t.audio){
    const k=avKey(a.context),w=ws.get(k),r=fm.get(a.frameID);assert(w&&r&&Number.isSafeInteger(r.logicStartTick)&&a.tick>=r.logicStartTick&&a.tick<=r.tick,'audio not real rendered frame');
    assert(!framesUsed.has(a.frameID)&&!ticksUsed.has(a.tick)&&a.tick-last>=12,'sound cap/spacing');
    assert(!a.muted&&!a.paused&&!a.hidden&&a.effects>0&&a.trustedGesture===true&&a.tick>=120&&a.tick>=w.t0,'suppressed/opening sound');
    const s=rule.v.audio[a.stage];assert(s&&a.method==='playInk'&&a.name===s.name);
    if(a.stage!=='accepted')assert(r.pin&&avKey(r.pin.context)===k,'sound targets different displayed pin');assert.equal(s.intervalSeconds,a.intervalSeconds);assert.deepEqual(s.notes,a.notes);
    if(a.stage==='telegraph')assert(a.tick<w.openTick,'late tell sound');
    if(a.stage==='open'){assert(a.tick>=w.openTick&&a.tick<w.closeTick,'late open sound');if(k===sel)openSound=true;}
    if(a.stage==='accepted')assert(proof.has(k)&&a.tick>=proof.get(k).tick,'premature proof sound');
    const edge=k+'|'+a.stage;assert(!edges.has(edge),'catch-up replay');edges.add(edge);
    assert(Number.isFinite(a.audioSec)&&a.audioSec-(names.get(a.name)??-Infinity)>=.12-1e-6,'same name spacing');
    assert(a.dedupedAgainstSameRootLegacy===true,'legacy causal sound doubled');
    names.set(a.name,a.audioSec);framesUsed.add(a.frameID);ticksUsed.add(a.tick);last=a.tick;
  }
  if(f.muted)assert.equal(t.audio.length,0,'muted emitted sound');else assert(openSound,'audible legal window missing cue');
  for(const l of t.lifecycle.filter(e=>['pause','blur','hidden'].includes(e.kind))){
    assert(Number.isSafeInteger(l.startTick)&&l.endTick===l.startTick,'logic moved during suspend');
    assert(!t.audio.some(a=>a.frameID>=l.fromFrameID&&a.frameID<=l.toFrameID),'sound during suspend');
  }
  if(f.avAnswer==='late')assert(t.lifecycle.some(l=>l.kind==='pause'),'negative did not pause');
  return {floor:f.floor,question:f.questionId,frames:t.frames.length,observations:t.observations.length,opening,tell,open,accepted,dispatched:t.audio.length,muted:f.muted};
}


function avAudioGuard(audio,muted){
  const frames=new Set(),ticks=new Set();let last=-Infinity;
  for(const a of audio){
    assert(!muted&&!a.muted&&!a.hidden&&!a.paused&&a.trustedGesture===true&&a.effects>0,'suppressed sound');
    assert(Number.isSafeInteger(a.tick)&&!frames.has(a.frameID)&&!ticks.has(a.tick)&&a.tick-last>=12,'duplicate / too-close audio');
    frames.add(a.frameID);ticks.add(a.tick);last=a.tick;
  }
}
async function examTrace(page){
  const l=page.locator('script[type="application/json"][data-testid="exam-trace"]');
  await l.waitFor({state:'attached',timeout:6000});
  assert.equal(await l.count(),1,'duplicate trace channel');
  return JSON.parse(await l.textContent());
}
async function avExam(page,item,f){
  await reachDefeat(page,item); // genuine losing fixture, no injected defeat
  const diagnosis=await assertVisible(page,'defeat-diagnosis'),defeated=await diagnosis.getAttribute('data-encounter-id');
  assert(defeated);const before=await snapshot(page);
  await step(page,item,test('practice-entry'));const ready=await assertVisible(page,'practice-ready');
  assert.equal(await ready.getAttribute('data-encounter-id'),defeated);
  if(f.muted)await step(page,item,test('exam-local-mute')); // isolated, never global settings save
  await step(page,item,test(f.avAnswer==='auto'?'exam-auto':'exam-manual'));
  await step(page,item,test('practice-start'));
  const stage=await assertVisible(page,'practice-stage');
  assert.equal(await stage.getAttribute('data-encounter-id'),defeated);
  assert.equal(await stage.getAttribute('data-floor'),String(f.floor));assert.equal(await stage.getAttribute('data-speed'),'1');
  await locate(page,test('exam-opening')+'[data-exam="'+f.questionId+'"]');
  await screenshot(page,item,'exam-opening');
  const selector=test('exam-response')+'[data-phase="open"][data-window="WIN_'+f.questionId+'"]';
  const response=await locate(page,selector);
  assert.equal(await response.getAttribute('data-cue'),'AV_'+f.questionId);
  const selected=JSON.parse(await response.getAttribute('data-context'));avKey(selected);
  const hit=await response.evaluate(el=>{const r=el.getBoundingClientRect(),top=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return {width:r.width,height:r.height,hit:!!top&&el.contains(top),keyboard:el.tabIndex>=0&&el instanceof HTMLButtonElement};});
  assert(hit.hit&&hit.width>=48&&hit.height>=48&&hit.keyboard,'response pin not reachable/keyboard button 48×48');item.avPin=hit;
  if(f.avAnswer==='hit'){
    if(item.size==='desktop'&&item.motion==='reduce'){
      const n=await page.evaluate(()=>window.__wave3Probe.inputs.length);await page.keyboard.press('t');
      assert.equal(await page.evaluate(()=>window.__wave3Probe.inputs.length),n+1);
    }else await step(page,item,selector);
  }else if(f.avAnswer==='late'){
    await step(page,item,test('practice-pause'));await assertVisible(page,'exam-paused');
    const frozenTick=await stage.getAttribute('data-tick');assert(frozenTick&&Number.isSafeInteger(Number(frozenTick)));
    await page.keyboard.press('t');await page.waitForTimeout(250);
    assert.equal(await stage.getAttribute('data-tick'),frozenTick,'live stage tick advanced under pause');
    await step(page,item,test('practice-resume'));await page.locator(selector).waitFor({state:'hidden',timeout:6000});
    await page.keyboard.press('t');
  }
  if(f.avAnswer!=='late'){
    const shown=page.locator(test('exam-result')+'[data-result="accepted"],'+test('exam-result')+'[data-result="partial"]');
    await shown.waitFor({state:'visible',timeout:120000});
    await screenshot(page,item,'exam-stamp');
  }
  await page.locator(test('practice-result')).waitFor({state:'visible',timeout:120000});
  assert.equal(await page.locator(test('practice-result')).getAttribute('data-reward'),'none');
  item.av=verifyAvTrace(await examTrace(page),f,item,selected);
  await screenshot(page,item,'exam-result');await step(page,item,test('practice-exit'));await assertVisible(page,'defeat-diagnosis');
  await page.waitForFunction(sel=>document.activeElement?.matches(sel),test('practice-entry'),{timeout:3000});
  item.noWrite.push(await unchanged(page,before,'8-question practice/AV/Observation zero-write'));
}
function avGuardSelfTest(){
  const {rows,c4}=combatRules();assert.equal(rows.size,8);assert.equal(c4.exams.length,48);
  // Only validator fixtures, never a product result: show positive control plus
  // fake aggregate, wrong phase, forged shadow, captured-but-not-returned rejected.
  const ctx={attemptID:'a',waveID:'w',phaseID:'p',castUID:'c',rootEventID:'r',windowId:'WIN_Q4',targetUID:'body',partUID:null};
  const w={context:ctx,openTick:72,closeTick:168};
  const o=(type,before,after,tick)=>({...ctx,accepted:true,type,before,after,tick,origin:'native'});
  const obs=[o('exam.ambush.reversed',1,0,112),o('exam.evidence.real-body-hit',100,50,110),o('exam.evidence.cast-cancel',1,0,112)];
  const x={context:ctx,observationIndex:0,evidenceIndices:[1,2],contactTick:110,truth:{realBody:true,shadow:false}};
  assert.equal(avWitness('Q4',w,x,obs).type,'exam.ambush.reversed');
  assert.throws(()=>avWitness('Q4',w,{...x,truth:{realBody:false,shadow:true}},obs),/shadow/);
  assert.throws(()=>avWitness('Q4',w,{...x,contactTick:168},obs),/half-open/);
  assert.throws(()=>avWitness('Q4',w,{...x,context:{...ctx,rootEventID:'other'}},obs),/wrong target/);
  const q8={...ctx,windowId:'WIN_Q8',targetUID:'projectile'};
  const w8={context:q8,openTick:60,closeTick:132};
  const e8=[{...q8,accepted:true,type:'exam.return.contact',tick:120,origin:'derived'},
    {...q8,accepted:true,type:'exam.evidence.projectile-intercept',tick:96,before:1,after:0,origin:'native'}];
  assert.throws(()=>avWitness('Q8',w8,{context:q8,observationIndex:0,evidenceIndices:[1],contactTick:96,truth:{coreUID:'core',coreAlive:true,refunded:false}},e8),/actual core hit/);
  // Legal Q8 return reaches the core after close; positive contrast.
  const delayed=[{...e8[0],targetUID:'core',tick:150},{...e8[1]},
    {...q8,accepted:true,type:'exam.evidence.return-core-hit',origin:'derived',targetUID:'core',before:100,after:60,tick:149}];
  assert.equal(avWitness('Q8',w8,{context:q8,observationIndex:0,evidenceIndices:[1,2],contactTick:96,truth:{coreUID:'core',coreAlive:true,refunded:false}},delayed).tick,150);
  const audible={tick:86,frameID:9,muted:false,hidden:false,paused:false,trustedGesture:true,effects:1};
  avAudioGuard([audible,{...audible,tick:98,frameID:10}],false);
  assert.throws(()=>avAudioGuard([audible,{...audible}],false),/duplicate/);
  assert.throws(()=>avAudioGuard([audible,{...audible,tick:97,frameID:10}],false),/too-close/);
  assert.throws(()=>avAudioGuard([audible],true),/suppressed/);
  const q1={...ctx,windowId:'WIN_Q1'},w1={context:q1,openTick:72,closeTick:192};
  const e1=[{...q1,accepted:true,type:'exam.cluster.contact',tick:116},
    ...[100,80,60].map(before=>({...q1,accepted:true,type:'exam.evidence.live-hit',before,after:before-10,tick:116}))];
  assert.throws(()=>avWitness('Q1',w1,{context:q1,observationIndex:0,evidenceIndices:[1,2,3],contactTick:116,truth:{sameCohort:true,sameNativeAction:true}},e1),/Q1 repeats/);
  assert.throws(()=>verifyAvTrace({schema:'v15.exam-trace.v1',authority:'demo'},{questionId:'Q4',floor:65},{},ctx),/real trace/);
  return {positive:3,negative:9,questions:8,exams:48,source:combatDesignSHA};
}

async function selfTest(page,item) {
  // Deliberate negative proof: absence doesn't silently skip.
  await page.setContent('<button style="width:50px;height:50px">self test</button>');
  await assert.rejects(()=>locate(page,test('never-present')),/timeout/i);
  await page.setContent('<div data-testid="wallet-core-item"></div><div data-testid="wallet-core-item"></div>');
  await assert.rejects(()=>locate(page,test('wallet-core-item')),/strict mode|uniquely/i);
  item.avGuards=avGuardSelfTest();
  item.note='Synthetic validator tests only; never combat runtime.';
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
    const supported=new Set(['wallet','budget','duty','practice','return','investment','invite','av-exam']);
    combatRules();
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
    for(const questionId of combatRules().rows.keys()){
      assert(fixtures.some(f=>f.kind==='av-exam'&&f.questionId===questionId&&f.avAnswer==='hit'&&f.muted===false),'missing true AV question '+questionId);
    }
    for(const questionId of ['Q4','Q8'])assert(fixtures.some(f=>f.kind==='av-exam'&&f.questionId===questionId&&f.avAnswer==='late'&&f.muted===true),'missing muted/late negative '+questionId);
    assert(fixtures.some(f=>f.kind==='av-exam'&&f.avAnswer==='auto'&&typeof f.muted==='boolean'),'missing true auto witness');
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
        practice:()=>practice(page,item),return:()=>returnCard(page,item),investment:()=>investment(page,item),invite:()=>invitation(page,item,f),'av-exam':()=>avExam(page,item,f)}[f.kind])();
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
