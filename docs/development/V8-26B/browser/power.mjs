// Real power setting -> online rematch -> browser network cut -> reload -> same rematch.
// Native physical-coordinate taps ignore unrelated CSS motion only after an actual hit-test.
// Its sole setup is an anonymous **already earned**, byte-exact V21 on an empty origin.
import { frozenOrigin26 } from './frozen-http.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const [dist, fixture, out, d, ...modes] = process.argv.slice(2);
for (const p of [dist, fixture, out]) assert(path.isAbsolute(p));
assert(
  ['desktop', 'phone'].includes(d) &&
    modes.length &&
    modes.every((x) => ['rich', 'eco', 'still'].includes(x)),
);
const raw = fs.readFileSync(fixture, 'utf8'),
  v = JSON.parse(raw),
  key = 'wendao_changsheng_save_v1',
  phone = d === 'phone',
  vp = phone ? { width: 390, height: 844 } : { width: 1280, height: 800 },
  sha = (x) => createHash('sha256').update(x).digest('hex'),
  json = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n');
assert.equal(v.relicLifetime.slots.weapon, 'r1');
assert.equal(v.bestTowerWave, 5);
const req = createRequire(path.join(process.env.INPUT_TREE || process.cwd(), 'package.json')),
  pw = req(process.env.PW_PATH || 'playwright');
assert(!fs.existsSync(out), 'new immutable destination required');
fs.mkdirSync(out, { recursive: true });
const paths = fs
  .readdirSync(dist, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile())
  .map((e) => {
    const p = path.join(e.parentPath, e.name);
    return [path.relative(dist, p), sha(fs.readFileSync(p))];
  })
  .sort((a, b) => a[0].localeCompare(b[0]));
json(out + '/dist-manifest.json', paths);
const srv = await frozenOrigin26(dist),
  origin = srv.origin;
const br = await pw.chromium.launch({
    executablePath: process.env.CHROME,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader'],
  }),
  all = [];
async function run(mode) {
  const dir = out + '/' + d + '-17-offline-' + mode;
  fs.mkdirSync(dir);
  const ctx = await br.newContext({
      viewport: vp,
      isMobile: phone,
      hasTouch: phone,
      locale: 'zh-CN',
      timezoneId: 'Asia/Shanghai',
      serviceWorkers: 'allow',
      storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: key, value: raw }] }] },
    }),
    p = await ctx.newPage(),
    events = [],
    log = {
      device: d,
      mode,
      chromium: br.version(),
      distSHA: sha(JSON.stringify(paths)),
      steps: [
        { k: 'import', sha: sha(raw), source: 'one earned V21 restored into isolated origin before startup' },
      ],
      gestures: [],
      errors: [],
      responses: [],
      shots: [],
      saves: [],
    };
  let disconnected = false;
  log.transportMessages = [];
  log.failedRequests = [];
  const at = (q) => p.locator(q).first();
  await p.clock.setFixedTime(v.lastSavedAt);
  p.setDefaultTimeout(15000);
  await p.exposeBinding('__g26', (_, e) => events.push(e));
  await p.addInitScript(() => {
    let n = 17;
    Math.random = () => {
      n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
      return n / 4294967296;
    };
    document.addEventListener(
      'pointerdown',
      (e) =>
        window.__g26({
          p: e.pointerType,
          trusted: e.isTrusted,
          visible: e.target.closest('button,summary')?.innerText?.slice(0, 60),
          x: e.clientX,
          y: e.clientY,
        }),
      true,
    );
  });
  p.on('pageerror', (e) => log.errors.push(['page', String(e)]));
  p.on('console', (m) => {
    if (m.type() !== 'error') return;
    const x = m.text();
    if (
      disconnected &&
      /^Failed to load resource: net::ERR_(FAILED|INTERNET_DISCONNECTED|EMPTY_RESPONSE)/.test(x)
    )
      log.transportMessages.push(x);
    else log.errors.push(['console', x]);
  });
  p.on('requestfailed', (q) => {
    log.failedRequests.push([disconnected, new URL(q.url()).pathname, q.failure()?.errorText]);
  });
  p.on('response', (r) => {
    if (r.status() >= 400) log.errors.push(['HTTP', r.status(), r.url()]);
    log.responses.push([new URL(r.url()).pathname, r.fromServiceWorker(), r.status()]);
  });
  await ctx.tracing.start({ screenshots: false, snapshots: false, sources: false });
  const use = async (l, label) => {
    if (typeof l === 'string') l = at(l);
    await l.waitFor({ state: 'visible' });
    let point;
    for (let i = 0; i < 45 && !point; i++) {
      point = await l.evaluate((el) => {
        const r = el.getBoundingClientRect(),
          x = r.left + r.width / 2,
          y = r.top + r.height / 2;
        if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) {
          el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
          return null;
        }
        return el.contains(document.elementFromPoint(x, y)) ? { x, y } : null;
      });
      if (!point) await p.waitForTimeout(70);
    }
    assert(point, 'no visible hit target ' + label);
    const n = events.length;
    if (phone) await p.touchscreen.tap(point.x, point.y);
    else await p.mouse.click(point.x, point.y);
    for (let i = 0; i < 35 && events.length === n; i++) await p.waitForTimeout(15);
    const e = events.slice(n);
    assert(
      e.some((g) => g.trusted && g.p === (phone ? 'touch' : 'mouse')),
      label,
    );
    log.gestures.push({ label, event: e });
  };
  const shot = async (name) => {
    const c = await p.screenshot({ path: dir + '/' + name + '.jpg', type: 'jpeg', quality: 76 });
    log.shots.push([name, sha(c)]);
  };
  const open = async () => {
    await at('.hub-fixed-dock').waitFor();
    const skip = at('[data-avg=skip]');
    if (await skip.isVisible()) await use(skip, '略过序章');
  };
  const route = async () => {
    const direct = at('[data-hub-entry=combat]:visible,[data-hub-entry=dock-combat]:visible');
    if (await direct.isVisible()) await use(direct, '山上入塔');
    else {
      await use('[data-hub-entry=gates]:visible', '山门');
      await use('[data-route=combat]:visible', '入锁妖塔');
    }
    await at('[data-guide=tower-enter]').waitFor();
    const enter = p.getByRole('button', { name: '踏入此境', exact: true });
    if (
      await enter.waitFor({ state: 'visible', timeout: 850 }).then(
        () => true,
        () => false,
      )
    )
      await use(enter, '进入塔前');
    await use('[data-tower=floor]', '塔图');
    const map = at('dialog[data-sheet="combat:atlas"]');
    await map.waitFor();
    if (await at('[data-post="5"]').isVisible()) await use('[data-post="5"]', '原第五层');
    else {
      await use(map.locator('summary').filter({ hasText: '寻一位旧敌' }), '选择已胜旧敌');
      await map.getByLabel('重回层数').fill('5');
      await use(map.locator('button[type=submit]'), '提交原第五层');
    }
    await at('.vt-gate[data-tower-floor="5"]').waitFor();
    if (!(await at('[data-tower=prepare]').isVisible())) await use('[data-tower=options]', '塔前备战');
    assert.equal(await at('[data-tower=auto]').getAttribute('aria-pressed'), 'true');
    await use('[data-tower=prepare]', '暖已有整备页');
    const panel = at('dialog[data-sheet="combat:prepare"]');
    await panel.waitFor();
    await use(panel.getByRole('button', { name: '关闭弹窗' }), '合卷');
    await use('[data-guide=tower-enter]', '实战第五层');
    await at('[data-ink=canvas]').waitFor();
  };
  const combat = async (k) => {
    await route();
    const node = at('[data-outcome="loss"],[data-outcome="win"]');
    await node.waitFor({ state: 'visible', timeout: 120000 });
    await p.waitForTimeout(350);
    const a = await node.evaluate((el) => ({
      floor: Number(el.closest('[data-tower-floor]').dataset.towerFloor),
      result: el.dataset.outcome,
      ticks: Number(el.dataset.ticks),
      hp: Number(el.dataset.remainingHp),
      foe: Number(el.dataset.remainingEnemyHp),
      first: Number(el.dataset.firstFloor),
    }));
    assert(a.ticks > 0 && a.floor === 5);
    log.steps.push({ k, ...a });
    await shot(k);
    const disk = await p.evaluate((k) => localStorage.getItem(k), key);
    fs.writeFileSync(dir + '/' + k + '.v21.json', disk);
    log.saves.push([k, sha(disk)]);
    return a;
  };
  try {
    await p.goto(origin);
    await open();
    assert.equal(await p.evaluate((k) => JSON.parse(localStorage.getItem(k)).bestTowerWave, key), 5);
    await use('[aria-label="存档与设置"]', '功耗');
    await use('[data-save-tab=power]', '显示设置');
    await use('[data-power=' + mode + ']', '实际' + mode + '档');
    await at('html[data-ink-power=' + mode + ']').waitFor({ state: 'attached' });
    await use(at('dialog[open]').getByRole('button', { name: '关闭弹窗' }), '关闭弹窗');
    await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    const a = await combat('01-online');
    await p.reload();
    await open();
    const cache = await p.evaluate(async () =>
      (
        await Promise.all(
          (await caches.keys()).map(async (k) =>
            (await (await caches.open(k)).keys()).map((u) => new URL(u.url).pathname),
          ),
        )
      ).flat(),
    );
    assert(cache.length);
    disconnected = true;
    const cursor = srv.cut();
    await ctx.setOffline(true);
    await p.reload();
    await open();
    assert.equal(await p.evaluate(() => navigator.onLine), false);
    const b = await combat('02-offline');
    log.physicalCut = srv.restore(cursor);
    assert.equal(log.physicalCut.sentBytes, 0);
    assert.deepEqual(b, a);
    log.steps.push({
      k: 'network-cut-warmed-route',
      profile: mode,
      fromServiceWorker: log.responses.filter((r) => r[1]).length,
      cacheAtCut: cache,
      flightEquivalent: true,
    });
    assert(!log.errors.length, JSON.stringify(log.errors));
    log.ok = true;
  } catch (e) {
    log.ok = false;
    log.problem = String(e.stack);
    console.error(mode, log.problem);
    await shot('failed').catch(() => {});
    fs.writeFileSync(
      dir + '/at-failure.txt',
      await at('body')
        .innerText()
        .catch(() => ''),
    );
  } finally {
    srv.restore(Number.MAX_SAFE_INTEGER);
    await ctx.tracing.stop({ path: dir + '/input-trace.zip' });
    await ctx.close();
    json(dir + '/actions.json', log);
    all.push({ mode, ok: log.ok, sw: log.responses.filter((r) => r[1]).length });
    console.log(
      d,
      mode,
      log.ok,
      log.steps.map((x) => x.k),
    );
  }
}
try {
  for (const m of modes) await run(m);
} finally {
  await br.close();
  await srv.close();
  json(out + '/summary.json', all);
}
assert(
  all.every((x) => x.ok),
  'actual power+offline path failed',
);
