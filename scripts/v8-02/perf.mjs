// Production only. Cold, isolated profiles; no page interaction before observing LCP.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { preview } from 'vite';

const require = createRequire(import.meta.url);
const pw = process.env.PW_PATH || 'playwright';
const { chromium } = require(pw);
const phase = process.argv[2] || 'after';
assert(['before', 'after', 'both'].includes(phase));
const variants = phase === 'both' ? ['before', 'after'] : [phase];
const profiles = [
  { name: 'desktop', width: 1280, height: 800, dpr: 1, mbps: 10, latency: 40, cpu: 1 },
  { name: 'phone', width: 390, height: 844, dpr: 2, mbps: 4, latency: 100, cpu: 2 },
];
const runs = Number(process.env.RUNS || 3);
assert(Number.isInteger(runs) && runs > 0 && runs <= 15);
const out = await mkdtemp(join(tmpdir(), 'wendao-cold-'));
console.log('Evidence:', out);
const servers = {};
const report = {
  date: new Date().toISOString(), node: process.version, playwright: require(pw + '/package.json').version,
  profiles, runs, builds: {}, samples: [], medians: {},
};
async function serve(variant) {
  const dist = variant === 'before' ? process.env.V8_BEFORE_DIST : process.env.V8_DIST || 'dist';
  assert(dist, 'V8_BEFORE_DIST must point at the eec2acd production dist');
  const files = await readdir(dist, { recursive: true, withFileTypes: true });
  const chunks = [], hash = createHash('sha256');
  let total = 0, art = 0;
  for (const item of files.filter(f => f.isFile()).sort((a, b) => a.name.localeCompare(b.name))) {
    const bytes = await readFile(join(item.parentPath, item.name));
    total += bytes.length;
    if (/\.(?:webp|jpg|avif|png)$/.test(item.name)) art += bytes.length;
    if (item.name.endsWith('.js')) chunks.push({ name: item.name, size: bytes.length, gzip: gzipSync(bytes).length });
    hash.update(item.name).update(bytes);
  }
  chunks.sort((a, b) => b.size - a.size);
  assert(chunks.length && files.some(f => f.name === 'index.html'));
  if (variant === 'after') assert(chunks[0].size <= 500000, 'one or more JS chunks exceeds 500 kB');
  report.builds[variant] = { hash: hash.digest('hex'), total, art, chunks };
  console.log(variant, 'largest JS', chunks[0], 'images', art, 'dist', total);
  const server = await preview({
    configFile: false, build: { outDir: resolve(dist) }, publicDir: false,
    preview: { host: '127.0.0.1', port: 0, open: false },
  });
  servers[variant] = server.httpServer;
}

// This runs before page scripts. The game-ready mark requires an actual operable
// meditation target, not the first ink in the HTML loading screen.
function observe() {
  const marks = window.coldMarks = { lcp: 0, ready: 0, artwork: 0 };
  new PerformanceObserver(list => {
    for (const entry of list.getEntries()) {
      marks.lcp = Math.round(entry.startTime);
      marks.lcpElement = entry.element?.className || entry.element?.tagName || entry.url;
    }
  }).observe({ type: 'largest-contentful-paint', buffered: true });
  function inspect() {
    const target = document.querySelector('.hub-mountain button.cloud-seat');
    if (target && !target.disabled) {
      const box = target.getBoundingClientRect();
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      const boot = document.getElementById('ink-boot');
      const clear = !boot || Number(getComputedStyle(boot).opacity) <= .3;
      if (clear && !marks.ready && hit && target.contains(hit) && target.checkVisibility({ opacityProperty: true })) {
        marks.ready = Math.round(performance.now());
      }
      const art = [...document.querySelectorAll('.hub-mountain img')].filter(img => img.getClientRects().length);
      if (marks.ready && art.length && art.every(img => img.complete && img.naturalWidth)) {
        requestAnimationFrame(() => { marks.artwork = Math.round(performance.now()); });
        return;
      }
    }
    requestAnimationFrame(inspect);
  }
  requestAnimationFrame(inspect);
}

async function measure(browser, variant, profile, round) {
  const { name, width, height, dpr, mbps, latency, cpu } = profile;
  const origin = 'http://127.0.0.1:' + servers[variant].address().port;
  const ctx = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: dpr, isMobile: name === 'phone',
    hasTouch: name === 'phone', locale: 'zh-CN', serviceWorkers: 'block',
  });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  const errors = [], network = new Map(), inlineWebP = new Set();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('requestfailed', r => errors.push(r.url() + ': ' + r.failure()?.errorText));
  cdp.on('Network.responseReceived', ({ requestId, response }) => {
    // CDP emits data URLs as synthetic responses. They travel inside the
    // measured CSS; counting their decoded bytes again is not network cost.
    if (response.status === 200 && response.url.startsWith('data:image/webp;base64,')) {
      inlineWebP.add(response.url);
      return;
    }
    if (response.status >= 400 || new URL(response.url).origin !== origin) errors.push(response.url);
    network.set(requestId, { path: new URL(response.url).pathname, encoding: response.headers['Content-Encoding'] || '' });
  });
  cdp.on('Network.loadingFinished', ({ requestId, encodedDataLength }) => {
    const row = network.get(requestId);
    if (row) row.wire = encodedDataLength;
  });
  try {
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false, latency, downloadThroughput: mbps * 125000, uploadThroughput: 125000,
    });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
    await page.addInitScript(observe);
    await page.goto(origin, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.coldMarks.artwork && window.coldMarks.lcp, null, { timeout: 15000 });
    await page.waitForTimeout(500);
    const timing = await page.evaluate(() => ({
      ...window.coldMarks,
      fcp: Math.round(performance.getEntriesByName('first-contentful-paint')[0].startTime),
      requests: ['navigation', 'resource'].flatMap(kind => performance.getEntriesByType(kind))
        .filter(entry => !entry.name.startsWith('data:image/webp;base64,')).map(entry => ({
        path: new URL(entry.name).pathname, start: Math.round(entry.startTime), end: Math.round(entry.responseEnd),
        body: entry.encodedBodySize, decoded: entry.decodedBodySize,
      })),
    }));
    const wire = [...network.values()];
    const transfer = wire.reduce((total, item) => total + item.wire, 0);
    const totalFor = re => timing.requests.filter(r => re.test(r.path)).reduce((n, r) => n + r.body, 0);
    const js = totalFor(/\.js$/), images = totalFor(/\.(?:webp|jpg|avif|png)$/);
    const metrics = { transfer, js, images, fcp: timing.fcp, lcp: timing.lcp, ready: timing.ready, artwork: timing.artwork };
    console.log(variant, name, round, metrics);
    assert.deepEqual(errors, []);
    assert(Object.values(metrics).every(n => n > 0), JSON.stringify({ timing, wire }));
    if (variant === 'after') {
      assert(js <= 350000, 'critical JavaScript exceeds 350 kB compressed');
      assert(!wire.some(row => /(?:TowerDream|SectRtsStage|DuelStage|GlossaryPopover|DaoLadderSheet)-/.test(row.path)),
        'a deferred scene loaded on the initial mountain');
      const images = timing.requests.filter(r => /\.(?:webp|jpg|avif|png)$/.test(r.path));
      assert(images.every(r => /^\/art\/summit\/(?:pine(?:-portrait)?|cloud|stone|linen|meridian|combat)\.webp$/.test(r.path)),
        'an unrelated scene image loaded');
      assert.equal(images.length, 6, 'missing or duplicate summit art');
    }
    report.samples.push({ variant, profile: name, round, metrics, timing, wire, inlineWebP: inlineWebP.size });
  } finally {
    await ctx.close();
  }
}
let browser;
try {
  for (const variant of variants) await serve(variant);
  browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--disable-dev-shm-usage'] });
  report.chromium = browser.version();
  for (let i = 1; i <= runs; i++) {
    for (const profile of profiles) {
      for (const variant of i % 2 ? variants : [...variants].reverse()) await measure(browser, variant, profile, i);
    }
  }
  for (const variant of variants) {
    for (const { name } of profiles) {
      const samples = report.samples.filter(r => r.profile === name && r.variant === variant);
      report.medians[variant + '/' + name] = Object.fromEntries(Object.keys(samples[0].metrics).map(key => {
        const sorted = samples.map(s => s.metrics[key]).sort((a, b) => a - b);
        return [key, (sorted[Math.floor(runs / 2)] + sorted[Math.floor((runs - 1) / 2)]) / 2];
      }));
    }
  }
  console.table(report.medians);
} finally {
  await browser?.close();
  for (const server of Object.values(servers)) server.close();
  await writeFile(join(out, 'cold.json'), JSON.stringify(report, null, 2) + '\n');
}
