// Run after npm run build. Playwright and the browser are supplied externally.
// All input goes to the production page. Storage is inspected only in new contexts.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, writeFile, access } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { preview } from 'vite';
import { journey, oldTower, exerciseImports } from './journey.mjs';

const phase = process.argv[2] ?? 'after';
assert(['before', 'round1', 'after'].includes(phase), 'Use before | round1 | after');
const dist = resolve(process.env.V8_DIST || 'dist');
await access(join(dist, 'index.html'));
const require = createRequire(import.meta.url);
const playwright = process.env.PW_PATH || 'playwright';
const { chromium } = require(playwright);
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const output = await mkdtemp(join(tmpdir(), 'wendao-' + phase + '-'));
const report = {
  phase, started: new Date().toISOString(), node: process.version,
  tree: process.env.V8_TREE || undefined,
  playwright: require(playwright + '/package.json').version,
  index: sha(await readFile(join(dist, 'index.html'))),
  profiles: [], errors: [], warnings: [],
};
console.log('Evidence:', output);
const server = await preview({
  configFile: false, build: { outDir: dist }, publicDir: false,
  preview: { host: '127.0.0.1', port: 0, open: false },
});
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
console.log('Local preview:', origin);
const save = async () => writeFile(join(output, phase + '.json'), JSON.stringify(report, null, 2) + '\n');
const key = 'wendao_changsheng_save_v1';
const profiles = [
  { label: 'phone', width: 390, height: 844, touch: true },
  { label: 'desktop', width: 1280, height: 800, touch: false },
];

let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROME || undefined,
    args: ['--disable-dev-shm-usage'],
  });
  report.chromium = browser.version();
  for (const profile of profiles) {
    const { label, width, height, touch } = profile;
    const record = { ...profile, actions: [], saves: [], screens: [], checks: [] };
    report.profiles.push(record);
    const errors = report.errors;
    async function makeContext(storageState) {
      const context = await browser.newContext({
        viewport: { width, height }, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1,
        locale: 'zh-CN', serviceWorkers: 'block', storageState,
      });
      context.on('page', (p) => {
        p.setDefaultTimeout(7000);
        p.on('pageerror', (e) => errors.push({ label, page: e.message }));
        p.on('console', (msg) => {
          if (msg.type() === 'error') errors.push({ label, console: msg.text() });
          if (msg.type() === 'warning') report.warnings.push({ label, warning: msg.text() });
        });
        p.on('response', (r) => { if (r.status() >= 400) errors.push({ label, http: r.status(), path: new URL(r.url()).pathname }); });
      });
      await context.route('**/*', (route) => {
        if (new URL(route.request().url()).origin === origin) return route.continue();
        errors.push({ label, unexpectedOrigin: new URL(route.request().url()).origin });
        return route.abort();
      });
      return context;
    }
    let context = await makeContext();
    assert.deepEqual((await context.storageState()).origins, []);
    let page;
    async function open({ date, reduced = false } = {}) {
      page = await context.newPage();
      if (date) await page.clock.setFixedTime(new Date(date));
      if (reduced) await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(origin, { waitUntil: 'domcontentloaded' });
      await page.locator('.hub-mountain').waitFor();
      await page.evaluate(() => document.fonts.ready);
    }
    async function freshContext(options) {
      await context.close();
      context = await makeContext();
      assert.deepEqual((await context.storageState()).origins, []);
      await open(options);
    }
    const read = () => page.evaluate((id) => JSON.parse(localStorage.getItem(id)), key);
    const state = async (reason) => {
      const data = await read();
      const { schemaVersion, realmIndex, mainQuest, towerInk, towerRewardWave, towerPeakWave,
        bestTowerWave, spiritStones, timeDew, daoEssence, herbs, pills, towerManualFirstClears } = data;
      record.saves.push({
        reason, schemaVersion, realmIndex, mainQuest, towerInk, towerRewardWave, towerPeakWave,
        bestTowerWave, spiritStones, timeDew, daoEssence, herbs, pills, towerManualFirstClears,
      });
      return data;
    };
    const now = () => Date.now() - Date.parse(report.started);
    const action = (name, extra = {}) => record.actions.push({ ms: now(), name, ...extra });
    const snap = async (scene, wait = 0) => {
      if (wait) await page.waitForTimeout(wait);
      const file = [phase, label, scene].join('-') + '.jpg';
      assert(!record.screens.some((s) => s.file === file), 'Duplicate screenshot ' + file);
      const bytes = await page.screenshot({ path: join(output, file), type: 'jpeg', quality: 93, scale: 'css' });
      const screen = await page.evaluate(() => {
        const body = document.body;
        const main = document.querySelector('dialog[open]') || body;
        const text = main.innerText.replace(/\s+/g, ' ');
        const controls = Array.from(main.querySelectorAll('button:not([disabled]), [role=button], [data-ink=stick]'))
          .filter((n) => n.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
          .map((n) => {
            const r = n.getBoundingClientRect();
            const x = r.x + r.width / 2, y = r.y + r.height / 2;
            const local = n.closest('[data-local-scroll]');
            const target = document.elementFromPoint(x, y);
            const id = n.getAttribute('aria-label') || n.innerText.replace(/\s+/g, ' ').slice(0, 32);
            return {
              id, x: Math.round(x), y: Math.round(y), w: Math.floor(r.width), h: Math.floor(r.height),
              hit: target === n || n.contains(target), local: !!local,
              essential: n.matches('[data-ink],[data-route],[data-form],[data-stance],[data-clue],[data-ward-set],[data-tower],[data-guide=tower-enter]'),
            };
          });
        const { scrollWidth, scrollHeight } = document.documentElement;
        const canvas = main.querySelector('canvas')?.getBoundingClientRect();
        // A transparent-to-input toast can hide text while elementFromPoint
        // still returns the right button. Measure the painted rectangles too.
        const bounds = (selector) => {
          const el = main.querySelector(selector);
          if (!el?.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return null;
          const { left, top, right, bottom } = el.getBoundingClientRect();
          return { left, top, right, bottom };
        };
        const anchor = bounds('[data-guide=tower-enter].guide-spotlight');
        const toast = bounds('.quest-receipt');
        const overlap = anchor && toast
          ? Math.max(0, Math.min(anchor.right, toast.right) - Math.max(anchor.left, toast.left)) *
            Math.max(0, Math.min(anchor.bottom, toast.bottom) - Math.max(anchor.top, toast.top)) : 0;
        return {
          width: innerWidth, height: innerHeight, scrollWidth, scrollHeight,
          focus: document.activeElement?.getAttribute('data-guide') || document.activeElement?.tagName,
          text, controls, duel: { ...main.querySelector('[data-ink-duel]')?.dataset },
          canvas: canvas && [Math.round(canvas.width), Math.round(canvas.height)],
          guide: anchor && { anchor, toast, overlap },
          close: bounds('.ink-close'),
        };
      });
      record.screens.push({ ms: now(), scene, file, sha256: sha(bytes), ...screen });
      console.log(label, scene, screen.text.slice(0, 128));
      await save();
      assert.equal(screen.width, width);
      assert.equal(screen.height, height);
      assert(screen.scrollWidth <= width && screen.scrollHeight <= height, 'Outer overflow: ' + file);
      if (phase === 'after') {
        assert.doesNotMatch(screen.text, /执笔|指针|回执|版本号|封存|核账|先验录像|公私账|未决工序|展开账本|收起账本/);
        if (scene === 'guide') {
          assert(screen.guide, 'No guided action: ' + file);
          assert.equal(screen.guide.overlap, 0, 'Quest toast covers challenge: ' + file);
        }
        if (['prepare', 'summit', 'atlas', 'milestone', 'legacy', 'medicine'].includes(scene)) {
          const r = screen.close;
          assert(r && Math.min(r.right - r.left, r.bottom - r.top) >= 44, 'Small close button: ' + file);
        }
        for (const target of screen.controls.filter((item) => item.essential && !item.local)) {
          assert(target.hit, file + ': blocked ' + JSON.stringify(target));
          assert(Math.min(target.w, target.h) >= 44, file + ': undersized ' + JSON.stringify(target));
        }
      }
    };
    const use = async (target, name) => {
      const control = typeof target === 'string' ? page.locator(target) : target;
      const text = name || await control.evaluate((el) => el.getAttribute('aria-label') || el.innerText.trim().slice(0, 42));
      if (touch) await control.tap(); else await control.click();
      action(text, { device: touch ? 'touch' : 'mouse' });
    };
    const check = (ok, note) => { assert(ok, note); record.checks.push(note); };
    const client = {
      get p() { return page; }, get context() { return context; },
      origin, key, touch, phase, record, open, freshContext, read, state, snap, use, action, check,
    };
    try {
      await open();
      if (phase === 'before') await oldTower(client);
      else {
        await journey(client);
        await exerciseImports(client);
        await historicalStartup(client, makeContext);
      }
      assert.deepEqual(errors, []);
    } catch (error) {
      if (page && !page.isClosed()) {
        console.error((await page.locator('body').innerText()).slice(0, 800));
        await page.screenshot({ path: join(output, 'failure-' + label + '.jpg'), scale: 'css' }).catch(() => {});
      }
      errors.push({ label, failed: String(error) });
      throw error;
    } finally {
      await context.close();
      await save();
    }
  }
  report.ended = new Date().toISOString();
  console.log('OK', report.chromium, report.profiles.map((r) => ({
    profile: r.label, actions: r.actions.length, checks: r.checks.length, screens: r.screens.length, reads: r.saves.length,
  })));
} finally {
  await browser?.close();
  await server.close();
  await save();
}

// Each old-startup fixture is a wholly separate browser profile. Exercise
// automatic loading (not the import UI), retaining the original V19 bytes.
async function historicalStartup(client, makeContext) {
  const historical = await readFile(new URL('./fixtures/v19.json', import.meta.url), 'utf8');
  const clock = new Date(JSON.parse(historical).lastSavedAt);
  const backup = key + ':v19-original';
  for (const valid of [true, false]) {
    const value = valid ? historical : JSON.stringify({ ...client.initial, schemaVersion: 19 });
    const context = await makeContext({ cookies: [], origins: [{ origin, localStorage: [
      { name: key, value }, { name: 'v8-fixture-sentinel', value: 'untouched' },
    ] }] });
    try {
      const p = await context.newPage();
      await p.clock.setFixedTime(clock);
      await p.goto(origin, { waitUntil: 'domcontentloaded' });
      for (const visit of ['cold', 'reload']) {
        if (visit === 'reload') await p.reload();
        await p.locator('.hub-mountain').waitFor();
        if (valid) {
          await p.waitForFunction((id) => JSON.parse(localStorage.getItem(id)).schemaVersion === 21, key);
        } else {
          await p.locator('dialog[data-sheet="shell:save"]').getByText(/存档无法读取/).waitFor();
        }
        const { primary, old, sentinel } = await p.evaluate(([primary, old]) => ({
          primary: localStorage.getItem(primary), old: localStorage.getItem(old),
          sentinel: localStorage.getItem('v8-fixture-sentinel'),
        }), [key, backup]);
        assert.equal(sentinel, 'untouched');
        if (valid) {
          const saved = JSON.parse(primary);
          const expected = JSON.parse(historical);
          for (const field of ['bestTowerWave', 'towerPeakWave', 'towerRewardWave', 'spiritStones', 'pills']) {
            assert.deepEqual(saved[field], expected[field], 'Cold migration changed ' + field);
          }
          client.check(old === historical && saved.towerInk.suppression === null, 'V19 exact backup preserved: ' + visit);
          client.action('原版旧档启动', { visit, schema: saved.schemaVersion, sha256: sha(old), source: sha(historical) });
        } else {
          client.check(primary === value && old === null, 'Mislabeled input rejected and untouched: ' + visit);
        }
      }
      if (valid) {
        await client.use(p.locator('button[aria-label="存档与设置"]'));
        await client.use(p.getByRole('button', { name: '找回旧存档', exact: true }));
        const input = await p.locator('#save-import').inputValue();
        client.check(input === historical, 'Historic recovery button returns the exact original');
      }
    } finally { await context.close(); }
  }
}
