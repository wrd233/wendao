// One full reading of 松炉假方 per viewport, using only production UI.
// The two close-ups come directly from Chromium, not a CSS override or a montage.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { preview } from 'vite';
import { bk, book, enter, pathOf, volume } from '../../V8-05A/support/paths.mjs';
import { SAVE } from '../../V8-04/support/seed.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PW_PATH || 'playwright');
const arc = JSON.parse(await readFile('src/data/tiandaoArcs/pine-furnace.json', 'utf8'));
const choices = ['paper', 'fold', 'open', 'public', 'two'];
const out = await mkdtemp(join(process.env.V8_TMP || tmpdir(), 'pine-'));
console.log('Screens:', out);
const server = await preview({ configFile: false, publicDir: false,
  build: { outDir: resolve(process.env.V8_DIST || 'dist') },
  preview: { host: '127.0.0.1', port: 0, open: false, strictPort: true } });
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;

async function readVolume(browser, touch) {
  const tag = touch ? 'phone' : 'desktop';
  const ctx = await browser.newContext({
    viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch,
    locale: 'zh-CN', serviceWorkers: 'block',
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  await ctx.route('**/*', r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort());
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (['error', 'warning'].includes(m.type())) errors.push(m.text()); });
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ':' + r.url()); });
  const by = s => page.locator(s);
  const ready = s => by(s).waitFor({ state: 'visible' });
  const use = async s => { if (touch) await by(s).tap(); else await by(s).click(); };
  const path = async () => pathOf(await page.evaluate(k => JSON.parse(localStorage.getItem(k)), SAVE), arc.id);
  await page.goto(origin + '/?skipPrologue=1');
  await enter({ ready, use });
  await use(bk('builtin') + '[data-volume="pine-furnace"]');
  await use(bk('confirm'));
  await use(volume(arc.id, 'ready') + ' ' + bk('read'));
  let lines = 0;
  for (const [j, scene] of arc.scenes.entries()) {
    for (const [i, beat] of scene.beats.entries()) {
      // Wait for actual glyph timing. No skip, clock overrides or animation suppression.
      const stage = by('[data-avg=stage][data-index="' + i + '"][data-ready=true]');
      await stage.waitFor({ state: 'visible' });
      assert.equal(await stage.locator('h2').innerText(), scene.title);
      assert.equal(await stage.locator('[data-avg=line]').textContent(), beat.text);
      if (beat.speaker) assert.equal(await stage.locator('[data-avg=speaker]').textContent(), beat.speaker);
      const lit = await stage.locator('[data-active=true][data-portrait][data-visible=true]')
        .evaluateAll(list => list.map(el => el.dataset.portrait));
      assert.deepEqual(lit, beat.portrait ? [beat.portrait] : []);
      assert(await stage.locator('[data-avg=advance]').evaluate(el =>
        el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1 &&
        document.documentElement.scrollWidth <= innerWidth + 1 && document.documentElement.scrollHeight <= innerHeight + 1
      ), tag + ':' + scene.id + ':' + i);
      ++lines;
      if (touch ? scene.id === 'seal' && i === 5 : scene.id === 'one' && i === 6) {
        const listener = stage.locator('[data-portrait="lu-qinghe"][data-visible=true][data-active=false]');
        const opacity = await listener.evaluate(el => getComputedStyle(el).opacity);
        console.log(tag, scene.title, i + 1, beat.text, 'listener opacity:', opacity);
        await page.screenshot({ path: join(out, tag + '.jpg'), type: 'jpeg', quality: 91, scale: 'css',
          clip: touch ? { x: 0, y: 180, width: 390, height: 316 } : { x: 220, y: 96, width: 840, height: 340 } });
      }
      if (i < scene.beats.length - 1) await use('[data-avg=advance]');
    }
    await ready('[data-avg=choices]');
    assert.deepEqual(await path(), choices.slice(0, j));
    await use('[data-choice="' + choices[j] + '"]');
    await ready(bk('result'));
    assert.deepEqual(await path(), choices.slice(0, j + 1));
    if (j < arc.scenes.length - 1) await use(bk('next'));
  }
  await page.reload();
  await ready(book);
  assert.deepEqual(await path(), choices);
  assert.equal(lines, 38);
  assert.deepEqual(errors, []);
  console.log(tag, lines, 'lines; reloaded:', choices.join(' → '));
  await ctx.close();
}

let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME || undefined,
    headless: true, args: ['--mute-audio', '--disable-background-networking'] });
  console.log('Chromium', browser.version());
  await Promise.all([readVolume(browser, true), readVolume(browser, false)]);
} finally {
  await browser?.close();
  await server.close();
}
