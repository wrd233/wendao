// Issue the real old public unequip from Tower Preparation. The only injected fault is a one-key, local test disk.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
const [d, f, out, mode = 'observe'] = process.argv.slice(2);
assert(d && f && out && ['observe', 'strict'].includes(mode));
for (const p of [d, f, out]) assert(path.isAbsolute(p));
const req = createRequire(path.join(process.env.INPUT_TREE || process.cwd(), 'package.json')),
  pw = req(process.env.PW_PATH || 'playwright'),
  { preview } = await import(pathToFileURL(req.resolve('vite')).href);
const raw = fs.readFileSync(f, 'utf8'),
  fixture = JSON.parse(raw),
  expected = 'old:relic_wooden_sword',
  key = 'wendao_changsheng_save_v1',
  sha = (s) => createHash('sha256').update(s).digest('hex');
assert(fixture.bestTowerWave === 5);
const server = await preview({
    configFile: false,
    publicDir: false,
    build: { outDir: d },
    preview: { host: '127.0.0.1', port: 0 },
  }),
  port = server.httpServer.address().port;
assert(port < 4100 || port > 4108);
const origin = 'http://127.0.0.1:' + port;
const chunk = fs.readdirSync(d + '/assets').find((n) => /^worldStore-[\w-]+\.js$/.test(n));
assert(chunk);
const browser = await pw.chromium.launch({
  executablePath: process.env.CHROME,
  args: ['--disable-dev-shm-usage', '--no-sandbox', '--enable-unsafe-swiftshader'],
});
const sum = [];
async function play(dv) {
  const phone = dv === 'phone',
    vp = phone ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    dir = path.join(out, dv);
  assert(!fs.existsSync(dir));
  fs.mkdirSync(dir, { recursive: true });
  const result = {
    dv,
    viewport: vp,
    fixtureSHA: sha(raw),
    chromium: browser.version(),
    actions: [],
    errors: [],
    console: [],
    snapshots: [],
    events: [],
  };
  const ctx = await browser.newContext({
    viewport: vp,
    isMobile: phone,
    hasTouch: phone,
    locale: 'zh-CN',
    recordVideo: { dir, size: phone ? vp : { width: 800, height: 500 } },
    serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: key, value: raw }] }] },
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(14000);
  await ctx.tracing.start({ screenshots: false, snapshots: false, sources: false });
  await p.clock.setFixedTime(fixture.lastSavedAt);
  p.on('pageerror', (e) => result.errors.push(String(e)));
  p.on('console', (e) => result.console.push([e.type(), e.text()]));
  await p.exposeBinding('__v26seat', (_, v) => result.events.push(v));
  await p.addInitScript(() =>
    document.addEventListener(
      'pointerdown',
      (e) =>
        window.__v26seat([e.isTrusted, e.pointerType, e.target.closest('button')?.innerText?.trim() ?? '']),
      true,
    ),
  );
  const tap = async (l, name) => {
    const t = typeof l === 'string' ? p.locator(l).first() : l;
    const n = result.events.length;
    await t.waitFor({ state: 'visible' });
    let point;
    for (let i = 0; i < 60 && !point; i++) {
      point = await t.evaluate((el) => {
        const r = el.getBoundingClientRect(),
          x = r.x + r.width / 2,
          y = r.y + r.height / 2;
        if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) {
          el.scrollIntoView({ block: 'center', behavior: 'instant' });
          return null;
        }
        return el.contains(document.elementFromPoint(x, y)) ? { x, y } : null;
      });
      if (!point) await p.waitForTimeout(60);
    }
    assert(point, 'no real hit target ' + name);
    if (phone) await p.touchscreen.tap(point.x, point.y);
    else await p.mouse.click(point.x, point.y);
    for (let i = 0; i < 25 && result.events.length === n; i++) await p.waitForTimeout(25);
    assert(result.events.slice(n).some((e) => e[0] && e[1] === (phone ? 'touch' : 'mouse')));
    result.actions.push(name);
  };
  const snap = async (name) => {
    const v = await p.evaluate(
      async ({ chunk, key }) => {
        const m = await import('/assets/' + chunk),
          store = Object.values(m).find(
            (o) => typeof o?.getState === 'function' && typeof o.getState().beginInk === 'function',
          );
        const s = store.getState();
        return {
          raw: localStorage.getItem(key),
          state: JSON.parse(JSON.stringify(s)),
          errors: window.__v26Writes ?? [],
        };
      },
      { chunk, key },
    );
    fs.writeFileSync(path.join(dir, name + '.v21.json'), v.raw);
    fs.writeFileSync(path.join(dir, name + '.live.json'), JSON.stringify(v.state));
    await p.screenshot({ path: path.join(dir, name + '.jpg'), type: 'jpeg', quality: 73 });
    const x = {
      name,
      storage: sha(v.raw),
      live: [v.state.saveStatus, v.state.equippedBySlot.weapon, v.state.relicLifetime.slots.weapon],
      disk: [JSON.parse(v.raw).equippedBySlot.weapon, JSON.parse(v.raw).relicLifetime.slots.weapon],
      credits: v.state.relicLifetime.items.map((o) => [o.id, o.used]),
      tries: v.errors.length,
    };
    result.snapshots.push(x);
    return x;
  };
  try {
    await p.goto(origin);
    await p.locator('.hub-fixed-dock').waitFor();
    const intro = p.locator('[data-avg=skip]');
    if (await intro.isVisible()) await tap(intro, 'skip introduction');
    const tower = p.locator('[data-hub-entry=combat]:visible,[data-hub-entry=dock-combat]:visible').first();
    if (await tower.isVisible()) await tap(tower, 'tower');
    else {
      await tap('[data-hub-entry=gates]:visible', 'gates');
      await tap('[data-route=combat]:visible', 'tower');
    }
    const enter = p.getByRole('button', { name: '踏入此境', exact: true });
    if (
      await enter.waitFor({ state: 'visible', timeout: 850 }).then(
        () => true,
        () => false,
      )
    )
      await tap(enter, 'scene introduction');
    if (!(await p.locator('[data-tower=prepare]:visible').count()))
      await tap('[data-tower=options]', 'show preparation');
    await tap('[data-tower=prepare]', 'open official preparation');
    await tap('[data-kit-relic=relic_wooden_sword]', 'choose original bamboo');
    await p.locator('[data-kit=change]').waitFor();
    assert((await p.locator('[data-kit=change]').innerText()).includes('卸下'));
    const a = await snap('00-before');
    assert.equal(a.live[2], expected);
    await p.evaluate((k) => {
      const old = Storage.prototype.setItem;
      window.__v26Writes = [];
      window.__v26DiskFull = false;
      document.addEventListener(
        'pointerdown',
        (e) => {
          if (e.isTrusted && e.target.closest('[data-kit=change]')) window.__v26DiskFull = true;
        },
        { capture: true, once: true },
      );
      Storage.prototype.setItem = function (n, v) {
        if (n === k && window.__v26DiskFull) {
          window.__v26Writes.push([n, v.length]);
          throw new DOMException('isolated test disk', 'QuotaExceededError');
        }
        return old.call(this, n, v);
      };
    }, key);
    await tap('[data-kit=change]', 'native button: unequip the wooden sword while test disk is full');
    const b = await snap('01-refused');
    assert(b.tries > 0);
    assert.equal(b.storage, a.storage);
    deep(b.credits, a.credits);
    await p.evaluate(
      async ({ chunk }) => {
        window.__v26DiskFull = false;
        const m = await import('/assets/' + chunk),
          s = Object.values(m).find(
            (x) => typeof x?.getState === 'function' && typeof x.getState().beginInk === 'function',
          );
        s.getState().saveNow();
      },
      { chunk },
    );
    const c = await snap('02-storage-retry');
    await p.reload();
    await p.locator('.hub-fixed-dock').waitFor();
    const z = await snap('03-real-reload');
    result.keptSeatOnRefusal = b.live[2] === a.live[2] && b.live[1] === a.live[1];
    result.retryRetainedRejectedSeat = c.disk[0] === a.disk[0] && z.disk[1] === a.disk[1];
    result.oldStoreAtomic = result.keptSeatOnRefusal && result.retryRetainedRejectedSeat;
    result.failureOwnership = result.oldStoreAtomic
      ? null
      : 'A/old-equipRelicSlot publication-before-persist';
    result.ok = true;
    assert(!result.errors.length);
  } catch (err) {
    result.ok = false;
    result.failure = String(err.stack);
    console.error(dv, result.failure);
    await p.screenshot({ path: dir + '/rejected.jpg', type: 'jpeg' }).catch(() => {});
    fs.writeFileSync(
      dir + '/at-failure.txt',
      await p
        .locator('body')
        .innerText()
        .catch(() => ''),
    );
  } finally {
    await ctx.tracing.stop({ path: dir + '/trace.zip' });
    const v = p.video();
    await ctx.close();
    await v.saveAs(dir + '/continuous.webm');
    await v.delete();
    fs.writeFileSync(dir + '/seat.json', JSON.stringify(result, null, 2));
    sum.push(result);
  }
}
const deep = (a, b) => assert.deepEqual(a, b);
try {
  await Promise.all(devices().map(play));
} finally {
  await browser.close();
  await server.close();
}
function devices() {
  return ['desktop', 'phone'];
}
assert(sum.length === 2 && sum.every((x) => x.ok), 'browser UI failed; inspect actual defect separately');
console.log(
  JSON.stringify(
    sum.map((x) => ({
      device: x.dv,
      atomic: x.oldStoreAtomic,
      after: x.snapshots.map((s) => [s.live, s.disk]),
      real: x.actions,
    })),
  ),
);
if (mode === 'strict')
  assert(
    sum.every((x) => x.oldStoreAtomic),
    'old-store-rejected-unequip-was-published',
  );
