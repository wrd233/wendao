// Run against a built game, never a development server or user profile.
// Environment switches and failures below affect browser APIs / HTTP only:
// no app module is imported and no in-page game state is patched.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { preview } from 'vite';
import { rack, SAVE } from './seed.mjs';

const require = createRequire(import.meta.url);
const pw = process.env.PW_PATH || 'playwright';
const dist = resolve(process.env.V8_DIST || 'dist');
const digest = data => createHash('sha256').update(data).digest('hex');
async function manifest() {
  const files = (await readdir(dist, { recursive: true, withFileTypes: true })).filter(f => f.isFile());
  const rows = await Promise.all(files.map(async f => {
    const path = join(f.parentPath, f.name);
    return digest(await readFile(path)) + '  ' + path.slice(dist.length + 1);
  }));
  return digest(rows.sort((a, b) => a.slice(66) < b.slice(66) ? -1 : 1).join('\n') + '\n');
}
const summary = { manifest: await manifest(), node: process.version, playwright: require(pw+'/package.json').version, cases: {} };
const server = await preview({ configFile: false, publicDir: false, build: { outDir: dist },
  preview: { host: '127.0.0.1', port: 0, open: false, strictPort: true } });
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
const gear = '[data-hub-entry="dock-gear"]';
const sheet = /\/scene-gear-[^/]*\.css/;
const script = /\/GearPanel-[^/]*\.js/;
const anyWarm = /\/(?:scene-[^/]*\.css|(?:CombatPanel|GearPanel|CavePanel|AlchemyPanel|WorldMapStage|ChronicleBook|MeridianPanel)-[^/]*\.js|hub-mountain\.webp|scene-market\.webp)$/;
const errors = [];
let browser, empty;

async function observePriority(page, name) {
  const idle = name === 'new-save' || name === 'after-unlocks';
  if (!idle && name !== 'hover' && name !== 'touch') return;
  const client = await page.context().newCDPSession(page);
  await client.send('Network.enable');
  const events = new Map();
  client.on('Network.requestWillBeSent', ({requestId,request}) => {
    const path = new URL(request.url).pathname;
    if (path.startsWith('/assets/') || path.startsWith('/art/')) {
      events.set(requestId, { path, initial:request.initialPriority });
    }
  });
  client.on('Network.resourceChangedPriority', ({requestId,newPriority}) => {
    const row = events.get(requestId);
    if (row) row.changed = newPriority;
  });
  client.on('Network.loadingFinished', ({requestId,encodedDataLength}) => {
    const row = events.get(requestId);
    if (row) row.wire = encodedDataLength;
  });
  return async () => {
    const panel = name === 'touch' ? 'CavePanel' : name === 'new-save' ? 'CombatPanel' : 'GearPanel';
    const rows = [...events.values()];
    const first = rows.findIndex(r=>r.path.includes('/'+panel+'-') || r.path.includes('/scene-'+panel.slice(0,-5).toLowerCase()+'-'));
    assert(first >= 0);
    const visits = rows.slice(first);
    const initial = new Map();
    for (const row of visits) if (!initial.has(row.path)) initial.set(row.path,row);
    const groups = {};
    for (const { path, initial:priority } of initial.values()) {
      const ext = path.split('.').pop();
      const group = groups[ext] ??= {};
      group[priority] = (group[priority] || 0) + 1;
      if (idle) assert(['VeryLow','Low'].includes(priority), path + ' ' + priority);
    }
    if (!idle) {
      assert(groups.js.High >= 1);
      assert(groups.css.VeryHigh >= 1);
      assert(groups.webp.High >= 1);
    }
    return { initialRequests:groups, rechecks:visits.filter(r=>initial.get(r.path)!==r).map(r=>[r.path,r.initial,r.wire]) };
  };
}

async function run(name, settings, check) {
  const { phone, reduce, fresh, saveData, slow, hidden, noIdle, fault, advanced } = settings;
  const save = fresh ? null : rack(empty);
  if (advanced) {
    save.realmIndex = 9;
    save.unlockedSystems.push('laws');
    save.sceneIntrosSeen.push('laws');
  }
  const context = await browser.newContext({
    viewport: phone ? {width:390,height:844} : {width:1280,height:800}, hasTouch: !!phone, isMobile: !!phone,
    deviceScaleFactor: phone ? 2 : 1, reducedMotion: reduce ? 'reduce' : 'no-preference',
    storageState: save ? { cookies:[], origins:[{ origin, localStorage:[{ name:SAVE, value:JSON.stringify(save) }] }] } : undefined,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  try {
    const seen = [];
    const priority = await observePriority(page, name);
    page.on('pageerror', e => errors.push([name, e.message]));
    page.on('console', m => {
      if (!['error', 'warning'].includes(m.type())) return;
      if (fault && sheet.test(m.location().url) && /503/.test(m.text())) return;
      errors.push([name,m.text().slice(0,120)]);
    });
    page.on('request', req => {
      if (req.url().startsWith(origin + '/')) seen.push(new URL(req.url()).pathname);
      else if (!req.url().startsWith('data:')) errors.push([name,'unexpected external request']);
    });
    page.on('response', res => {
      if (res.status() >= 400 && !(fault && sheet.test(res.url()) && res.status() === 503))
        errors.push([name, new URL(res.url()).pathname,res.status()]);
    });
    await page.addInitScript(({ saveData, hidden, slow, noIdle }) => {
      if (saveData || slow) Object.defineProperty(navigator,'connection',{ value: Object.assign(new EventTarget(), {
        saveData: !!saveData, effectiveType: slow ? '2g' : '4g',
      }) });
      if (hidden) Object.defineProperty(document,'hidden',{ configurable:true, value:true });
      if (noIdle) Object.defineProperty(window,'requestIdleCallback',{ value:undefined });
      const log = window.routeMarks = { fallbacks:0 };
      new MutationObserver(rows => {
        if (!log.hub && document.querySelector('.hub-mountain')) log.hub = performance.now();
        for (const row of rows) for (const node of row.addedNodes)
          if (node.matches?.('.scene-opening')) log.fallbacks++;
      }).observe(document,{ childList:true, subtree:true });
    }, { saveData, hidden, slow, noIdle });
    const art = Promise.withResolvers();
    if (settings.holdArt) await page.route('**/summit/stone.webp', async r => {
      await art.promise; await r.continue();
    });
    await page.goto(origin, { waitUntil:settings.holdArt ? 'domcontentloaded' : 'load' });
    await page.locator('.hub-mountain').waitFor();
    await page.waitForFunction(key => !!localStorage.getItem(key), SAVE);
    if (!empty) empty = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), SAVE);
    const act = sel => phone ? page.locator(sel).tap() : page.locator(sel).click();
    const records = await check(page, seen, act, art.resolve);
    if (priority) records.priority = await priority();
    summary.cases[name] = records;
    console.error(name, 'OK');
  } catch (err) {
    console.error(name, 'FAILED', errors, (await page.locator('body').innerText()).slice(0,300));
    throw err;
  } finally {
    await context.close();
  }
}

async function idle(page, seen, fresh) {
  await page.waitForFunction(() => performance.getEntriesByType('resource').some(r =>
    r.name.includes('/ChronicleBook-') && r.name.endsWith('.js')) &&
    document.querySelector('link[rel="stylesheet"][href*="/ChronicleBook-"]')?.sheet != null);
  const expected = fresh ? ['CombatPanel','WorldMapStage','MeridianPanel','ChronicleBook']
    : ['GearPanel','CombatPanel','CavePanel','WorldMapStage','AlchemyPanel','ChronicleBook'];
  const rows = await page.evaluate(names => performance.getEntriesByType('resource').flatMap(r => {
    const id = names.find(name => r.name.includes('/' + name + '-') && r.name.endsWith('.js'));
    return id ? [[id, Math.round(r.startTime - window.routeMarks.hub), Math.round(r.responseEnd - window.routeMarks.hub)]] : [];
  }), expected);
  assert.deepEqual(rows.map(r=>r[0]),expected);
  assert(rows[0][1] >= 1250);
  assert(rows.slice(1).every((r,i)=>r[1] >= rows[i][2] + 90));
  if (fresh) assert(!seen.some(p => /\/(?:scene-(?:gear|cave|alchemy)-|GearPanel-|CavePanel-|AlchemyPanel-)/.test(p)));
  else for (const url of ['/art/scene-market.webp','/art/hub-mountain.webp','/art/scene-cave.webp','/art/spirit/hall.webp','/art/spirit/ding.webp'])
    assert.equal(seen.filter(x => x===url).length,1,url);
  assert.equal(await page.locator('dialog[open],.game-scene,canvas').count(),0);
  await page.waitForFunction(()=> [...document.querySelectorAll('link[rel="stylesheet"]')]
    .every(link => !!link.sheet && (link.media === '' || link.media === 'all')));
  return { orderedMsFromHub: rows, activeCSS: true };
}

async function sweep(page, seen, act) {
  const direct = ['meridian', 'gear', 'combat', 'cave'];
  const stamps = {
    talents:'sparkles', laws:'orbit', prestige:'rotate-ccw', market:'shopping-bag', alchemy:'flame',
    refining:'zap', codex:'book-marked', sect:'landmark', clones:'users-round', school:'scroll-text', arena:'swords',
  };
  const scenes = [];
  for (const id of [...direct,...Object.keys(stamps)]) {
    if (direct.includes(id)) await act('[data-hub-entry="' + id + '"]');
    else {
      await act('[data-hub-entry="gates"]');
      await act('.hub-mountain-stamp:has(.lucide-' + stamps[id] + ')');
    }
    const stage = page.locator('.game-scene[data-scene="' + id + '"]');
    await stage.waitFor();
    await page.waitForFunction(() => document.querySelector('.game-scene .scene-art-bg')?.naturalWidth > 0);
    const measures = await stage.evaluate(el => {
      const body = el.querySelector('.scene-stage');
      const rect = body.getBoundingClientRect();
      const back = el.querySelector('.scene-back-btn');
      const { x, y, width, height } = back.getBoundingClientRect();
      return {
        motion:getComputedStyle(el).animationName,
        backdrop:[el,...el.querySelectorAll('*')].filter(n => n.getClientRects().length && getComputedStyle(n).backdropFilter !== 'none').length,
        inside:document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight,
        back:back.contains(document.elementFromPoint(x + width/2, y + height/2)),
        h: Math.round(rect.height), w:Math.round(rect.width),
      };
    });
    assert(measures.back && measures.inside && measures.h>40 && measures.w>80, id + JSON.stringify(measures));
    if (page.viewportSize().width===390) {
      assert.equal(measures.motion,'none',id);
      assert.equal(measures.backdrop,0,id);
    }
    assert.equal(seen.filter(p=>p.includes('/scene-'+id+'-') && p.endsWith('.css')).length,1,id);
    await act('.game-scene .scene-back-btn');
    await page.locator('.hub-mountain').waitFor();
    scenes.push(id);
  }
  assert.equal(seen.filter(p=>p.includes('/scene-duel-') && p.endsWith('.css')).length,1);
  await act('[data-hub-entry="world"]');
  await page.locator('[data-world-map]').waitFor();
  if (page.viewportSize().width!==390) await act('[data-world-skip]');
  await act('[data-world-filter="school"]');
  await act('[data-world-back]');
  await act('[data-story="book"]');
  await page.locator('[data-book-life]').waitFor();
  return { scenes, worldFilter:true, chronicle:true, sharedDuelSheetRequests:1 };
}

try {
  browser = await require(pw).chromium.launch({ executablePath: process.env.CHROME || undefined, headless:true,
    args:['--disable-background-networking','--mute-audio'] });
  summary.chromium = browser.version();
  await run('new-save', {fresh:true}, (p,s)=>idle(p,s,true));
  await run('after-unlocks', {phone:true}, (p,s)=>idle(p,s,false));
  for (const test of ['saveData','slow']) {
    await run(test, {[test]:true}, async (p,s,act)=>{
      await p.locator(gear).hover();
      await p.waitForTimeout(1950);
      assert(!s.some(path=>anyWarm.test(path)));
      await act(gear);
      await p.locator('.weapon-hall').waitFor();
      return { speculativeRequests:0, foregroundWorks:true };
    });
  }
  await run('hidden-and-no-idle-api', {hidden:true,noIdle:true}, async (p,s)=>{
    await p.waitForTimeout(1800);
    assert(!s.some(path=>anyWarm.test(path)));
    await p.evaluate(()=>{ delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
    await p.waitForFunction(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('/scene-gear-')));
    return { hiddenRequests:0, visibleFallback:true };
  });
  await run('held-mountain', {holdArt:true}, async (p,s,act,release)=>{
    await p.waitForTimeout(1960);
    assert(await p.locator('.hub-mountain .summit-stone').evaluate(el=>!el.complete));
    assert(!s.some(path=>anyWarm.test(path)));
    // Real intent can bypass the idle throttle even with a stalled peak.
    await act(gear);
    await p.locator('.weapon-hall').waitFor();
    release();
    return { heldMs:1960, backgroundTraffic:0, foregroundWorks:true };
  });
  await run('hover', {}, async (p,s,act)=>{
    await p.locator(gear).hover();
    await p.waitForFunction(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('/GearPanel-') && r.name.endsWith('.js')));
    await p.waitForTimeout(100);
    assert(s.some(path=>sheet.test(path)) && s.includes('/art/scene-market.webp') && s.includes('/art/hub-mountain.webp'));
    assert(await p.locator('.hub-mountain').isVisible());
    await act(gear);
    await p.locator('.weapon-hall').waitFor();
    const fallbacks = await p.evaluate(()=>window.routeMarks.fallbacks);
    assert.equal(fallbacks,0);
    assert.equal(s.filter(path=>script.test(path)).length,1);
    assert.equal(s.filter(path=>sheet.test(path)).length,1);
    await act('.game-scene .scene-back-btn');
    assert(await p.locator(gear).evaluate(el=>document.activeElement===el));
    return { beforeClick:'JS+CSS+two images', fallbacks, restored:true };
  });
  await run('touch', {phone:true}, async (p,s)=>{
    const client = await p.context().newCDPSession(p);
    const b = await p.locator('[data-hub-entry="dock-cave"] svg').boundingBox();
    await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]});
    await p.waitForFunction(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('/CavePanel-')), undefined, {timeout:850});
    assert(s.includes('/art/scene-cave.webp') && s.some(path=>path.includes('/scene-cave-')));
    assert(await p.locator('.hub-mountain').isVisible());
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await p.locator('[data-scene="cave"]').waitFor();
    return { beforeRelease:'JS+CSS+image', afterRelease:'cave' };
  });
  await run('late-return', {saveData:true}, async (p,s,act)=>{
    const barrier=Promise.withResolvers();
    await p.route(sheet,async r=>{ await barrier.promise; await r.continue(); });
    await act(gear);
    await p.locator('.scene-opening').waitFor();
    await p.waitForFunction(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('/GearPanel-')));
    assert(s.some(path=>script.test(path)));
    await act('.scene-opening .scene-back-btn');
    await p.locator('.hub-mountain').waitFor();
    barrier.resolve();
    await p.waitForTimeout(500);
    assert.equal(await p.locator('.game-scene').count(),0);
    assert(await p.locator('.hub-mountain').isVisible());
    return { jsWhileCssPending:true, backBeforeFinish:true, lateScene:false };
  });
  for (const speculative of [true,false]) {
    await run(speculative?'failed-hover':'failed-navigation',{fault:true,saveData:!speculative}, async (p,s,act)=>{
      let hits=0;
      await p.route(sheet,r=>++hits===1?r.fulfill({status:503,contentType:'text/css',body:''}):r.continue());
      if (speculative) {
        const first = p.waitForResponse(r=>sheet.test(r.url())&&r.status()===503);
        await p.locator(gear).hover();
        await first;
        await p.waitForFunction(()=>!document.querySelector('link[href*="/scene-gear-"]'));
        await act(gear);
      } else {
        await act(gear);
        await act('.scene-unavailable .ink-primary');
      }
      await p.locator('.weapon-hall').waitFor();
      assert.equal(hits,2);
      return { injected503:1, requests:hits, recovered:true };
    });
  }
  await run('idle-then-navigate', {phone:true}, async (p,s,act)=>{
    // Actual interactions *after* every low-priority extraction, including a
    // Vite-owned sheet. No second JS load or second arrival is permitted.
    await idle(p,s,false);
    for (const id of ['gear','combat','cave']) {
      await act('[data-hub-entry="dock-'+id+'"]');
      await p.locator('.game-scene[data-scene="'+id+'"]').waitFor();
      await act('.game-scene .scene-back-btn');
      await p.locator('.hub-mountain').waitFor();
    }
    await act('[data-story="book"]');
    await p.locator('[data-book-life]').waitFor();
    const fallbacks = await p.evaluate(()=>window.routeMarks.fallbacks);
    assert.equal(fallbacks,0);
    const js = s.filter(x=>x.endsWith('.js'));
    assert.equal(js.length,new Set(js).size);
    return { fallbacks, duplicateJS:0, visited:['gear','combat','cave','book'] };
  });
  await run('desktop', {advanced:true,saveData:true}, sweep);
  await run('phone-reduced', {advanced:true,phone:true,reduce:true,saveData:true}, sweep);
  assert.equal(summary.manifest,await manifest());
  assert.deepEqual(errors,[]);
  summary.errors = errors;
  console.log(JSON.stringify(summary,null,2));
} finally {
  await browser?.close();
  await server.close();
}
