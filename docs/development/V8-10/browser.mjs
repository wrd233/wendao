// Production only. Browser storage is generated afresh on 127.0.0.1; no existing profiles.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { preview } from 'vite';
import { playThrough } from './browser-battle.mjs';
import { pressure } from './browser-rapid.mjs';

const phase = process.argv[2] ?? 'final';
assert(['baseline', 'round1', 'final', 'landing'].includes(phase));
const baseline = phase === 'baseline';
const dir = await mkdtemp(join(tmpdir(), 'v8-10-' + phase + '-'));
console.log('Evidence:', dir);
const require = createRequire(import.meta.url);
const pw = process.env.PW_PATH || 'playwright';
const dist = resolve(process.env.V8_DIST || 'dist');
const key = 'wendao_changsheng_save_v1';
const sideKey = 'wendao:sword-deck:v1';
const gloryKey = 'wendao:sword-glory:v1';
const now = 1_798_471_800_000;
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const report = { phase, node: process.version, playwright: require(pw + '/package.json').version,
  htmlSha256: hash(await readFile(join(dist, 'index.html'))), dateNow: now,
  profiles: [], warnings: [], errors: [] };
const server = await preview({ configFile: false, publicDir: false, build: { outDir: dist },
  preview: { host: '127.0.0.1', port: 0, open: false, strictPort: true } });
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
let browser, engine;
try {
  if (!baseline) {
    // Play through the shipped UI, using only the test policy in Node to choose legal actions.
    const outfile = join(dir, 'reader.mjs');
    await require('esbuild').build({ stdin: {contents:
      "export {decide} from './src/engine/swordDeck/audit';" +
      "export {legalActions, stepBattle} from './src/engine/swordDeck';" +
      "export {CARDS} from './src/data/swordDeck/cards';",
      resolveDir: process.cwd() }, platform: 'node', format: 'esm', bundle: true, outfile });
    engine = await import(pathToFileURL(outfile).href);
  }
  browser = await require(pw).chromium.launch({ executablePath: process.env.CHROME || undefined });
  report.chromium = browser.version();
  await Promise.all([[1280,800],[390,844]].map(async ([width, height]) => {
    try { await journey(width, height); }
    catch (e) { report.errors.push({ width, error: e.message }); console.error(e); }
  }));
  assert.deepEqual(report.errors, []);
  report.passed = true;
} finally {
  await writeFile(join(dir, phase + '.json'), JSON.stringify(report, null, 2) + '\n');
  await browser?.close();
  await server.close();
}

function prepare(raw, mode) {
  const s = structuredClone(raw);
  assert.deepEqual([s.schemaVersion, s.realmIndex, s.swordTrials.tombCleared], [21, 0, 0]);
  assert.deepEqual(s.ownedRelics, ['relic_wooden_sword']);
  const systems = 'meridian combat gear cave market codex alchemy arena talents school clones prestige sect refining'.split(' ');
  const expert = mode === 'tomb';
  const level = expert ? 4 : 1;
  const open = systems.slice(0, expert ? systems.length : 3);
  Object.assign(s, { lastSavedAt: now, unlockedSystems: open, sceneIntrosSeen: open,
    daoTiers: { gear_soul: level }, everDaoTiers: { gear_soul: level }, lifeDoctrine: 'sword' });
  s.towerAuto.enabled = false;
  if (mode === 'kit') add(s, ['relic_iron_cleaver', 'relic_thunder_box']);
  if (expert) {
    const sword = 'relic_cloud_sword';
    const slots = { weapon:sword, armor:'relic_qingming_robe', artifact:'relic_qingming_case', ornament:'relic_qingming_mark', natal:null };
    const worn = Object.values(slots).filter(Boolean);
    add(s, worn);
    Object.assign(s, { realmIndex:6, qi:1_000_000, spirit:2_000, spiritStones:40_000, caveLeylines:[],
      bestTowerWave:15, towerPeakWave:25, towerManualFirstClears:[5,10,15],
      equippedBySlot:slots, equippedRelics:worn, natalWeaponId:sword, weaponForgeTier:{ [sword]:2 },
      awakenedSingularities:['gear_soul'], activeSingularities:['gear_soul'], everAwakenedSingularities:['gear_soul'],
      tamedSwordSpirits:['blood'], boundSwordSpirits:{ [sword]:'blood' } });
    s.relicStars[sword] = 5;
  }
  return s;
}
function add(s, stock) {
  for (const id of stock) {
    s.ownedRelics.push(id);
    s.historicalRelics.push(id);
    s.relicStars[id] = 1;
    s.relicSpiritExp[id] = 0;
  }
}

async function journey(width, height) {
  const mobile = width === 390;
  const label = mobile ? 'phone' : 'desktop';
  const info = { width, height, dpr: mobile ? 2 : 1, input: mobile ? 'touch' : 'mouse',
    interactions: 0, saveReads: 0, steps: [], screens: [] };
  report.profiles.push(info);
  let ctx, p, cdp;
  const at = s => p.locator(s);
  const button = name => p.getByRole('button', {name, exact:true});
  const sword = id => at('[data-sword="' + id + '"]');
  const wait = ms => p.waitForTimeout(ms);
  const use = async target => {
    const el = typeof target === 'string' ? at(target) : target;
    if (mobile) await el.tap(); else await el.click();
    info.interactions++;
  };
  const step = (id, values = {}) => {
    console.log(label, id, JSON.stringify(values));
    info.steps.push({ id, ...values });
  };
  const read = async k => {
    info.saveReads++;
    return p.evaluate(name => JSON.parse(localStorage.getItem(name)), k);
  };
  const main = () => read(key);
  const side = () => read(sideKey);
  const glory = () => read(gloryKey);
  const action = id => at('[data-sword-action="' + id + '"]');
  const route = async name => {
    if (name === 'refining') {
      await use('[data-hub-entry=gates]');
      await use(at('[data-sheet="shell:mountain-gates"] button').filter({hasText:'引雷台'}));
    } else await use(at('[data-hub-entry=' + name + ']:visible, [data-hub-entry=dock-' + name + ']:visible').first());
    await at('[data-scene=' + name + ']').waitFor();
  };
  const profile = async initial => {
    await ctx?.close();
    ctx = await browser.newContext({
      viewport: {width,height}, hasTouch: mobile, isMobile: mobile, locale: 'zh-CN', serviceWorkers:'block',
      deviceScaleFactor: info.dpr, ...(initial && { storageState: {cookies: [], origins: [{ origin, localStorage: [
        { name:key, value:JSON.stringify(initial) },
      ] }] } }),
    });
    if (!initial) assert.deepEqual((await ctx.storageState()).origins, []);
    await ctx.route('**/*', r => {
      if (new URL(r.request().url()).origin === origin) return r.continue();
      report.errors.push('unexpected origin');
      return r.abort();
    });
    p = await ctx.newPage();
    cdp = await ctx.newCDPSession(p);
    p.setDefaultTimeout(20000);
    p.on('pageerror', e => report.errors.push(e.message));
    p.on('console', m => {
      if (m.type() === 'error') report.errors.push(m.text());
      if (m.type() === 'warning' && !report.warnings.includes(m.text())) report.warnings.push(m.text());
    });
    p.on('response', res => {
      if (res.status() >= 400) report.errors.push(res.status() + ' ' + new URL(res.url()).pathname);
    });
    // Calendar time is fixed, not the animation, gesture or simulation clock.
    await p.clock.setFixedTime(now);
    await p.goto(origin);
    await at('.hub-mountain').waitFor();
    await p.waitForFunction(k => !!localStorage.getItem(k), key);
    assert.equal(await side(), null);
    assert.equal(await glory(), null);
  };
  const take = async id => {
    const name = label + '-' + id + '.jpg';
    const bytes = await p.screenshot({type:'jpeg', quality:89, scale:'css', path:join(dir,name)});
    return {name, sha256:hash(bytes)};
  };
  const inspect = async id => {
    await wait(270);
    const snapshot = await p.evaluate(() => {
      const d = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body;
      return {text:d.innerText.slice(0,650),buttons:[...d.querySelectorAll('button')]
        .filter(x=>x.offsetWidth>0).map(x=>[x.innerText.slice(0,16),x.getAttribute('aria-label'),x.dataset.sword].filter(Boolean).join(':')).slice(-24),
        keys:Object.keys(localStorage)};
    });
    console.log(label, id, JSON.stringify(snapshot));
    await take(id);
  };
  const snap = async (id, settle = 340) => {
    await wait(settle);
    const audit = await p.evaluate(() => {
      // Only assess the active sword/gear/tower additions. A background panel
      // is intentionally inert when a sheet or book is on top of it.
      const dialogs = [...document.querySelectorAll('dialog[open]')];
      const top = dialogs.reverse().find(d => {
        const r = d.getBoundingClientRect();
        return d.contains(document.elementFromPoint(r.x+r.width/2,r.y+Math.min(28,r.height/2)));
      });
      const scope = top ?? document.body;
      const full = scope.matches('[data-sword-surface],[data-sheet="gear:sword-deck-lore"]');
      const controls = full ? 'button:enabled,[role=button][tabindex],summary,select:enabled'
        : '[data-form],[data-stance],[data-sword-entry],[data-sword],[data-tower=prepare],[data-kit-relic],[data-kit=change]';
      const de = document.documentElement;
      const sizes = [], hit = [], small = [], hidden = [], blur = [], clipped = [];
      if (full) for (const e of [scope, ...scope.querySelectorAll('*')]) {
        const style = getComputedStyle(e);
        if (style.backdropFilter !== 'none' && e.offsetWidth * e.offsetHeight > innerWidth * innerHeight / 4)
          blur.push(style.backdropFilter);
      }
      for (const el of scope.querySelectorAll(controls)) {
        const r = el.getBoundingClientRect();
        if (r.width < 1 || r.height < 1 || el.closest('[inert]') || !el.checkVisibility({visibilityProperty:true})) continue;
        const name = (el.dataset.name || el.getAttribute('aria-label') || el.innerText).trim().slice(0,16);
        const x = r.x + r.width / 2, y = r.y + r.height / 2;
        const size = [r.width, r.height].map(v => Math.round(v * 10) / 10);
        sizes.push(size);
        if (Math.min(...size) < 44) small.push([name,...size]);
        let cropped = x < 0 || y < 0 || x >= innerWidth || y >= innerHeight;
        for (let a = el.parentElement; a && !cropped; a = a.parentElement) {
          const bounds = a.getBoundingClientRect(), style = getComputedStyle(a);
          cropped = (style.overflowX !== 'visible' && (x < bounds.left || x >= bounds.right)) ||
            (style.overflowY !== 'visible' && (y < bounds.top || y >= bounds.bottom));
        }
        if (cropped) { clipped.push(name); continue; }
        const front = document.elementFromPoint(x,y);
        if (el.contains(front)) hit.push(name);
        else hidden.push([name,front?.closest('button')?.dataset.name || front?.className || front?.tagName]);
      }
      const spill = Array.from(scope.querySelectorAll('.sd-select button'))
        .filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.innerText);
      const language = (full ? scope.innerText : '').match(/\b(?:JSON|HP|DBG|API|SDK|HUD|ID|AI|UUID|FPS|UI|DPS|Power|Combo|Relic|Telemetry)\b|账本|遥测|数据结构|状态机|调试|回调|代码|布尔值/ig);
      // Both boxes are children of the illustrated face. Measure their gap
      // before the face is rotated/scaled; no bounding-box rotation artefact.
      const hand = [...scope.querySelectorAll('.wj-slip-face')].map(e => {
        const label = e.querySelector('.wj-slip-name'), stats = e.querySelector('.wj-slip-stats');
        return [label.innerText,stats.offsetTop - label.offsetTop - label.offsetHeight];
      });
      return { viewport:[innerWidth,innerHeight], overflow:[de.scrollWidth-de.clientWidth,de.scrollHeight-de.clientHeight],
        checked:sizes.length-clipped.length, hits:hit.length, min:sizes.length ? [0,1].map(i=>Math.min(...sizes.map(s=>s[i]))) : null,
        ...(clipped.length && {clipped}), ...(small.length && {small}), ...(hidden.length && {hidden}),
        ...(spill.length && {spill}), ...(blur.length && {blur}), ...(language && {language}), ...(hand.length && {hand}) };
    });
    const record = { ...await take(id), ...audit };
    info.screens.push(record);
    assert.deepEqual(audit.viewport,[width,height]);
    const problems = audit.small || audit.hidden || audit.blur || audit.language || audit.overflow.some(v=>v>0);
    if (problems) console.log(label, id, JSON.stringify(audit));
    if (phase === 'final') {
      assert.deepEqual(audit.overflow,[0,0],id);
      assert(!audit.language && !audit.blur, id);
      assert(!audit.spill, id + ': labels overflow ' + JSON.stringify(audit.spill));
      assert(!audit.hidden, id + ': ' + JSON.stringify(audit.hidden));
      assert(!audit.small, id + ': ' + JSON.stringify(audit.small));
      if (audit.hand) {
        assert(!audit.clipped, id + ': control outside the table');
        assert(audit.hand.every(([,gap]) => gap >= 0), id + ': title touches values ' + JSON.stringify(audit.hand));
      }
    }
  };
  const enterArts = async () => {
    await route('gear');
    await at('[data-gear=library]').waitFor();
    if (baseline) await use('[data-gear=library]');
    await use(baseline ? button('剑道修习') : '[data-sword-entry]');
    await at('[data-sheet="gear:sword-arts"]').waitFor();
  };

  async function pressHint(el) {
    // aria-disabled marks unavailable moves, but the inked seal describes how to learn it.
    const {x,y} = await el.evaluate(n => {
      const r = n.getBoundingClientRect();
      const x = r.x+r.width/2, y = r.y+r.height/2;
      if (!n.contains(document.elementFromPoint(x,y))) throw Error('hint covered');
      return {x,y};
    });
    if (mobile) await p.touchscreen.tap(x,y);
    else await p.mouse.click(x,y);
    info.interactions++;
  }
  async function firstLook(raw) {
    assert.deepEqual(raw.ownedRelics, ['relic_wooden_sword']);
    assert.equal(raw.realmIndex,0);
    await route('combat');
    await at('[data-sword-hint]').waitFor();
    const learned = () => at('.vt-forms [data-form][aria-disabled=false]').evaluateAll(xs=>xs.map(x=>x.dataset.form));
    assert.deepEqual(await learned(), ['sword']);
    assert.equal(await at('[data-stance=B]').getAttribute('aria-disabled'),'true');
    await snap('start');
    const hints = {};
    for (const [id, expected] of Object.entries({blade:'重刃', thunder:'雷', gu:'蛊', star:'星', B:'筑基'})) {
      await pressHint(at(id==='B' ? '[data-stance=B]' : '[data-form='+id+']'));
      hints[id] = await at('[data-sword-hint]').innerText();
      assert(hints[id].includes(expected),hints[id]);
      assert.equal(await at('[data-form=sword]').getAttribute('aria-pressed'),'true');
      assert.equal(await at('[data-stance=A]').getAttribute('aria-pressed'),'true');
      if (id==='blade') await snap('promise');
    }
    await use('[data-tower=prepare]');
    await at('[data-kit-relic=relic_wooden_sword]').waitFor();
    assert.equal(await at('[data-sword-seals]').count(),0);
    assert.equal(await at('[data-kit-relic]').count(),1);
    await snap('bare-kit');
    step('fresh', {learned:await learned(), hints, weapon:raw.equippedBySlot.weapon});

    const test = prepare(raw,'kit');
    test.realmIndex=1;
    await profile(test);
    await route('combat');
    await at('.vt-forms').waitFor();
    assert.deepEqual(await learned(), ['sword','blade','thunder']);
    await use('[data-form=blade]');
    await use('[data-tower=prepare]');
    const seals = at('[data-sword-seals]');
    for (const [relic,skill] of [['relic_iron_cleaver','铁衣横溪'], ['relic_thunder_box','噬雷引']]) {
      await use('[data-kit-relic='+relic+']');
      await use('[data-kit=change]');
      await seals.waitFor();
      const words = await seals.innerText();
      assert(words.includes(skill),words);
      await seals.scrollIntoViewIfNeeded();
      await snap(relic==='relic_iron_cleaver'?'blade':'thunder');
      const worn = (await main()).equippedRelics;
      assert(worn.includes(relic),worn);
      step('wear.'+relic,{worn,words});
    }
    await use('[data-tower=ready]');
    await use('[data-form=thunder]');
    assert.equal(await at('[data-form=thunder]').getAttribute('aria-pressed'),'true');
    const hint = await at('[data-sword-hint]').innerText();
    if (phase==='final') assert.match(hint,/噬雷引/);
    step('tower.match',{hint});
    await snap('thunder-form');
    await use('.scene-back-btn');
    await route('gear');
    await at('[data-sword-entry]').waitFor();
    assert.equal((await main()).daoTiers.gear_soul,1);
    await snap('first-rank');
    await use('[data-sword-entry]');
    await gate();
    await snap('arts');
    await use(sword('open-tomb'));
    await sword('shallow').waitFor();
    const known = await at('[data-sword-form][aria-disabled=false]').evaluateAll(xs=>xs.map(x=>x.dataset.swordForm));
    assert.deepEqual(known,['flying_sword','heavy_melee','thunder_cast']);
    await pressHint(at('[data-sword-form=venom_aura]'));
    const lock = await at('.sd-form-line').innerText();
    assert.match(lock,/蛊/);
    await use('[data-sword-form=thunder_cast]');
    await at('[data-sword-signature=stormBait]').waitFor();
    await at('[data-sword-signature=ironCut]').waitFor();
    await snap('two-marks');
    step('first-rank.entry',{known,lock});
  }

  async function gate() {
    await sword('open-tomb').waitFor();
    const list = at('[data-guide=sword-arts] li').filter({hasText:/古剑冢/});
    assert.equal(await list.count(),1);
    assert.match(await list.innerText(),/0\/6/);
    assert.equal(await sword('open-tomb').count(),1);
  }

  async function failedStorm() {
    await route('refining');
    await use(button('清霆'));
    await use(at('[data-sheet="refining:tiers"] button').filter({hasText:'紫霄'}));
    await use(button('引雷淬宝'));
    await at('[data-guide=refine-start]').waitFor();
    await snap('payment');
    await use('[data-guide=refine-start] .ink-primary');
    await button('收回法宝').waitFor({timeout:35000});
    await p.getByText('雷火暂歇',{exact:true}).waitFor();
    await snap('thunder-loss');
    await use(button('收回法宝'));
    await wait(170);
    const m=await main();
    assert(!m.relicInscriptions.relic_cloud_sword);
    const stars = await glory();
    assert.deepEqual([stars.embers,stars.burns.length,stars.notes.length],[1,0,0]);
    assert.equal(m.spiritStones,26400);
    step('refining.failure',{glory:stars,stoneBalance:m.spiritStones});
    if (phase==='final') assert.match(await at('[data-forge-ember]').innerText(),/古剑冢/);
    await snap('embers');
    await use('.scene-back-btn');
  }

  async function candidate(raw) {
    await firstLook(raw);
    await profile(prepare(raw,'tomb'));
    await failedStorm();
    await enterArts();
    await gate();
    await snap('one-door');
    await use(sword('open-tomb'));
    await sword('shallow').waitFor();
    await snap('kit');
    await at('[data-sword-signature=cloudSplit]').waitFor();
    await at('[data-sword-seal=qingmingSeal]').waitFor();
    await at('[data-sword-embers="1"]').waitFor();
    await playThrough({p,cdp,mobile,phase,info,engine,at,use,side,main,glory,action,sword,snap,step,enterArts});
    await use('[data-story=book]');
    const essay = at('.cs-essay');
    await essay.waitFor();
    const text = await essay.innerText();
    for (const name of ['寒山问剑','古剑冢','百炼破劫斩']) assert(text.includes(name),text);
    await essay.locator('p').filter({hasText:'古剑冢'}).last().evaluate(n=>n.scrollIntoView({block:'center'}));
    await snap('annals');
    await use('[data-book=tiandao]');
    const [download] = await Promise.all([p.waitForEvent('download'),use('[data-book=draft]')]);
    const bytes = await readFile(await download.path());
    const draft = JSON.parse(bytes);
    assert.equal(draft.sword.length,3);
    assert(draft.sword.every(n=>text.includes(n.text)), JSON.stringify(draft.sword));
    step('export',{sword:draft.sword,sha256:hash(bytes)});
    await snap('export');
    if (mobile) {
      await profile(prepare(raw,'tomb'));
      await enterArts();
      await pressure({p,cdp,info,at,use,side,sword,snap,step,baseline});
    }
  }

  // Diagnostic probe for the first touch on the next gate. Start after the
  // first bridge to study the handoff, without manufacturing combat events.
  async function landing(raw) {
    const s = prepare(raw,'tomb');
    s.swordTrials.tombCleared = 1;
    s.swordTrials.tombBoons = ['quick_skill'];
    await profile(s);
    await enterArts();
    await use(sword('open-tomb'));
    await use(sword('shallow'));
    const lane = at('[data-sword-node="1"]');
    await lane.waitFor();
    await p.evaluate(() => {
      window.landingTrace = [];
      for (const event of ['pointerdown','pointerup','click']) {
        addEventListener(event, e=>{
          const n = e.target.closest('button');
          window.landingTrace.push({
            event, trusted:e.isTrusted, ms:e.timeStamp, x:e.clientX, y:e.clientY,
            node:n?.dataset.swordNode, intent:n?.dataset.swordIntent, text:n?.innerText.slice(0,30),
          });
        },true);
      }
    });
    await use(lane);
    await at('[data-sword-battle]').waitFor();
    await snap('landing');
    const trace = await p.evaluate(()=>window.landingTrace);
    const events = (await side()).active.actions;
    const modal = await at('[data-sheet="gear:sword-deck-lore"]').count();
    step('landing',{trace,modal,events});
    assert(trace.every(e=>e.trusted));
    assert.equal(events.length,1);
    assert.equal(events[0].type,'lane');
    assert.equal(modal,0,'a tap landed on a new intent panel');
    await use('[data-sword-intent]');
    const sheet = at('[data-sheet="gear:sword-deck-lore"]');
    await sheet.waitFor();
    const next = await p.evaluate(()=>window.landingTrace.slice(-3));
    assert.equal(await sheet.count(),1);
    assert(next.every(e=>e.trusted && e.intent));
    step('intent-by-choice',{trace:next,modal:1});
  }

  async function before(raw) {
    await profile(prepare(raw,'cold'));
    await route('combat');
    await at('.vt-forms').waitFor();
    await snap('start');
    await use('[data-form=blade]');
    await use('[data-stance=B]');
    assert.equal(await at('[data-form=blade]').getAttribute('aria-pressed'),'true');
    assert.equal(await at('[data-stance=B]').getAttribute('aria-pressed'),'true');
    await snap('old-empty-blade');
    step('empty-can-select-blade-B', {relics:(await main()).ownedRelics});
    await use('.scene-back-btn');
    await route('gear');
    await use('[data-gear=library]');
    await snap('old-rank-one');
    assert.equal(await button('剑道修习').count(),0);
    step('tier-one-hidden');
    await profile(prepare(raw,'tomb'));
    await enterArts();
    await snap('old-tomb');
    assert.equal(await at('[data-guide=sword-arts] li').filter({hasText:/古剑冢/}).count(),2);
    step('tomb-duplicated');
    if (mobile) await pressure({p, cdp, info, at, use, side, sword, snap, step, baseline});
  }

  try {
    await profile();
    const raw = await main();
    step('empty', {schema:raw.schemaVersion, original:raw.unlockedSystems, clock:raw.idleClock?.seed});
    if (phase==='landing') return await landing(raw);
    if (baseline) return await before(raw);
    await candidate(raw);
  } catch(e) {
    await inspect('blocked').catch(()=>{});
    throw e;
  } finally {
    await ctx?.close();
  }
}
