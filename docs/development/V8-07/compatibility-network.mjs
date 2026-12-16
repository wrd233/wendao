/** Intentionally unavailable local lazy chunks. No traffic is sent to a remote service.
 * PW_PATH=... CHROME=... V8_BASE=... node docs/development/V8-07/compatibility-network.mjs DIST_DIR
 * Use only with a local test build and synthetic baseline evidence (see QA.md).
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { preview } from 'vite';

const require = createRequire(import.meta.url);
const raw = path => readFileSync(join(process.env.V8_BASE, path), 'utf8');
const source = JSON.parse(raw('report.json'));
assert(source.passed && source.phase === 'base');
const dist = resolve(process.argv[2]);
const shots = process.env.V807_FAULT_SHOTS;
if (shots) mkdirSync(shots);
process.env.V8_DIST = dist;
const { manifest, sha } = await import('./driver.mjs');
const buildId = sha(await manifest());
const key = 'wendao_changsheng_save_v1';
const server = await preview({ configFile: false, publicDir: false, build: { outDir: dist }, logLevel: 'silent',
  preview: { host: '127.0.0.1', port: 0, strictPort: true, open: false } });
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
const cases = [];
let browser;
try {
  browser = await require(process.env.PW_PATH || 'playwright').chromium.launch({
    executablePath: process.env.CHROME || undefined, headless: true, args: ['--mute-audio'],
  });
  for (const mobile of [false, true]) for (const chunk of ['ExplorationSign', 'InkScrolls', 'pool', 'Encounter']) {
    const size = mobile ? 'phone' : 'desktop';
    const input = raw(size + '-v21.json');
    const digest = createHash('sha256').update(input).digest('hex');
    assert.equal(digest, source.runs.find(r => r.name === size + '-classic').savedV21);
    const data = JSON.parse(input);
    data.lastSavedAt = Date.now();
    const context = await browser.newContext({ hasTouch: mobile, isMobile: mobile, deviceScaleFactor: mobile ? 2 : 1,
      viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: key, value: JSON.stringify(data) }] }] } });
    try {
      const missing = new Set(), errors = [];
      await context.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin !== origin) return route.abort();
        if (url.pathname.startsWith('/assets/' + chunk + '-') && url.pathname.endsWith('.js')) {
          missing.add(url.pathname);
          return route.fulfill({ status: 503, contentType: 'text/plain', body: 'Synthetic unavailable chunk' });
        }
        return route.continue();
      });
      const page = await context.newPage();
      page.setDefaultTimeout(4000);
      page.on('pageerror', e => errors.push(e.message.replaceAll(origin, '<local>')));
      const enter = path => mobile ? page.locator(path).tap() : page.locator(path).click();
      await page.goto(origin);
      const drama = chunk === 'pool' || chunk === 'Encounter';
      await enter('[data-hub-entry=dock-combat]');
      if (chunk !== 'ExplorationSign') await enter('[data-route=explore]');
      if (drama) await enter('[data-encounter=core]');
      await page.waitForTimeout(950);
      assert(missing.size > 0, 'The intended local fault was not exercised');
      const empty = !(await page.locator('#root').innerText()).trim();
      const ward = page.locator('[data-route=suppress]');
      const reachable = await ward.isVisible();
      const hint = reachable && chunk !== 'ExplorationSign' ?
        (await page.locator(drama ? '.xe-coda [role=status]' : '.tj-gate').innerText()).split('\n') : [];
      if (shots) await page.screenshot({ path: join(shots, size + '-' + chunk + '.jpg'),
        type: 'jpeg', quality: 90, scale: 'css' });
      let canGuard = false;
      let opened = false;
      if (reachable) {
        if (chunk === 'ExplorationSign') {
          await enter('[data-route=explore]');
          await page.locator('[data-journey=explore]').waitFor();
          opened = true;
        } else if (drama) {
          assert.equal(await page.locator('dialog[open]').count(), 0);
          await enter('[data-scroll-tab="15"]');
          await page.locator('[data-realm=tomb]').waitFor();
        } else {
          await enter('.tj-gate button');
          await page.locator('[data-route=climb][aria-current=page]').waitFor();
        }
        await enter('[data-route=suppress]');
        await page.locator('[data-journey=suppress]').waitFor();
        await enter('[data-route=climb]');
        canGuard = await page.locator('[data-route=climb][aria-current=page]').isVisible();
      }
      const saved = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
      assert.deepEqual(saved.towerInk.discoveries, data.towerInk.discoveries);
      assert.deepEqual(saved.towerInk.scrolls, data.towerInk.scrolls);
      cases.push({ size, chunk, missing: [...missing], errors, empty, reachable, canGuard, opened, hint });
    } finally { await context.close(); }
  }
  assert.equal(sha(await manifest()), buildId);
  console.log(JSON.stringify({ chromium: browser.version(), buildId, cases }, null, 2));
  assert(cases.every(c => !c.errors.length && !c.empty && c.reachable && c.canGuard &&
    (c.chunk === 'ExplorationSign' ? c.opened : c.hint.some(line => line.trim().length > 0))),
    'An unavailable optional chapter blocked a different tower route.');
} finally {
  await browser?.close();
  await server.close();
}
