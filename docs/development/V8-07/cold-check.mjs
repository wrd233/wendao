/**
 * Compare two built trees, not a live player profile. Run from the candidate:
 *   PW_PATH=/.../playwright CHROME=/.../Chrome node docs/development/V8-07/cold-check.mjs BASE_DIR . [DIST_DIR]
 * Both builds must use the same lock + Node. See cold-report.md for scope and interpretation.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { build, createServer, preview } from 'vite';

const require = createRequire(import.meta.url);
const pw = process.env.PW_PATH || 'playwright';
const [a, b, d] = process.argv.slice(2);
assert(a && b, 'Pass the baseline and candidate project directories.');
const builds = [
  { label: 'baseline', root: realpathSync(a), dist: realpathSync(resolve(a, 'dist')) },
  { label: 'candidate', root: realpathSync(b), dist: realpathSync(d || resolve(b, 'dist')) },
];
const key = 'wendao_changsheng_save_v1';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const sum = rows => rows.reduce((s, x) => ({ raw: s.raw + x.raw, encoded: s.encoded + x.encoded }),
  { raw: 0, encoded: 0 });
const subject = /\/art\/exploration\/|沉兵古冢|赤炉药窟|沉舟鬼渡|问星废殿/;
const failure = [];
const report = { node: process.version, vite: require('vite/package.json').version,
  playwright: require(pw + '/package.json').version, cases: [], failure };

async function synthetic(root) {
  const server = await createServer({ root, configFile: false, logLevel: 'silent',
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom' });
  try {
    const { createInitialState, parseSave, serializeSave } = await server.ssrLoadModule('/src/engine/saveEngine.ts');
    const { REALMS } = await server.ssrLoadModule('/src/data/realms.ts');
    const now = 1770000000000;
    const base = JSON.parse(serializeSave(createInitialState(now), now));
    const known = structuredClone(base);
    Object.assign(known, { realmIndex: 5, bestTowerWave: 50, towerPeakWave: 50, towerRewardWave: 50,
      unlockedSystems: REALMS[5].unlocksSystems, sceneIntrosSeen: REALMS[5].unlocksSystems });
    Object.assign(known.towerAuto, { enabled: false, currentWave: 51 });
    Object.assign(known.towerInk, { started: true,
      discoveries: ['pool', 'plum', 'return', 'stele', 'echo', 'root', 'frost'] });
    for (const s of [known, base]) assert.equal(parseSave(JSON.stringify(s), now)?.schemaVersion, 21);
    return { r0: base, veteran: known, fresh: null };
  } finally { await server.close(); }
}

// Let Vite do the resolving. Inspect the final Rollup graph, and compare each
// emitted byte against the separate production build served to Chromium.
async function audit({ root, dist }) {
  const cwd = process.cwd();
  process.chdir(root);
  let output;
  try { ({ output } = await build({ root, logLevel: 'error', build: { write: false } })); }
  finally { process.chdir(cwd); }
  const entries = new Map(output.map(part => [part.fileName, part]));
  for (const part of output) {
    const file = readFileSync(join(dist, part.fileName));
    const data = Buffer.from(part.type === 'asset' ? part.source : part.code);
    assert.equal(sha(data), sha(file), 'Built tree differs from checkout: ' + part.fileName);
  }
  const chunks = output.filter(x => x.type === 'chunk');
  const largestJs = chunks.map(c => ({ file: c.fileName, raw: Buffer.byteLength(c.code) }))
    .sort((a, b) => b.raw - a.raw)[0];
  assert(largestJs.raw <= 500000, 'JavaScript chunk exceeded the project budget');
  const eager = new Set(['index.html']);
  function walk(file) {
    if (eager.has(file)) return;
    eager.add(file);
    const item = entries.get(file);
    if (item?.type !== 'chunk') return;
    item.imports.forEach(walk);
    item.viteMetadata.importedCss.forEach(walk);
  }
  const entry = chunks.find(x => x.isEntry && x.facadeModuleId?.endsWith('/index.html'));
  const mount = chunks.find(x => x.moduleIds.some(id => id.endsWith('/src/mount.tsx')));
  assert(entry?.dynamicImports.includes(mount?.fileName));
  walk(entry.fileName);
  walk(mount.fileName);
  const staticFiles = [...eager].sort().map(file => {
    const body = readFileSync(join(dist, file));
    assert(!subject.test(body.toString()), 'Found new story material in ' + file);
    return { file, raw: body.length, encoded: gzipSync(body).length };
  });
  const modules = chunks.flatMap(c => {
    const names = Object.entries(c.modules)
      .filter(([id, m]) => m.renderedLength && /\/src\/.*\/exploration\//.test(id))
      .map(([id]) => id.slice(id.lastIndexOf('/src/') + 1)).sort();
    return names.length ? [{ file: c.fileName, eager: eager.has(c.fileName), names }] : [];
  });
  for (const part of modules.filter(m => m.eager)) {
    for (const name of part.names) assert.match(name, /^src\/engine\/exploration\/(paper|pool)\.ts$/, 'Unexpected eager module');
  }
  const assets = readdirSync(dist, { recursive: true }).filter(name => name.startsWith('art/exploration/') && name.endsWith('.webp'));
  const portraits = readdirSync(join(dist, 'art/portraits')).filter(n => n.endsWith('.webp')).sort();
  if (root !== builds[0].root) {
    const newFaces = portraits.filter(name => !report.baseline.portraits.includes(name));
    for (const name of newFaces) assert(readFileSync(join(dist, 'art/portraits', name)).length <= 60000);
    assert(newFaces.length <= 3);
    for (const name of report.baseline.portraits) {
      const file = join('art', 'portraits', name);
      assert.equal(sha(readFileSync(join(dist, file))), sha(readFileSync(join(builds[0].dist, file))));
    }
    const ids = ['pool', 'tomb', 'kiln', 'ferry', 'star'];
    const expected = ids.flatMap(id => ['', '-p'].map(suffix => 'art/exploration/' + id + suffix + '.webp'));
    assert.deepEqual([...assets].sort(), expected.sort());
    const chapters = new Set();
    for (const id of ids) {
      const page = modules.find(m => m.names.includes('src/data/exploration/' + id + '.ts'));
      assert(page && !page.eager, id + ' not lazy');
      chapters.add(page.file);
    }
    assert.equal(chapters.size, ids.length);
    for (const name of assets) {
      const file = readFileSync(join(dist, name));
      assert.equal(file.toString('ascii', 8, 12), 'WEBP');
      assert(file.length <= 120000);
      assert.equal(sha(file), sha(readFileSync(join(root, 'public', name))));
    }
  }
  const manifest = readdirSync(dist, { recursive: true, withFileTypes: true }).filter(f => f.isFile())
    .map(f => join(f.parentPath, f.name).slice(dist.length + 1)).sort()
    .map(file => sha(readFileSync(join(dist, file))) + '  ' + file + '\n').join('');
  return { sha256: sha(manifest), outputsMatched: output.length, largestJs, staticFiles, staticBytes: sum(staticFiles),
    modules, portraits, plates: Object.fromEntries(assets.sort().map(n => [n, readFileSync(join(dist, n)).length])) };
}

async function observe(browser, url, variant, snapshot, touch, graph) {
  const context = await browser.newContext({
    viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1, locale: 'zh-CN',
  });
  try {
    const page = await context.newPage();
    const requests = new Set();
    const errors = [];
    page.on('request', r => requests.add(new URL(r.url()).pathname));
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('requestfailed', r => errors.push(new URL(r.url()).pathname + ': ' + r.failure()?.errorText));
    page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ': ' + r.url()); });
    if (snapshot) await page.addInitScript(({ key, snapshot }) => {
      localStorage.setItem(key, JSON.stringify({ ...snapshot, lastSavedAt: Date.now() }));
    }, { key, snapshot });
    await page.goto(url + '/?prologue=1', { waitUntil: 'load' });
    await page.locator('.hub-mountain').waitFor();
    const intro = page.locator('dialog[data-avg=stage][open]');
    if (!snapshot) await intro.waitFor();
    await page.waitForFunction(() => [...document.querySelectorAll('.hub-mountain img')].every(i => i.complete && i.naturalWidth));
    await page.waitForTimeout(250);
    assert.equal(await intro.count(), snapshot ? 0 : 1);
    assert.equal(await page.locator('dialog[open]').count(), snapshot ? 0 : 1);
    const measure = () => page.evaluate(() =>
      [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')]
        .map(e => ({ file: new URL(e.name).pathname.slice(1) || 'index.html', raw: e.decodedBodySize, encoded: e.encodedBodySize })));
    const resources = await measure();
    const first = new Set([...requests]);
    assert(resources.every(r => r.raw && r.encoded), 'Empty response on the cold path');
    assert.deepEqual([...first].filter(path =>
      !resources.some(row => row.file === (path.slice(1) || 'index.html'))), [], 'Unaccounted in-flight cold request');
    const coldLazy = graph.modules.filter(m => !m.eager && first.has('/' + m.file));
    assert.deepEqual(coldLazy, [], 'Exploration module fetched on cold boot');
    for (const f of graph.staticFiles) {
      assert(resources.some(r => r.file === f.file && r.raw === f.raw), 'Missing static dependency: ' + f.file);
    }
    assert(!resources.some(r => /\/CombatPanel-|\/ChronicleBook-/.test(r.file)), 'Idle began before the sample');
    if (!snapshot) {
      await page.locator('button[data-avg=skip]').click();
      await intro.waitFor({ state: 'hidden' });
    }
    // Let the unmodified warm-up planner fetch combat and chronicle modules.
    await page.waitForTimeout(4600);
    assert([...requests].some(p => /\/CombatPanel-/.test(p)), 'Combat warm-up never observed');
    assert([...requests].some(p => /\/ChronicleBook-/.test(p)), 'Chronicle warm-up never observed');
    assert.deepEqual(errors, []);
    const throughIdle = await measure();
    // A warm book may receive the same short inscription labels it needs for
    // reading a saved decision. List those separately from the narrative scenes.
    const story = graph.modules.filter(x => x.names.some(name =>
      /\/components\/.*\/exploration\/|\/data\/exploration\//.test(name) && !name.endsWith('/inscriptions.ts')));
    const banned = [...requests].filter(p => /^\/art\/exploration\//.test(p)
      || (p.startsWith('/art/portraits/') && !report.baseline.portraits.includes(p.split('/').at(-1)))
      || story.some(x => '/' + x.file === p));
    assert.deepEqual(banned, [], 'New paintings or drama fetched before entering exploration');
    const misc = resources.filter(r => !graph.staticFiles.some(f => f.file === r.file));
    return { variant, screen: touch ? '390×844 touch' : '1280×800', bytes: sum(resources), coldCount: resources.length,
      extra: misc.sort((a, b) => a.file.localeCompare(b.file)), idleCombatAndBook: true, requestsThroughIdle: requests.size, artOrDramaThroughIdle: banned,
      throughIdleBytes: sum(throughIdle), throughIdleCount: throughIdle.length,
      loadedModulesThroughIdle: graph.modules.filter(m => requests.has('/' + m.file)).map(m => m.file), errors };
  } finally { await context.close(); }
}

process.env.NODE_ENV = 'production';
const states = await synthetic(builds[0].root);
const browser = await require(pw).chromium.launch({
  executablePath: process.env.CHROME || undefined, headless: true, args: ['--mute-audio'],
});
try {
  report.chromium = browser.version();
  for (const item of builds) report[item.label] = await audit(item);
  for (const item of builds) {
    const graph = report[item.label];
    const server = await preview({ configFile: false, publicDir: false, logLevel: 'silent',
      build: { outDir: item.dist }, preview: { host: '127.0.0.1', port: 0, strictPort: true, open: false } });
    try {
      const url = 'http://127.0.0.1:' + server.httpServer.address().port;
      for (const touch of [false, true]) {
        for (const [variant, seed] of Object.entries(states)) {
          const record = await observe(browser, url, variant, seed, touch, graph);
          report.cases.push({ label: item.label, ...record });
        }
      }
    } finally { await server.close(); }
  }
} finally { await browser.close(); }
function check(name, old, next) {
  for (const k of ['raw', 'encoded']) if (next[k] > old[k]) failure.push([name, k, old[k], next[k]]);
}
check('entry', report.baseline.staticBytes, report.candidate.staticBytes);
for (const next of report.cases.filter(x => x.label === 'candidate')) {
  const old = report.cases.find(x => x.label === 'baseline' && x.variant === next.variant && x.screen === next.screen);
  check(next.screen + ' ' + next.variant, old.bytes, next.bytes);
  if (next.coldCount > old.coldCount) failure.push([next.screen, next.variant, 'count', old.coldCount, next.coldCount]);
  assert.deepEqual(old.extra.filter(x => !/\.(js|css)$/.test(x.file)), next.extra.filter(x => !/\.(js|css)$/.test(x.file)));
}
console.log(JSON.stringify(report, null, 2));
assert.deepEqual(failure, [], 'Cold boot grew');
