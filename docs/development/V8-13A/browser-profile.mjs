import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

export const hash = bytes => createHash('sha256').update(bytes).digest('hex');
export const mainKey = 'wendao_changsheng_save_v1';
export const runKey = 'wendao:sword-deck:v1';
export const markKey = 'wendao:sword-deck:intro:v1';
export const now = 1_798_471_800_000;

// Use the V8-10 gear, with the seven-rank 剑道尊者 enabled for UI coverage.
// This is an artificial test account, not a claim about natural unlock order.
// Starting point: the V21 bytes written by a new, isolated production page.
function swordsman(blank, rank) {
  const s = structuredClone(blank);
  assert.deepEqual([s.schemaVersion, s.realmIndex, s.swordTrials.tombCleared], [21, 0, 0]);
  assert.deepEqual(s.ownedRelics, ['relic_wooden_sword']);
  const open = 'meridian combat gear cave market codex alchemy arena talents school clones prestige sect refining'.split(' ');
  const sword = 'relic_cloud_sword';
  const slots = { weapon:sword, armor:'relic_qingming_robe', artifact:'relic_qingming_case', ornament:'relic_qingming_mark', natal:null };
  const worn = Object.values(slots).filter(Boolean);
  for (const id of worn) {
    s.ownedRelics.push(id);
    s.historicalRelics.push(id);
    s.relicStars[id] = 1;
    s.relicSpiritExp[id] = 0;
  }
  s.relicStars[sword] = 5;
  s.towerAuto.enabled = false;
  Object.assign(s, {
    lastSavedAt: now, unlockedSystems: open, sceneIntrosSeen: open,
    daoTiers: { gear_soul: rank }, everDaoTiers: { gear_soul: rank }, lifeDoctrine: 'sword',
    realmIndex:6, qi:1_000_000, spirit:2_000, spiritStones:40_000, caveLeylines:[],
    bestTowerWave:15, towerPeakWave:25, towerManualFirstClears:[5,10,15],
    equippedBySlot:slots, equippedRelics:worn, natalWeaponId:sword, weaponForgeTier:{ [sword]:2 },
    awakenedSingularities:['gear_soul'], activeSingularities:['gear_soul'], everAwakenedSingularities:['gear_soul'],
    tamedSwordSpirits:['blood'], boundSwordSpirits:{ [sword]:'blood' },
  });
  return JSON.stringify(s);
}

function layout() {
  const doc = document.documentElement;
  const round = n => Math.round(n * 100) / 100;
  const dialogs = [...document.querySelectorAll('dialog[open]')];
  const surface = dialogs.reverse().find(d => {
    const b = d.getBoundingClientRect();
    return d.contains(document.elementFromPoint(b.x+b.width/2, b.y+b.height/2));
  }) ?? document.body;
  const bad = {};
  const issue = (tag, item) => (bad[tag] ??= []).push(item);
  let min = Infinity, checked = 0, hits = 0, offScroll = 0;
  const label = el => (el.getAttribute('aria-label') || el.innerText || el.dataset.sword || el.tagName)
    .replace(/\s+/g, ' ').trim().slice(0,22);
  const tip = surface.querySelector('[role="tooltip"]');
  const positions = {};
  for (const e of surface.querySelectorAll('[data-sword-side],[data-sword-intent],[data-sword-action=end],[data-preview],[role=tooltip]')) {
    const b = e.getBoundingClientRect();
    const key = e.dataset.swordSide || e.dataset.swordAction || e.getAttribute('role') ||
      (e.hasAttribute('data-sword-intent') ? 'intent' : 'preview');
    positions[key] = [b.x,b.y,b.width,b.height].map(round);
    if (b.left<-.5 || b.right>innerWidth+.5 || b.top<-.5 || b.bottom>innerHeight+.5)
      issue('cut', [key, positions[key]]);
  }
  for (const e of surface.querySelectorAll('button:enabled,summary,select:enabled,[role=button][tabindex]')) {
    if (e.closest('[inert]') || !e.checkVisibility({visibilityProperty:true})) continue;
    const b = e.getBoundingClientRect();
    if (!b.width || !b.height) continue;
    const size = [round(b.width), round(b.height)];
    min = Math.min(min,...size);
    const fineWord=e.hasAttribute('data-sword-keyword') && matchMedia('(pointer:fine)').matches;
    if (Math.min(...size) < (fineWord?24:44)) issue('small', [label(e), ...size]);
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    let scrolled = false;
    for (let a=e.parentElement; a && a!==document.body; a=a.parentElement) {
      const r=a.getBoundingClientRect(), s=getComputedStyle(a);
      if ((/auto|scroll/.test(s.overflowX) && (x<r.left || x>=r.right)) ||
          (/auto|scroll/.test(s.overflowY) && (y<r.top || y>=r.bottom))) scrolled=true;
    }
    if (scrolled) { offScroll++; continue; }
    checked++;
    const top=document.elementFromPoint(x,y);
    if (e.contains(top)) hits++;
    else issue('covered', [label(e),top?.closest('button')?.dataset.name ?? top?.className ?? 'outside']);
    if (b.left<-.5 || b.right>innerWidth+.5 || b.top<-.5 || b.bottom>innerHeight+.5)
      issue('edge', [label(e),...[b.left,b.top,b.right,b.bottom].map(round)]);
  }
  const jargon=surface.innerText.match(/\b(?:DECK|HP|AP|BUFF|STANCE|HUD|UI|POWER|COMBO|TUTORIAL|JSON|API|DPS|FPS)\b|账本|尘剑|初相须亲手命中|塔中甲乙皆通|剑匣\s*\d/ig);
  if (jargon) bad.jargon=jargon;
  for (const el of surface.querySelectorAll('*')) {
    if (el.offsetWidth * el.offsetHeight > innerWidth * innerHeight / 4 &&
        getComputedStyle(el).backdropFilter !== 'none') issue('blur',el.className);
  }
  const over = [doc.scrollWidth-doc.clientWidth,doc.scrollHeight-doc.clientHeight];
  if (over.some(n=>n!==0)) bad.overflow=over;
  if (positions.player && positions.enemy && positions.player[0]+positions.player[2]>positions.enemy[0]+1)
    bad.overlap = true;
  if (tip && (tip.scrollWidth>tip.clientWidth+1 || tip.scrollHeight>tip.clientHeight+1)) bad.tipOverflow=true;
  const motion=surface.getAnimations({subtree:true}).filter(a=>a.playState==='running' && a.effect?.getTiming().iterations===Infinity).length;
  return {size:[innerWidth,innerHeight],power:doc.dataset.inkPower,motion,checked,hits,min:Number.isFinite(min)?min:null,
    ...(offScroll && {offScroll}), ...(Object.keys(positions).length && {positions}), ...(Object.keys(bad).length && {bad})};
}

export async function connect({browser,origin,dir,phone,report}) {
  const width=phone?390:1280, height=phone?844:800, dpr=phone?2:1, label=phone?'phone':'desktop';
  const info = { label,width,height,dpr,input:phone?'touch':'mouse',steps:[],screens:[],gestures:0 };
  report.profiles.push(info);
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:phone,isMobile:phone,
    deviceScaleFactor:dpr,locale:'zh-CN',timezoneId:'Asia/Shanghai'});
  assert.deepEqual((await ctx.storageState()).origins,[]);
  const page=await ctx.newPage();
  page.setDefaultTimeout(8000);
  const cdp=await ctx.newCDPSession(page);
  await cdp.send('Emulation.setDeviceMetricsOverride',{
    width,height,screenWidth:width,screenHeight:height,mobile:phone,deviceScaleFactor:dpr,
  });
  await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:phone});
  const writes=[];
  await cdp.send('DOMStorage.enable');
  for(const event of ['Added','Updated','Removed']) {
    cdp.on('DOMStorage.domStorageItem'+event,({storageId,key})=>{
      if(storageId.isLocalStorage) writes.push(key);
    });
  }
  cdp.on('DOMStorage.domStorageItemsCleared',({storageId})=>{
    if(storageId.isLocalStorage) writes.push('clear');
  });
  const step=(id,sample={})=>{
    info.steps.push({id,...sample});
    console.log(label,id,JSON.stringify(sample).slice(0,480));
  };
  page.on('console',m=>{
    if(m.type()==='error') report.errors.push([label,m.text()]);
    if(m.type()==='warning' && !report.warnings.includes(m.text())) report.warnings.push(m.text());
  });
  page.on('pageerror',e=>report.errors.push([label,e.message]));
  page.on('response',r=>{
    if(r.status()>=400) report.errors.push([label,r.status(),new URL(r.url()).pathname]);
  });
  await ctx.route('**/*',r=>{
    if(new URL(r.request().url()).origin===origin) return r.continue();
    report.errors.push([label,'unexpected origin']);
    return r.abort();
  });
  // Keep the fixture date reproducible. The game loop, animation, keyboard,
  // CDP touch streams and the 15 s autosave still run on real elapsed time.
  await page.clock.setFixedTime(now);
  const at=s=>page.locator(s);
  const sword=id=>at('[data-sword="'+id+'"]');
  const action=id=>at('[data-sword-action="'+id+'"]');
  const use=async target=>{
    const el=typeof target==='string'?at(target):target;
    if(phone) await el.tap(); else await el.click();
    info.gestures++;
  };
  const press=async key=>{await page.keyboard.press(key); info.gestures++;};
  const swipe=async el=>{
    const from=await el.evaluate(n=>{
      const r=n.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
      if(!n.contains(document.elementFromPoint(x,y))) throw Error('swipe blocked: '+n.dataset.cardId);
      return {x,y};
    });
    const send=(type,pt)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pt?[{...pt,id:3,radiusX:3,radiusY:3}]:[]});
    await send('touchStart',from);
    await send('touchMove',{x:from.x,y:from.y-112});
    await send('touchEnd');
    info.gestures++;
  };
  async function photo(id) {
    const name=label+'-'+id+'.jpg';
    const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:89,fromSurface:true,
      clip:{x:0,y:0,width,height,scale:1/dpr}});
    const buf=Buffer.from(data,'base64');
    await writeFile(join(dir,name),buf);
    assert.equal(await page.evaluate(()=>devicePixelRatio),dpr);
    return { name,sha256:hash(buf) };
  }
  const snap=async (id,ms=280)=>{
    if(ms) await wait(ms);
    const g=await page.evaluate(layout);
    info.screens.push({...await photo(id),...g});
    assert.deepEqual(g.size,[width,height]);
    if(g.bad) console.warn(label,id,JSON.stringify(g.bad));
    if(report.phase==='final') assert(!g.bad,id+' '+JSON.stringify(g.bad));
    return g;
  };
  const raw=k=>page.evaluate(key=>localStorage.getItem(key),k);
  const read=async key=>JSON.parse(await raw(key));
  const main=()=>read(mainKey), side=()=>read(runKey);
  const hub=()=>at('.hub-mountain').waitFor();
  const enter=async ()=>{
    await use(at('[data-hub-entry=gear]:visible, [data-hub-entry=dock-gear]:visible').first());
    await at('[data-scene=gear]').waitFor();
    await use('[data-sword-entry]');
    await sword('open-tomb').waitFor();
  };
  async function boot(rank=7) {
    await page.goto(origin);
    assert.equal(await page.evaluate(()=>devicePixelRatio),dpr);
    await hub();
    await page.waitForFunction(k=>!!localStorage.getItem(k),mainKey);
    assert.equal(await side(),null);
    assert.equal(await raw(markKey),null);
    const fixture=swordsman(await main(),rank);
    await use('[aria-label="存档与设置"]');
    if(phone) {
      await use('[data-save-tab=power]');
      await use('[data-power=eco]');
      await at('html[data-ink-power=eco]').waitFor({state:'attached'});
    }
    await use('[data-save-tab=local]');
    await at('#save-import').fill(fixture);
    await use(page.getByRole('button',{name:'导入并替换当前进度',exact:true}));
    await at('dialog[data-sheet="shell:save"]').waitFor({state:'detached'});
    await hub();
    const s=await main();
    assert.deepEqual([s.schemaVersion,s.realmIndex,s.daoTiers.gear_soul,s.natalWeaponId,s.swordTrials.tombCleared],
      [21,6,rank,'relic_cloud_sword',0]);
    assert.equal(s.boundSwordSpirits[s.natalWeaponId],'blood');
    assert.equal(await side(),null);
    step('ui-import',{sha256:hash(fixture),schema:s.schemaVersion,realm:s.realmIndex,rank:s.daoTiers.gear_soul,
      weapon:s.natalWeaponId,worn:s.equippedRelics,cleared:s.swordTrials.tombCleared});
    await enter();
  }
  const inspect=async ()=>{
    console.log(label,'blocked',await page.evaluate(()=>[...document.querySelectorAll('dialog[open]')].at(-1)?.innerText?.slice(0,720) || document.body.innerText.slice(0,260)));
    await photo('blocked');
  };
  return {strict:report.phase==='final',at,page,info,step,snap,photo,inspect,writes,press,use,swipe,sword,action,raw,main,side,boot,hub,enter,phone,close:()=>ctx.close()};
}
