// Exercise actual production navigation in fresh browser contexts. No imported
// game state, fabricated wall clock, real player profile or source dev server.
import assert from 'node:assert/strict';
import { mkdtemp, readdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { preview } from 'vite';

const { chromium } = createRequire(import.meta.url)(process.env.PW_PATH || 'playwright');
const dist = resolve(process.env.V8_DIST || 'dist');
const art = (await readdir(dist, { recursive: true })).filter(path => path.endsWith('.webp'));
const out = await mkdtemp(join(tmpdir(), 'wendao-startup-'));
console.log('Evidence:', out);
const server = await preview({ configFile: false, publicDir: false, build: { outDir: dist },
  preview: { host: '127.0.0.1', port: 0, open: false } });
const url = 'http://127.0.0.1:' + server.httpServer.address().port;
const report = { profiles: [] };
const summit = '.hub-mountain button.cloud-seat';
const saveKey = 'wendao_changsheng_save_v1';

async function inspect(browser, width, height, phone) {
  const profile = phone ? 'phone' : 'desktop';
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: phone,
    reducedMotion: phone ? 'reduce' : 'no-preference', locale: 'zh-CN', serviceWorkers: 'block' });
  const errors = [];
  ctx.on('page', page => {
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', item => { if (item.type() === 'error') errors.push(item.text()); });
    page.on('response', res => { if (res.status() >= 400) errors.push(res.url()); });
  });
  await ctx.addInitScript(key => {
    const io = window.saveIO = { reads: 0, writes: 0, firstMeditation: null };
    for (const method of ['getItem', 'setItem', 'removeItem', 'clear']) {
      const original = Storage.prototype[method];
      Storage.prototype[method] = function (...args) {
        const value = original.apply(this, args);
        if (this === localStorage && (args[0] === key || method === 'clear')) {
          if (method !== 'getItem') io.writes++;
          else if (++io.reads === 1) io.firstMeditation = Boolean(JSON.parse(value)?.mainQuest?.meditate);
        }
        return value;
      };
    }
  }, saveKey);
  try {
    const writer = await ctx.newPage();
    // Hold the network instead of sleeping. The HTML itself must already be usable
    // as the dark loading surface, without React or a downloaded stylesheet.
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    await writer.route(/\.(?:css|js)$/, async route => { await gate; await route.continue(); });
    let showArt;
    const backdrops = new Promise(resolve => { showArt = resolve; });
    await writer.route('**/art/summit/*.webp', async route => { await backdrops; await route.continue(); });
    await writer.goto(url, { waitUntil: 'commit' });
    const boot = writer.locator('#ink-boot');
    await boot.waitFor({ state: 'visible' });
    assert.equal(await writer.locator('#root').evaluate(node => node.childElementCount), 0);
    const shell = await boot.evaluate(node => ({
      background: getComputedStyle(document.documentElement).backgroundColor,
      opacity: getComputedStyle(node).opacity,
      motion: getComputedStyle(node.querySelector('circle')).animationName,
    }));
    assert.equal(shell.background, 'rgb(14, 16, 20)');
    assert.equal(shell.opacity, '1');
    assert.equal(shell.motion === 'none', phone);
    await writer.screenshot({ path: join(out, profile + '-first-ink.png') });
    release();
    await writer.locator(summit).waitFor();
    await boot.waitFor({ state: 'hidden' });
    for (const layer of ['.mountain-air', '.summit-stone', '.summit-robe']) {
      const wash = await writer.locator(layer).evaluate(node => getComputedStyle(node).backgroundImage);
      assert.match(wash, /data:image\/webp/, layer);
    }
    await writer.screenshot({ path: join(out, profile + '-waiting-for-art.png') });
    showArt();
    await writer.waitForFunction(() => document.querySelector('.summit-sky')?.naturalWidth);
    assert.equal(await writer.evaluate(() => !!navigator.locks), true, 'Web Locks unavailable');
    const sky = await writer.locator('.summit-sky').evaluate(img => new URL(img.currentSrc).pathname);
    assert.equal(sky, '/art/summit/' + (phone ? 'pine-portrait' : 'pine') + '.webp');
    await writer.locator(summit).click();
    const second = await ctx.newPage();
    await second.goto(url);
    await second.getByRole('heading', { name: '另一页正在修行' }).waitFor();
    assert.equal(await second.locator(summit).count(), 0);
    const blocked = await second.evaluate(() => window.saveIO);
    assert.deepEqual(blocked, { reads: 0, writes: 0, firstMeditation: null });
    const sandbox = await ctx.newPage();
    await sandbox.goto(url + '/?sandbox=sect-rts');
    await sandbox.locator('.rts-sandbox').waitFor();
    assert.equal(await sandbox.evaluate(() => window.saveIO.writes), 0);
    await sandbox.close();
    await writer.goto('about:blank');
    await second.waitForFunction(() => navigator.locks.query().then(list => list.held.length === 0));
    assert.deepEqual(await second.evaluate(() => window.saveIO), blocked);
    await second.getByRole('button', { name: '读取最新存档' }).click();
    await second.locator(summit).waitFor();
    const resumed = await second.evaluate(() => window.saveIO);
    assert.equal(resumed.firstMeditation, true, 'second tab did not read the first tab’s final action');
    await second.reload();
    await second.locator(summit).waitFor();
    assert.equal(await second.evaluate(() => window.saveIO.firstMeditation), true);
    if (!phone) {
      // Decode checks are deliberately outside the cold timing contexts.
      assert(art.length > 10);
      report.decoded = await second.evaluate(async files => {
        for (const path of files) {
          const img = new Image();
          img.src = '/' + path;
          await img.decode();
          if (!img.naturalWidth || !img.naturalHeight) throw new Error(path);
        }
        return files.length;
      }, art);
    }
    assert.deepEqual(errors, []);
    report.profiles.push({ profile, shell, sky, blocked, resumed, sandbox: true, reload: true, errors });
  } finally { await ctx.close(); }
}

async function interruptedDownload(browser) {
  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  try {
    const page = await ctx.newPage();
    const chunk = /\/assets\/mount-[^/]+\.js$/;
    let failed = 0;
    await page.route(chunk, route => {
      failed++;
      return route.fulfill({ status: 503, contentType: 'text/javascript', body: '' });
    });
    await page.goto(url);
    await page.getByRole('heading', { name: '山门未开' }).waitFor();
    assert(failed > 0);
    assert.equal(await page.evaluate(key => localStorage.getItem(key), saveKey), null);
    await page.unroute(chunk);
    await page.getByRole('button', { name: '重新入山' }).click();
    await page.locator(summit).waitFor();
    report.interrupted = { injectedStatus: 503, failed, recovered: true };
  } finally { await ctx.close(); }
}

let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--disable-dev-shm-usage'] });
  report.chromium = browser.version();
  await inspect(browser, 1280, 800, false);
  await inspect(browser, 390, 844, true);
  await interruptedDownload(browser);
  console.log(JSON.stringify(report));
} finally {
  await browser?.close();
  server.httpServer.close();
  await writeFile(join(out, 'startup.json'), JSON.stringify(report, null, 2) + '\n');
}
