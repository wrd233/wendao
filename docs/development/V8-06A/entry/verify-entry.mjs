// Production-only checks. Independent Chromium contexts; no real profile,
// wall-clock manipulation, external requests, game imports or private stores.
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { preview } from 'vite';

const { chromium } = createRequire(import.meta.url)(process.env.PW_PATH || 'playwright');
const output = await mkdtemp(join(process.env.V8_TMP || tmpdir(), 'v806a-entry-'));
console.log('Evidence:', output);
const key = 'wendao_changsheng_save_v1';
const stage = '[data-avg=stage]';
const sheet = 'dialog[open][data-sheet="shell:save"]';
const report = { cases: [] };
const server = await preview({
  configFile: false, publicDir: false, build: { outDir: resolve(process.env.V8_DIST || 'dist') },
  preview: { open: false, port: 0, host: '127.0.0.1' },
});
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
let browser;

async function run([name, width, height, phone], id, opts, body) {
  const ctx = await browser.newContext({
    viewport: { width, height }, hasTouch: phone, isMobile: phone, deviceScaleFactor: phone ? 2 : 1,
    locale: 'zh-CN', serviceWorkers: 'block', reducedMotion: opts.reduced ? 'reduce' : 'no-preference',
    storageState: opts.saved ? { cookies: [], origins: [{ origin, localStorage: [{
      name: key, value: JSON.stringify({ ...opts.saved, lastSavedAt: Date.now() }),
    }] }] } : undefined,
  });
  const row = { name, id, errors: [], requests: [], held: 0, ops: [] };
  report.cases.push(row);
  const pg = await ctx.newPage();
  const shot = label => pg.screenshot({
    path: join(output, [name, id, label].join('-') + '.jpg'), type: 'jpeg', quality: 91, scale: 'css',
  });
  pg.on('pageerror', e => row.errors.push(e.message));
  pg.on('response', response => {
    const path = new URL(response.url()).pathname;
    if (response.status() >= 400 && !(opts.fail && response.status() === 503 && isOpening(path))) {
      row.errors.push(response.status() + ' ' + path);
    }
  });
  pg.setDefaultTimeout(8000);
  let lift;
  const gate = new Promise(resolve => { lift = resolve; });
  const isOpening = path => /\/OpeningPrologue-[^/]+\.js$/.test(path);
  const reached = (opts.deferred || opts.fail)
    ? pg.waitForRequest(req => isOpening(new URL(req.url()).pathname)) : undefined;
  await pg.route('**/*', async route => {
    const u = new URL(route.request().url());
    if (u.origin !== origin) return route.abort();
    row.requests.push(u.pathname);
    if (isOpening(u.pathname)) {
      if (opts.deferred) { row.held++; await gate; }
      if (opts.fail) { row.held++; return route.fulfill({ status: 503, contentType: 'text/javascript', body: '' }); }
    }
    return route.continue();
  });
  const use = async sel => {
    const el = pg.locator(sel);
    if (phone) await el.tap(); else await el.click();
    row.ops.push(sel);
  };
  const read = () => pg.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  const visible = sel => pg.locator(sel).waitFor({ state: 'visible' });
  const absent = sel => pg.locator(sel).waitFor({ state: 'hidden' });
  const focus = sel => pg.waitForFunction(s => document.activeElement === document.querySelector(s), sel);
  try {
    await pg.goto(origin + '/?prologue=1', { waitUntil: 'domcontentloaded' });
    await visible('.cloud-seat');
    await reached;
    await body({ pg, shot, use, row, read, visible, absent, focus, lift });
    if (opts.deferred || opts.fail) assert.ok(row.held > 0);
    assert.deepEqual(row.errors, []);
    row.ok = true;
    console.log(name, id, 'ok');
    return await read();
  } catch (e) {
    row.error = e.message;
    await shot('error').catch(() => {});
    throw e;
  } finally {
    lift();
    await ctx.close();
  }
}

async function toChoices({ pg, use, visible }) {
  await visible(stage);
  await use('[data-avg=auto]');
  for (let i = 0; i < 8; i++) {
    await visible(stage + '[data-index="' + i + '"]');
    if (await pg.locator(stage).getAttribute('data-phase') === 'typing') await pg.keyboard.press('Enter');
    if (i < 7) await pg.keyboard.press('Space');
  }
  await visible('[data-avg=choices]');
}

async function checkDevice(profile) {
  const first = await run(profile, 'delayed', { deferred: true }, async ({ pg, use, visible, lift, read }) => {
    await use('[data-story=book]');
    await visible('[data-book=opening]');
    lift();
    await pg.waitForLoadState('networkidle');
    assert.equal(await pg.locator(stage).count(), 0);
    await use('dialog[open] .ink-close');
    await pg.waitForTimeout(500);
    assert.equal(await pg.locator(stage).count(), 0);
    assert.equal((await read()).lives?.prologue, undefined);
  });
  await run(profile, 'unavailable', { fail: true }, async ({ pg, read, use }) => {
    await pg.waitForLoadState('networkidle');
    assert.equal(await pg.locator(stage).count(), 0);
    await use('.cloud-seat');
    await pg.reload({ waitUntil: 'networkidle' });
    assert.ok((await read()).mainQuest.meditate);
    assert.equal((await read()).lives?.prologue, undefined);
  });

  for (const schemaVersion of [20, 21]) {
    // New-looking but already persisted: the URL must not revive an old opening.
    const saved = { ...first, lives: undefined, qi: 20, schemaVersion };
    await run(profile, 'old-' + schemaVersion, { saved, reduced: true }, async c => {
      const { pg, row, read, use, shot, visible, absent, focus } = c;
      await pg.waitForLoadState('networkidle');
      const parsed = await read();
      assert.equal(parsed.schemaVersion, 21);
      assert.equal(parsed.realmIndex, 0);
      assert.equal(await pg.locator(stage + ',' + sheet).count(), 0);
      row.cold = await pg.evaluate(() => {
        const entries = performance.getEntriesByType('resource');
        return {
          requests: entries.length,
          jsCssBytes: entries.filter(e => /\.(js|css)$/.test(e.name))
            .reduce((n, e) => n + e.encodedBodySize, 0),
        };
      });
      assert.deepEqual(row.requests.filter(path => /[Pp]rologue|InkAvg|\/portraits\/|ChronicleBook|TiandaoTheatre/.test(path)), []);
      if (schemaVersion !== 21) return;
      await use('[data-story=book]');
      await visible('[data-book=opening]');
      await shot('unwritten');
      assert.equal(await pg.locator('[data-book=motive]').count(), 0);
      await use('[data-book=opening]');
      await toChoices(c);
      assert.equal(await pg.locator('[data-prologue]').count(), 1);
      await use('[data-prologue=return]');
      await absent(stage);
      await focus('[data-book=opening]');
      assert.equal((await read()).lives?.prologue, undefined);
    });
  }

  await run(profile, 'stale', { reduced: true }, async c => {
    await toChoices(c);
    const { pg, use, visible, absent } = c;
    // An independent writer has changed the fake slot since this reader arrived.
    const other = await pg.evaluate(k => {
      const data = JSON.parse(localStorage.getItem(k));
      data.soundEnabled = !data.soundEnabled;
      const value = JSON.stringify(data);
      localStorage.setItem(k, value);
      return value;
    }, key);
    await use('[data-prologue=sword]');
    await visible(sheet);
    await absent(stage);
    assert.match(await pg.locator(sheet).innerText(), /另一页已更新/);
    assert.equal(await pg.evaluate(k => localStorage.getItem(k), key), other);
  });

  await run(profile, 'live', {}, async c => {
    const { pg, read, shot, use, visible, absent, row, focus } = c;
    await toChoices(c);
    await pg.waitForTimeout(780);
    await shot('choices');
    const heading = pg.locator('.ink-avg-paths h3');
    assert.equal(await heading.innerText(), '初世起心');
    assert.ok(await heading.evaluate(el => el.offsetHeight <= Math.ceil(parseFloat(getComputedStyle(el).lineHeight))));
    await use('[data-prologue=alchemy]');
    await absent(stage);
    await focus('.cloud-seat');
    assert.equal((await read()).lives.prologue, 'alchemy');
    await pg.reload({ waitUntil: 'networkidle' });
    await use('[data-story=book]');
    await visible('[data-book=motive]');
    await pg.waitForTimeout(540);
    await shot('note');
    assert.match(await pg.locator('[data-book=motive]').innerText(), /炉中丹/);
    await use('[data-book=opening]');
    await toChoices(c);
    assert.equal(await pg.locator('[data-prologue]').count(), 1);
    await use('[data-prologue=return]');
    await absent(stage);
    await focus('[data-book=opening]');
    assert.equal((await read()).lives.prologue, 'alchemy');
    await use('[data-book=seal]');
    await visible('.cs-print img');
    row.seal = await pg.locator('.cs-print img').evaluate(async img => {
      await img.decode();
      return [img.naturalWidth, img.naturalHeight];
    });
    assert.equal(row.seal[0], 1080);
    await pg.waitForTimeout(540);
    await shot('seal');
  });

  await run(profile, 'large', { reduced: true }, async c => {
    const { pg, shot, use, read, row, visible, focus, absent } = c;
    await visible(stage);
    await pg.addStyleTag({ content: 'html{font-size:200%!important}' });
    await pg.waitForLoadState('networkidle');
    row.font = await pg.evaluate(() => getComputedStyle(document.documentElement).fontSize);
    assert.equal(row.font, '32px');
    await shot('first');
    row.tools = await pg.locator('.ink-avg-head nav button').evaluateAll(buttons => buttons.map(el => {
      const { x, y, width, height } = el.getBoundingClientRect();
      const hit = el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
      return { key: el.dataset.avg, x, y, width, height, hit };
    }));
    await toChoices(c);
    await shot('choices');
    await use('[data-prologue=travel]');
    await absent(stage);
    await focus('.cloud-seat');
    assert.equal((await read()).lives.prologue, 'travel');
    await use('[data-story=book]');
    await visible('[data-book=motive]');
    await shot('note');
    await use('[data-book=opening]');
    await visible(stage);
    await pg.keyboard.press('Escape');
    await absent(stage);
    await focus('[data-book=opening]');
    assert.equal((await read()).lives.prologue, 'travel');
    assert.equal(row.tools.length, 4);
    assert.ok(row.tools.every(x => x.hit && x.x >= 0 && x.x + x.width <= profile[1] + 1 && x.width >= 44 && x.height >= 44),
      'Top rail must remain on screen at 200%');
  });
}

try {
  browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--mute-audio'] });
  report.browser = browser.version();
  for (const profile of [['desktop', 1280, 800, false], ['phone', 390, 844, true]]) await checkDevice(profile);
  assert.equal(report.cases.filter(row => row.ok).length, 14);
} finally {
  await writeFile(join(output, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  await browser?.close();
  await server.close();
}
