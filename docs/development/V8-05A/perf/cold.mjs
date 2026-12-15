/**
 * Cold mountains + cabinet imports. Same user-facing timing landmarks and V21
 * fixture as tools/v804-perf.mjs. No access to a running browser or real save.
 * From the repository root, give production directories: baseline, candidate.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build, preview } from 'vite';
import { SAVE, seed } from '../../V8-04/support/seed.mjs';

const require = createRequire(import.meta.url);
const pw = process.env.PW_PATH || 'playwright';
const { chromium } = require(pw);
const pairs = Number(process.env.PAIRS || 10);
assert(Number.isSafeInteger(pairs) && pairs > 0 && pairs <= 100);
assert(process.argv[2], 'Give the original production directory as the first argument.');
const output = await mkdtemp(join(process.env.V8_TMP || tmpdir(), 'wendao-v805a-cold-'));
console.log('Evidence:', output);
const profiles = [
  { name: 'desktop', width: 1280, height: 800, mobile: false },
  { name: 'phone', width: 390, height: 844, mobile: true },
];
const arcs = ['night-ferry', 'pine-furnace', 'second-lamp'];
const report = {
  baseline: '05f7c7cfc89ec0c0bad62118d30414868ed09881',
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
  const scripts = [], files = [];
  for (const name of (await readdir(assets)).sort()) {
    if (!/\.(js|css)$/.test(name)) continue;
    const buf = await readFile(join(assets, name));
    if (name.endsWith('.js')) scripts.push([name, buf.length]);
    files.push([name, digest(buf)]);
  }
  scripts.sort((a, b) => b[1] - a[1]);
  report.builds[phase] = {
    index: digest(await readFile(join(dist, 'index.html'))),
    jsCssSha256: digest(JSON.stringify(files)),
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

async function open(phase, profile, existing, probe = {}) {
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
    // Inject only into the one deliberate failure probe, not a timed navigation.
    if (probe.failLens) await page.route('**/assets/tiandaoLens-*.js', route => route.fulfill({
      status: 200, contentType: 'application/javascript', body: 'throw Error("simulated import failure")',
    }));
    await page.goto(origin, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__mountainSample?.art > 0);
    assert.equal(await page.locator('.hub-mountain').getAttribute('data-realm'), String(existing?.realmIndex ?? 0));
    assert.equal(await page.locator('dialog[open]').count(), 0);
    if (probe.lens && probe.lit) await page.locator('[data-story=lamp][data-lit=true]').waitFor();
    assert.equal(await page.locator('[data-story=lamp]').getAttribute('data-lit'), String(probe.lit ?? !!existing));
    assert.equal(await page.locator('[data-story=book]').count(), 1);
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
    assert(!requests.some(([u]) => !(probe.lens && u.startsWith('/assets/tiandaoLens-')) && /\/assets\/(Story|Chronicle|Tiandao|CombatPanel|InkDuel|GearPanel|RefiningPanel|TowerPreparation)|\.(woff2?|mp[34]|ogg|ttf)$/i.test(u)));
    assert(requests.every(([, bytes]) => bytes > 0), 'Resource missing or served from cache');
    const sum = (pattern, i = 1) => requests.reduce((n, row) => n + (pattern.test(row[0]) ? row[i] : 0), 0);
    const bytes = {
      count: requests.length, js: sum(/\.js$/), jsRaw: sum(/\.js$/, 2),
      css: sum(/\.css$/), cssRaw: sum(/\.css$/, 2), art: sum(/\.webp$/),
      total: sum(/./), raw: sum(/./, 2),
    };
    assert(bytes.js && bytes.css && bytes.art);
    return { page, context, requests, timing, bytes };
  } catch (e) {
    await context.close();
    throw e;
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
  const narrative = { cold: [], deferred: [], arcs: {} };
  for (const chunk of chunks) {
    assert.equal(digest(chunk.code), digest(await readFile(join(candidateDist, chunk.fileName))), chunk.fileName);
    const eager = requested.has(chunk.fileName);
    for (const [id, module] of Object.entries(chunk.modules)) {
      if (!module.renderedLength || !id.includes('/src/')) continue;
      const name = id.slice(id.lastIndexOf('/src/') + 5);
      if (name.includes('/chronicle/') || name.startsWith('data/tiandaoArcs/')) {
        narrative[eager ? 'cold' : 'deferred'].push(name);
        if (eager) assert([
          'engine/chronicle/livesClock.ts', 'engine/chronicle/livesCarry.ts',
          'engine/chronicle/livesRead.ts', 'engine/chronicle/tiandaoRead.ts',
          'engine/chronicle/tiandaoLegacy.ts', 'components/chronicle/StoryLamp.ts',
        ].includes(name), name);
      }
      for (const id of arcs) if (name === 'data/tiandaoArcs/' + id + '.json?raw') {
        assert(!eager && chunk.isDynamicEntry, name);
        assert(!narrative.arcs[id]);
        narrative.arcs[id] = '/' + chunk.fileName;
      }
    }
  }
  for (const file of ['ChronicleBook.tsx', 'StoryHub.tsx', 'tiandaoProtocol.ts', 'tiandaoSchema.ts', 'tiandaoLens.ts']) {
    assert(narrative.deferred.some(name => name.endsWith('/' + file)), file);
  }
  assert.deepEqual(Object.keys(narrative.arcs).sort(), [...arcs].sort());
  assert.equal(new Set(Object.values(narrative.arcs)).size, arcs.length);
  narrative.firstLines = {};
  for (const id of arcs) {
    const pack = JSON.parse(await readFile('src/data/tiandaoArcs/' + id + '.json', 'utf8'));
    for (const { body } of pack.scenes) {
      const marker = body.split('\n')[0];
      const matches = chunks.filter(chunk => chunk.code.includes(marker)).map(c => '/' + c.fileName);
      assert.deepEqual(matches, [narrative.arcs[id]], id + ': scene text outside its own chunk');
    }
    narrative.firstLines[id] = pack.scenes.length;
  }
  return { matchedJS: chunks.length, matchedCSS: styles.length, ...narrative };
}

// A different context for each volume. The other two must not be fetched
// while opening the cabinet, examining the selected cover or cancelling.
async function selectVolume(profile, id) {
  const { page, context } = await open('candidate', profile, null);
  const chunks = Object.values(report.graph.arcs);
  const select = selector => profile.mobile ? page.locator(selector).tap() : page.locator(selector).click();
  async function fetched() {
    await page.waitForLoadState('networkidle');
    return page.evaluate(paths => performance.getEntriesByType('resource')
      .map(r => new URL(r.name).pathname).filter(u => paths.includes(u)), chunks);
  }
  try {
    await select('[data-story=book]');
    await select('[data-book=tiandao]');
    const cover = '[data-book=builtin][data-volume="' + id + '"]';
    await page.locator(cover).waitFor();
    const cabinet = await fetched();
    assert.deepEqual(cabinet, []);
    await select(cover);
    await page.locator('[data-book=cover]').waitFor();
    const selected = await fetched();
    assert.deepEqual(selected, [report.graph.arcs[id]]);
    await select('[data-book=cancel]');
    await page.locator('[data-book=cover]').waitFor({ state: 'hidden' });
    assert.deepEqual(await fetched(), selected);
    report.checks.push({ profile: profile.name, id, cabinet, selected, cancelled: true });
  } finally {
    await context.close();
  }
}

// The generated new-game fixture has no other letters. Install a v2 letter
// through the real UI and persist it, then move the world's test clock to
// two seconds shy of the second year; only real ticks may open the letter.
async function probeLamp(profile, raw) {
  const pack = JSON.parse(await readFile('docs/development/V8-04/samples/reed-letter.json', 'utf8'));
  const old = { ...raw, tiandao: { volumes: [{ pack, path: [] }] } };
  const row = { profile: profile.name, old: {} };
  report.lamp.push(row);
  for (const phase of ['baseline', 'candidate']) {
    const check = await open(phase, profile, old, { lit: true });
    const ordinary = report.builds[phase][profile.name + '-new'];
    assert.deepEqual(check.requests, ordinary.requests);
    row.old[phase] = { lit: true, count: check.bytes.count, total: check.bytes.total };
    await check.page.screenshot({ path: join(output, phase + '-' + profile.name + '-lamp.png') });
    await check.context.close();
  }
  const { page, context } = await open('candidate', profile, null);
  let saved;
  try {
    const select = selector => profile.mobile ? page.locator(selector).tap() : page.locator(selector).click();
    await select('[data-story=book]');
    await select('[data-book=tiandao]');
    await select('[data-book=paste]');
    const arc = { format: 'TiandaoArcPack', version: 2, id: 'signal', title: '晨渡', scenes: [{
      id: 'home', title: '过江', from: '渡娘', body: '今夜水浅，船工已回家了。', when: { year: 2 },
      choices: [{ id: 'stay', label: '等船', hint: '明日再去。', effects: [] }],
    }] };
    await page.locator('[data-book=paste-text]').fill(JSON.stringify(arc));
    await select('[data-book=preview]');
    await select('[data-book=confirm]');
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).tiandao?.volumes[0].pack.id === 'signal', SAVE);
    saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), SAVE);
    assert.deepEqual(saved.tiandao.volumes[0].pack, arc);
    assert.deepEqual(saved.tiandao.volumes[0].path, []);
  } finally {
    await context.close();
  }
  const at = elapsed => ({ ...saved, lives: { start: 1, elapsed, students: [], history: [], visits: {}, plan: {} } });
  const next = await open('candidate', profile, at(1797), { lens: true, lit: false });
  try {
    const extra = next.requests.filter(([u]) => u.startsWith('/assets/tiandaoLens-'));
    assert.equal(extra.length, 1);
    assert.deepEqual(next.requests.filter(r => !extra.includes(r)), report.builds.candidate[profile.name + '-new'].requests);
    const start = await next.page.evaluate(() => Math.round(performance.getEntriesByType('resource')
      .find(r => r.name.includes('/assets/tiandaoLens-')).startTime));
    assert(start >= next.timing.seat);
    await next.page.locator('[data-story=lamp][data-lit=true]').waitFor();
    row.returning = { extra, start, seat: next.timing.seat, beforeYear: false, afterYear: true };
  } finally {
    await next.context.close();
  }
  const reload = await open('candidate', profile, at(1801), { lens: true, lit: true });
  try {
    await reload.page.reload({ waitUntil: 'networkidle' });
    await reload.page.locator('[data-story=lamp][data-lit=true]').waitFor();
    const shelf = await reload.page.evaluate(key => JSON.parse(localStorage.getItem(key)).tiandao, SAVE);
    assert.deepEqual(shelf, saved.tiandao);
    row.reload = { lit: true, unchanged: true };
  } finally {
    await reload.context.close();
  }
  // A bad evaluator cannot answer a letter. A healthy reload can light it again.
  const broken = await open('candidate', profile, at(1801), { lens: true, failLens: true, lit: false });
  try {
    assert.equal(broken.requests.filter(([u]) => u.startsWith('/assets/tiandaoLens-')).length, 1);
    await broken.page.unroute('**/assets/tiandaoLens-*.js');
    await broken.page.reload({ waitUntil: 'networkidle' });
    await broken.page.locator('[data-story=lamp][data-lit=true]').waitFor();
    const shelf = await broken.page.evaluate(key => JSON.parse(localStorage.getItem(key)).tiandao, SAVE);
    assert.deepEqual(shelf, saved.tiandao);
    row.failedImport = { lit: false, restoredAfterReload: true, unchanged: true };
  } finally {
    await broken.context.close();
  }
}

async function checkInputs() {
  const expected = {
    'package.json': '676ee8e4423cb7c817b77434252f23e35b871801cb8c3551e4b0b15064fa954d',
    'package-lock.json': 'c5d86727cce58aff733aaba71ad9e168801453d8fd072d0e0eb3dfeae98df9be',
    'vite.config.ts': '063b998d9aafef3f84a981ab80d592078b2a237c89e2a6b660b0c07f9c60b3c3',
  };
  for (const [name, sha] of Object.entries(expected)) {
    assert.equal(digest(await readFile(name)), sha, name + ' differs from ' + report.baseline);
  }
  return expected;
}

function summarize(samples) {
  return Object.fromEntries(metrics.map(name => {
    const values = samples.map(row => row[name]).sort((a, b) => a - b);
    const at = p => values[Math.ceil(p * values.length) - 1];
    return [name, { p50: at(0.5), p90: at(0.9), max: at(1) }];
  }));
}

try {
  report.inputs = await checkInputs();
  await start('baseline', resolve(process.argv[2]));
  await start('candidate', candidateDist);
  browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME || undefined,
    args: ['--disable-background-networking'] });
  report.chromium = browser.version();
  const warm = await open('baseline', profiles[0], null);
  const raw = await warm.page.evaluate(key => JSON.parse(localStorage.getItem(key)), SAVE);
  const seedState = seed(raw);
  await warm.context.close();
  for (const profile of profiles) {
    const cold = await open('candidate', profile, null);
    await cold.context.close();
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
    await save();
  }
  for (const item of ['desktop-new', 'desktop-V21', 'phone-new', 'phone-V21']) {
    const { baseline, candidate } = report.builds;
    assert(candidate[item].bytes.raw <= baseline[item].bytes.raw, 'Cold decoded size increased in ' + item);
    assert(candidate[item].bytes.total <= baseline[item].bytes.total, 'Cold total increased in ' + item);
  }
  report.lamp = [];
  for (const profile of profiles) await probeLamp(profile, raw);
  report.graph = await graph();
  await save();
  for (const profile of profiles) for (const id of arcs) await selectVolume(profile, id);
  assert.deepEqual(report.errors, []);
  console.log(report.graph.arcs, report.checks.length + ' isolated volume checks succeeded');
  report.ended = new Date().toISOString();
} catch (e) {
  report.failure = String(e);
  throw e;
} finally {
  await browser?.close();
  for (const { service } of Object.values(servers)) await service.close();
  await save();
}
