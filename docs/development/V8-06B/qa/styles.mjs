// Actual production CSS, disposable saves and real button / touch input.
// 'base' is the fixed commit; 'round1' records the previous polish candidate.
// Only 'final' is an acceptance run. Artifacts never overwrite project files.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { preview } from 'vite';
import { rack, SAVE } from './seed.mjs';

const phase = process.argv[2] || 'final';
assert(['base', 'round1', 'final'].includes(phase));
const dist = resolve(process.env.V8_DIST || 'dist');
const out = await mkdtemp(join(process.env.V8_TMP || tmpdir(), 'v806b-css-' + phase + '-'));
console.log('CSS:', out);
const pw = process.env.PW_PATH || 'playwright';
const require = createRequire(import.meta.url);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const split = phase !== 'base';
const gate = {
  meridian: '经脉气海', talents: '问道星盘', laws: '天道法则', prestige: '轮回',
  market: '万宝仙坊', alchemy: '控火丹房', refining: '引雷台', codex: '万象仙录',
  sect: '照溪门', clones: '元婴分身', school: '天下名门', arena: '论道台',
};
const dock = ['gear', 'cave', 'combat'];
const cold = ['hub', 'gates', 'body', 'story', 'world', ...dock, ...Object.keys(gate), 'sandbox'];
const warm = 'combat refining arena gear talents meridian prestige sect school clones alchemy cave codex market laws body story world gear combat cave hub sandbox'.split(' ');
const reverse = ['school', 'arena', 'gear', 'combat'];
const dual = ['sect', 'school', 'arena', 'prestige'];
const report = { phase, node: process.version, playwright: require(pw + '/package.json').version,
  views: {}, overlays: {}, shots: {}, errors: [] };
const rows = [];
const stats = files => ({ files: files.length, bytes: files.reduce((n, b) => n + b.length, 0),
  gzip: files.reduce((n, b) => n + gzipSync(b).length, 0) });

async function auditFiles() {
  const dir = join(dist, 'assets');
  const names = (await readdir(dir)).filter(n => n.endsWith('.css')).sort();
  const sheets = await Promise.all(names.map(name => readFile(join(dir, name))));
  const mount = sheets.filter((_, i) => names[i].startsWith('mount-'));
  const scenes = sheets.filter((_, i) => names[i].startsWith('scene-'));
  const blur = [...sheets.join('\n').matchAll(/(?:^|[;{])backdrop-filter:blur\(([\d.]+)px\)/g)].map(m => Number(m[1]));
  assert.equal(mount.length, 1);
  assert.equal(scenes.length, split ? 17 : 0);
  if (split) {
    assert.deepEqual(blur.sort((a,b) => a-b), [4,5,6,16]);
    assert.match(mount[0].toString(), /\.rts-sandbox :is\([^)]*\.rts-result\)\{[^}]*backdrop-filter:none/);
  }
  return { mount: stats(mount), scenes: stats(scenes), cssSha256: hash(Buffer.concat(sheets)),
    blur: blur.length, blurAtLeast8: blur.filter(v => v >= 8).length };
}

async function tap(p, touch, target) {
  const el = typeof target === 'string' ? p.locator(target) : target;
  if (touch) await el.tap(); else await el.click();
}

async function enter(p, touch, id) {
  const hit = loc => tap(p, touch, loc);
  const hub = k => '[data-hub-entry="' + k + '"]';
  if (id === 'hub') return;
  if (id === 'sandbox') {
    await hit(p.getByRole('button', { name: '演武设置' }));
    await p.locator('#rts-settings').waitFor();
    return;
  }
  if (id === 'body' || id === 'story') {
    await hit(p.locator('.hub-fixed-dock button', { hasText: id === 'body' ? '行囊' : '仙途录' }));
    await p.locator('dialog[open] .sheet-body').first().waitFor();
    return;
  }
  if (id === 'world') await hit(hub('world'));
  else if (dock.includes(id)) await hit(hub('dock-' + id));
  else {
    await hit(hub('gates'));
    await p.locator('.hub-mountain-stamp').first().waitFor();
    if (id === 'gates') return;
    await hit(p.locator('.hub-mountain-stamp', { hasText: gate[id] }));
  }
  await p.locator('[data-scene="' + id + '"]').waitFor();
}

// Read, do not modify the DOM. Include the native dialog backdrop and CSS wash.
async function inspect(p) {
  return p.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    const live = new Set();
    for (const el of document.querySelectorAll('*')) {
      if (!el.getClientRects().length) continue;
      const pseudos = el.matches('dialog[open]') ? ['', '::backdrop'] : ['', '::after', '::before'];
      for (const pseudo of pseudos) {
        const style = getComputedStyle(el, pseudo || null);
        if (pseudo && pseudo !== '::backdrop' && style.content === 'none') continue;
        if (style.visibility === 'visible' && Number(style.opacity) > 0 && style.backdropFilter !== 'none') {
          live.add((el.classList[0] || el.tagName) + pseudo + ':' + style.backdropFilter);
        }
      }
    }
    const root = document.documentElement;
    const title = document.querySelector('.school-v5-group h3');
    const dock = [...document.querySelectorAll('.cave-dock-actions .ink-action')].map(b => {
      const r = b.getBoundingClientRect();
      return { label: b.innerText, w: r.width, h: r.height, hit: b.contains(document.elementFromPoint(r.x+r.width/2, r.y+r.height/2)) };
    });
    const sheets = [...document.styleSheets].flatMap(s => s.href?.match(/\/scene-([a-z]+)-[^/]+\.css$/)?.slice(1) || []);
    return { sheets, blur: [...live], overflow: [root.scrollWidth-innerWidth, root.scrollHeight-innerHeight],
      titleY: title?.getBoundingClientRect().y, dock };
  });
}

async function overlay(p, profile, key, selector) {
  const node = p.locator(selector);
  await node.waitFor();
  const filter = await node.evaluate(el => getComputedStyle(el).backdropFilter);
  report.overlays[profile+'-'+key] = filter;
  if (split) assert.equal(filter, 'none');
}

async function drag(p, touch, profile) {
  const r = await p.locator('[data-guide="cave-cell-2-1"]').boundingBox();
  const x = r.x+r.width/2, y = r.y+r.height/2;
  const guide = () => overlay(p, profile, 'garden', '.cave-drag-guide');
  if (touch) {
    const session = await p.context().newCDPSession(p);
    const move = (type, dx) => session.send('Input.dispatchTouchEvent', { type,
      touchPoints: dx === undefined ? [] : [{ x: x+dx, y }] });
    await move('touchStart', 0);
    await move('touchMove', 12);
    await move('touchMove', 16);
    await guide();
    await move('touchCancel');
    await session.detach();
  } else {
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x+15, y, { steps: 3 });
    await guide();
    await p.mouse.up();
  }
  await p.locator('.cave-drag-guide').waitFor({ state: 'hidden' });
}

report.css = await auditFiles();
const server = await preview({ configFile: false, publicDir: false, build: { outDir: dist },
  preview: { host: '127.0.0.1', port: 0, open: false, strictPort: true } });
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
let browser;
try {
  browser = await require(pw).chromium.launch({ executablePath: process.env.CHROME || undefined,
    headless: true, args: ['--disable-background-networking', '--mute-audio'] });
  report.chromium = browser.version();
  async function open(touch, id, save) {
    const ctx = await browser.newContext({
      locale: 'zh-CN', viewport: touch ? { width:390, height:844 } : { width:1280, height:800 },
      isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1,
      reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: save && { cookies: [], origins: [{ origin,
        localStorage: [{ name: SAVE, value: JSON.stringify({ ...save, lastSavedAt: Date.now() }) }] }] },
    });
    // Suppress speculation for strictly cold routes. No fabricated app state after boot.
    await ctx.addInitScript(() => { if (navigator.connection) Object.defineProperty(navigator.connection, 'saveData', { value:true }); });
    const page = await ctx.newPage();
    page.setDefaultTimeout(6500);
    page.on('pageerror', e => report.errors.push([id, e.message]));
    page.on('console', m => { if (['warning','error'].includes(m.type())) report.errors.push([id, m.text().slice(0,160)]); });
    page.on('response', r => { if (r.status() >= 400) report.errors.push([id, r.status(), new URL(r.url()).pathname]); });
    await page.goto(origin + (id === 'sandbox' ? '/?sandbox=sect-rts' : '/'));
    await page.locator(id === 'sandbox' ? '.rts-sandbox' : '.hub-mountain').waitFor();
    return page;
  }
  const first = await open(false, 'fresh');
  await first.waitForFunction(k => !!localStorage.getItem(k), SAVE);
  const seed = rack(await first.evaluate(k => JSON.parse(localStorage.getItem(k)), SAVE));
  await first.context().close();
  seed.realmIndex = 8;
  seed.unlockedSystems.push('laws');
  seed.sceneIntrosSeen.push('laws');

  for (const touch of [false, true]) {
    const profile = touch ? 'mobile' : 'desk';
    const modes = phase === 'base' ? { cold } : phase === 'round1' ? { warm } : { cold, warm, reverse };
    const titles = [];
    for (const [mode, order] of Object.entries(modes)) {
      const summary = { count:0, withBlur:0, maxOverflow:[0,0] };
      const expected = new Set();
      let p, caves = 0;
      for (const id of order) {
        if (mode === 'cold' || id === 'sandbox') {
          await p?.context().close();
          p = null;
          expected.clear();
        }
        p ??= await open(touch, id, seed);
        await enter(p, touch, id);
        const row = await inspect(p);
        rows.push({ profile, mode, id, ...row });
        summary.count++;
        summary.withBlur += Number(row.blur.length > 0);
        summary.maxOverflow = summary.maxOverflow.map((v, i) => Math.max(v, row.overflow[i]));
        assert.ok(Math.max(...row.overflow) <= 1, id+' outer overflow');
        if (split) {
          if (dual.includes(id)) expected.add('duel');
          if (id in gate || dock.includes(id)) expected.add(id);
          if (id === 'story' || id === 'body') expected.add('ledgers');
          assert.deepEqual([...row.sheets].sort(), [...expected].sort(), id+' missing, duplicate or unexpected stylesheet');
          assert.deepEqual(row.blur, [], id+' live blur');
        }
        if (id === 'school') {
          summary.schoolY = row.titleY;
          assert.ok(Number.isFinite(summary.schoolY));
          titles.push(row.titleY);
        }
        if (id === 'cave') {
          const button = row.dock.find(b => b.label.includes('种子'));
          summary.seed = [button.w, button.h];
          assert.ok(row.dock.every(b => b.hit));
          if (phase === 'final') assert.ok(row.dock.every(b => b.w >= 44 && b.h >= 44));
        }
        if (mode === 'warm' && (id === 'school' || (id === 'cave' && touch && !caves))) {
          const file = [phase, profile, id].join('-')+'.jpg';
          report.shots[file] = hash(await p.screenshot({ type:'jpeg', quality:90, scale:'css', path: join(out,file) }));
        }
        if (mode === 'warm' && id === 'cave' && ++caves === 2) await drag(p, touch, profile);
        if (id === 'sandbox') {
          await overlay(p, profile, 'settings', '.rts-settings');
          await tap(p, touch, p.getByRole('button', { name: '演武设置' }));
          await tap(p, touch, p.locator('.rts-seal-btn').first());
          await overlay(p, profile, 'intel', '.rts-intel-backdrop');
        } else if (mode !== 'cold' && id !== 'hub') {
          await tap(p, touch, id === 'world' ? '.wm-back' :
            ['body','story','gates'].includes(id) ? 'dialog[open] .ink-close' : '.scene-back-btn');
          await p.locator('.hub-mountain').waitFor();
          await p.locator('dialog[open]').waitFor({ state:'hidden' });
        }
      }
      await p?.context().close();
      report.views[profile+'-'+mode] = summary;
      console.log(profile, mode, summary.count);
    }
    if (phase === 'final') assert.ok(Math.max(...titles)-Math.min(...titles) < 1, profile+' order changed title position');
  }
  assert.deepEqual(report.css, await auditFiles(), 'CSS changed during check');
  assert.deepEqual(report.errors, []);
  report.passed = true;
} finally {
  await writeFile(join(out, 'styles-'+phase+'.json'), JSON.stringify(report, null, 2)+'\n');
  await writeFile(join(out, 'rows.json'), JSON.stringify(rows, null, 2)+'\n');
  await browser?.close();
  await server.close();
}
