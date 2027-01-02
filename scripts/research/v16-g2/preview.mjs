import { chromium } from 'playwright';
import { build } from 'esbuild';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { measure } from './measure.mjs';

const { URL: base = 'http://127.0.0.1:48572', PW_CHROME: executablePath, DEST: dest } = process.env;
assert(dest && /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(base));
const fixtures = 'scripts/research/v15-economy/generated-v22-fixtures/';
const load = file => JSON.parse(fs.readFileSync(fixtures + file));
const manifest = load('manifest.json');
assert(manifest.synthetic);
const key = 'wendao_changsheng_save_v1';
const output = await build({entryPoints: ['scripts/research/v16-g2/cases.ts'], bundle: true, platform: 'node', format: 'esm', write: false});
const { prepare, pair } = await import('data:text/javascript;base64,' + Buffer.from(output.outputFiles[0].contents).toString('base64'));
const browser = await chromium.launch({executablePath});
const width = Number(process.argv[3] || 390);
const height = {320:568,390:844,1280:800}[width];
const mode = process.argv[2] || 'tower';
const dir = dest + '/' + mode + '-' + width;
fs.mkdirSync(dir, {recursive:true});
let p, clock, start;
const path = id => dir + '/' + id + '.jpg';
const events = [], errors = [];
const log = (type, data) => {
  events.push({t: Date.now()-start, type, data});
  fs.writeFileSync(dir + '/events.json', JSON.stringify({events, errors},null,2));
  console.log(events.at(-1).t, type, JSON.stringify(data).slice(0,228));
};
const sleep = ms => new Promise(ok=>setTimeout(ok,ms));
const test = id => '[data-testid="'+id+'"]';
const call = id => '[data-star-call="'+id+'"]';
const dock = id => '[data-domain-tab="'+id+'"]';
const select = sel => (typeof sel === 'string'?p.locator(sel):p.getByRole('button',{name:sel})).first();
const shown = (sel,timeout=14000) => select(sel).waitFor({state:'visible',timeout});
const words = (sel='body') => select(sel).innerText();
const snap = async (id, pause=120) => {
  await sleep(pause);
  await p.screenshot({path:path(id),type:'jpeg',quality:91});
  log('frame',id);
};
const saved = () => p.evaluate(k=>JSON.parse(localStorage[k]),key);
const bytes = () => p.evaluate(k=>localStorage[k],key);
const writes = () => p.evaluate(()=>window.calls.slice());
const clearWrites = () => p.evaluate(()=>{window.calls.length=0});
const open = async (id=165, reduce=true, patch=s=>{}) => {
  if (p) await p.close();
  start = Date.now();
  const f = manifest.fixtures.find(x=>x.fixtureId.startsWith('f'+id+'-'));
  clock=f.clockMs;
  const s=load(f.savePath);
  patch(s);
  p=await browser.newPage({viewport:{width,height},reducedMotion:reduce?'reduce':'no-preference',hasTouch:width<500});
  p.setDefaultTimeout(6500);
  log('context',{fixture:f.fixtureId, injected:!!id,clock,width,height,reduce,version:browser.version()});
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))});
  p.on('pageerror',err=>errors.push(err.message));
  p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
  p.on('requestfailed',r=>{if(r.failure()?.errorText!=='net::ERR_ABORTED')errors.push('failed '+r.url())});
  await p.clock.setFixedTime(clock);
  await p.addInitScript(({s,key})=>{
    if(!sessionStorage.seeded) {
      sessionStorage.seeded='1';
      if(s) localStorage.setItem(key,JSON.stringify(s));
    }
    window.calls=[];
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      window.calls.push([k,v.length]);
      return set.call(this,k,v);
    };
    window.lastHit=null;
    document.addEventListener('click',e=>{
      const b=e.target.closest('button,a');
      window.lastHit=[e.clientX,e.clientY,b?.getAttribute('data-testid')||b?.innerText?.trim().replaceAll('\n',' ').slice(0,42)||b?.ariaLabel||e.target.tagName];
    },true);
  },{s:id?s:null,key});
  await p.goto(base,{waitUntil:'load'});
  await shown(id===64||mode==='empty'?test('return-card'):'[data-tower=floor]');
  await sleep(380);
};
const hit = async (sel,delay=230) => {
  if(Array.isArray(sel)) await p.mouse.click(...sel);
  else await select(sel).click();
  log('click',await p.evaluate(()=>window.lastHit));
  await sleep(delay);
};
const keydown = async key => {
  await p.keyboard.press(key);
  await sleep(250);
  log('key',[key,await p.evaluate(()=>document.activeElement.getAttribute('data-testid')||document.activeElement.className)]);
};
const background = async millis => {
  const show = async hidden => p.evaluate(hidden=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:hidden});
    Object.defineProperty(document,'visibilityState',{configurable:true,value:hidden?'hidden':'visible'});
    document.dispatchEvent(new Event('visibilitychange'));
  },hidden);
  await show(true);
  await sleep(350);
  clock+=millis;
  await p.clock.setFixedTime(clock);
  await show(false);
  log('simulated-visibility',millis);
  await sleep(280);
};
const scene = async id => {
  await snap(id,260);
  const data=await p.evaluate(measure);
  log('layout:'+id,data);
  if(width===390){
    await p.screenshot({path:path('area-'+id),type:'jpeg',quality:88});
    await p.locator('#qa-overlay').evaluate(el=>el.remove());
  }
};
const enter='[data-guide=tower-enter]', fight='[data-ink-duel]', report='[data-v9=chain-report]';
const starDoor='[data-armory-section=stars]:visible';
const mer='[data-cultivation-tab=meridian]:visible';
const unseal='[data-inner-act=unseal]';
async function defeat(){
  await open(165,width!==1280);
  await scene('01-tower');
  await hit(enter,55);
  await snap('02-enter',0);
  await shown(fight);
  await snap('03-ink',500);
  await snap('04-fight',2400);
  await shown(report,125000);
  await snap('05-stop',460);
  log('stop',await words(report));
}
async function tower(){
  await defeat();
  await hit(/战况与细账/);
  await snap('06-details');
  await keydown('Escape');
  await hit(test('investment-open'));
  await snap('07-readonly');
  assert(!/升至 \d+ 级/.test(await words('dialog[open]')));
  await keydown('Escape');
  await hit(test('practice-entry'));
  await shown(test('practice-ready'));
  assert.match(await words(test('practice-ready')),/已核对原局/);
  await snap('08-mirror');
  const before=await bytes();
  const t=Date.now();
  await clearWrites();
  await hit(test('practice-change-one'));
  await snap('09-change');
  if(width===390){
    await sleep(15600);
    await background(61000);
  }
  await hit(test('practice-start'));
  await snap('10-trial',1250);
  await shown(test('practice-result'),120000);
  await snap('11-difference',450);
  const after=await bytes();
  log('practice',{ms:Date.now()-t,writes:await writes(),identical:after===before,length:Buffer.byteLength(after),result:await words(test('practice-result'))});
  assert.equal(after===before,true);
  assert.deepEqual(await writes(),[]);
  await hit(test('practice-exit'));
  await shown(report);
  await snap('12-back');
  if(width===390){
    await sleep(15500);
    const current=await saved();
    log('resumed',{writes:await writes(),changed:before!==await bytes(),qi0:JSON.parse(before).qi,qi1:current.qi,deltaStones:current.spiritStones-JSON.parse(before).spiritStones});
    assert.equal((await writes()).filter(([k])=>k===key).length,1);
  }
  await hit(/去看印堂穴/);
  await shown(unseal);
  await snap('13-point',620);
  assert.match(await words(unseal),/印堂穴/);
  await hit(unseal);
  await snap('14-open');
  await hit(dock('tower'));
  await shown('[data-tower=floor]');
  await snap('15-same');
  assert.match(await words('[data-tower=floor]'),/4-15/);
}
async function retry(){
  await defeat();
  const runningFight = fight + ':not([data-stopped="true"])';
  if(mode==='switch'){
    const modeBefore = await select('[data-rematch-mode]').getAttribute('data-rematch-mode');
    await hit('[data-rematch-mode]');
    assert.equal(await p.locator(runningFight+':visible').count(),0);
    assert.equal(await p.locator(report+':visible').count(),1);
    assert.notEqual(await select('[data-rematch-mode]').getAttribute('data-rematch-mode'), modeBefore);
    await snap('06-switch');
  }
  await hit(/再闯/);
  await shown(runningFight);
  await snap('07-retry',920);
  await hit('[data-ink=pause]');
  await snap('08-pause');
  await hit('[data-ink=leave]');
  await snap('09-end');
}
const candidate='[data-object-id=r_candidate_cleaver]:visible';
async function random(value){ await p.evaluate(n=>{Math.random=()=>n},value); }
async function stars(){
  await hit(dock('armory'),480);
  await hit(starDoor,430);
  await shown(call('draw-1'));
}
async function wallet(id) {
  const state=await saved(), sg=state.starGuardians;
  const record={tokens:state.immortalSeekTokens,pity:sg?.pity,owned:sg?.owned,party:sg?.activeSquad,bond:sg?.firstBond,materials:sg?.materials};
  log('wallet:'+id,record);
  return record;
}
async function single(lead){
  await random(.5);
  const before=await wallet('before');
  await hit(call('draw-1'),10);
  await shown('.wd-meeting');
  await snap('17-ripple',200);
  await snap('18-face',608);
  await snap('19-voice',480);
  await snap('20-single',890);
  const drawn=await wallet('drawn');
  assert.equal(drawn.tokens,before.tokens-1);
  assert.equal(drawn.pity.totalCalls,before.pity.totalCalls+1);
  assert.equal(drawn.pity.standardPity,0);
  assert(drawn.owned.lu_weiyin);
  if(lead){
    assert(!drawn.party.includes('lu_weiyin'));
    await hit(/上阵 · 换下龙公/);
    await snap('21-joined');
    const joined=await wallet('swap');
    assert.deepEqual(joined.party,[...before.party.slice(1),'lu_weiyin']);
    assert.equal(joined.tokens,drawn.tokens);
  }else assert(drawn.party.includes('lu_weiyin'));
  await hit(/布阵细选/);
  await snap('22-roster',550);
  assert.deepEqual((await wallet('roster')).party,(await saved()).starGuardians.activeSquad);
}
async function journey() {
  await open(64,width!==1280,s=>{pair(s); prepare(s,'full')});
  await snap('01-home',480);
  const receipt=await bytes();
  await clearWrites();
  await hit(test('return-ledger-open'));
  await snap('02-ledger');
  await hit(test('return-ledger-close'));
  await snap('03-return');
  assert.equal(await p.evaluate(()=>document.activeElement.dataset.testid),'return-ledger-open');
  assert.equal(receipt===await bytes(),true);
  assert.deepEqual(await writes(),[]);
  await hit(test('return-go'));
  await shown('[data-guide=breakthrough]');
  await scene('04-zen');
  await hit(mer,500);
  await scene('05-meridian');
  await hit('[data-guide=dantian]');
  await snap('06-inhale');
  await hit(unseal);
  await snap('07-unseal');
  assert.equal(await select('[data-guide=breakthrough]').getAttribute('data-ready'),'true');
  await hit('[data-guide=breakthrough]');
  await snap('08-change');
  await snap('09-new',2500);
  log('step',await words('.wd-meridian-stage'));
  assert.match(await words('.wd-meridian-stage'),/筑基中期/);
  assert(!/可破境/.test(await words()));
  await hit(dock('armory'),600);
  await shown(candidate);
  await scene('10-gear');
  await hit(candidate);
  await scene('11-compare');
  await hit('[data-try-equip]');
  await snap('12-equipped');
  await hit('[data-guide=gear-enhance]');
  await snap('13-grown');
  await snap('14-ready',1580);
  const book=(await saved()).relicLifetime;
  log('changed',book.items.map(({id,enhance})=>({id,enhance})));
  assert.equal(book.slots.weapon,'r_candidate_cleaver');
  assert(book.items.find(o=>o.id===book.slots.weapon).enhance>=13);
  await hit(test('investment-open'));
  await snap('15-reading');
  await keydown('Escape');
  await hit(starDoor,600);
  await scene('16-altar');
  await single(true);
}
async function plain(){
  await open(64,width!==1280);
  await snap('01-eight',830);
  await hit(test('return-go'),450);
  await scene('02-target');
  assert.match(await words('.wd-zen-realm-plate'),/筑基初期/);
  await hit('[data-guide=dantian]');
  await hit('[data-guide=breakthrough]');
  await snap('03-rite');
  await snap('04-step',2200);
  assert.match(await words('.wd-zen-realm-plate'),/筑基中期/);
}
async function layout(){
  await open(165,true,pair);
  await scene('01-tower');
  await hit(dock('cultivation'),460);
  await scene('02-zen');
  await hit(mer,420);
  await scene('03-meridian');
  await hit('[data-inner-open=map]');
  await snap('04-path');
  await keydown('Escape');
  await hit(dock('armory'),500);
  await scene('05-gear');
  await hit(candidate);
  await scene('06-compare');
  await hit('.wd-toggle');
  await snap('07-no-transfer');
  if(width<1024) { await hit(/完整对比/); await snap('08-diff'); await keydown('Escape'); }
  await hit('.wd-toggle');
  await hit('[data-try-equip]');
  await snap('09-equipped');
  await hit('[data-guide=gear-enhance]');
  await snap('10-level');
  await hit(test('investment-open'));
  await snap('11-reading');
  await hit('[data-testid^=investment-level-]');
  await snap('12-first');
  await keydown('Escape');
  await hit(starDoor,540);
  await scene('13-offer');
  await hit(call('first-ten-gift'));
  await scene('14-claimed');
  await wallet('gift');
  if(width!==1280)await hit('.wd-night-key');
  await hit(/阵营星池/);
  await scene('15-faction');
  if(width!==1280)await hit('.wd-night-key');
  await hit(/尊者占星/);
  await scene('16-venerable');
}
async function meeting(){
  await open(165,false);
  await stars();
  await scene('01-gift');
  await hit(call('first-ten-gift'));
  const claimed=await wallet('claimed');
  assert.equal(claimed.tokens,10);
  assert.equal(claimed.pity.totalCalls,0);
  assert.deepEqual(claimed.owned,{});
  await hit(call('wishlist'));
  await snap('02-bond');
  await hit('[data-object-id=long_gong]');
  await hit('[data-object-id=lu_weiyin]');
  await hit(test('first-bond-confirm'));
  await snap('03-chosen');
  const target=await wallet('pair');
  assert.deepEqual(target.bond,['long_gong','lu_weiyin']);
  assert.equal(target.tokens,10);
  assert.equal(target.pity.totalCalls,0);
  await keydown('Escape');
  await random(.5);
  await hit(call('draw-10'),5);
  await snap('04-star',90);
  await snap('05-water',360);
  await snap('06-sleeve',205);
  await snap('07-face',267);
  await snap('08-words',440);
  await snap('09-meet',850);
  assert.match(await words('.wd-meeting'),/龙公/);
  await hit(/看所得/);
  await snap('10-summary');
  const end=await wallet('ten');
  assert.equal(end.tokens,0);
  assert.equal(end.pity.totalCalls,10);
  assert.deepEqual(Object.keys(end.owned),['long_gong']);
  assert.equal(await p.locator('.wd-loot-chip').count(),10);
  await hit(/重看龙公/);
  await snap('11-revisit',390);
  await hit(/返回所得/);
  await snap('12-summary');
  await keydown('Escape');
  await snap('13-back');
  assert(await select(call('draw-1')).isDisabled());
  assert.deepEqual(await wallet('closed'),end);
}
async function opening(){
  await open(0,false);
  await keydown('Escape');
  await shown('[data-v16-whisper]');
  await scene('01-opening');
  if(width===390){
    const actual=await p.evaluate(()=>[!!document.querySelector('[data-v16-whisper]'),document.elementFromPoint(346,620)?.closest('button')?.dataset.testid]);
    log('opening-hit',actual);
    assert.deepEqual(actual,[true,'practice-entry']);
    await hit([346,620],360);
    await snap('02-heart');
    await keydown('Escape');
  }
  await sleep(2250);
  await scene('03-root');
  await hit(enter,60);
  await snap('04-entrance',25);
  await shown(fight);
  await snap('05-duel',1250);
  await shown('[data-ink-duel][data-floor="2"]',45000);
  await snap('06-cleared');
  await hit('[data-v9=withdraw-chain]');
  await shown(report,32000);
  await snap('07-voluntary');
  await hit(/回塔前/,480);
  await snap('08-first');
  log('after-first',await words());
  await snap('09-idle',3400);
}
async function extras(){
  if(mode==='empty'){
    await open(165,true,s=>{s.lastSavedAt-=600000; s.unlockedMeridians=['dantian','qi_1','qi_2','sword_1','sword_2','spirit_1','spirit_2','small_cycle','mingmen'];s.spiritStones=0});
    await snap('01-quiet');
    await shown(test('return-wait-reason'));
    await hit(test('safe-exit'));
    await snap('02-back');
    return;
  }
  await open(165,true,s=>prepare(s,mode));
  await stars();
  if(mode==='open'||mode==='full') return single(mode==='full');
  const before=await wallet('before');
  await random(.5);
  if(mode==='plain') await p.evaluate(()=>{
    // Two distinct elite rolls followed by ordinary rolls. Every decision still goes through performStarCall.
    const stream=[.009,.04,.08,.009,.55,.56];
    Math.random=()=>stream.shift()??.5;
  });
  if(mode==='exchange'){
    if(width<1024) await hit('.wd-night-key');
    await hit(call('shard-shop')+':visible');
    await snap('01-shop');
    await hit(/碎玉兑换/);
    await snap('02-paid');
    const paid=await wallet('paid');
    assert.equal(paid.tokens,before.tokens);
    assert(paid.materials.starShards<before.materials.starShards);
    assert.match(await words('.wd-meeting'),/天机碎玉兑换/);
    assert.deepEqual(paid.pity,before.pity);
  }else{
    const many=mode==='plain';
    await select(call(many?'draw-10':'draw-1')).dblclick({delay:15});
    await snap('01-paid');
    const paid=await wallet('paid');
    assert.equal(before.tokens-paid.tokens,many?10:1);
    assert.equal(paid.pity.totalCalls-before.pity.totalCalls,many?10:1);
    if(many){
      await select(/跳过/).dblclick({delay:25});
      await snap('02-skipped');
    }else{
      assert.equal(await p.locator('.wd-meet-words').count(),0);
      await hit(/再请一抽/);
      await snap('02-trace');
      assert.equal((await wallet('trace')).tokens,paid.tokens-1);
    }
    await keydown('Escape');
    await snap('03-close');
    if(many)assert.deepEqual(await wallet('final'),paid);
  }
}
const runs={tower,retry,switch:retry,layout,journey,meeting,opening,wake:plain,plain:extras,full:extras,open:extras,exchange:extras,repeat:extras,empty:extras};
try {
  await runs[mode]();
  assert.deepEqual(errors,[]);
  log('pass',mode);
} catch(e) {
  log('failure',e.message.slice(0,500));
  if(p && !p.isClosed()) { await snap('failure'); log('visible',(await words()).slice(0,600)); }
  process.exitCode=1;
} finally { await browser.close(); }
