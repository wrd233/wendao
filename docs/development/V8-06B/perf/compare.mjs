/**
 * Production-only A/B, fresh Chromium context per observation. Run outside any user browser.
 * PW_PATH=/path/to/playwright CHROME=/path/to/Chrome node <this file> BASE_DIST AFTER_DIST
 */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdtemp, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { seed, SAVE } from '../../V8-04/support/seed.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW_PATH || 'playwright');
const roots = process.argv.slice(2).map(p => resolve(p));
assert(roots.length >= 1 && roots.length <= 2, 'Pass BASE_DIST [AFTER_DIST]');
const pairs = Number(process.env.PAIRS || 5);
assert(Number.isInteger(pairs) && pairs > 0 && pairs <= 30);
const matrix = [
  ['fresh', 0], ['advanced', 0], ['gear', 0], ['combat', 0], ['cave', 0], ['world', 0],
  ['gear', 6200], ['combat', 6200], ['cave', 6200], ['world', 6200],
];
const scenarios = process.env.ONLY ? matrix.filter(([route, delay]) => process.env.ONLY.split(',').includes(route + (delay ? '-idle' : ''))) : matrix;
assert(scenarios.length > 0);
const profiles = [
  { name: 'desktop', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
  { name: 'touch', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
];
const network = { offline: false, latency: 200, downloadThroughput: 1_600_000/8, uploadThroughput: 750_000/8, connectionType: 'cellular4g' };
const timing = process.env.LOCAL ? 'local' : '4G';
const measureDelay = Number(process.env.IDLE_DELAY || 9000);
assert(Number.isInteger(measureDelay) && measureDelay >= 2000 && measureDelay <= 15000);
const report = { schema: 1, started: new Date().toISOString(), node: process.version, pairs, network: timing === 'local' ? null : network, cpu: timing === 'local' ? 1 : 4, rows: [] };
const output = await mkdtemp(join(tmpdir(), 'wendao-v806b-perf-'));
const result = join(output, 'evidence.json');
console.log(result);
const mime = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.svg':'image/svg+xml', '.webp':'image/webp', '.jpg':'image/jpeg', '.png':'image/png', '.ico':'image/x-icon', '.woff2':'font/woff2', '.json':'application/json' };
async function serve(dir) {
  const items = new Map();
  const files = (await readdir(dir, { recursive: true, withFileTypes: true })).filter(e => e.isFile()).map(e => join(e.parentPath, e.name)).sort();
  const identity = createHash('sha256');
  let largest = ['', 0];
  for (const path of files) {
    const bytes = await readFile(path);
    const key = '/' + path.slice(dir.length + 1).split('/').map(encodeURIComponent).join('/');
    const ext = extname(key);
    identity.update(key + ':' + createHash('sha256').update(bytes).digest('hex') + '\n');
    if (ext === '.js' && largest[1] < bytes.length) largest = [key, bytes.length];
    const immutable = /^\/assets\/[^/]+-[\w-]{8}\.[\w]+$/.test(key);
    items.set(key, { bytes, ext, compressed: /\.(html|js|css|svg|json)$/.test(ext) ? gzipSync(bytes, { level: 6 }) : null, immutable });
  }
  assert(largest[1] && largest[1] <= 500000, JSON.stringify(largest));
  const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    const item = items.get(path === '/' ? '/index.html' : path);
    if (!item) { res.writeHead(404); res.end(); return; }
    const gzip = item.compressed && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    const body = gzip ? item.compressed : item.bytes;
    res.writeHead(200, {
      'content-type': mime[item.ext] || 'application/octet-stream', 'content-length': body.length,
      'cache-control': item.immutable ? 'public,max-age=31536000,immutable' : path.startsWith('/art/') ? 'public,max-age=86400' : 'no-cache',
      ...(gzip ? { 'content-encoding': 'gzip', vary:'accept-encoding' } : {}),
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return { server, url: 'http://127.0.0.1:' + server.address().port, fingerprint: identity.digest('hex'), largest };
}

function observers() {
  performance.setResourceTimingBufferSize(1000);
  const p = window.__v806b = { frames: [], tasks: [], seat: 0, art: 0, interaction: 0, scene: 0, mounted: 0, fcp: 0, state: null };
  new PerformanceObserver(list => {
    for (const x of list.getEntries()) p.tasks.push([x.startTime, x.duration]);
  }).observe({ type: 'longtask', buffered: true });
  new PerformanceObserver(list => {
    for (const x of list.getEntries()) if (x.name === 'first-contentful-paint') p.fcp = x.startTime;
  }).observe({ type: 'paint', buffered: true });
  window.addEventListener('click', e => {
    if (e.target instanceof Element && e.target.closest('[data-hub-entry]')) p.interaction = performance.now();
  }, { capture:true });
  const hit = (el) => {
    if (!el || el.hasAttribute('disabled')) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
  };
  let stable = 0, last = '';
  const imageReady = image => image.complete && image.naturalWidth > 0;
  function frame(t) {
    if (p.interaction && t - p.interaction < 8000) p.frames.push(t);
    if (!p.seat && hit(document.querySelector('.hub-mountain button.cloud-seat:not(:disabled)'))) p.seat = t;
    if (p.seat && !p.art) {
      const imgs = [...document.querySelectorAll('.hub-mountain img')].filter(x => x.getClientRects().length);
      if (imgs.length && imgs.every(imageReady)) p.art = t;
    }
    if (p.state && p.interaction && !p.scene) {
      const { surface, control, background } = p.state;
      const page = document.querySelector(surface);
      if (page && !p.mounted) p.mounted = t;
      if (page && [...page.querySelectorAll(control)].some(hit)) {
        const artwork = [...page.querySelectorAll('img.scene-art-bg, .weapon-hall img')].filter(x => x.getClientRects().length);
        const key = artwork.map(x => x.currentSrc).join(',');
        const backdrop = background && page.querySelector(background);
        const bg = backdrop && /url\(["']?([^"')]+)["']?\)/.exec(getComputedStyle(backdrop).backgroundImage)?.[1];
        const backingReady = !background || (bg && performance.getEntriesByName(new URL(bg,location.href).href).some(x=>x.responseEnd > 0));
        if (backingReady && artwork.every(imageReady) && key === last) stable++;
        else stable = 0;
        last = key;
        if (stable >= 2) p.scene = t;
      } else stable = 0;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
const routes = {
  gear: ['[data-hub-entry="dock-gear"]', '.game-scene[data-scene="gear"]', '[data-guide="gear-inspect"]', '.moon-lattice'],
  combat: ['[data-hub-entry="dock-combat"]', '.game-scene[data-scene="combat"]', '.vt-stage button:not(:disabled)'],
  cave: ['[data-hub-entry="dock-cave"]', '.game-scene[data-scene="cave"]', '[data-v8-cave="auto"]'],
  world: ['[data-hub-entry="world"]', '[data-world-map]', '[data-world-back]'],
};
let browser;
const servers = [];
try {
  for (const root of roots) servers.push(await serve(root));
  report.builds = servers.map(({fingerprint, largest})=>({fingerprint, largest}));
  browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, headless:true });
  report.browser = browser.version();
  const bootstrap = await browser.newContext({ serviceWorkers:'block' });
  try {
    const p = await bootstrap.newPage();
    await p.goto(servers[0].url);
    await p.locator('.cloud-seat').waitFor();
    await p.waitForFunction(save => !!localStorage.getItem(save), SAVE);
    var fresh = await p.evaluate(save => JSON.parse(localStorage.getItem(save)), SAVE);
  } finally { await bootstrap.close(); }
  for (let repeat = 0; repeat < pairs; repeat++) for (const profile of profiles) for (const [route, idle] of scenarios) {
    const delay = idle ? measureDelay : 0;
    const order = repeat % 2 ? [...servers.entries()].reverse() : [...servers.entries()];
    for (const [version, { url }] of order) {
      const { name, ...device } = profile;
      const fixture = route === 'fresh' ? null : seed(fresh);
      const context = await browser.newContext({ ...device, locale:'zh-CN', serviceWorkers:'block', storageState:fixture ? {
        cookies:[], origins:[{origin:url,localStorage:[{name:SAVE,value:JSON.stringify(fixture)}]}],
      } : undefined });
      try {
        const p = await context.newPage();
        p.setDefaultTimeout(22000);
        const errors = [];
        p.on('pageerror', e => errors.push(e.message));
        p.on('response', r => { if (r.status() >= 400 || !r.url().startsWith(url + '/')) errors.push(r.status()+' '+r.url()); });
        const cdp = await context.newCDPSession(p);
        await cdp.send('Network.enable');
        if (timing !== 'local') {
          await cdp.send('Network.emulateNetworkConditions', network);
          await cdp.send('Emulation.setCPUThrottlingRate', { rate:4 });
        }
        await p.addInitScript(observers);
        await p.goto(url, {waitUntil:'commit',timeout:26000});
        await p.waitForFunction(() => window.__v806b?.seat > 0);
        // Measure the actual capture-phase click. No synthetic false-ready state.
        if (routes[route]) {
          const [entry,surface,control,background] = routes[route];
          await p.evaluate(state => window.__v806b.state = state, {surface, control, background});
          if (delay) await p.waitForFunction(ms => performance.now() > window.__v806b.seat + ms, delay);
          if (device.hasTouch) await p.locator(entry).tap();
          else await p.locator(entry).click();
          await p.waitForFunction(() => window.__v806b.scene > 0);
        } else await p.waitForFunction(() => window.__v806b.art > 0);
        const metrics = await p.evaluate(() => {
          const q = window.__v806b;
          const entries = performance.getEntriesByType('resource').map(x => ({
            path:new URL(x.name).pathname, start:Math.round(x.startTime), end:Math.round(x.responseEnd),
            transfer:x.transferSize, encoded:x.encodedBodySize, decoded:x.decodedBodySize, via:x.initiatorType,
          }));
          return {...q, resources:entries };
        });
        assert.equal(errors.length, 0, errors.join('\n'));
        report.rows.push({ version, name, route, delay, repeat, ...metrics });
        console.log(JSON.stringify({ version, name, route, delay, repeat, tti:metrics.seat.toFixed(0), art:metrics.art.toFixed(0), switchMs:Math.round(metrics.scene-metrics.interaction) }));
        await writeFile(result, JSON.stringify(report));
      } finally { await context.close(); }
    }
  }
} catch (error) {
  report.failure = error.stack || String(error);
  await writeFile(result, JSON.stringify(report));
  throw error;
} finally {
  await browser?.close();
  await Promise.all(servers.map(({ server }) => new Promise(resolve => server.close(resolve))));
}
