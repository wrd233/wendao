// Observe the weaker PWA condition independently: fresh cache, tower lazy chunks never warmed.
// A loss of this route while offline is a reported limitation, not a successful match.
import { frozenOrigin26 } from './frozen-http.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const [dist, fixture, out, cutAt = 'settled'] = process.argv.slice(2);
assert(['immediate', 'settled'].includes(cutAt));
for (const p of [dist, fixture, out]) assert(path.isAbsolute(p));
assert(!fs.existsSync(out));
fs.mkdirSync(out, { recursive: true });
const key = 'wendao_changsheng_save_v1',
  raw = fs.readFileSync(fixture, 'utf8'),
  v = JSON.parse(raw),
  sha = (x) => createHash('sha256').update(x).digest('hex'),
  req = createRequire(path.join(process.env.INPUT_TREE || process.cwd(), 'package.json')),
  pw = req(process.env.PW_PATH || 'playwright');

const br = await pw.chromium.launch({
    executablePath: process.env.CHROME,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader'],
  }),
  all = [];
async function run(d) {
  const srv = await frozenOrigin26(dist),
    origin = srv.origin;
  const phone = d === 'phone',
    vp = phone ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    dir = out + '/' + d;
  fs.mkdirSync(dir);
  const ctx = await br.newContext({
      viewport: vp,
      hasTouch: phone,
      isMobile: phone,
      locale: 'zh-CN',
      serviceWorkers: 'allow',
      storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: key, value: raw }] }] },
    }),
    p = await ctx.newPage(),
    r = {
      d,
      cutAt,
      viewport: vp,
      fixture: sha(raw),
      chronology: [],
      errors: [],
      responses: [],
      gestures: [],
      photos: [],
    };
  let step = 'online-shell';
  const L = (q) => p.locator(q).first();
  p.setDefaultTimeout(14000);
  p.on('console', (m) => {
    if (m.type() === 'error') r.errors.push([step, m.text()]);
  });
  p.on('pageerror', (e) => r.errors.push([step, String(e)]));
  p.on('response', (x) =>
    r.responses.push([step, new URL(x.url()).pathname, x.status(), x.fromServiceWorker()]),
  );
  p.on('requestfailed', (q) => r.errors.push([step, new URL(q.url()).pathname, q.failure()?.errorText]));
  await p.clock.setFixedTime(v.lastSavedAt);
  await p.exposeBinding('__never', (_, x) => r.gestures.push([step, ...x]));
  await p.addInitScript(() =>
    document.addEventListener(
      'pointerdown',
      (e) => window.__never([e.isTrusted, e.pointerType, e.target.closest('button')?.innerText ?? '']),
      true,
    ),
  );
  await ctx.tracing.start({ screenshots: false, snapshots: false, sources: false });
  const mark = async (name) => {
    const contents = await p.evaluate(
      (k) => ({ text: document.body.innerText, online: navigator.onLine, v: localStorage.getItem(k) }),
      key,
    );
    fs.writeFileSync(dir + '/' + name + '.v21.json', contents.v);
    const img = await p.screenshot({ path: dir + '/' + name + '.jpg', quality: 75 });
    r.photos.push([name, sha(img)]);
    r.chronology.push({
      name,
      text: contents.text.slice(0, 2500),
      online: contents.online,
      stored: sha(contents.v),
    });
  };
  const hit = async (l) => {
    const n = r.gestures.length;
    await l[phone ? 'tap' : 'click']();
    for (let j = 0; j < 45 && r.gestures.length === n; j++) await p.waitForTimeout(20);
    assert(r.gestures.slice(n).some((x) => x[1] && x[2] === (phone ? 'touch' : 'mouse')));
  };
  async function open() {
    await L('.hub-fixed-dock').waitFor();
    const skip = L('[data-avg=skip]');
    if (await skip.isVisible()) await hit(skip);
  }
  async function seek() {
    const direct = L('[data-hub-entry=combat]:visible,[data-hub-entry=dock-combat]:visible');
    if (await direct.isVisible()) await hit(direct);
    else {
      const door = L('[data-hub-entry=gates]:visible');
      if (
        !(await door.waitFor({ timeout: 3500 }).then(
          () => true,
          () => false,
        ))
      )
        return false;
      await hit(door);
      const nav = L('[data-route=combat]:visible');
      if (
        !(await nav.waitFor({ timeout: 4000 }).then(
          () => true,
          () => false,
        ))
      )
        return false;
      await hit(nav);
    }
    return L('[data-guide=tower-enter]')
      .waitFor({ timeout: 6500 })
      .then(
        () => true,
        () => false,
      );
  }
  try {
    await p.goto(origin);
    await open();
    await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    if (cutAt === 'settled') {
      await p.waitForLoadState('networkidle');
      await p.waitForTimeout(2600);
    }
    r.cacheBefore = await p.evaluate(async () =>
      (
        await Promise.all(
          (await caches.keys()).map(async (k) =>
            (await (await caches.open(k)).keys()).map((t) => new URL(t.url).pathname),
          ),
        )
      ).flat(),
    );
    assert(!r.cacheBefore.some((k) => /\/TowerPreparation-.*\.js$/.test(k)));
    await mark('00-never-visited-online');
    r.originSentBefore = srv.servedPaths();
    assert(!r.originSentBefore.some((k) => /\/TowerPreparation-.*\.js$/.test(k)));
    r.serverWarmBefore = r.responses.filter((x) => x[0] === 'online-shell').map((x) => x[1]);
    assert(!r.serverWarmBefore.some((k) => /\/TowerPreparation-.*\.js$/.test(k)));
    const cursor = srv.cut();
    step = 'offline-reload';
    await ctx.setOffline(true);
    await p.reload();
    await L('.hub-fixed-dock')
      .waitFor({ timeout: 3800 })
      .catch(() => {});
    await p.waitForTimeout(700);
    assert.equal(await p.evaluate(() => navigator.onLine), false);
    await mark('01-shell-offline');
    r.offlineShell = (await p.title()).includes('问鼎');
    r.usableOfflineHub = await L(
      '[data-hub-entry=gates]:visible,[data-hub-entry=combat]:visible,[data-hub-entry=dock-combat]:visible',
    ).isVisible();
    step = 'offline-first-route';
    r.towerMountedOffline = r.usableOfflineHub ? await seek() : false;
    r.unwarmedPreparationMounted = false;
    r.attemptedPreparation = false;
    if (r.towerMountedOffline) {
      let enter = p.getByRole('button', { name: '踏入此境', exact: true });
      if (
        await enter.waitFor({ state: 'visible', timeout: 850 }).then(
          () => true,
          () => false,
        )
      )
        await hit(enter);
      if (!(await L('[data-tower=prepare]').isVisible())) await hit(L('[data-tower=options]'));
      r.attemptedPreparation = true;
      await hit(L('[data-tower=prepare]'));
      r.unwarmedPreparationMounted = await L('dialog[data-sheet="combat:prepare"]')
        .waitFor({ timeout: 4500 })
        .then(
          () => true,
          () => false,
        );
    }
    await mark('02-first-open-while-offline');
    r.unwarmedBattleRun = false; // no battle is attempted even if route mounts
    r.physicalCut = srv.restore(cursor);
    assert.equal(r.physicalCut.sentBytes, 0);
    step = 'reconnected';
    await ctx.setOffline(false);
    await p.reload();
    await open();
    r.recoveredRoute = await seek();
    assert(r.recoveredRoute);
    const enter = p.getByRole('button', { name: '踏入此境', exact: true });
    if (
      await enter.waitFor({ state: 'visible', timeout: 850 }).then(
        () => true,
        () => false,
      )
    )
      await hit(enter);
    if (!(await L('[data-tower=prepare]').isVisible())) await hit(L('[data-tower=options]'));
    await hit(L('[data-tower=prepare]'));
    await L('dialog[data-sheet="combat:prepare"]').waitFor();
    r.recoveredPreparation = true;
    await mark('03-online-route-restored');
    const economy = (s) => [
      s.towerInk.bouts,
      s.bestTowerWave,
      s.spiritStones,
      s.relicEssence,
      s.relicLifetime.slots.weapon,
      s.relicLifetime.items.map((x) => [x.id, x.used]),
      s.herbs.green_spirit_grass,
      s.herbs.corrosive_vine,
    ];
    const snapshots = r.chronology.map((x) =>
      economy(JSON.parse(fs.readFileSync(dir + '/' + x.name + '.v21.json'))),
    );
    snapshots.forEach((x) => assert.deepEqual(x, snapshots[0]));
    r.walletAndBoutsUnchanged = true;
    r.ok = true;
  } catch (e) {
    r.ok = false;
    r.problem = String(e.stack);
    console.error(d, r.problem);
  } finally {
    await ctx.tracing.stop({ path: dir + '/trace.zip' });
    await ctx.close();
    await srv.close();
    fs.writeFileSync(dir + '/unvisited.json', JSON.stringify(r, null, 2) + '\n');
    all.push(r);
    console.log(
      d,
      r.ok,
      r.offlineShell,
      r.towerMountedOffline,
      r.unwarmedPreparationMounted,
      r.recoveredPreparation,
    );
  }
}
try {
  await Promise.all(['desktop', 'phone'].map(run));
} finally {
  await br.close();
}
assert(all.every((x) => x.ok));
