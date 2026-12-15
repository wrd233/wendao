// Run from the repo root after npm run build; see POLISH_LOG.md for external dependencies.
// The only saved game read here is created by a fresh Chromium context on a random loopback port.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { preview } from 'vite';

const phase = process.argv[2] ?? 'final';
assert(['baseline', 'round1', 'final'].includes(phase));
const out = await mkdtemp(join(tmpdir(), 'v8-05b-' + phase + '-'));
console.log('Evidence:', out);
const dist = resolve(process.env.V8_DIST ?? 'dist');
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const require = createRequire(import.meta.url);
const pw = process.env.PW_PATH || 'playwright';
const key = 'wendao_changsheng_save_v1';
const night = 1_798_471_800_000; // test clock: 2026-12-28 23:30 UTC+8

const report = {
  phase, node: process.version, started: new Date().toISOString(), night,
  playwright: require(pw + '/package.json').version, indexSHA256: digest(await readFile(join(dist, 'index.html'))),
  profiles: [], errors: [], warnings: [],
};
const server = await preview({ configFile: false, publicDir: false, build: { outDir: dist },
  preview: { host: '127.0.0.1', port: 0, open: false, strictPort: true } });
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
let browser;
try {
  browser = await require(pw).chromium.launch({ executablePath: process.env.CHROME || undefined });
  report.chromium = browser.version();
  await Promise.all([[1280, 800], [390, 844]].map(async ([width,height]) => {
    try { await journey(width, height); }
    catch (e) { report.errors.push({ width, error:e.message }); console.error(e); }
  }));
  assert.deepEqual(report.errors, []);
  report.passed = true;
} finally {
  report.finished = new Date().toISOString();
  await writeFile(join(out, phase + '.json'), JSON.stringify(report, null, 2) + '\n');
  await browser?.close();
  await server.close();
}

// Give a freshly generated save a guard, prep for 百草丹谷’s last trial and mid-game resources.
// No map data, seal, prize, duel outcome, expedition or visit is injected.
function synthetic(raw, phase = 'journey') {
  const s = structuredClone(raw);
  assert.equal(s.schemaVersion, 21);
  assert.equal(s.realmIndex, 0);
  const systems = 'meridian combat gear cave market codex alchemy arena talents school clones prestige sect refining'.split(' ');
  const questPrefix = 'meditate first_meridian tower_two small_cycle foundation first_generation plant_herb inspect_sword tower_ten imprint_ten golden_core first_pill hidden_recipe new_technique tower_twenty nascent_soul'.split(' ');
  if (phase === 'sect') questPrefix.push('dispatch_clone','journey_letter','deity_or_rebirth','found_sect','recruit_disciple');
  Object.assign(s, {
    realmIndex: 8, realmSubStage: 1, qi: 400_000_000, spirit: 12_000, spiritStones: 5_000_000,
    unlockedSystems: systems, caveLeylines: [], lastSavedAt: night, sceneIntrosSeen: systems,
    soundEnabled: false, screenShakeEnabled: false, bestTowerWave: 85, towerPeakWave: 85,
    towerManualFirstClears: [85], daoTiers: { sect_court: 3 }, everDaoTiers: { sect_court: 3 },
    ...(phase !== 'school' && { activeSchoolId: 'baicao', schoolRank: 1, claimedSchoolTrials: ['baicao_plots','baicao_recipe'] }),
    mainQuest: Object.fromEntries(questPrefix.map(id => [id, 'claimed'])),
  });
  s.towerAuto.enabled = false;
  s.pills.qi_gathering_pill = 3;
  Object.assign(s.sect, { name: '松风门', serial: 1,
    disciples: [{id:1, name:'陆清溪', root:'fire', trait:'spirit_eye', rank:3, job:'guard', progressSec:0, tier:'inner'}] });
  return s;
}

async function journey(width, height) {
  const touch = width === 390, label = touch ? 'phone' : 'desktop';
  const info = { width, height, input: touch ? 'touch' : 'mouse', screens: [], steps: [], taps: 0, reads: 0 };
  report.profiles.push(info);
  const resources = new Set();
  const worldAssets = () => [...resources].sort();
  let ctx, p;
  const step = (name, detail = {}) => {
    console.log(label, name);
    info.steps.push({ name, ...detail });
  };
  const by = selector => p.locator(selector);
  const use = async selector => {
    const el = typeof selector === 'string' ? by(selector) : selector;
    if (touch) await el.tap(); else await el.click();
    info.taps++;
  };
  const read = async () => {
    info.reads++;
    return p.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  };
  const wait = ms => p.waitForTimeout(ms);
  const close = async () => {
    await use('dialog[open] .ink-close');
    await by('dialog[open]').waitFor({ state: 'hidden' });
  };
  async function open(when) {
    p = await ctx.newPage();
    p.setDefaultTimeout(10000);
    p.on('request', request => {
      const path = new URL(request.url()).pathname.split('/').at(-1);
      if (/^(WorldMapStage|worldMap|SchoolPanel|ArenaPanel|ClonePanel|SectPanel|StoryHub|ChronicleBook)-/.test(path)) {
        resources.add(path);
      }
    });
    p.on('response', response => { if (response.status() >= 400) report.errors.push(response.status() + ' ' + new URL(response.url()).pathname); });
    p.on('pageerror', e => report.errors.push(e.message));
    p.on('console', m => {
      if (m.type() === 'error') report.errors.push(m.text());
      if (m.type() === 'warning' && !report.warnings.includes(m.text())) report.warnings.push(m.text());
    });
    await p.clock.setFixedTime(when); // freezes Date, not timers, requestAnimationFrame or performance.now()
    await p.goto(origin);
    await by('.hub-mountain').waitFor();
    await p.waitForFunction(k => !!localStorage.getItem(k), key);
  }
  async function profile(s, when, reduce = false) {
    await ctx?.close();
    ctx = await browser.newContext({ viewport: {width,height}, hasTouch: touch, isMobile: touch,
      locale: 'zh-CN', serviceWorkers: 'block', deviceScaleFactor: 1, reducedMotion: reduce ? 'reduce' : 'no-preference',
      storageState: s && {cookies: [], origins: [{ origin, localStorage: [{ name: key, value: JSON.stringify(s) }] }]},
    });
    if (!s) assert.deepEqual((await ctx.storageState()).origins, []);
    await ctx.route('**/*', r => {
      if (new URL(r.request().url()).origin === origin) return r.continue();
      report.errors.push('unexpected origin');
      return r.abort();
    });
    await open(when);
  }
  const hub = name => use('[data-hub-entry="' + name + '"]');
  const photo = async id => {
    const name = label + '-' + id + '.jpg';
    const bytes = await p.screenshot({type:'jpeg',quality:90,path:join(out,name)});
    info.screens.push({name, sha256:digest(bytes)});
  };
  const scene = async name => by('main[data-system="' + name + '"]').waitFor();
  const legacy = async name => {
    await hub('gates');
    await use(by('.mountain-routes button').filter({hasText:name}));
  };
  async function inspect(name) {
    await wait(300);
    const snapshot = await p.evaluate(() => ({
      text: document.body.innerText.slice(0,250), dialog: document.querySelector('dialog[open]')?.innerText.slice(0,150),
      buttons: [...document.querySelectorAll('dialog[open] button, main[data-system] button')].filter(b=>b.offsetWidth>0)
        .map(b=>[b.innerText.trim().slice(0,14),b.getAttribute('aria-label'),b.getAttribute('data-guide')].filter(Boolean).join('~')).slice(0,31)
    }));
    console.log(name, JSON.stringify(snapshot));
    await photo(name);
  }
  // Check the active sheet or scene, not controls behind it. Include off-scroll
  // targets in the size audit but only hit-test centers inside the visible clip.
  async function shot(id, settle = 380) {
    await wait(settle);
    const a = await p.evaluate(() => {
      const q = s => document.querySelector(s);
      const root = document.documentElement;
      const scope = q('dialog[open]') ?? q('.duel-result-overlay') ?? q('.rts-formal') ?? q('[data-world-map]') ?? q('.game-scene') ?? q('main');
      const items = scope.matches('main[data-system=hub]') ? scope.querySelectorAll('[data-hub-entry=world]') :
        scope.querySelectorAll('button:enabled, a[href], input:not([type=hidden]):enabled, [role="button"][tabindex]');
      const sizes = [], obscured = [], collisions = [], points = [], small = [];
      let hit = 0;
      for (const item of items) {
        const { x, y, width:w, height:h } = item.getBoundingClientRect();
        const name = item.dataset.worldLandmark || item.getAttribute('aria-label') || item.innerText?.trim().slice(0,14) || item.className;
        if (!w || !h || !item.checkVisibility({visibilityProperty:true})) continue;
        const size = [Math.round(w*10)/10,Math.round(h*10)/10];
        sizes.push(size);
        if (Math.min(w,h) < 43.99) small.push([name,...size]);
        const X = x+w/2, Y = y+h/2;
        if (item.hasAttribute('data-world-landmark')) {
          for (const other of points) {
            const dx = Math.min(x+w,other.x+other.w)-Math.max(x,other.x);
            const dy = Math.min(y+h,other.y+other.h)-Math.max(y,other.y);
            if (dx > 0.9 && dy > 0.9) collisions.push([name, other.name, Math.ceil(dx), Math.ceil(dy)]);
          }
          points.push({name,x,y,w,h});
        }
        if (X < 0 || Y < 0 || X >= innerWidth || Y >= innerHeight) continue;
        let clipped = false;
        for (let node=item.parentElement; node; node=node.parentElement) {
          const r = node.getBoundingClientRect();
          const css = getComputedStyle(node);
          if ((css.overflowX !== 'visible' && (X<r.left || X>=r.right)) ||
              (css.overflowY !== 'visible' && (Y<r.top || Y>=r.bottom))) { clipped=true; break; }
        }
        if (clipped) continue;
        const target = document.elementFromPoint(X,Y);
        if (item.contains(target)) hit++;
        else obscured.push([name, target?.closest('button')?.innerText?.slice(0,14) || target?.tagName]);
      }
      const active = q('[data-world-landmark][aria-pressed=true]');
      const pane = q('[data-world-viewport]');
      const focus = active && pane ? { point:active.dataset.worldLandmark, x:pane.scrollLeft,y:pane.scrollTop,
        shown:active.contains(document.elementFromPoint(active.getBoundingClientRect().x+active.offsetWidth/2,
          active.getBoundingClientRect().y+active.offsetHeight/2)) } : undefined;
      const receipt = q('.quest-receipt')?.getBoundingClientRect();
      const action = q('[data-world-go]')?.getBoundingClientRect();
      const covered = receipt && action && receipt.right > action.left && receipt.left < action.right &&
        receipt.bottom > action.top && receipt.top < action.bottom;
      const copy = scope.innerText.match(/(?:\b(?:RTS|JSON|API|UUID|HUD|TODO|DPS|UI)\b|状态机|计时器|调试|回调|刷新率|出入账|结算账本|净利润|账期|注入|数据结构|持久化|命令行|算法|后端|前端|接口|组件|脚本)/gi);
      return { viewport:[innerWidth,innerHeight], outer:[root.scrollWidth-root.clientWidth, root.scrollHeight-root.clientHeight],
        tested:sizes.length, hit, min:sizes.length ? [0,1].map(i => Math.min(...sizes.map(s=>s[i]))) : null,
        ...(receipt && action && {covered}), ...(points.length && {marks:points.length, focus}), ...(small.length && {small}), ...(obscured.length && {obscured}),
        ...(collisions.length && {collisions}), ...(copy && {copy}) };
    });
    assert.deepEqual(a.viewport,[width,height]);
    await photo(id);
    const file = info.screens.at(-1);
    Object.assign(file,a);
    if (a.small || a.obscured || a.collisions || a.copy || a.covered || a.outer.some(n=>n>0)) console.log('CHECK', file.name, JSON.stringify(a));
  }
  async function openBookAndLamp() {
    await use('[data-story=lamp]');
    await by('[data-story=read-book]').waitFor();
    await close();
    await use('[data-story=book]');
    await by('[data-book=bio]').waitFor();
    await close();
    step('legacy.lamp+book');
  }
  async function verifyGuides(raw) {
    for (const [quest, anchor] of [['clones','clone-job-0'],['sect','sect-node-jade_spring']]) {
      await profile(synthetic(raw,quest),night,true);
      const title = await by('[data-hub-entry="quest"]').innerText();
      await hub('quest');
      await scene(quest);
      const target = by('.guide-spotlight[data-guide="' + anchor + '"]');
      await target.waitFor();
      await shot('guide-' + quest);
      assert(await target.evaluate(el => {
        const b = el.getBoundingClientRect();
        return b.left < innerWidth && b.top < innerHeight && b.right > 0 && b.bottom > 0;
      }), anchor + ' outside viewport');
      step('guide', {quest, title, anchor});
    }
    // The original school has a direct mountain stamp, not a main-quest guide.
    await profile(synthetic(raw,'school'),night,true);
    await legacy('天下名门');
    await scene('school');
    await by('.school-gates-grid button, [data-school-id]').first().waitFor();
    await shot('school-directory');
    if (phase !== 'baseline') {
      await use('[data-school-id=baicao]');
      await use('[data-school-join=baicao]');
      await by('.school-duel-btn').waitFor();
      const member = await read();
      assert.equal(member.activeSchoolId,'baicao');
      assert.equal(member.schoolRank,1);
      if (phase === 'final') {
        await use('.school-duel-btn');
        await finishDuel('school-', '返回门派主殿');
        assert.equal((await read()).schoolRank,2);
        step('school.promoted',{school:'baicao',rank:[1,2]});
      }
    }
    step('legacy.school.direct');
  }
  async function rts() {
    const attack = by('[data-guide="sect-vein-jade_spring"]');
    await attack.waitFor();
    await shot('briefing');
    assert(await attack.isEnabled(),'A guard should be able to lead the attack');
    await use(attack);
    const start = by('.rts-formal .rts-start-btn');
    await start.waitFor();
    await shot('rts-ready');
    const timer = by('.rts-formal time[aria-label="剩余时间"]');
    const before = await timer.innerText();
    await use(start);
    await start.waitFor({state:'hidden'});
    await p.waitForFunction(value => document.querySelector('.rts-formal time[aria-label="剩余时间"]')?.innerText !== value, before);
    await shot('rts-fight');
    step('sect.rts', { before, after:await timer.innerText() });
    await use('.rts-formal .rts-nav button[aria-label="归山"]');
    await by('.rts-formal').waitFor({state:'detached'});
    await shot('sect');
  }
  async function seal() {
    const trial = phase === 'baseline' ? p.getByRole('button',{name:'领赏'}) : by('[data-school-trial]:enabled');
    await trial.waitFor();
    await shot('school');
    assert.deepEqual((await read()).earnedSchoolSeals,[]);
    await use(trial);
    await by('dialog[open]').waitFor();
    await close();
    const stamp = await read();
    assert.deepEqual(stamp.earnedSchoolSeals,['baicao']);
    assert.deepEqual(stamp.claimedSchoolTrials,['baicao_plots','baicao_recipe','baicao_pills']);
    step('school.seal',{trials:stamp.claimedSchoolTrials,seals:stamp.earnedSchoolSeals});
    await shot('seal');
  }
  async function sendClone() {
    const guide = by('[data-guide="clone-job-0"]');
    await guide.waitFor();
    await shot('dispatch');
    const before = (await read()).clones.slots[0].job;
    assert.equal(before,'idle');
    await use(phase === 'baseline' ? guide.getByText('下山游历') : guide.locator('[data-clone-job=travel]'));
    await close();
    await shot('clones');
    const after = (await read()).clones.slots[0].job;
    assert.equal(after,'travel');
    step('clone.job',{before,after});
  }
  async function finishDuel(prefix, exitLabel) {
    await by('.duel-canvas').waitFor();
    await shot(prefix+'duel',120);
    const assist = by('.duel-assist-btn[aria-pressed=false]');
    if (await assist.isVisible() && !await by('.duel-result-overlay').isVisible()) await use(assist);
    await by('.duel-result-overlay').waitFor({timeout:75000});
    await wait(500);
    if (await by('dialog[open]').isVisible()) await close();
    await shot(prefix+'victory');
    const result = await by('.duel-result-overlay').getAttribute('aria-label');
    await use(by('.duel-result-actions button').filter({hasText:exitLabel}));
    assert.equal(result,'论道大捷');
    return result;
  }
  async function duel() {
    const fight = by('[data-guide="arena-ladder"]');
    await fight.waitFor();
    await shot('arena');
    await use(fight);
    const result = await finishDuel('', '返回论道榜');
    const won = (await read()).lifeDefeatedMasters;
    step('arena.duel',{result,won});
    assert.deepEqual(won,['lu_qingsong']);
    if (phase !== 'baseline') {
      await use('.arena-mode-tabs button:last-child');
      await by('[data-guide=arena-gauntlet]').waitFor();
      await shot('gauntlet');
    }
  }
  const skip = '[data-world-skip]';
  const lens = '[data-world-viewport]';
  const mark = id => by('[data-world-landmark="' + id + '"]');
  const where = async () => by(lens).evaluate(view => ({
    id: document.querySelector('[data-world-chosen]').dataset.worldChosen,
    filter: document.querySelector('[data-world-filter][aria-pressed=true]').dataset.worldFilter,
    x:view.scrollLeft, y:view.scrollTop, maxX:view.scrollWidth-view.clientWidth, maxY:view.scrollHeight-view.clientHeight,
  }));
  async function openMap(mode) {
    await hub('world');
    await by('[data-world-map]').waitFor();
    const start = await p.evaluate(() => performance.now());
    if (mode === 'watch') {
      await by(skip).waitFor();
      const duration = await by(skip).evaluate(el => getComputedStyle(el).animationDuration);
      await wait(220);
      await photo('opening');
      await by(skip).waitFor({state:'detached'});
      const elapsed = Math.round(await p.evaluate(() => performance.now()) - start);
      step('opening.normal',{duration,elapsed});
      assert(parseFloat(duration) >= 1.2 && parseFloat(duration) <= 1.8);
    } else if (mode === 'skip') {
      await use(skip);
      await by(skip).waitFor({state:'detached'});
      const elapsed = Math.round(await p.evaluate(() => performance.now()) - start);
      assert(elapsed < 1450);
      step('opening.skip',{elapsed});
    } else {
      assert.equal(await by(skip).count(),0);
      assert(await p.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches));
      step('opening.reduced');
    }
  }
  async function filter(id, name) {
    await use('[data-world-filter="' + id + '"]');
    await wait(780);
    const state = await where();
    assert.equal(state.filter,id);
    const lit = await by('[data-world-landmark][data-dim=false]').evaluateAll(nodes => nodes.map(el=>el.dataset.worldLandmark));
    assert(lit.includes(state.id));
    assert.equal(lit.length,{all:17,sect:5,school:9,clones:3}[id]);
    const center = await mark(state.id).evaluate(el => {
      const pane = el.closest('[data-world-viewport]');
      const expected = (at,span,extent) => Math.min(extent-span,Math.max(0,at-span/2));
      const dx = pane.scrollLeft - expected(el.offsetLeft,pane.clientWidth,pane.scrollWidth);
      const dy = pane.scrollTop - expected(el.offsetTop,pane.clientHeight,pane.scrollHeight);
      return [dx,dy];
    });
    step('filter.' + id,{...state,lit:lit.length,centerErrorPx:center});
    if (phase === 'final') assert(center.every(n => Math.abs(n) <= 2),'Off-center after ' + id);
    if (name) await shot(name,30);
  }
  async function gesture() {
    const before = await where();
    const r = await by(lens).boundingBox();
    const x = r.x + r.width/2, y = r.y + r.height/2;
    const dx = before.x < before.maxX/2 ? -108 : 108;
    if (touch) {
      const cdp = await ctx.newCDPSession(p);
      const emit = (type, delta=0) => cdp.send('Input.dispatchTouchEvent', { type,
        touchPoints:type === 'touchEnd' ? [] : [{x:x+delta, y, id:1}] });
      await emit('touchStart');
      for (let i=1; i<=9; i++) { await emit('touchMove',dx*i/9); await wait(24); }
      await wait(120);
      await emit('touchEnd');
      await cdp.detach();
    } else {
      await p.mouse.move(x,y);
      await p.mouse.down();
      await p.mouse.move(x+dx,y,{steps:9});
      await p.mouse.up();
    }
    await wait(250);
    const after = await where();
    step('pan',{before,after});
    assert.equal(after.id,before.id,'Drag acted like a tap');
    if (touch) assert(Math.abs(after.x-before.x)>60,'Single-finger pan did not move the map');
    else assert.equal(after.maxX,0,'Desktop should fit full width');
  }
  async function select(id) {
    const point = mark(id);
    await point.scrollIntoViewIfNeeded();
    await use(point);
    await by('[data-world-chosen="' + id + '"]').waitFor();
    await wait(touch ? 700 : 240);
    assert.equal((await where()).id,id);
  }
  async function visit(id, child, play) {
    await select(id);
    const before = await where();
    await use('[data-world-go]');
    await scene(child);
    if (child === 'clones' && id === 'clone:0') {
      const intro = by('dialog[data-sheet="clones:intro"]');
      await intro.waitFor();
      await use(intro.locator('.ink-close'));
      await by('dialog[data-sheet="clones:job:0"]').waitFor();
      step('intro.to-clone-0');
    }
    await play();
    await use(by('button.sheet-origin:visible, button.origin-link:visible').filter({hasText:'返回山河图'}));
    await by('[data-world-map]').waitFor();
    assert.equal(await by(skip).count(),0);
    const after = await where();
    step('return.'+id,{before,after});
    assert.equal(after.id,before.id);
    assert.equal(after.filter,before.filter);
    if (phase === 'final') assert(Math.abs(before.x-after.x)<=2 && Math.abs(before.y-after.y)<=2,'Pan was not restored');
  }
  async function roster(raw) {
    const crowded = synthetic(raw);
    const first = crowded.sect.disciples[0];
    const names = ['陆清溪','谷迟','林澜','宋长烛','叶观','季听风'];
    crowded.sect.serial=names.length;
    crowded.sect.disciples=names.map((name,i)=>({...first,name,id:i+1,root:['fire','wood','earth','water','metal','wood'][i],
      trait:['spirit_eye','lucky','cursed','river_heart','wanderer','tireless'][i]}));
    await profile(crowded,night,true);
    await openMap('reduce');
    // The two hall shortcuts were added during polishing; the older first pass
    // entered them inside the sect. The delivery must support direct visits.
    if (phase === 'final') {
      await select('home');
      await shot('map-home');
      for (const hall of ['income','disciples']) {
        await use('[data-world-hall="' + hall + '"]');
        await by('dialog[data-sheet="sect:' + hall + '"]').waitFor();
        await use('button.sheet-origin');
        await by('[data-world-chosen=home]').waitFor();
        step('hall.' + hall);
      }
    }
    await visit('home','sect',async () => {
      const hall = by('[data-scene=sect] button').filter({hasText:/^真传\s*6\//});
      await use('[data-story=sect-lamp]');
      await by('dialog[data-sheet="sect:letters"]').waitFor();
      await close();
      await use(hall);
      const cards = by('dialog[data-sheet="sect:disciples"] .sect-inner-card');
      assert.equal(await cards.count(),6);
      await shot('roster');
      const firstCard = await cards.first().boundingBox();
      await use(cards.first());
      const glyph = by('.sect-track-card header .ink-glyph').first();
      await glyph.waitFor();
      await shot('disciple');
      const icon = await glyph.boundingBox();
      await use(by('dialog button').filter({hasText:'醍醐灌顶'}));
      assert.equal((await read()).sect.disciples[0].rank,4);
      await close();
      await use(hall);
      await use(by('dialog button').filter({hasText:'前往山门招贤榜'}));
      await use('[data-guide=sect-recruit]');
      const after = await read();
      assert.equal(after.sect.disciples.length,7);
      step('roster',{cardHeight:firstCard.height,glyphWidth:icon.width,rank:[3,4],disciples:[6,7]});
      if (phase === 'final') { assert(firstCard.height >= 78); assert(icon.width <= 44); }
    });
  }
  async function mail(raw) {
    // Tower below floor 20 excludes random forced rescue. No letter is hand-written:
    // three real 720s trips include the first black-market invitation.
    const traveler = synthetic(raw);
    Object.assign(traveler,{bestTowerWave:18,towerPeakWave:18,towerManualFirstClears:[15]});
    traveler.clones.slots[0].job='travel';
    await profile(traveler,night + 2161_000,true);
    await by('dialog[data-sheet="shell:offline"]').waitFor();
    await close();
    const before = (await read()).clones.notices;
    assert.equal(before.length,3);
    await openMap('reduce');
    assert.equal(await by('[data-world-rumor]').getAttribute('data-world-rumor'),'clone:letters');
    await shot('map-letters');
    await visit('clone:letters','clones',async () => {
      await by('[data-guide=journey-letter]').waitFor();
      await shot('letters');
      await use('.journey-post .is-auction');
      await by('[data-sheet="clones:letter"] input').waitFor();
      await shot('auction');
      await use(by('dialog button').filter({hasText:'返回信札'}));
      await use('[data-guide=journey-letter]');
      await use(by('.longlife-option').filter({hasText:'护船闯关'}).locator('button'));
      await by('dialog[open]').waitFor({state:'hidden'});
      const after = (await read()).clones.notices;
      assert.deepEqual(after,before.slice(1));
      step('mail',{before,after});
    });
  }

  async function liveMap(raw,s) {
    const beforeAssets = worldAssets();
    assert(!beforeAssets.some(v=>v.startsWith('WorldMapStage-')));
    await openMap('watch');
    const afterAssets = worldAssets();
    assert(afterAssets.some(v=>v.startsWith('WorldMapStage-')));
    step('lazy',{beforeAssets,afterAssets});
    assert.equal(await by('[data-world-landmark]').count(),17);
    assert.equal(await by('[data-world-landmark][data-kind=school]').count(),8);
    assert.equal(await by('[data-world-landmark][data-kind=clone]').count(),3);
    assert.equal(await by('[data-world-landmark][data-kind=vein]').count(),4);
    for (const id of ['all','sect','school','clones']) await filter(id,'map-'+id);
    await gesture();
    const before = await where();
    await use('[data-world-next]');
    await wait(620);
    const next = await where();
    assert.notEqual(next.id,before.id);
    await use('[data-world-prev]');
    await wait(620);
    assert.equal((await where()).id,before.id);
    step('cycle',{first:before.id,next:next.id});
    const priority = await by('[data-world-rumor]').getAttribute('data-world-rumor');
    await use('[data-world-rumor]');
    await wait(750);
    assert.equal((await where()).id,priority);
    assert.equal((await where()).filter,'all');
    step('rumor',{priority});
    await filter('sect');
    await visit('vein:jade_spring','sect',rts);
    await filter('school');
    await visit('school:baicao','school',seal);
    await filter('clones');
    await visit('clone:0','clones',sendClone);
    await shot('map-journey',180);
    assert.match(await by('[data-world-chosen]').innerText(),/游历|回报/);
    await filter('school');
    await visit('arena','arena',duel);
    await use('[data-world-back]');
    await by('.hub-mountain').waitFor();
    await p.reload();
    await by('.hub-mountain').waitFor();
    const saved = await read();
    const persisted = {seals:saved.earnedSchoolSeals,job:saved.clones.slots[0].job,won:saved.lifeDefeatedMasters};
    assert.deepEqual(persisted.seals,['baicao']);
    assert.equal(persisted.job,'travel');
    assert.equal(persisted.won.length,1);
    step('reload',persisted);

    await roster(raw);
    await mail(raw);
    const danger = structuredClone(s);
    danger.sect.controlledVeins=['jade_spring'];
    danger.sectInvasion={veinId:'jade_spring',serial:1};
    danger.clones.slots[1]={job:'travel',progressSec:330,cycles:0};
    await profile(danger,night,true);
    await openMap('reduce');
    assert.equal(await by('[data-world-rumor]').getAttribute('data-world-rumor'),'vein:jade_spring');
    await shot('map-beacon');
    await visit('vein:jade_spring','sect',async () => {
      await by('[data-guide=sect-defense]').waitFor();
      await shot('defense');
      assert(await by('[data-guide=sect-defense]').isEnabled());
    });
    await profile(raw,night);
    await openMap('skip');
    await select('school:xingqiong');
    const preview = await by('[data-world-chosen]').innerText();
    assert(await by('[data-world-go]').isDisabled());
    assert.equal(await mark('school:xingqiong').getAttribute('data-locked'),'true');
    await shot('map-locked');
    step('locked',{preview});
  }

  try {
    await profile(null,night);
    const raw = await read();
    const s = synthetic(raw);
    if (phase !== 'baseline') s.sceneIntrosSeen=s.sceneIntrosSeen.filter(id => id!=='clones');
    await profile(s,night);
    await shot('hub');
    const fresh = await read();
    assert.equal(fresh.sect.name,'松风门');
    assert.deepEqual(fresh.earnedSchoolSeals,[]);
    await openBookAndLamp();
    if (phase === 'baseline') {
      for (const [name, sceneId] of [['松风门','sect'],['天下名门','school'],['分身','clones'],['论道','arena']]) {
        await profile(s,night);
        await legacy(name);
        await scene(sceneId);
        if (sceneId === 'sect') { await use('[data-guide="sect-node-jade_spring"]'); await rts(); }
        if (sceneId === 'school') await seal();
        if (sceneId === 'clones') { await use('[aria-label^="分身 一"]'); await sendClone(); }
        if (sceneId === 'arena') await duel();
      }
    } else await liveMap(raw,s);
    await verifyGuides(raw);
    if (phase === 'final') {
      // A large slot outside the viewport is not a successful interaction.
      for (const frame of info.screens.filter(f=>f.viewport)) {
        assert(frame.tested>0 && frame.hit>0, frame.name + ': no exposed targets');
        assert.deepEqual(frame.outer,[0,0],frame.name + ': outer scroll');
        for (const defect of ['small','collisions','copy','obscured','covered']) {
          assert(!frame[defect], frame.name + ': ' + defect + ' ' + JSON.stringify(frame[defect]));
        }
        if (frame.focus) assert(frame.focus.shown,frame.name + ': selected marker hidden');
        if (frame.name.endsWith('-victory.jpg')) assert.equal(frame.hit,frame.tested,'Result actions hidden');
      }
    }
  } catch (e) {
    await inspect('failed').catch(()=>{});
    throw e;
  } finally { await ctx?.close(); }
}
