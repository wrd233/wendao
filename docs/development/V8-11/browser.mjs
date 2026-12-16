// Run from the repository root against the production output. A new loopback
// preview and browser-only test worlds are created each time. No real profile.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { preview } from 'vite';
import { inspectSurface } from './browser-layout.mjs';

const phase = process.argv[2] ?? 'final';
assert(['baseline','round1','final'].includes(phase));
const before = phase === 'baseline';
const dist = resolve(process.env.V8_DIST || 'dist');
const dir = await mkdtemp(join(tmpdir(),'v811-' + phase + '-'));
console.log('Evidence:',dir);
const key = 'wendao_changsheng_save_v1';
const sideKey = 'wendao:meridian-book:v1';
const when = 1_798_471_800_000;
const hash = b => createHash('sha256').update(b).digest('hex');
const require = createRequire(import.meta.url);
const pw = process.env.PW_PATH || 'playwright';
const report = {
  phase, node:process.version, playwright:require(pw + '/package.json').version,
  htmlSha256:hash(await readFile(join(dist,'index.html'))), dateNow:when,
  profiles:[], errors:[], warnings:[],
};
const server = await preview({configFile:false, publicDir:false, build:{outDir:dist},
  preview:{host:'127.0.0.1',port:0,open:false,strictPort:true}});
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
const layers = {
  small:'dantian qi_1 qi_2 sword_1 sword_2 spirit_1 spirit_2 small_cycle mingmen'.split(' '),
  regular:'taiyin_hand yangming_hand taiyin_foot yangming_foot shaoyin jueyin'.split(' '),
  extraordinary:'chong_dai yang_qiao yin_wei great_cycle'.split(' '),
};
let browser;
try {
  browser = await require(pw).chromium.launch({executablePath:process.env.CHROME || undefined});
  report.chromium = browser.version();
  await Promise.all([[1280,800],[390,844]].map(async ([width,height]) => {
    try { await play(width,height); }
    catch (e) { console.error(e); report.errors.push({width,error:e.message}); }
  }));
  assert.deepEqual(report.errors,[]);
  report.passed = true;
} finally {
  await writeFile(join(dir,'browser-' + phase + '.json'),JSON.stringify(report,null,2) + '\n');
  await browser?.close();
  await server.close();
}

// Separate old worlds exercise a main-quest spotlight and the late-game tools.
// They never supply a pulse achievement, a decision or a theatre entry.
function elder(raw) {
  const systems = 'meridian combat gear cave market codex alchemy arena talents school clones prestige'.split(' ');
  const s = structuredClone(raw);
  s.towerAuto.enabled = false;
  return Object.assign(s,{lastSavedAt:when,realmIndex:5,qi:189_800_000,spirit:1200,
    daoTiers:{meridian_innate:3},everDaoTiers:{meridian_innate:3},
    unlockedMeridians:Object.values(layers).flat(),unlockedSystems:systems,sceneIntrosSeen:systems});
}

async function play(width,height) {
  const mobile = width === 390;
  const label = mobile ? 'phone' : 'desktop';
  const info = {width,height,dpr:mobile ? 2 : 1,input:mobile ? 'touch' : 'mouse',
    interactions:0, reads:0, steps:[], screens:[]};
  report.profiles.push(info);
  let context, page;
  const loaded = new Set();
  const requests = () => [...loaded].sort();
  const at = s => page.locator(s);
  const button = name => page.getByRole('button',{name,exact:true});
  const wait = ms => page.waitForTimeout(ms);
  const use = async target => {
    const el = typeof target === 'string' ? at(target) : target;
    if (mobile) await el.tap(); else await el.click();
    info.interactions++;
  };
  const read = k => {
    info.reads++;
    return page.evaluate(name => JSON.parse(localStorage.getItem(name)), k);
  };
  const main = () => read(key);
  const side = () => read(sideKey);
  const step = (id, data = {}) => {
    console.log(label,id,JSON.stringify(data).slice(0,380));
    info.steps.push({id,...data});
  };
  const profile = async (seed, motion = 'no-preference') => {
    await context?.close();
    context = await browser.newContext({
      viewport:{width,height},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:info.dpr,
      locale:'zh-CN',serviceWorkers:'block',reducedMotion:motion,
      ...(seed && {storageState:seed.origins ? seed : {cookies:[],origins:[
        {origin,localStorage:[{name:key,value:JSON.stringify(seed)}]},
      ]}}),
    });
    if (!seed) assert.deepEqual((await context.storageState()).origins,[]);
    await context.route('**/*', r => {
      if (new URL(r.request().url()).origin === origin) return r.continue();
      report.errors.push('unexpected origin');
      return r.abort();
    });
    loaded.clear();
    page = await context.newPage();
    page.setDefaultTimeout(90_000);
    page.on('pageerror', e => report.errors.push(e.message));
    page.on('console', m => {
      if (m.type() === 'error') report.errors.push(m.text());
      if (m.type() === 'warning' && !report.warnings.includes(m.text())) report.warnings.push(m.text());
    });
    page.on('response', r => {
      const resource = new URL(r.url()).pathname.split('/').at(-1);
      if (/^(?:[Mm]eridian|scene-meridian|InkAvg|[Pp]ulse|[Tt]rial)/.test(resource)) loaded.add(resource);
      if (r.status() >= 400) report.errors.push(r.status() + ' ' + new URL(r.url()).pathname);
    });
    // Freeze the calendar, not performance.now(), touch events, animation or the idle loop.
    // Leave Chromium's timers and performance API native across a real reload.
    // Only save timestamps are held so the alternate path doesn't age off-screen.
    await page.addInitScript(ms => { Date.now = () => ms; }, when);
    await page.goto(origin);
    await at('.hub-mountain').waitFor();
    await page.waitForFunction(k => !!localStorage.getItem(k), key);
    if (!seed?.origins) assert.equal(await side(),null);
    return page;
  };
  const enter = async (where = 'meridian') => {
    await use('[data-hub-entry=' + where + ']');
    await at('[data-scene=meridian]').waitFor();
  };
  const snap = async (id,ms=330) => {
    await wait(ms);
    const result = await page.evaluate(inspectSurface);
    const name = label + '-' + id + '.jpg';
    const bytes = await page.screenshot({type:'jpeg',quality:89,scale:'css',path:join(dir,name)});
    info.screens.push({name,sha256:hash(bytes),...result});
    assert.deepEqual(result.viewport,[width,height]);
    const issues = ['small','misses','offstage','contacts','blur','jargon'].filter(k => result[k]);
    if (issues.length || result.overflow.some(n=>n)) console.log(label, id, JSON.stringify(result));
    if (phase === 'final') {
      assert.deepEqual(result.overflow,[0,0],name);
      assert.deepEqual(issues,[],name + ': ' + JSON.stringify(result));
    }
  };

  async function follow(tier,label,id) {
    await use('.singularity-stamp');
    await use(at('.dao-stele-node').nth(tier - 1));
    await use(at('.dao-proof-list li').filter({hasText:label}).locator('button'));
    const ring = at('[data-guide=meridian-' + id + '].guide-spotlight');
    await ring.waitFor();
    const focus = await ring.evaluate(el => {
      const box = el.getBoundingClientRect();
      const hit = document.elementFromPoint(box.x+box.width/2, box.y+box.height/2);
      return {anchor:el.dataset.guide, hint:el.dataset.guideHint, visible:el.contains(hit),
        focused:el.contains(document.activeElement)};
    });
    assert(focus.visible && focus.focused,JSON.stringify(focus));
    step('spotlight.' + id,focus);
    if (['overclock','routes'].includes(id)) await use('dialog[open] .ink-close');
    else await use('.scene-guide-dismiss');
    await ring.waitFor({state:'detached'});
  }

  async function guide(raw) {
    await profile({...raw,qi:175,mainQuest:{meditate:'claimed'}});
    await enter('quest');
    const point = at('[data-guide=meridian-qi_1]');
    await at('[data-guide=meridian-qi_1].guide-spotlight').waitFor();
    assert(await point.evaluate(n=>n===document.activeElement));
    await snap('guide');
    await use('[data-guide=dantian]');
    await use(point);
    if (!before && !(await point.getAttribute('aria-label')).includes('已通')) {
      await use('[data-inner-act=unseal]');
    }
    await at('.guide-spotlight').waitFor({state:'detached'});
    await follow(1,'贯通三脉','map');
    await page.reload();
    await at('.hub-mountain').waitFor();
    const saved = await main();
    assert.deepEqual(saved.unlockedMeridians,['dantian','qi_1']);
    step('guide',{focus:'meridian-qi_1',paid:140,afterReload:saved.unlockedMeridians});
  }

  async function oldTools(raw) {
    const partial = elder(raw);
    partial.unlockedMeridians = layers.small;
    await profile(partial);
    await enter();
    await follow(2,'贯通十二正经','regular');
    await follow(3,'贯通任督','extraordinary');
    await follow(3,'亲手换行','routes');
    await follow(4,'灵力淬体','temper');
    await follow(4,'经脉灵纹','overclock');
    await profile(elder(raw));
    await enter();
    const openMap = () => use(before ? button('细看') : at('[data-inner-open=map]').first());
    const close = () => use('dialog[open] .ink-close');
    const anchors = new Set();
    const anchor = async key => {
      const mark = at('[data-guide="' + key + '"]');
      await mark.waitFor();
      assert.equal(await mark.count(),1,key);
      anchors.add(key);
    };
    for (const [id,name] of [['small','小周天'],['regular','十二正经'],['extraordinary','奇经八脉']]) {
      if (id !== 'small') {
        if (before) { await openMap(); await use(button(name)); }
        else await use('[data-inner-layer=' + id + ']');
      }
      await anchor(id==='small' ? 'meridian-map' : 'meridian-' + id);
      for (const k of layers[id]) await anchor(k === 'dantian' ? k : 'meridian-' + k);
      await snap(id);
    }
    for (const k of ['breakthrough','meridian-temper']) await anchor(k);
    for (const k of ['spirit','qi','sword']) {
      await anchor('meridian-' + k);
      await use('[data-guide=meridian-' + k + ']');
      assert.equal(await at('[data-guide=meridian-' + k + ']').getAttribute('aria-pressed'),'true');
    }
    const beforeTemper = (await main()).bodyTemperExp;
    await use('[data-guide=meridian-temper]');
    const tempered = await main();
    assert.equal(tempered.qi,189_666_339);
    assert(tempered.bodyTemperExp >= beforeTemper + Math.floor((189_800_000 - tempered.qi) * .0126));
    assert.equal(tempered.meridianFlowFocus,'sword');
    await use(before ? button('灵纹 0') : '[data-inner-open=overclock]');
    await anchor('meridian-overclock');
    await use('[data-guide=meridian-overclock]');
    const charged = await main();
    assert.equal(charged.meridianOverclockLevel,1);
    await snap('rune');
    await close();
    await openMap();
    await anchor('meridian-routes');
    const selected = [];
    for (const name of ['剑脉','霸体','雷神','聚灵']) {
      await use(at('[data-guide=meridian-routes] button').filter({hasText:name}));
      selected.push((await main()).greaterMeridianRoute);
    }
    assert.deepEqual(selected,['sword','body','thunder','gathering']);
    await snap('routes');
    await use(button('战力明细'));
    await at('[data-sheet="meridian:ledger"]').waitFor();
    await close();
    await use(button('道体'));
    await at('[data-sheet="shell:daobody"]').waitFor();
    await close();
    await use('.scene-back-btn');
    await at('.hub-mountain').waitFor();
    await page.reload();
    await at('.hub-mountain').waitFor();
    const saved = await main();
    assert.deepEqual([saved.greaterMeridianRoute,saved.meridianOverclockLevel],['gathering',1]);
    // The existing passive routine can add temper between presses. Manual
    // conversion above must hit the exact cap, and no progress may be lost.
    assert(saved.bodyTemperExp >= tempered.bodyTemperExp);
    step('old-tools',{anchors:[...anchors],routes:selected,temper:[beforeTemper,tempered.bodyTemperExp,saved.bodyTemperExp],
      rune:[tempered.meridianOverclockLevel,charged.meridianOverclockLevel],ledger:true,body:true,reload:true});
  }

  try {
    await profile();
    const raw = await main();
    assert.deepEqual([raw.schemaVersion,raw.realmIndex,raw.unlockedMeridians],[21,0,['dantian']]);
    const atHome = requests();
    assert(!atHome.some(name => /^Meridian(Trial|Theatre|Journal)-/.test(name)));
    step('empty',{schema:raw.schemaVersion,realm:raw.realmIndex,systems:raw.unlockedSystems,atHome});
    await enter();
    await snap('first');
    await use('[data-guide=dantian]');
    if (!before) {
      const { trialJourney } = await import('./browser-trial.mjs');
      await trialJourney({phase,requests,at,use,main,side,snap,step,hash,info,enter,profile,
        page:()=>page,checkpoint:()=>context.storageState()});
    }
    await guide(raw);
    await oldTools(raw);
  } catch (e) {
    const text = await page?.evaluate(() => ([...document.querySelectorAll('dialog[open]')].at(-1) ??
      document.body).innerText.slice(0,680)).catch(()=>null);
    console.error(label,'blocked',text);
    await page?.screenshot({path:join(dir,label+'-blocked.jpg'),scale:'css'}).catch(()=>{});
    throw e;
  } finally {
    await context?.close();
  }
}
