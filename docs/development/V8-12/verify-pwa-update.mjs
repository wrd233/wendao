// Node 24, npm run build, then PW_PATH=/.../playwright CHROME=/.../chromium node <this file>.
// V8_DIST may select a separate production directory. No browser dependency is installed in the game.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, realpath, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { extname, join, sep } from 'node:path';

const require = createRequire(import.meta.url);
const pw = process.env.PW_PATH || 'playwright';
const { chromium } = require(pw);
const dist = await realpath(process.env.V8_DIST || 'dist');
const dir = await mkdtemp(join(tmpdir(), 'v812-update-'));
console.log('evidence', dir);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const original = await readFile(join(dist, 'sw.js'), 'utf8');
const plan = JSON.parse(original.match(/const edition = (.+);/)[1]);
const revision = hash(original + ':activation-test').slice(0, 24);
// Trigger an actual browser update, not a deployment: worker logic, saves,
// HTML, scripts and game data stay identical. Only the edition marker differs.
const replacement = original.replace(plan.revision, revision);
assert.notEqual(original, replacement);
const report = {
  node: process.version, playwright: require(pw + '/package.json').version,
  workerSha256: hash(original), indexSha256: hash(await readFile(join(dist, 'index.html'))),
  original: plan.revision, syntheticRevisionOnly: revision, requiredBootFiles: plan.shell.length,
  devices: [], pageErrors: [],
};
const mime = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
};
const files = new Set(['index.html', 'sw.js', 'manifest.webmanifest', 'favicon.svg', ...plan.assets]);
let swapped = false, failure = '';
const queries = [];
const server = createServer(async (req, res) => {
  if (failure === 'offline') return req.socket.destroy(); // CDP offline alone may not reach worker fetches.
  const deny = () => { res.writeHead(404, { 'cache-control': 'no-store' }); res.end(); };
  try {
    if (req.headers.host !== new URL(origin).host || req.method !== 'GET') return deny();
    const url = new URL(req.url, origin);
    const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    if (url.origin !== origin || (!files.has(file) && !/^(?:art|icons)\/[\w/-]+\.(?:webp|png|jpg)$/.test(file))) return deny();
    const actual = await realpath(join(dist, file));
    if (!actual.startsWith(dist + sep)) return deny();
    queries.push(file);
    if (file === 'index.html' && failure === 'stalled') return; // worker owns the timeout
    if (file === 'index.html' && failure === 'unavailable') {
      res.writeHead(503, { 'cache-control': 'no-store' });
      return res.end('maintenance');
    }
    const body = swapped && file === 'sw.js' ? replacement : await readFile(actual);
    const cache = file.startsWith('assets/') ? 'public, max-age=31536000, immutable'
      : file.startsWith('art/') ? 'public, max-age=86400' : 'no-cache';
    res.writeHead(200, { 'content-type': mime[extname(file)] || 'application/octet-stream', 'cache-control': cache });
    res.end(body);
  } catch { deny(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME });
  report.chromium = browser.version();
  for (const [device, width, height] of [['desktop', 1280, 800], ['phone', 390, 844]]) {
    swapped = false;
    failure = '';
    queries.length = 0;
    const phone = device === 'phone';
    const context = await browser.newContext({
      viewport: { width, height }, isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1,
    });
    const page = await context.newPage();
    const status = { device, width, height, intentionalNetworkFailures: 0 };
    report.devices.push(status);
    page.on('pageerror', error => report.pageErrors.push(error.name));
    page.on('requestfailed', () => { if (failure) status.intentionalNetworkFailures++; });
    page.setDefaultTimeout(12000);
    const hub = page.locator('.hub-mountain');
    await page.goto(origin);
    await hub.waitFor();
    status.iconRequestsToHub = queries.filter(name => name.startsWith('icons/')).length;
    await page.waitForFunction(() => navigator.serviceWorker?.controller?.state === 'activated');
    await page.waitForFunction(async () => (await caches.keys()).some(k => k.endsWith(':art')));
    await page.evaluate(async () => { await caches.open('synthetic:unrelated'); });
    const old = 'wendao:ink:v1:' + plan.revision + ':';
    if (!phone) {
      for (const fault of ['unavailable', 'stalled']) {
        failure = fault;
        const start = Date.now();
        const result = await page.reload({ waitUntil: 'domcontentloaded' });
        assert.equal(result.status(), 200);
        assert(result.fromServiceWorker());
        status[fault + 'FallbackMs'] = Date.now() - start;
        await hub.waitFor();
        if (fault === 'stalled') assert(status.stalledFallbackMs >= 2000 && status.stalledFallbackMs < 8000);
      }
      failure = '';
      // The worker boot code is itself loaded a second after the game mounts.
      await page.waitForFunction(() => performance.getEntriesByType('resource')
        .some(r => /\/assets\/pwa-[\w-]+\.js$/.test(r.name)));
    }
    await page.getByRole('button', { name: '存档与设置', exact: true }).click();
    await page.getByRole('tab', { name: '声息与画质', exact: true }).click();
    const clear = page.locator('[data-pwa=clear]');
    await clear.waitFor();
    await page.waitForFunction(() => document.querySelector('[data-pwa=status]')?.textContent === '已启用');
    swapped = true;
    await page.evaluate(async () => { await (await navigator.serviceWorker.ready).update(); });
    const note = page.locator('button[data-ink-update]');
    await note.waitFor({ state: 'attached' });
    assert.equal(await note.isVisible(), false);
    status.hiddenInSettings = true;
    const save = () => page.evaluate(() => localStorage.getItem('wendao_changsheng_save_v1'));
    const before = await save();
    assert(before);
    await clear.click();
    await page.waitForFunction(async () => !(await caches.keys()).some(name => name.endsWith(':art')));
    status.clearPreservedSave = before === await save();
    assert(status.clearPreservedSave);
    const retained = await page.evaluate(() => caches.keys());
    assert(retained.includes(old + 'shell') && retained.includes(old + 'assets') && retained.includes('synthetic:unrelated'));
    status.retainedBoot = true;
    await page.keyboard.press('Escape');
    await note.waitFor({ state: 'visible' });
    const geometry = await note.evaluate(button => {
      const r = button.getBoundingClientRect();
      const controls = document.querySelectorAll('button:not([data-ink-update]),[role=button]');
      const overlaps = Array.from(controls).filter(el => {
        const box = el.getBoundingClientRect();
        return box.width && box.height && box.left < r.right && box.right > r.left && box.top < r.bottom && box.bottom > r.top;
      });
      return { height: r.height, overlaps: overlaps.length,
        centerHit: document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === button };
    });
    assert(geometry.height >= 44 && geometry.centerHit && geometry.overlaps === 0);
    status.note = geometry;
    status.image = 'pwa-update-' + device + '.jpg';
    await page.screenshot({ path: join(dir, status.image), quality: 89, scale: 'css' });
    const peer = await context.newPage();
    await peer.goto(origin);
    await peer.getByRole('button', { name: '读取最新存档' }).waitFor();
    const peerStart = await peer.evaluate(() => performance.timeOrigin);
    await page.bringToFront();
    await Promise.all([page.waitForEvent('load'), phone ? note.tap() : note.click()]);
    await hub.waitFor();
    status.peerUninterrupted = peerStart === await peer.evaluate(() => performance.timeOrigin);
    assert(status.peerUninterrupted);
    const activated = await page.evaluate(() => caches.keys());
    assert(activated.includes('synthetic:unrelated'));
    assert(!activated.some(k => k.startsWith(old)));
    assert(activated.includes('wendao:ink:v1:' + revision + ':shell'));
    status.previousEditionPruned = true;
    failure = 'offline';
    await context.setOffline(true);
    const result = await page.reload();
    await hub.waitFor();
    assert.equal(result.status(), 200);
    assert(result.fromServiceWorker());
    status.offlineMountainAfterUpgrade = true;
    // Even after eviction of a single required file, do not strand an old
    // HTML on a blank screen. No private data or user profiles are involved.
    await page.evaluate(async ({ entry, revision }) => {
      const cache = await caches.open('wendao:ink:v1:' + revision + ':assets');
      if (!await cache.delete('/' + entry)) throw Error('Entry missing before eviction test');
    }, { entry: plan.entry, revision });
    status.missingEntry = (await page.reload()).status();
    assert.equal(status.missingEntry, 503);
    await page.getByText('山雾未散，连网后再开此卷。').waitFor();
    await context.close();
    console.log(device, status);
  }
  assert.deepEqual(report.pageErrors, []);
  report.complete = true;
} finally {
  await browser?.close();
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  await writeFile(join(dir, 'pwa-update.json'), JSON.stringify(report, null, 2) + '\n');
}
