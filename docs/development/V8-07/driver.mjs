// Production-only UI probes. Test data is supplied to a new browser context
// *before* navigating. After navigation: buttons, touch, keys and file IO.
// No imports from the game, internal state setters, clock changes or dev hooks.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdtemp, writeFile, readFile, readdir } from 'node:fs/promises';
import { join, resolve, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { preview } from 'vite';
import { SAVE } from '../V8-04/support/seed.mjs';

export const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const require = createRequire(import.meta.url);
const pw = process.env.PW_PATH || 'playwright';
const dist = resolve(process.env.V8_DIST || 'dist');
const jargon = /执笔|封存|指针|回执|核账|先验录像|版本号|越权|白名单|底层数据|JSON|SKU|schema|TiandaoArcPack|载荷|幂等|落盘|持久化|触发条件|序列化|热加载|资金流水|协议版本|脚本引擎|运行时|CLI|payload|数据结构|字段|账本|接口|调试/i;

export async function manifest() {
  const lines = [];
  for (const f of await readdir(dist, { recursive: true, withFileTypes: true })) {
    if (!f.isFile()) continue;
    const full = join(f.parentPath, f.name);
    lines.push(sha(await readFile(full)) + '  ' + relative(dist, full));
  }
  assert(lines.some(line => line.endsWith('  index.html')));
  return lines.sort((a, b) => a.slice(66) < b.slice(66) ? -1 : 1).join('\n') + '\n';
}

export async function run(phase, journeys) {
  assert(['base', 'probe', 'round1', 'final'].includes(phase));
  const out = await mkdtemp(join(process.env.V8_TMP || tmpdir(), 'v807-' + phase + '-'));
  console.log('Evidence:', out);
  const hashes = await manifest();
  await writeFile(join(out, 'dist.sha256'), hashes);
  const summary = {
    phase, started: new Date().toISOString(), node: process.version,
    platform: process.platform + '-' + process.arch,
    playwright: require(pw + '/package.json').version,
    files: hashes.trim().split('\n').length, manifest: sha(hashes),
    runs: [], warnings: [], errors: [], issues: [],
  };
  const save = () => writeFile(join(out, 'report.json'), JSON.stringify(summary, null, 2) + '\n');
  const server = await preview({ configFile: false, publicDir: false, build: { outDir: dist },
    preview: { host: '127.0.0.1', port: 0, open: false, strictPort: true } });
  let browser;
  try {
    const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
    browser = await require(pw).chromium.launch({
      executablePath: process.env.CHROME || undefined, headless: true,
      args: ['--disable-background-networking', '--mute-audio'],
    });
    summary.chromium = browser.version();
    const context = async (name, touch, reduced, seed, urls = []) => {
      const ctx = await browser.newContext({
        viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 800 },
        deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch,
        locale: 'zh-CN', reducedMotion: reduced ? 'reduce' : 'no-preference',
        acceptDownloads: true, serviceWorkers: 'block',
        storageState: seed && { cookies: [], origins: [{ origin,
          localStorage: [{ name: SAVE, value: JSON.stringify(seed) }] }] },
      });
      if (!seed) assert.deepEqual((await ctx.storageState()).origins, []);
      await ctx.route('**/*', route => {
        const u = new URL(route.request().url());
        if (u.origin === origin || u.protocol === 'data:') return route.continue();
        summary.errors.push([name, 'unexpected origin']);
        return route.abort();
      });
      const page = await ctx.newPage();
      page.setDefaultTimeout(7500);
      page.on('request', r => urls.push(new URL(r.url()).pathname));
      page.on('requestfailed', r => {
        const path = new URL(r.url()).pathname;
        const failure = r.failure()?.errorText;
        if (failure === 'net::ERR_ABORTED') {
          (summary.cancelled ??= []).push([name, path]);
        } else summary.errors.push([name, path, failure]);
      });
      page.on('pageerror', err => summary.errors.push([name, 'page', err.message]));
      page.on('response', r => {
        const path = new URL(r.url()).pathname;
        if (/^\/art\/(exploration|portraits)\//.test(path) && !r.headers()['content-type']?.startsWith('image/'))
          summary.errors.push([name, 'not an image', path]);
        if (r.status() >= 400) summary.errors.push([name, r.status(), new URL(r.url()).pathname]);
      });
      page.on('console', msg => {
        if (msg.type() === 'warning') summary.warnings.push([name, msg.text().slice(0, 220)]);
        if (msg.type() === 'error') summary.errors.push([name, 'console', msg.text().slice(0, 220)]);
      });
      await page.goto(origin);
      await page.locator('.hub-mountain').waitFor();
      await page.waitForFunction(k => !!localStorage.getItem(k), SAVE);
      assert.equal(await page.evaluate(() => matchMedia('(prefers-reduced-motion:reduce)').matches), reduced);
      return page;
    };
    const blank = await context('new-game', false, false);
    const fresh = await blank.evaluate(k => JSON.parse(localStorage.getItem(k)), SAVE);
    assert.equal(fresh.realmIndex, 0);
    assert.equal(fresh.spiritStones, 75);
    await blank.context().close();
    for (const touch of [false, true]) {
      const size = touch ? 'phone' : 'desktop';
      for (const [id, prepare, fn, reduced = false] of journeys) {
        if (phase === 'probe' && ((process.env.ONE && process.env.ONE !== size)
          || (process.env.ONLY && process.env.ONLY !== id))) continue;
        const name = size + '-' + id;
        const raw = await prepare(fresh, size);
        const urls = [];
        const page = await context(name, touch, reduced, raw, urls);
        const info = {
          name, ...page.viewportSize(), emulatedTouch: touch, reduced,
          seed: raw && sha(JSON.stringify(raw)), actions: [], frames: [], checks: [], lines: [], urls,
        };
        summary.runs.push(info);
        const check = (pass, what, value = !!pass) => {
          assert(pass, what + ': ' + JSON.stringify(value));
          info.checks.push([what, value]);
        };
        const issue = (what, value) => summary.issues.push({ name, what, value });
        const note = (pass, what, value = !!pass) => pass ? check(pass, what, value) : issue(what, value);
        const by = sel => typeof sel === 'string' ? page.locator(sel) : sel;
        const ready = sel => by(sel).waitFor({ state: 'visible' });
        const gone = sel => by(sel).waitFor({ state: 'hidden' });
        const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), SAVE);
        const wait = ms => page.waitForTimeout(ms);
        async function use(sel, action, key = '') {
          const el = by(sel);
          await ready(el);
          await el.scrollIntoViewIfNeeded();
          // Wait for short drawer entrances, never force past an overlay.
          await el.evaluate(e => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
          const box = await el.evaluate(async e => {
            const end = performance.now() + 680;
            for (;;) {
              const r = e.getBoundingClientRect();
              if (e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) || performance.now() >= end) break;
              await new Promise(requestAnimationFrame);
            }
            const b = e.getBoundingClientRect();
            const x = b.x + b.width / 2, y = b.y + b.height / 2;
            return [Math.round(x), Math.round(y), +b.width.toFixed(2), +b.height.toFixed(2),
              e.contains(document.elementFromPoint(x, y)), !!e.closest('[data-journey=explore],.xe-book,[data-avg=stage],[data-route=explore]')];
          });
          const step = [action, key || (touch ? 'tap' : 'click'), ...box];
          info.actions.push(step);
          if (!box[4]) issue('点击中心未命中', step);
          if (box[5] && (box[2] < 43.98 || box[3] < 43.98)) issue('点击范围不足', step);
          if (key) await el.press(key);
          else if (touch) await el.tap(); else await el.click();
        }
        async function shot(id, delay = 360) {
          if (delay) await wait(delay);
          const layout = await page.evaluate(() => {
            const root = document.documentElement;
            const sheet = document.querySelector('dialog[open]') || document.querySelector('[data-journey=explore]') || document.body;
            const locals = [...sheet.querySelectorAll('[data-local-scroll],.ink-dialog-scroll,.cs-pane')].filter(e => e.offsetWidth);
            const markers = [...sheet.querySelectorAll('[data-spot], [data-decision], [data-scroll-tab], [data-clue-sense], [data-encounter]')]
              .map(e => {
                const b = e.getBoundingClientRect();
                const name = e.getAttribute('aria-label') || e.innerText.split('\n')[0];
                const good = b.left >= -.01 && b.top >= -.01 && b.right <= innerWidth + .01 &&
                  b.bottom <= innerHeight + .01 && b.width >= 43.98 && b.height >= 43.98 &&
                  e.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
                return [name, good, ...[b.x, b.y, b.width, b.height].map(n => +n.toFixed(2))];
              });
            const active = document.activeElement;
            const rect = active.getBoundingClientRect();
            return {
              copy: sheet.innerText, dialogs: document.querySelectorAll('dialog[open]').length,
              markers,
              reading: !!document.querySelector('[data-journey=explore]'),
              frost: [...sheet.querySelectorAll('*')].some(e => e.offsetWidth > 0 && /blur\(/.test(getComputedStyle(e).backdropFilter)),
              focus: active.dataset.book || active.dataset.story || active.getAttribute('aria-label') || active.tagName,
              focusVisible: rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth,
              overflow: [Math.max(0, root.scrollWidth - innerWidth), Math.max(0, root.scrollHeight - innerHeight),
                Math.max(0, ...locals.map(e => e.scrollWidth - e.clientWidth))],
            };
          });
          const { copy, ...metrics } = layout;
          const file = name + '-' + id + '.jpg';
          if (layout.markers.some(m => !m[1])) issue('景物、卷签或抉择可点击区', [file, layout.markers.filter(m => !m[1])]);
          if (layout.reading && layout.frost) issue('新界面背景模糊', file);
          if (layout.reading && jargon.test(copy)) issue('界面用语', [file, copy.match(jargon)[0]]);
          if (Math.max(...layout.overflow) > 1 || layout.dialogs > 1) issue('外层溢出、横溢出或叠层', [file, metrics]);
          const bytes = await page.screenshot({ type: 'jpeg', quality: 89, scale: 'css', path: join(out, file) });
          info.frames.push({ file, hash: sha(bytes), ...metrics });
          await writeFile(join(out, file + '.txt'), copy);
          await save();
          return copy;
        }
        const api = { urls, phase, out, page, origin, touch, size, name, reduced, info, check, note, by, ready, gone, use, shot, wait, read };
        try {
          await fn(api);
          console.log(name, 'ok', info.checks.length, 'checks', info.actions.length, 'actions', info.frames.length, 'frames');
        } catch (e) {
          console.error(name, e.stack?.split('\n').slice(0, 7).join('\n'));
          summary.errors.push([name, e.stack?.split('\n').slice(0, 7)]);
          await shot('incomplete', 0).catch(() => {});
        } finally {
          await page.context().close();
          await save();
        }
      }
    }
    assert(summary.runs.length > 0);
    assert.equal(await manifest(), hashes, 'the production build changed during verification');
    assert.deepEqual(summary.errors, []);
    assert.deepEqual(summary.warnings, []);
    if (phase === 'final') assert.deepEqual(summary.issues, []);
    summary.passed = true;
  } finally {
    summary.finished = new Date().toISOString();
    await save();
    await browser?.close();
    await server.close();
  }
}
