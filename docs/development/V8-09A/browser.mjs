// Run against npm run build, never a dev server or an existing browser profile.
// See POLISH_LOG.md for external Playwright installation and the precise command.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { preview } from 'vite';

const phase = process.argv[2] ?? 'final';
assert(['baseline', 'round1', 'final'].includes(phase));
const dir = await mkdtemp(join(tmpdir(), 'v8-09a-' + phase + '-'));
console.log('Evidence:', dir);
const require = createRequire(import.meta.url);
const pw = process.env.PW_PATH || 'playwright';
const dist = resolve(process.env.V8_DIST || 'dist');
const key = 'wendao_changsheng_save_v1';
const now = 1_798_471_800_000;
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const report = { phase, node: process.version, playwright: require(pw + '/package.json').version,
  htmlSha256: hash(await readFile(join(dist, 'index.html'))), dateNow: now,
  started: new Date().toISOString(), profiles: [], warnings: [], errors: [] };
const server = await preview({ configFile: false, publicDir: false, build: { outDir: dist },
  preview: { host: '127.0.0.1', port: 0, open: false, strictPort: true } });
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
let browser, policy;
try {
  if (phase !== 'baseline') {
    // The policy runs in Node and can only read an isolated checkpoint. All mutations
    // happen through real controls in the unmodified production application.
    const { build } = require('esbuild');
    const outfile = join(dir, 'chooser.mjs');
    await build({ entryPoints: ['src/engine/swordDeck/audit.ts'], platform: 'node',
      format: 'esm', bundle: true, outfile, logLevel: 'silent' });
    policy = (await import(pathToFileURL(outfile).href)).decide;
    assert.equal(typeof policy, 'function');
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
  report.finished = new Date().toISOString();
  await writeFile(join(dir, phase + '.json'), JSON.stringify(report, null, 2) + '\n');
  await browser?.close();
  await server.close();
}

// All variants start from an empty, isolated V21 profile created by the shipped game.
// Provide only the prerequisites for the selected activity; never grant its result.
function fixture(raw, mode) {
  const s = structuredClone(raw);
  assert.deepEqual([s.schemaVersion,s.realmIndex,s.swordTrials.tombCleared], [21,0,0]);
  const systems = 'meridian combat gear cave market codex alchemy arena talents school clones prestige sect refining'.split(' ');
  const sword = 'relic_wooden_sword';
  const cave = mode === 'legacy';
  const exam = mode === 'exam';
  const tier = cave ? { cave_world: 1 } : { gear_soul: exam ? 3 : 4 };
  const realm = cave ? 3 : exam ? 4 : 6;
  const open = systems.slice(0, cave ? 6 : exam ? 8 : systems.length);
  Object.assign(s, { realmIndex: realm, qi: 1_000_000, spirit: 800, spiritStones: 6_000, caveLeylines: [],
    lastSavedAt: now, unlockedSystems: open, sceneIntrosSeen: open, soundEnabled: true,
    bestTowerWave: 15, towerPeakWave: 25, towerManualFirstClears: [5,10,15],
    daoTiers: tier, everDaoTiers: tier, lifeDoctrine: 'sword',
    ...(cave ? {daoEvidence: { placedWonder: true }} : {
      natalWeaponId: sword, weaponForgeTier: { [sword]: 2 }, relicStars: { [sword]: 5 },
      tamedSwordSpirits: ['blood'], boundSwordSpirits: { [sword]: 'blood' },
    }),
  });
  if (!exam && !cave) {
    s.awakenedSingularities = ['gear_soul'];
    s.activeSingularities = ['gear_soul'];
    s.everAwakenedSingularities = ['gear_soul'];
  }
  if (exam) s.swordTrials.thunderProof = true;
  s.towerAuto.enabled = false;
  return s;
}

async function journey(width, height) {
  const mobile = width === 390;
  const label = mobile ? 'phone' : 'desktop';
  const info = { width, height, dpr: mobile ? 2 : 1, input: mobile ? 'touch' : 'mouse',
    interactions: 0, saveReads: 0, steps: [], screens: [] };
  report.profiles.push(info);
  const resources = new Set();
  let ctx, p, cdp;
  const at = s => p.locator(s);
  const button = name => p.getByRole('button',{name,exact:true});
  const wait = ms => p.waitForTimeout(ms);
  const use = async target => {
    const el = typeof target === 'string' ? at(target) : target;
    if (mobile) await el.tap(); else await el.click();
    info.interactions++;
  };
  const step = (id, values = {}) => {
    console.log(label, id);
    info.steps.push({ id, ...values });
  };
  const save = async () => {
    info.saveReads++;
    return p.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  };
  const tower = s => [s.bestTowerWave, s.towerPeakWave, s.imprintedSweepWave,
    s.towerRewardWave, s.towerTokenWave, s.towerManualFirstClears];
  const route = async (name) => {
    await use(at('[data-hub-entry=' + name + ']:visible, [data-hub-entry=dock-' + name + ']:visible').first());
    await at('[data-scene=' + name + ']').waitFor();
  };
  const arts = async () => {
    await route('gear');
    await use('[data-gear=library]');
    await use(button('剑道修习'));
    await at('[data-sheet="gear:sword-arts"]').waitFor();
  };
  const profile = async (s, reduced = false, sidecar) => {
    await ctx?.close();
    resources.clear();
    ctx = await browser.newContext({
      viewport: {width,height}, hasTouch: mobile, isMobile: mobile, locale: 'zh-CN',
      reducedMotion: reduced ? 'reduce' : 'no-preference', serviceWorkers: 'block',
      deviceScaleFactor: info.dpr,
      ...(s && { storageState: {cookies: [], origins: [{ origin, localStorage: [
        { name:key, value:JSON.stringify(s) },
        ...(sidecar ? [{ name:sideKey, value:JSON.stringify(sidecar) }] : []),
      ] }] } }),
    });
    if (!s) assert.deepEqual((await ctx.storageState()).origins, []);
    await ctx.route('**/*', r => {
      if (new URL(r.request().url()).origin === origin) return r.continue();
      report.errors.push('unexpected origin');
      return r.abort();
    });
    p = await ctx.newPage();
    cdp = await ctx.newCDPSession(p);
    p.setDefaultTimeout(24000);
    p.on('pageerror', e => report.errors.push(e.message));
    p.on('console', m => {
      if (m.type() === 'error') report.errors.push(m.text());
      if (m.type() === 'warning' && !report.warnings.includes(m.text())) report.warnings.push(m.text());
    });
    p.on('response', res => {
      if (res.status() >= 400) report.errors.push(res.status() + ' ' + new URL(res.url()).pathname);
    });
    p.on('request', req => {
      const name = new URL(req.url()).pathname.split('/').at(-1);
      if (/\.(?:js|css|webp)$/.test(name)) resources.add(name);
    });
    // Date is fixed; browser input, layout, audio and animation clocks are real.
    await p.clock.setFixedTime(now);
    await p.goto(origin);
    await at('.hub-mountain').waitFor();
    await p.waitForFunction(k => !!localStorage.getItem(k), key);
  };
  const take = async id => {
    const name = label + '-' + id + '.jpg';
    const bytes = await p.screenshot({type:'jpeg', quality:91, scale:'css', path:join(dir,name)});
    return {name, sha256: hash(bytes)};
  };
  const inspect = async id => {
    await wait(330);
    const snapshot = await p.evaluate(() => {
      const root = document.querySelector('dialog[open]') || document.body;
      return {text:root.innerText.slice(0,600), buttons:[...root.querySelectorAll('button')]
        .filter(x=>x.offsetWidth>0).map(x=>[x.innerText.slice(0,16), x.getAttribute('aria-label'), x.dataset.sword].filter(Boolean).join(':')).slice(-28),
        keys:Object.keys(localStorage)};
    });
    console.log(label, id, JSON.stringify(snapshot));
    await take(id);
  };
  const sideKey = 'wendao:sword-deck:v1';
  const side = async () => {
    info.saveReads++;
    return p.evaluate(k => JSON.parse(localStorage.getItem(k)), sideKey);
  };
  const battleOf = s => s?.active?.battle ?? s?.active?.run?.battle;
  const card = uid => at('[data-sword-card="' + uid + '"]');
  const sword = id => at('[data-sword="' + id + '"]');
  const action = type => at('[data-sword-action="' + type + '"]');
  const board = '[data-sword-battle]';
  const story = '[data-avg=stage][open]';
  const cardNames = () => at('[data-sword-card]').evaluateAll(nodes => nodes.map(el => el.dataset.cardId));
  const snapshot = async (id, settle = 340) => {
    await wait(settle);
    const audit = await p.evaluate(() => {
      const top = Array.from(document.querySelectorAll('dialog[open]')).reverse()
        .find(d => d.contains(document.elementFromPoint(innerWidth / 2, d.getBoundingClientRect().y + 35)));
      const scope = top ?? document.querySelector('[data-sword-battle]') ?? document.querySelector('[data-sword-surface]') ?? document.querySelector('dialog[open]');
      if (!scope) throw Error('No active play surface');
      const de = document.documentElement;
      const sizes = [], hit = [], small = [], hidden = [], blur = [], clipped = [];
      for (const e of [scope, ...scope.querySelectorAll('*')]) {
        const style = getComputedStyle(e);
        if (style.backdropFilter !== 'none' && e.offsetWidth * e.offsetHeight > innerWidth * innerHeight / 4)
          blur.push(style.backdropFilter);
      }
      for (const el of scope.querySelectorAll('button:enabled:not([aria-disabled="true"]),[data-sword-card],[role=button][tabindex],summary,select:enabled')) {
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
      const language = scope.innerText.match(/\b(?:JSON|HP|DBG|API|SDK|HUD|ID|AI|UUID|FPS|UI|DPS|TO[ -]?DO|Telemetry)\b|账本|遥测|数据结构|状态机|调试|回调|代码|布尔值/ig);
      // Both boxes are children of the illustrated face. Measure their gap
      // before the face is rotated/scaled; no bounding-box rotation artefact.
      const hand = [...scope.querySelectorAll('.wj-slip-face')].map(e => {
        const label = e.querySelector('.wj-slip-name'), stats = e.querySelector('.wj-slip-stats');
        return [label.innerText,stats.offsetTop - label.offsetTop - label.offsetHeight];
      });
      return { viewport:[innerWidth,innerHeight], overflow:[de.scrollWidth-de.clientWidth,de.scrollHeight-de.clientHeight],
        checked:sizes.length, hits:hit.length, min:sizes.length ? [0,1].map(i=>Math.min(...sizes.map(s=>s[i]))) : null,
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
  // Use Chrome's actual input pipeline, including touch pointer capture and the
  // browser's click synthesis. No DOM dispatchEvent, forced click or app setters.
  const touchPath = async (el, dx, dy, hold = 0, beforeUp) => {
    await el.scrollIntoViewIfNeeded();
    const {x,y} = await el.evaluate(e => {
      const r = e.getBoundingClientRect(), x = r.x + r.width/2, y = r.y + r.height/2;
      if (!e.contains(document.elementFromPoint(x,y))) throw Error('gesture intercepted');
      return {x,y};
    });
    const send = (type,t) => cdp.send('Input.dispatchTouchEvent',{
      type, touchPoints:t === null ? [] : [{ x:x + t*dx, y:y + t*dy, id:3, radiusX:3, radiusY:3 }],
    });
    await send('touchStart',0);
    if (hold) await wait(hold);
    if (dx || dy) for (const t of [.22,.48,.76,1]) await send('touchMove',t);
    if (beforeUp) await beforeUp();
    await send('touchEnd',null);
    info.interactions++;
  };
  async function probeIntent(b) {
    const target = at('[data-sword-intent]');
    const leaf = at('dialog[data-sheet="gear:sword-deck-lore"][open]');
    if (mobile) await touchPath(target,0,0,590,() => leaf.waitFor({timeout:1200}));
    else await use(target);
    await leaf.waitFor();
    const words = await leaf.innerText();
    assert(words.includes(b.enemy.intent.name));
    assert(words.includes(String(b.enemy.poise)) && words.includes('空门'));
    await snapshot('intent');
    if (mobile || phase === 'round1') await use(leaf.locator('.ink-close'));
    else { await p.keyboard.press('Escape'); info.interactions++; }
    await leaf.waitFor({state:'hidden'});
    assert.deepEqual(battleOf(await side()),b);
    assert.equal(await at(board).count(),1,'closing the notes must not quit the table');
    step('intent.' + (mobile ? 'hold' : 'click'), {name:b.enemy.intent.name, poise:b.enemy.poise,
      closedBy:mobile || phase === 'round1' ? 'button' : 'Escape'});
  }
  const faceY = el => el.locator('.wj-slip-face').evaluate(node => {
    const r = node.getBoundingClientRect();
    return r.y + r.height/2;
  });
  async function submit(b,a,method = 'tap') {
    const before = JSON.stringify(b);
    if (a.type === 'play') {
      const el = card(a.uid);
      const spec = b.hand.find(c => c.uid === a.uid);
      assert.equal(await el.getAttribute('data-card-id'),spec.id);
      if (method === 'swipe') await touchPath(el,1,-102);
      else {
        const y = method === 'inspect' ? await faceY(el) : 0;
        if (method === 'inspect' && mobile) {
          await touchPath(el,22,4); // Cancelling sideways must not play or select it.
          await wait(100);
          assert.deepEqual(battleOf(await side()),b);
          assert.equal(await el.getAttribute('aria-pressed'),'false');
        }
        await use(el);
        await p.waitForFunction(uid => document.querySelector('[data-sword-card="' + uid + '"]')?.getAttribute('aria-pressed') === 'true', a.uid);
        if (method === 'inspect') {
          await snapshot('raised');
          const rise = Math.round((y - await faceY(el))*10)/10;
          step('raise', {rise, before:spec.id, sameHand:await cardNames()});
          if (phase === 'final') assert(Math.abs(rise-56)<0.2, 'lift '+rise);
          assert.deepEqual(battleOf(await side()),b);
        }
        await use(el);
      }
    } else {
      if (a.type === 'potion') {
        await use(action('potions'));
        await use(action('potion-'+a.slot));
      } else {
        // Do not synthesize an immediate tap during the tail of an upward
        // touch fling. Hit the button once, then verify that a move was saved.
        if (mobile && a.type === 'end') await wait(450);
        await use(action(a.type));
      }
    }
    await p.waitForFunction(([k,prev]) => {
      const r = JSON.parse(localStorage.getItem(k))?.active;
      return JSON.stringify(r?.battle || r?.run?.battle) !== prev;
    }, [sideKey,before],{polling:50}).catch(e => {
      throw new Error('No move recorded: '+JSON.stringify({turn:b.turn,move:a,action:b.stats.plays}),{cause:e});
    });
    const after = battleOf(await side());
    if (after && a.type === 'play') assert.equal(after.stats.plays,b.stats.plays+1,'one gesture, one play');
    return after;
  }
  async function theatre(id) {
    const dialog = at(story);
    await dialog.waitFor();
    const title = await dialog.locator('h2').innerText();
    const lines = [];
    for (let i = 0; i < 9; ++i) {
      // Wait out the actual per-glyph cadence, then advance once. A rapid click
      // during the last glyph can otherwise race the natural end of a line.
      await p.waitForFunction(([selector,n]) => {
        const d = document.querySelector(selector);
        return d?.dataset.index === String(n) && d.dataset.ready === 'true';
      },[story,i]);
      const advance = dialog.locator('[data-avg=advance]');
      lines.push(await dialog.locator('[data-avg=line]').textContent());
      if (i === 1) {
        await dialog.evaluate(d => Promise.all([...d.querySelectorAll('img')].map(i=>i.decode())));
        await snapshot(id);
      }
      if (await advance.getAttribute('aria-label') !== '下一句') {
        await at(story + '[data-phase=choosing]').waitFor();
        break;
      }
      await use(advance);
    }
    assert(lines.length >= (id === 'camp' ? 2 : 4), 'theatre ended early: ' + title);
    assert(lines.filter(Boolean).length === lines.length);
    step(id, {title, beats:lines.length, last:lines.at(-1)});
    return lines;
  }
  const live = async () => {
    await at(board).waitFor();
    const b = battleOf(await side());
    assert(b && b.result === 'playing');
    assert.deepEqual(await cardNames(),b.hand.map(c=>c.id));
    assert.equal(await action('end').count(),1);
    assert.equal(await action('end').innerText(),'收剑');
    const pad = await action('end').boundingBox();
    assert(pad && pad.x + pad.width/2 > width/2 && pad.y > height/2);
    return b;
  };
  async function lessons() {
    await snapshot('entry');
    const before = [...resources].filter(x=>/^SwordDeck-/.test(x));
    assert.deepEqual(before,[]);
    await use(sword('open-trial'));
    await sword('trial-1').waitFor();
    await snapshot('five');
    const lazy = [...resources].filter(x=>/^SwordDeck-/.test(x));
    assert(lazy.some(x=>x.endsWith('.js')),'expected a lazy SwordDeck entry');
    step('deferred', {beforeEntry:before, lazy, audio:[...resources].filter(x=>/^soundscape-/.test(x))});
    const lines = [
      ['sunder','finish'], ['guard','strike','finish'], ['ember','tempered'],
      ['switch','cleave','finish'], ['guard','end','sunder','finish'],
    ];
    for (const [i, line] of lines.entries()) {
      const n = i + 1;
      await use(sword('trial-'+n));
      if (!i) await snapshot('primer');
      await use(sword('begin'));
      let b = await live();
      assert.equal(b.trial,n);
      if (!i) {
        await snapshot('trial');
        await probeIntent(b);
      }
      for (const [j,id] of line.entries()) {
        const a = id === 'switch' || id === 'end' ? {type:id} :
          {type:'play',uid:b.hand.find(c=>c.id===id)?.uid};
        const method = !i && !j ? 'inspect' : mobile && j % 2 ? 'swipe' : 'tap';
        const prev = b;
        b = await submit(prev,a,method);
        if (!i && !j) {
          assert.equal(b.enemy.open,true);
          assert.equal(b.enemy.intent.damage,0);
          assert.equal(b.stats.interrupts,1);
          assert.equal(b.energy,prev.energy); // 叩石 costs one; the broken guard returns one.
          assert.equal(b.hand.length,prev.hand.length);
          await snapshot('break',125);
          step('interrupt',{intent:prev.enemy.intent.damage, after:b.enemy.intent.damage,
            energy:b.energy, draw:[prev.draw.length,b.draw.length], hp:[prev.enemy.hp,b.enemy.hp]});
        }
        if (n === 2 && j === 1) {
          assert.equal(b.lamps,5);
          await snapshot('five-lights');
        }
        if (n === 3 && !j) {
          assert.equal(await at('[data-card-id=tempered]').getAttribute('data-cost'),'0');
          await snapshot('tempered');
        }
        if (n === 5 && j === 1) assert(b.hp * 10 <= b.maxHp * 3);
      }
      await sword('back').waitFor();
      const r = await side();
      assert(r.profile.trials.includes(n), 'not cleared: ' + n);
      if (!i) await snapshot('solved');
      step('trial.'+n, {solution:line, cleared:r.profile.trials});
      await use(sword('back'));
    }
    await use(sword('exit'));
    await sword('open-tomb').waitFor();
  }
  async function seek(mode) {
    let b = await live();
    const seed = b.seed;
    const moves = [];
    let opened = false, peak = b.lamps, resumed = false;
    const proof = [];
    let last = '';
    await snapshot(mode+'-start');
    for (let j=0; b && b.result==='playing' && j < 95; j++) {
      if (b.proof && last !== JSON.stringify(b.proof)) {
        proof.push({turn:b.turn, ...b.proof});
        last = JSON.stringify(b.proof);
      }
      const a = policy(b,'read');
      const method = mobile && a.type==='play' ? 'swipe' : 'tap';
      const name = a.type==='play' ? b.hand.find(c=>c.uid===a.uid).id : a.type;
      const prev = b;
      b = await submit(prev,a,method);
      moves.push(name);
      if (b && b.result==='playing') {
        assert.equal(b.seed,seed,'changed stream');
        assert.equal(await at(board).getAttribute('data-turn'),String(b.turn));
        if (mode === 'tomb' && peak < 5 && b.lamps === 5) {
          assert.equal(await at('.wj-lamps i[data-lit=true]').count(),5);
          await snapshot('tomb-lights');
        }
        peak = Math.max(peak,b.lamps);
        if (!prev.enemy.open && b.enemy.open && !opened) {
          assert.equal(b.enemy.poise,0);
          opened = true;
          await snapshot(mode+'-open',135);
        }
        if (!resumed && mode === 'tomb' && j === 0) {
          const before = await save();
          await p.clock.setFixedTime(now + 2_000);
          await p.reload();
          await at('.hub-mountain').waitFor();
          await arts();
          await use(sword('open-tomb'));
          await use(sword('resume'));
          const continued = await live();
          assert.deepEqual(continued,b);
          assert.deepEqual((await save()).swordTrials,before.swordTrials);
          resumed = true;
          step('resume.after-reload',{fingerprint:hash(JSON.stringify(b)), hand:await cardNames()});
        }
      }
    }
    assert(!b || b.result==='won', mode+' did not win '+JSON.stringify({moves,seed,proof:b?.proof}));
    const s = await save();
    step(mode+'.played',{seed,moves,opened,peak,proof,
      tier:s.daoTiers.gear_soul, tomb:s.swordTrials.tombCleared, exams:s.swordTrials.exams});
    if (mode === 'tomb') {
      assert(opened && peak === 5 && resumed);
      assert.equal(s.swordTrials.tombCleared,1);
    }
    if (mode === 'exam') assert.equal(s.swordTrials.exams.gear_soul[4],2);
    return s;
  }
  async function pathTomb(start) {
    await use(sword('open-tomb'));
    await sword('shallow').waitFor();
    await snapshot('depth');
    assert(await sword('deep').isDisabled());
    assert.equal(await at('[data-sword-form]').count(),5);
    await use(sword('shallow'));
    const lane = kind => at('[data-sword-node="0"][data-kind="'+kind+'"]:enabled');
    await lane('battle').first().waitFor();
    await snapshot('route');
    assert.equal(await at('.sd-forks button').count(),6*3);
    await use(lane('battle').first());
    const s = await seek('tomb');
    assert.deepEqual(tower(s),tower(start));
    await at('[data-sword-reward="0"]').waitFor();
    await snapshot('reward');
    const before = (await side()).active.run;
    assert.equal(before.rewards.length,3);
    await use('[data-sword-reward="0"]');
    await use(at('[data-sword-boon]').first());
    const progress = (await side()).active.run;
    assert.equal(progress.deck.length,before.deck.length+1);
    assert(progress.deck.some(c=>c.id===before.rewards[0]));
    assert.equal((await save()).swordTrials.tombBoons.length,1);
    step('draft',{choices:before.rewards, size:[before.deck.length,progress.deck.length],relics:progress.relics});
    await use(lane('camp').first());
    await theatre('camp');
    await snapshot('choices');
    await use('[data-sword-choice="0"]');
    await use(at('[data-sword-slip]').last());
    await snapshot('camp-select');
    await use(sword('continue'));
    const after = (await side()).active.run;
    assert(after.deck.filter(c=>c.upgraded).length > progress.deck.filter(c=>c.upgraded).length);
    assert.equal(after.floor,1);
    assert.equal(after.phase,'battle');
    assert.equal((await save()).swordTrials.tombCleared,1);
    step('camp.upgrade',{path:after.path,changed:after.deck.filter(c=>c.upgraded).map(c=>c.id)});
    const accepted = await save();
    assert.deepEqual(tower(accepted),tower(start));

    // A fresh test-only origin snapshot, not a mutation of the winning context.
    const bad = await side();
    bad.active.run.floor++;
    await profile(accepted,true,bad);
    await arts();
    await use(sword('open-tomb'));
    await at('[data-sword-surface=tomb] [role=alert]').waitFor();
    assert.equal(await sword('resume').count(),0);
    assert.match(await at('[data-sword-surface=tomb] [role=alert]').innerText(),/主卷无恙/);
    assert.deepEqual((await save()).swordTrials,accepted.swordTrials);
    step('corrupt.sidecar-rejected',{tampered:'active.run.floor', mainTomb:accepted.swordTrials.tombCleared});
  }
  async function deepMap(raw) {
    const s = fixture(raw,'tomb');
    s.daoTiers = s.everDaoTiers = {gear_soul:5};
    await profile(s,true);
    await arts();
    await use(sword('open-tomb'));
    await use(sword('deep'));
    const roll = at('.sd-roll');
    await roll.waitFor();
    assert.equal(await at('.sd-forks button').count(),45);
    assert.equal(await at('.sd-act').count(),3);
    await snapshot('scroll');
    await at('.sd-forks button').last().scrollIntoViewIfNeeded();
    const extent = await roll.evaluate(e => [e.scrollTop,e.scrollHeight,e.clientHeight]);
    assert(extent[0] > 0 && extent[1] > extent[2]);
    assert.deepEqual((await save()).swordTrials,s.swordTrials);
    step('fifteen.scroll',{acts:3,nodes:45,extent});
  }
  async function pathExam(raw) {
    const s = fixture(raw,'exam');
    await profile(s);
    await arts();
    await use(sword('open-exam'));
    await sword('fight').waitFor();
    await snapshot('examiners');
    assert.equal(await at('[data-sword-rank]').count(),7);
    assert.equal(await sword('fight').innerText(),'入场应考');
    assert.equal(await at('[data-sword-rank="4"]').getAttribute('aria-pressed'),'true');
    await use(sword('fight'));
    await theatre('before');
    await use(sword('accept'));
    const result = await seek('exam');
    assert.deepEqual(tower(s),tower(result));
    const review = await theatre('after');
    await use(sword('review'));
    await sword('back').waitFor();
    await snapshot('diagnosis');
    const text = await sword('result').locator('.sd-verse').innerText();
    assert(text.startsWith(review[1]),'written commentary differs from the spoken one');
    step('shared.diagnosis',{text});
    await p.reload();
    await at('.hub-mountain').waitFor();
    const persisted = await save();
    assert.equal(persisted.schemaVersion,21);
    assert.deepEqual(persisted.swordTrials,result.swordTrials);
    assert.deepEqual(tower(persisted),tower(s));
    await route('gear');
    await use('.singularity-stamp');
    const advance = at('.dao-advance');
    await advance.waitFor();
    assert.match(await advance.innerText(),/破壁晋阶/);
    assert(await advance.isEnabled());
    await use(advance);
    const promoted = await save();
    assert.equal(promoted.daoTiers.gear_soul,4);
    assert.deepEqual(tower(promoted),tower(s));
    step('exam.awarded-after-reload',{tower:tower(promoted),tier:promoted.daoTiers.gear_soul,
      exams:promoted.swordTrials.exams, avg:[...resources].filter(x=>/^InkAvgTheatre/.test(x))});
  }
  const legacy = async raw => {
    const s = fixture(raw,'legacy');
    await profile(s,true);
    await route('cave');
    await use('.singularity-stamp');
    await use(button('挑战封闭考官'));
    await use(button('入场应考'));
    await at('.duel-stage-root canvas.duel-canvas').waitFor();
    assert.equal(await at('[data-sword-battle]').count(),0);
    assert.deepEqual(tower(await save()),tower(s));
    step('legacy.cave-canvas', {reduced:true});
  };
  try {
    await profile();
    const raw = await save();
    step('empty.v21', {schema:raw.schemaVersion});
    await legacy(raw);
    const setup = fixture(raw,'tomb');
    await profile(setup);
    await arts();
    if (phase === 'baseline') {
      await inspect('arts');
      await use(button('入冢'));
      await use(button('挑战剑门'));
      await at('[data-sheet="arena:closed-dao"]').waitFor();
      await inspect('tomb');
      await profile(fixture(raw,'exam'));
      await route('gear');
      await use('.singularity-stamp');
      await use(button('挑战封闭考官'));
      await at('[data-sheet="arena:closed-dao"]').waitFor();
      await inspect('exam');
      step('old.eligible-tomb-and-exam');
      return;
    }
    await lessons();
    assert.deepEqual((await save()).swordTrials, setup.swordTrials);
    await pathTomb(setup);
    await pathExam(raw);
    await deepMap(raw);
  } catch (e) {
    await inspect('blocked').catch(() => {});
    throw e;
  } finally {
    await ctx?.close();
  }
}
