// Separate fault injection. Never mix expected 503s into the ordinary runs.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { preview } from 'vite';
import { SAVE } from '../V8-04/support/seed.mjs';
import { manifest, sha } from './driver.mjs';

const base = process.env.V8_BASE;
const bytes = await readFile(join(base, 'phone-v21.json'));
const baseline = JSON.parse(await readFile(join(base, 'report.json')));
assert(baseline.passed && baseline.runs.find(r => r.name === 'phone-classic').savedV21 === sha(bytes));
const seed = { ...JSON.parse(bytes), lastSavedAt: Date.now() };
const dist = resolve(process.env.V8_DIST || 'dist');
const phase = process.argv[2];
assert(['round1', 'final'].includes(phase));
const report = { phase, build: sha(await manifest()), images: [], forced: 0, pageErrors: [] };
const server = await preview({ configFile: false, publicDir: false, build: {outDir: dist},
  preview: { host: '127.0.0.1', port: 0, open: false, strictPort: true } });
let browser;
try {
  const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
  const require = createRequire(import.meta.url);
  browser = await require(process.env.PW_PATH || 'playwright').chromium.launch({
    executablePath: process.env.CHROME || undefined, headless: true, args: ['--mute-audio'],
  });
  report.chromium = browser.version();
  const ctx = await browser.newContext({ viewport: {width:390,height:844}, isMobile:true, hasTouch:true,
    deviceScaleFactor:2, serviceWorkers:'block', locale:'zh-CN', storageState: {cookies:[], origins:[
      {origin, localStorage:[{ name:SAVE, value:JSON.stringify(seed) }]},
    ]} });
  const vertical = '/art/exploration/pool-p.webp';
  let missing = true;
  await ctx.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname.startsWith('/art/exploration/')) report.images.push(url.pathname);
    if (url.pathname === vertical && missing) {
      report.forced++;
      return route.fulfill({status:503,body:''});
    }
    return route.continue();
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(6500);
  page.on('pageerror', error => report.pageErrors.push(error.message));
  await page.goto(origin);
  const tap = s => page.locator(s).tap();
  await tap('[data-hub-entry=dock-combat]');
  await tap('[data-route=explore]');
  await tap('[data-clue-sense]');
  await tap('[data-clue=pool]');
  assert.match(await page.locator('[data-clue-note]').innerText(), /月下辨药/);
  assert.equal(await page.locator('[data-clue-act]').count(), 0);
  await tap('[data-clue-back]');
  await tap('[data-scroll-tab="15"]');
  await page.locator('.xe-plate img').evaluate(img => img.decode());
  missing = false;
  await tap('[data-scroll-tab="5"]');
  const image = await page.locator('.xe-plate img').evaluate(async img => {
    await img.decode();
    return [new URL(img.currentSrc).pathname, img.naturalWidth];
  });
  assert(report.forced > 0 && image[0] === vertical && image[1] > 0);
  assert.deepEqual(await page.evaluate(k => JSON.parse(localStorage.getItem(k)).towerInk.discoveries, SAVE),
    seed.towerInk.discoveries);
  report.recovered = image;
  report.unwantedWide = report.images.filter(path => !path.endsWith('-p.webp'));
  assert.deepEqual(report.pageErrors, []);
  if (phase === 'final') assert.deepEqual(report.unwantedWide, []);
} finally {
  console.log(JSON.stringify(report, null, 2));
  await browser?.close();
  await server.close();
}
