// Reproduce two edge cases in Chromium without app hooks or an imported save:
// hand the stick back mid-drag; rotate under a held thumb into a short screen.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { preview } from 'vite';
import { grip } from './hands.mjs';

const phase = process.argv[2] ?? 'after';
assert(['round1', 'after'].includes(phase));
const require = createRequire(import.meta.url);
const player = process.env.PW_PATH || 'playwright';
const { chromium } = require(player);
const dist = resolve(process.env.V8_DIST || 'dist');
const output = await mkdtemp(join(tmpdir(), 'wendao-thumbs-' + phase + '-'));
const result = {
  phase, tree: process.env.V8_TREE || null, started: new Date().toISOString(),
  index: createHash('sha256').update(await readFile(join(dist, 'index.html'))).digest('hex'),
  node: process.version, playwright: require(player + '/package.json').version, profiles: [], errors: [],
};
console.log('Evidence:', output);
const server = await preview({
  configFile: false, publicDir: false, build: { outDir: dist },
  preview: { host: '127.0.0.1', port: 0, strictPort: true, open: false },
});
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--disable-dev-shm-usage'] });
  result.chromium = browser.version();
  for (const dream of [false, true]) {
    const mode = dream ? 'dream' : 'tower';
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
      deviceScaleFactor: 2, locale: 'zh-CN', serviceWorkers: 'block',
    });
    page.on('pageerror', e => result.errors.push(e.message));
    page.on('console', msg => { if (msg.type() === 'error') result.errors.push(msg.text()); });
    await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    page.setDefaultTimeout(6000);
    const tap = selector => page.locator(selector).first().tap();
    const wait = selector => page.locator(selector).waitFor();
    await page.goto(origin);
    await tap('button.peak-combat');
    await wait('[data-guide=tower-enter]');
    if (dream) {
      await tap('[data-route=dream]');
      await tap('[data-tower=dream-enter]');
      await tap('[data-dream-boon]');
      await tap('[data-ink=mode]');
    } else await tap('[data-guide=tower-enter]');
    await wait('[data-ink=mode][aria-pressed=true]');
    const hand = await grip(page);
    try {
      await hand.press();
      await hand.steer();
      await wait('[data-ink=mode][aria-pressed=false]');
      const b = await page.locator('[data-ink=mode]').boundingBox();
      await hand.strike({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
      await wait('[data-ink=mode][aria-pressed=true]');
      await hand.tremor();
      await hand.steer();  // still the old primary contact, now beyond the dead zone
      await hand.release();
      await page.waitForTimeout(100);  // allow a full HUD update, even in the slower arena
      await wait('[data-ink=stick][data-active=false][data-moving=false]');
      assert.equal(await page.locator('[data-ink=mode]').getAttribute('aria-pressed'), 'true');
      await hand.press();
      await hand.steer();
      await wait('[data-ink=stick][data-moving=true]');
      await wait('[data-ink=mode][aria-pressed=false]');
      const active = mode + '-390.jpg';
      const ring = await page.locator('.ink-plate').evaluate(el => ({
        bearing: getComputedStyle(el.querySelector('.ink-bearing')).opacity,
        thumb: getComputedStyle(el.querySelector('.ink-thumb')).transform,
      }));
      assert(ring.bearing === '1' && ring.thumb !== 'none');
      await page.screenshot({ path: join(output, active), type: 'jpeg', quality: 93, scale: 'css' });
      const viewport = dream ? { width: 320, height: 568 } : { width: 568, height: 320 };
      await page.setViewportSize(viewport);
      await wait('[data-ink=stick][data-active=false][data-moving=false]');
      await hand.cancel();
      const layout = await page.locator('.ink-pad').evaluate(measure);
      const file = mode + '-' + viewport.width + '.jpg';
      await page.screenshot({ path: join(output, file), type: 'jpeg', quality: 93, scale: 'css' });
      const record = { mode, active, ring, file, ...viewport, handedBack: true, resetOnResize: true, ...layout };
      console.log(record);
      result.profiles.push(record);
      assert(layout.allHit && layout.minTarget >= 44 && layout.quiet && layout.reset);
      // The first pass is diagnostic; the final pass must fix both collisions.
      if (phase === 'after') assert(layout.gap >= 3 && layout.clearance >= 1);
    } finally {
      await hand.detach();
      await page.close();
    }
  }
  assert.deepEqual(result.errors, []);
} finally {
  await browser?.close();
  await server.close();
  result.finished = new Date().toISOString();
  await writeFile(join(output, 'thumbs.json'), JSON.stringify(result, null, 2) + '\n');
}

// Signed shortest distance of two circular or rectangular hit areas; also
// check that the corners of the label stay inside each circular button.
function measure(pad) {
  const controls = [...pad.querySelectorAll('button')].map(el => {
    const { x, y, width, height } = el.getBoundingClientRect();
    const cx = x + width / 2, cy = y + height / 2;
    const label = el.querySelector('strong')?.getBoundingClientRect();
    const r = el.matches('.ink-skill') ? width / 2 : 0;
    return {
      name: el.dataset.ink, cx, cy, r, width, height, hit: el.contains(document.elementFromPoint(cx, cy)),
      clearance: r && label ? r - Math.hypot(label.width / 2, Math.max(label.bottom - cy, cy - label.top)) : Infinity,
    };
  });
  let gap = Infinity, pair;
  for (const [i, a] of controls.entries()) for (const b of controls.slice(i + 1)) {
    const dx = Math.abs(a.cx - b.cx) - (a.r ? 0 : a.width / 2) - (b.r ? 0 : b.width / 2);
    const dy = Math.abs(a.cy - b.cy) - (a.r ? 0 : a.height / 2) - (b.r ? 0 : b.height / 2);
    const d = Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(0, Math.max(dx, dy)) - a.r - b.r;
    if (d < gap) { gap = d; pair = [a.name, b.name]; }
  }
  const tight = controls.sort((a, b) => a.clearance - b.clearance)[0];
  return {
    allHit: controls.every(c => c.hit), minTarget: Math.min(...controls.map(c => Math.min(c.width, c.height))),
    quiet: getComputedStyle(pad.querySelector('.ink-plate')).transitionDuration === '0s',
    reset: !pad.querySelector('[data-ink=stick]').style.cssText, gap: +gap.toFixed(2), pair,
    clearance: +tight.clearance.toFixed(2), label: tight.name,
  };
}
