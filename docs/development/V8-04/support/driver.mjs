/**
 * Isolated test of the production bundle. No game imports, debug mode, UI
 * shortcuts, live save access or network services. Only the extra "thirty"
 * profile advances Date by 15 hours, on opening a genuine prior-page save.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdtemp, writeFile, readFile, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { preview } from 'vite';
import { SAVE, seed, SWORD, NAME, SECT, RECIPE, SEAL } from './seed.mjs';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const require = createRequire(import.meta.url);
const pw = process.env.PW_PATH || 'playwright';
const dist = resolve(process.env.V8_DIST || 'dist');
const handset = [390, 844, true];
export const profiles = [[1280, 800, false], handset];
const prose = /执笔|封存|指针|回执|核账|先验录像|版本号|越权|白名单|底层数据|JSON|SKU|schema|TiandaoArcPack|载荷|幂等|落盘|持久化|触发条件|序列化|热加载|资金流水|协议版本|脚本引擎/i;

export async function audit(label, run) {
  assert(/^[a-z0-9-]+$/i.test(label));
  const out = await mkdtemp(join(process.env.V8_TMP || tmpdir(), 'v804-' + label + '-'));
  console.log('Evidence:', out);
  const summary = { label, started: new Date().toISOString(), node: process.version,
    playwright: require(pw + '/package.json').version, production: sha(await readFile(join(dist, 'index.html'))),
    runs: [], issues: [], errors: [], warnings: [] };
  const digestList = [];
  for (const file of (await readdir(dist, { recursive: true, withFileTypes: true })).filter(f => f.isFile())) {
    const full = join(file.parentPath, file.name);
    digestList.push(sha(await readFile(full)) + '  ' + full.slice(dist.length + 1));
  }
  const hashes = digestList.sort((a, b) => a.slice(66) < b.slice(66) ? -1 : 1).join('\n') + '\n';
  await writeFile(join(out, 'build-sha256.txt'), hashes);
  summary.shipped = { files: digestList.length, listSHA256: sha(hashes) };
  const record = () => writeFile(join(out, label + '.json'), JSON.stringify(summary, null, 2) + '\n');
  const server = await preview({ configFile: false, publicDir: false, build: { outDir: dist },
    preview: { host: '127.0.0.1', port: 0, open: false, strictPort: true } });
  const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
  let browser;
  try {
    browser = await require(pw).chromium.launch({ executablePath: process.env.CHROME || undefined,
      args: ['--disable-background-networking'] });
    summary.chromium = browser.version();
    const setup = async (profile, name, raw, quiet = false, offline = 0) => {
      const [width, height, touch] = profile;
      const c = await browser.newContext({
        viewport: { width, height }, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1,
        reducedMotion: quiet ? 'reduce' : 'no-preference', serviceWorkers: 'block', locale: 'zh-CN',
        acceptDownloads: true,
        storageState: raw && { cookies: [], origins: [{ origin, localStorage: [{ name: SAVE, value: JSON.stringify(raw) }] }] },
      });
      if (!raw) assert.deepEqual((await c.storageState()).origins, []);
      await c.route('**/*', r => {
        const target = new URL(r.request().url());
        if (target.origin === origin || target.protocol === 'data:') return r.continue();
        summary.errors.push([name, 'unexpected external request']);
        return r.abort();
      });
      const p = await c.newPage();
      p.setDefaultTimeout(6500);
      p.on('pageerror', e => summary.errors.push([name, 'page', e.message]));
      p.on('response', r => { if (r.status() >= 400) summary.errors.push([name, r.status(), new URL(r.url()).pathname]); });
      p.on('console', m => {
        if (m.type() === 'error') summary.errors.push([name, 'console', m.text().slice(0, 200)]);
        if (m.type() === 'warning') summary.warnings.push([name, m.text().slice(0, 200)]);
      });
      if (offline) await p.clock.setFixedTime(new Date(raw.lastSavedAt + offline * 1000));
      await p.goto(origin);
      await p.locator('.hub-mountain').waitFor();
      await p.waitForFunction(k => !!localStorage.getItem(k), SAVE);
      assert.equal(await p.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), quiet);
      return { p, c };
    };
    const { p, c } = await setup(profiles[0], 'new-character');
    const base = await p.evaluate(k => JSON.parse(localStorage.getItem(k)), SAVE);
    assert.equal(base.spiritStones, 75);
    assert.equal(base.realmIndex, 0);
    await c.close();
    const old = process.env.V8_BASE_JSON ? JSON.parse(await readFile(process.env.V8_BASE_JSON, 'utf8')) : base;
    if (label === 'baseline') await writeFile(join(out, 'fresh.json'), JSON.stringify(base));
    const one = async (profile, path, options, fn) => {
      const [width, height, touch] = profile;
      const quiet = !!options.quiet;
      const name = (touch ? 'phone' : 'desktop') + '-' + path;
      const info = { name, width, height, emulatedTouch: touch, reducedMotion: quiet, screens: [], steps: [], checks: [], rites: [] };
      summary.runs.push(info);
      const check = (ok, reason, value = true) => {
        assert(ok, reason + ': ' + JSON.stringify(value));
        info.checks.push([reason, value]);
      };
      const issue = (reason, value) => { summary.issues.push({ name, reason, value }); };
      const raw = options.fresh ? undefined : options.resume || seed(old);
      if (raw && !options.resume) {
        // Like the historical missing-column cases in v21SectPhase2.test.ts.
        for (const k of ['lives', 'tiandao', 'chronicle', 'sectTeaching', 'sectSteles', 'sectLegacyPending', 'sectLegacySupplies',
          'sectLegacyElders', 'sectCauldronLife', 'hereditaryVeinId', 'sectTournament']) delete raw[k];
        if (options.v20) {
          raw.schemaVersion = 20;
          for (const k of ['crossRealmRecords', 'swordGrimoire', 'equippedGrimoire', 'tamedSwordSpirits', 'boundSwordSpirits',
            'swordBreakerStance', 'swordTrials', 'legacyV20Privileges']) delete raw[k];
        }
        if (options.mute) raw.soundEnabled = false;
        info.inputVersion = raw.schemaVersion;
        info.inputFingerprint = sha(JSON.stringify(raw));
      }
      if (options.resume) {
        assert.equal(path, 'thirty');
        info.simulatedOfflineSeconds = options.elapsed;
        info.inputVersion = raw.schemaVersion;
        info.inputFingerprint = sha(JSON.stringify(raw));
      }
      const { p, c } = await setup(profile, name, raw, quiet, options.elapsed);
      // Passive browser events: observe WebAudio, never alter the output device or app code.
      const audio = info.webAudio = {};
      const cdp = await c.newCDPSession(p);
      cdp.on('WebAudio.audioNodeCreated', ({ node }) => { audio[node.nodeType] = (audio[node.nodeType] ?? 0) + 1; });
      await cdp.send('WebAudio.enable');
      const wait = ms => p.waitForTimeout(ms);
      const by = sel => typeof sel === 'string' ? p.locator(sel) : sel;
      const button = (text, exact = true) => p.getByRole('button', { name: text, exact });
      const read = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)), SAVE);
      const ready = async loc => { await by(loc).waitFor({ state: 'visible' }); };
      const hidden = async loc => { await by(loc).waitFor({ state: 'hidden' }); };
      const observe = async (sel, title) => {
        const el = by(sel);
        await ready(el);
        await el.scrollIntoViewIfNeeded();
        await el.evaluate(e => Promise.all(e.getAnimations({ subtree: false }).filter(a => {
          const ms = a.effect?.getComputedTiming()?.endTime;
          return ms > 0 && ms < 450;
        }).map(a => a.finished.catch(() => null))));
        await el.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
        const stats = await el.evaluate(e => {
          const box = e.getBoundingClientRect();
          const x = box.x + box.width / 2, y = box.y + box.height / 2;
          const hit = document.elementFromPoint(x, y);
          return { label: (e.getAttribute('aria-label') || e.innerText || e.title || '').trim().replace(/\s+/gu, ' ').slice(0, 48),
            hit: e === hit || e.contains(hit), focus: e === document.activeElement,
            w: +box.width.toFixed(2), h: +box.height.toFixed(2), x: Math.round(x), y: Math.round(y),
            scoped: !!e.closest('[data-story], [data-book], [data-rite], [data-sheet^="chronicle:"]') };
        });
        const row = { step: title, ...stats };
        if ((stats.w < 43.99 || stats.h < 43.99) && stats.scoped) issue('new target < 44px', row);
        if (!stats.hit) issue('center obscured on first view', row);
        return row;
      };
      const use = async (sel, title, keyboard = false) => {
        const el = by(sel);
        const step = await observe(el, title);
        info.steps.push(step);
        if (keyboard) {
          step.keyboard = true;
          await el.press('Enter');
        } else if (touch) await el.tap(); else await el.click();
        return step;
      };
      const shot = async (id, settle = 320) => {
        if (settle) await wait(settle);
        const file = [label, name, id].join('-') + '.jpg';
        const layout = await p.evaluate(() => {
          const html = document.documentElement;
          const dialog = document.querySelector('dialog[open]');
          const content = dialog || document.body;
          const local = [...content.querySelectorAll('[data-local-scroll], .sheet-body')].filter(e => e.offsetWidth);
          const active = document.activeElement;
          const rect = active?.getBoundingClientRect();
          return {
            overflow: [Math.max(0, html.scrollWidth - innerWidth), Math.max(0, html.scrollHeight - innerHeight),
              Math.max(0, ...local.map(e => e.scrollWidth - e.clientWidth))],
            dialogs: document.querySelectorAll('dialog[open]').length,
            focus: active?.getAttribute('data-story') || active?.getAttribute('data-book') || active?.getAttribute('aria-label') || active?.tagName,
            focusInBounds: !!rect && rect.bottom > 0 && rect.top < innerHeight,
            copy: content.innerText,
          };
        });
        const bytes = await p.screenshot({ type: 'jpeg', quality: 92, scale: 'css', path: join(out, file) });
        const words = layout.copy.match(prose);
        if (words && layout.dialogs) issue('jargon', [id, words[0]]);
        if (Math.max(...layout.overflow) > 1 || layout.dialogs > 1) issue('layout', [id, layout.overflow, layout.dialogs]);
        const { copy, ...box } = layout;
        info.screens.push({ file, sha256: sha(bytes), ...box });
        await writeFile(join(out, file + '.txt'), copy);
        await record();
        return copy;
      };
      const download = async (el, id) => {
        const [d] = await Promise.all([p.waitForEvent('download'), use(el, 'download:' + id)]);
        const bytes = await readFile(await d.path());
        const ext = d.suggestedFilename().split('.').at(-1);
        assert(['json', 'png'].includes(ext));
        const file = [label, name, id].join('-') + '.' + ext;
        await writeFile(join(out, file), bytes);
        (info.downloads ??= []).push({ file, sha256: sha(bytes), bytes: bytes.length });
        return bytes;
      };
      try {
        if (raw && !options.resume) {
          await p.waitForFunction(k => JSON.parse(localStorage.getItem(k)).schemaVersion === 21, SAVE);
          const restored = await read();
          check(restored.realmIndex === 6 && restored.sect.name === SECT && restored.bestTowerWave === 25,
            '旧档化神、山门、楼层', [raw.schemaVersion, restored.sect.name, restored.bestTowerWave]);
          check(restored.ownedRelics.includes(SWORD) && restored.relicInscriptions[SWORD].id === SEAL.id
            && restored.alchemy.signatures[RECIPE].name === NAME, '旧档佩剑、淬铭与题名方');
          check(restored.caveGrid[2][1].farm.keptSec >= 3600 && restored.caveCare.decor.includes('pine'), '旧档珍株及陈设');
          check(!await p.evaluate(k => localStorage.getItem(k + ':damaged'), SAVE), '未改写损坏备份');
          if (options.v20) check(!!restored.legacyV20Privileges, 'V20 已迁移');
        }
        const passed = await fn({ p, name, info, out, quiet, touch, check, issue, by, wait, read, use, button, ready, hidden, shot, download, sha });
        console.log(name, 'ok', info.checks.length, 'checks', info.steps.length, 'actions', info.screens.length, 'images');
        return passed;
      } catch (e) {
        console.error(name, e.message);
        summary.errors.push([name, e.stack?.split('\n').slice(0, 5)]);
        await shot('incomplete', 0).catch(() => {});
        await writeFile(join(out, name + '-last.json'), JSON.stringify(await read().catch(() => null), null, 2));
      } finally {
        await c.close();
        await record();
      }
    };
    await run(one);
    assert.deepEqual(summary.errors, []);
    assert.deepEqual(summary.warnings, []);
    if (label === 'final') assert.deepEqual(summary.issues, []);
    summary.passed = true;
  } finally {
    summary.finished = new Date().toISOString();
    await record();
    await browser?.close();
    await server.close();
  }
}
