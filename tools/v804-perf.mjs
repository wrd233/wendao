/**
 * Run against two *production* directories, not a dev server. No real profile
 * or game imports: the second scenario begins with a synthetic, old V21 save
 * built from what the baseline itself serialized. See docs/development/V8-04/PERF.md.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build, preview } from 'vite';
import { SAVE, seed } from '../docs/development/V8-04/support/seed.mjs';

const require = createRequire(import.meta.url);
const pw = process.env.PW_PATH || 'playwright';
const { chromium } = require(pw);
const pairs = Number(process.env.PAIRS || 10);
assert(Number.isSafeInteger(pairs) && pairs > 0 && pairs <= 100);
assert(process.argv[2], 'Give the original production directory as the first argument.');
const output = await mkdtemp(join(process.env.V8_TMP || tmpdir(), 'wendao-v804-cold-'));
console.log('Evidence:', output);
const profiles = [
  { name: 'desktop', width: 1280, height: 800, mobile: false },
  { name: 'phone', width: 390, height: 844, mobile: true },
];
const report = {
  started: new Date().toISOString(), pairs, node: process.version,
  playwright: require(pw + '/package.json').version, builds: {}, checks: [], errors: [],
};
const servers = {};
const candidateDist = resolve(process.argv[3] || 'dist');
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
const save = () => writeFile(join(output, 'summary.json'), JSON.stringify(report, null, 2) + '\n');
const label = (url) => new URL(url).pathname;
const normalized = (rows) => rows.map(([path]) => path.replace(/-[a-zA-Z0-9_-]{8}\.(css|js)$/, '.$1')).sort();
const metrics = ['fcp', 'seat', 'art'];
let browser;

async function start(phase, dist) {
  const assets = join(dist, 'assets');
  const scripts = [];
  for (const name of await readdir(assets)) {
    if (name.endsWith('.js')) scripts.push([name, (await readFile(join(assets, name))).length]);
  }
  scripts.sort((a, b) => b[1] - a[1]);
  report.builds[phase] = {
    index: digest(await readFile(join(dist, 'index.html'))),
    jsCount: scripts.length, max: scripts[0], above500kB: scripts.filter(([, n]) => n > 500000),
  };
  assert(scripts.length);
  assert.deepEqual(report.builds[phase].above500kB, []);
  const service = await preview({
    configFile: false, publicDir: false, build: { outDir: dist },
    preview: { open: false, host: '127.0.0.1', port: 0, strictPort: true },
  });
  servers[phase] = { service, origin: 'http://127.0.0.1:' + service.httpServer.address().port };
}

// Poll only until the mountain can receive a click and the visible layers
// have loaded. No artificial clock, time scaling or hook into game logic.
function observeMountain() {
  const timings = window.__mountainSample = {};
  function frame() {
    const seat = document.querySelector('.hub-mountain button.cloud-seat:not(:disabled)');
    if (seat && !timings.seat) {
      const box = seat.getBoundingClientRect();
      const atCenter = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      if (seat.contains(atCenter)) timings.seat = Math.round(performance.now());
    }
    if (timings.seat) {
      const visible = [...document.querySelectorAll('.hub-mountain img')].filter(img => img.getClientRects().length);
      if (visible.length && visible.every(img => img.complete && img.naturalWidth > 0)) {
        timings.art = Math.round(performance.now());
        return;
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

async function open(phase, profile, existing) {
  const { origin } = servers[phase];
  const { width, height, mobile } = profile;
  const context = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile,
    locale: 'zh-CN', serviceWorkers: 'block',
    storageState: existing ? { cookies: [], origins: [{ origin, localStorage: [{
      name: SAVE, value: JSON.stringify({ ...existing, lastSavedAt: Date.now() }),
    }] }] } : undefined,
  });
  try {
    if (!existing) assert.deepEqual((await context.storageState()).origins, []);
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const error = text => report.errors.push([phase, profile.name, text.slice(0, 200)]);
    page.on('pageerror', e => error(e.message));
    page.on('console', m => { if (['error', 'warning'].includes(m.type())) error(m.text()); });
    page.on('response', r => {
      if (r.status() !== 200 || !r.url().startsWith(origin + '/')) error(r.status() + ' ' + label(r.url()));
    });
    page.on('requestfailed', r => error('Failed: ' + label(r.url())));
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await page.addInitScript(observeMountain);
    await page.goto(origin, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__mountainSample?.art > 0);
    assert.equal(await page.locator('.hub-mountain').getAttribute('data-realm'), existing ? '6' : '0');
    assert.equal(await page.locator('dialog[open]').count(), 0);
    if (phase === 'candidate') {
      assert.equal(await page.locator('[data-story=lamp]').getAttribute('data-lit'), String(!!existing));
      assert.equal(await page.locator('[data-story=book]').count(), 1);
    }
    const { requests, timing } = await page.evaluate(() => ({
      requests: ['navigation', 'resource'].flatMap(type => performance.getEntriesByType(type))
        .filter(r => r.name.startsWith(location.origin + '/'))
        .map(r => [new URL(r.name).pathname, r.encodedBodySize, r.decodedBodySize])
        .sort(([a], [b]) => a.localeCompare(b)),
      timing: {
        fcp: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime),
        ...window.__mountainSample,
      },
    }));
    assert(metrics.every(k => Number.isFinite(timing[k]) && timing[k] > 0));
    assert(!requests.some(([u]) => /\/assets\/(Story|Chronicle|Tiandao|CombatPanel|InkDuel|GearPanel|RefiningPanel|TowerPreparation)|\.(woff2?|mp[34]|ogg|ttf)$/i.test(u)));
    assert(requests.every(([, bytes]) => bytes > 0), 'Resource missing or served from cache');
    const sum = (pattern, i = 1) => requests.reduce((n, row) => n + (pattern.test(row[0]) ? row[i] : 0), 0);
    const bytes = {
      count: requests.length, js: sum(/\.js$/), jsRaw: sum(/\.js$/, 2),
      css: sum(/\.css$/), art: sum(/\.webp$/), total: sum(/./),
    };
    assert(bytes.js && bytes.css && bytes.art);
    return { page, context, requests, timing, bytes };
  } catch (e) {
    await context.close();
    throw e;
  }
}

// The one eagerly known term must keep exactly the same interaction; read its
// definition and return via Esc, then follow the link to the original scene.
async function checkGlossary(phase, profile) {
  const { page, context, requests } = await open(phase, profile, null);
  try {
    const term = page.getByRole('button', { name: '查看词条：灵气', exact: true });
    await term.focus();
    await term.press('Enter');
    const panel = page.locator('[data-glossary-popover=spiritQi][open]');
    await panel.waitFor();
    assert.equal(await panel.locator('h2').innerText(), '灵气');
    const summary = await panel.locator('.glossary-summary').innerText();
    assert.equal(summary, '吐纳与放置积累的修为，用于冲穴和破境。');
    assert.match(await panel.locator('.glossary-status').innerText(), /当前状态/);
    await page.keyboard.press('Escape');
    await panel.waitFor({ state: 'detached' });
    assert(await term.evaluate(el => document.activeElement === el), 'Focus did not return to the original term');
    const select = node => profile.mobile ? node.tap() : node.click();
    await select(term);
    await select(panel.locator('.glossary-jump'));
    await page.locator('[data-system="meridian"] [data-scene="meridian"]').waitFor();
    await page.waitForLoadState('networkidle');
    const lazy = await page.evaluate(() => performance.getEntriesByType('resource')
      .map(r => new URL(r.name).pathname).filter(u => /\/(glossaryEngine|TermText|GlossaryPopover)-/.test(u)));
    if (phase === 'candidate') {
      assert(!requests.some(([path]) => /\/(glossaryEngine|TermText|GlossaryPopover)-/.test(path)));
      assert(lazy.some(u => u.includes('glossaryEngine-')));
    }
    report.checks.push({ phase, profile: profile.name, summary, focusRestored: true, link: 'meridian', lazy });
  } finally {
    await context.close();
  }
}

// Match the actual shipped JS byte-for-byte, then inspect Rollup's module
// memberships. A chunk name alone would miss story text bundled into mount.
async function graph() {
  const built = await build({ logLevel: 'error', build: { write: false, reportCompressedSize: false } });
  const chunks = built.output.filter(c => c.type === 'chunk');
  const styles = built.output.filter(c => c.type === 'asset' && c.fileName.endsWith('.css'));
  assert(styles.length);
  for (const css of styles) {
    assert.equal(digest(css.source), digest(await readFile(join(candidateDist, css.fileName))), css.fileName);
  }
  const expected = report.builds.candidate.jsCount;
  assert.equal(chunks.length, expected, 'Build the candidate from the checked-out tree');
  const requested = new Set(Object.values(report.builds.candidate)
    .flatMap(row => row?.requests?.map(([name]) => name.slice(1)) || []));
  const narrative = { cold: [], deferred: [] };
  for (const chunk of chunks) {
    assert.equal(digest(chunk.code), digest(await readFile(join(candidateDist, chunk.fileName))), chunk.fileName);
    const eager = requested.has(chunk.fileName);
    for (const [id, module] of Object.entries(chunk.modules)) {
      if (!module.renderedLength || !id.includes('/src/')) continue;
      const name = id.slice(id.lastIndexOf('/src/') + 5);
      if (name.includes('/chronicle/')) {
        narrative[eager ? 'cold' : 'deferred'].push(name);
        if (eager) assert(/^engine\/chronicle\/(livesClock|livesCarry|livesRead|tiandaoRead)\.ts$/.test(name), name);
      }
      if (eager) assert(!/^(data\/glossary|engine\/glossaryEngine)\.ts$/.test(name), name);
    }
  }
  assert(narrative.deferred.some(name => name.endsWith('/ChronicleBook.tsx')));
  assert(narrative.deferred.some(name => name.endsWith('/StoryHub.tsx')));
  assert(narrative.deferred.some(name => name.endsWith('/tiandaoProtocol.ts')));
  return { matchedJS: chunks.length, matchedCSS: styles.length, ...narrative };
}

function summarize(samples) {
  return Object.fromEntries(metrics.map(name => {
    const values = samples.map(row => row[name]).sort((a, b) => a - b);
    const at = p => values[Math.ceil(p * values.length) - 1];
    return [name, { p50: at(0.5), p90: at(0.9), max: at(1) }];
  }));
}

try {
  await start('baseline', resolve(process.argv[2]));
  await start('candidate', candidateDist);
  browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME || undefined,
    args: ['--disable-background-networking'] });
  report.chromium = browser.version();
  const warm = await open('baseline', profiles[0], null);
  const seedState = seed(await warm.page.evaluate(key => JSON.parse(localStorage.getItem(key)), SAVE));
  await warm.context.close();
  for (const phase of Object.keys(servers)) {
    for (const profile of profiles) await checkGlossary(phase, profile);
  }
  for (const profile of profiles) for (const returning of [false, true]) {
    const name = profile.name + (returning ? '-V21' : '-new');
    for (const phase of Object.keys(servers)) {
      report.builds[phase][name] = { samples: [] };
    }
    for (let i = 0; i < pairs; i++) {
      const order = i % 2 ? ['candidate', 'baseline'] : ['baseline', 'candidate'];
      for (const phase of order) {
        const { context, requests, bytes, timing } = await open(phase, profile, returning ? seedState : null);
        await context.close();
        const row = report.builds[phase][name];
        if (i === 0) Object.assign(row, { requests, bytes });
        assert.deepEqual(requests, row.requests);
        row.samples.push(timing);
      }
    }
    const { baseline, candidate } = report.builds;
    for (const build of [baseline, candidate]) build[name].metrics = summarize(build[name].samples);
    console.log(name, ...[baseline, candidate].map(b => ({ bytes: b[name].bytes, timing: b[name].metrics })));
    assert.deepEqual(normalized(candidate[name].requests), normalized(baseline[name].requests));
    assert.equal(candidate[name].bytes.art, baseline[name].bytes.art);
    assert(candidate[name].bytes.js <= baseline[name].bytes.js, 'Cold JS increased in ' + name);
    assert(candidate[name].bytes.total <= baseline[name].bytes.total, 'Cold total increased in ' + name);
    await save();
  }
  assert.deepEqual(report.errors, []);
  report.graph = await graph();
  report.ended = new Date().toISOString();
} catch (e) {
  report.failure = String(e);
  throw e;
} finally {
  await browser?.close();
  for (const { service } of Object.values(servers)) await service.close();
  await save();
}
