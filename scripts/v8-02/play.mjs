// Run against an immutable production dist. No development server, real profile,
// app internals, accelerated clock or page-state injection. Old-shape and
// storage-fault probes run in separate profiles, after real fresh gameplay.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { preview } from 'vite';
import { before, journey } from './journey.mjs';
import { visibility } from './visibility.mjs';

const phase = process.argv[2] ?? 'after';
assert(['before', 'round1', 'after'].includes(phase), 'Usage: play.mjs before|round1|after');
const require = createRequire(import.meta.url);
const player = process.env.PW_PATH || 'playwright';
const { chromium } = require(player);
const dist = resolve(process.env.V8_DIST || 'dist');
const output = await mkdtemp(join(tmpdir(), 'wendao-flow-' + phase + '-'));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const report = {
  phase, tree: process.env.V8_TREE || null, started: new Date().toISOString(),
  index: digest(await readFile(join(dist, 'index.html'))),
  node: process.version, playwright: require(player + '/package.json').version,
  errors: [], warnings: [], profiles: [],
};
const save = () => writeFile(join(output, phase + '.json'), JSON.stringify(report, null, 2) + '\n');
console.log('Evidence:', output);
const server = await preview({
  configFile: false, publicDir: false, build: { outDir: dist },
  preview: { host: '127.0.0.1', port: 0, open: false, strictPort: true },
});
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
const key = 'wendao_changsheng_save_v1';
console.log('Preview:', origin);
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROME || undefined, args: ['--disable-dev-shm-usage'],
  });
  report.chromium = browser.version();
  for (const [label, width, height, touch] of [['phone', 390, 844, true], ['desktop', 1280, 800, false]]) {
    const record = { label, width, height, touch, actions: [], screens: [], saves: [], checks: [] };
    const now = () => Date.now() - Date.parse(report.started);
    report.profiles.push(record);
    let context, p;
    async function fresh(reduced = false) {
      await context?.close();
      context = await browser.newContext({
        viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1,
        locale: 'zh-CN', reducedMotion: reduced ? 'reduce' : 'no-preference', serviceWorkers: 'block',
      });
      assert.deepEqual((await context.storageState()).origins, []);
      await context.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin === origin) return route.continue();
        report.errors.push({ label, unexpectedOrigin: url.origin });
        return route.abort();
      });
      p = await context.newPage();
      p.setDefaultTimeout(7000);
      p.on('pageerror', err => report.errors.push({ label, page: err.message }));
      p.on('console', msg => {
        if (msg.type() === 'error') report.errors.push({ label, console: msg.text() });
        if (msg.type() === 'warning') report.warnings.push({ label, warning: msg.text() });
      });
      p.on('response', r => {
        if (r.status() >= 400) report.errors.push({ label, http: r.status(), path: new URL(r.url()).pathname });
      });
      await p.goto(origin, { waitUntil: 'domcontentloaded' });
      await p.locator('.hub-mountain').waitFor();
      await p.evaluate(() => document.fonts.ready);
      action('新档', { reduced });
    }
    const read = () => p.evaluate(id => JSON.parse(localStorage.getItem(id)), key);
    const inspect = async reason => {
      const state = await read();
      const { bestTowerWave: best, towerPeakWave: peak, towerRewardWave: reward, towerInk, schemaVersion,
        spiritStones: stones, pills, herbs, mainQuest, daoEssence, realmIndex, towerManualFirstClears } = state;
      const { form, stance, auto, conquered, bouts, seen, requested } = towerInk;
      record.saves.push({ ms: now(), reason, schemaVersion, best, peak, reward, stones, herbs, daoEssence, pills,
        realmIndex, mainQuest, form, stance, auto, conquered, bouts, seen, requested, towerManualFirstClears });
      return state;
    };
    const action = (name, evidence = {}) => record.actions.push({ atMs: now(), name, ...evidence });
    const check = (condition, why) => { assert(condition, why); record.checks.push(why); };
    async function use(target) {
      const button = typeof target === 'string' ? p.locator(target) : target;
      const name = await button.evaluate(el => el.getAttribute('aria-label') || el.innerText.replace(/\s+/g, ' ').slice(0, 48));
      if (touch) await button.tap(); else await button.click();
      action(name, { device: touch ? 'touch' : 'mouse' });
    }
    async function snap(scene, delay = 0) {
      if (delay) await p.waitForTimeout(delay);
      const file = [phase, label, scene].join('-') + '.jpg';
      assert(!record.screens.some(s => s.file === file), 'Duplicate photo: ' + file);
      const screen = await p.evaluate(measure);
      const bytes = await p.screenshot({ type: 'jpeg', quality: 93, scale: 'css', path: join(output, file) });
      record.screens.push({ ms: now(), file, sha256: digest(bytes), ...screen });
      console.log(label, scene, screen.text.slice(0, 120));
      await save();
      assert.equal(screen.width, width);
      assert.equal(screen.height, height);
      assert(screen.scrollWidth <= width && screen.scrollHeight <= height, 'Page overflow: ' + file);
      if (phase === 'after') {
        assert.doesNotMatch(screen.text, /执笔|指针|回执|封存|核账|先验录像|版本号|未决工序|展开账本|收起账本/);
        for (const target of screen.controls.filter(t => t.primary)) {
          assert(target.hit, file + ': blocked ' + JSON.stringify(target));
          assert(Math.min(target.w, target.h) >= 44, file + ': small ' + JSON.stringify(target));
        }
      }
      return screen;
    }
    try {
      await fresh();
      const client = { get p() { return p; }, phase, touch, key, record, check, action, read, inspect, use, snap, fresh };
      if (phase === 'before') await before(client); else await journey(client);
      assert.deepEqual(report.errors, []);
    } catch (error) {
      if (p && !p.isClosed()) {
        console.error((await p.locator('body').innerText()).slice(0, 780));
        await p.screenshot({ path: join(output, 'failure-' + label + '.jpg'), scale: 'css' }).catch(() => {});
      }
      report.errors.push({ label, error: String(error) });
      throw error;
    } finally {
      await context?.close();
      await save();
    }
  }
  if (phase !== 'before') report.visibility = await visibility(chromium, origin, key);
  assert.deepEqual(report.warnings, []);
  report.ended = new Date().toISOString();
  console.log('Passed', report.chromium, report.profiles.map(p => ({
    label: p.label, actions: p.actions.length, checks: p.checks.length, screens: p.screens.length, reads: p.saves.length,
  })));
} finally {
  await browser?.close();
  await server.close();
  await save();
}

function measure() {
  const main = document.querySelector('dialog[open]') || document.body;
  const layer = main.querySelector('[data-outcome]');
  const visible = e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const controls = [...main.querySelectorAll('button:not([disabled]), [role=button], [data-ink=stick]')]
    .filter(visible).map(el => {
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      const hit = el.contains(document.elementFromPoint(x, y));
      const id = el.getAttribute('aria-label') || el.innerText.replace(/\s+/g, ' ').slice(0, 35);
      const important = el.matches('[data-ink],[data-route],[data-tower],[data-stance],[data-form],[data-guide=tower-enter],.ink-close,.dream-controls button');
      const primary = important && (!layer || layer.contains(el)) && !el.closest('[inert],[data-local-scroll]');
      return { id, x: Math.round(x), y: Math.round(y), w: +r.width.toFixed(2), h: +r.height.toFixed(2), hit, primary };
    });
  const { scrollWidth, scrollHeight } = document.documentElement;
  const canvas = main.querySelector('[data-ink=canvas],[data-dream-view=live] canvas')?.getBoundingClientRect();
  return {
    width: innerWidth, height: innerHeight, scrollWidth, scrollHeight, controls,
    canvas: canvas && [canvas.x, canvas.y, canvas.width, canvas.height].map(Math.round),
    text: main.innerText.replace(/\s+/g, ' '),
    duel: { ...main.querySelector('[data-ink-duel]')?.dataset },
    focus: document.activeElement?.getAttribute('data-guide') || document.activeElement?.tagName,
  };
}
