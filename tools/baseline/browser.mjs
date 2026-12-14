// Chromium is injected from an isolated installation. Never attach to a running browser.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { START } from './engine.mjs';

const KEY = 'wendao_changsheng_save_v1';
const SWORD = 'relic_cloud_sword';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const saved = page => page.evaluate(key => localStorage.getItem(key), KEY);
const atLoad = page => page.evaluate(() => globalThis.__g01BeforeBoot);
const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });
const settings = page => page.getByRole('dialog', { name: '存档与设置' });
const hub = page => button(page, '存档与设置');

async function waitSaved(page, accept, label) {
  // Poll the backing store from Node; a paused page clock must not disable this timeout.
  for (let i = 0; i < 100; i++) {
    const raw = await saved(page);
    if (raw && accept(JSON.parse(raw))) return raw;
    await delay(50);
  }
  throw new Error('G01: expected saved state not observed: ' + label);
}

async function waitSettings(page) {
  // Allow lazy React/Suspense to settle even while the test owns virtual time.
  for (let i = 0; i < 12 && !await settings(page).isVisible(); i++) {
    await page.clock.runFor(350);
    await delay(50);
  }
  await settings(page).waitFor();
  assert.equal(await page.getByText('调试 · 模拟闭关').count(), 0, 'not a production build');
}

async function openSettings(page) {
  await hub(page).click();
  await waitSettings(page);
}

// Spend lazy-loading time on an empty or invalid slot, never on a legitimate save.
async function reachImportTime(page) {
  const delta = START - await page.evaluate(() => Date.now());
  assert(delta >= 0, 'dialog was not ready in the controlled import window');
  await page.clock.runFor(delta);
}

async function takeShot(page, screenshotsDir, filename) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images, image => image.decode()));
  });
  const bytes = await page.screenshot({ path: join(screenshotsDir, filename), animations: 'disabled' });
  const size = page.viewportSize();
  assert.equal(bytes.readUInt32BE(16), size.width);
  assert.equal(bytes.readUInt32BE(20), size.height);
  return { filename, sha256: digest(bytes) };
}

async function visit(context, url, log, now) {
  const origin = new URL(url).origin;
  context.setDefaultTimeout(15_000);
  await context.route('**/*', route => {
    const req = route.request();
    if (new URL(req.url()).origin === origin) return route.continue();
    log.errors.push('blocked request outside preview origin');
    return route.abort();
  });
  // Deny OS clipboard access, including the game's copy button. Read only its export box.
  await context.grantPermissions([], { origin });
  await context.addInitScript(key => {
    globalThis.__g01BeforeBoot = localStorage.getItem(key);
  }, KEY);
  const page = context.pages()[0] ?? await context.newPage();
  const clean = text => text.replaceAll(origin, '<preview>').slice(0, 250);
  page.on('pageerror', error => log.errors.push(clean(error.message)));
  page.on('console', msg => {
    if (msg.type() === 'error') log.errors.push(clean(msg.text()));
    else if (msg.type() === 'warning') {
      const warning = clean(msg.text());
      log.warnings[warning] = (log.warnings[warning] ?? 0) + 1;
    } else log.otherMessages++;
  });
  page.on('response', response => {
    if (response.status() >= 400) log.errors.push(response.status() + ' ' + clean(response.url()));
  });
  await page.clock.install({ time: now - 60_000 });
  await page.clock.pauseAt(now);
  const response = await page.goto(url);
  assert(response?.ok() && new URL(page.url()).origin === origin);
  await hub(page).waitFor();
  assert.equal(await page.evaluate(() => Date.now()), now);
  return page;
}

function progress(raw) {
  const state = JSON.parse(raw);
  return {
    schema: state.schemaVersion, realm: state.realmIndex, lastSavedAt: state.lastSavedAt,
    qi: state.qi, stones: state.spiritStones, meditate: state.mainQuest.meditate ?? null,
    shake: state.screenShakeEnabled,
  };
}

async function fresh(context, url, log, screenshotsDir) {
  const page = await visit(context, url, log, START);
  assert.equal(await atLoad(page), null, 'a new context inherited a save');
  const before = progress(await waitSaved(page, () => true, 'initial'));
  assert.deepEqual(before, {
    schema: 21, realm: 0, lastSavedAt: START, qi: 20, stones: 75, meditate: null, shake: true,
  });
  // QuestReceipts awards this once and calls the store's actual saveNow.
  await button(page, /^吐纳引气，增加/).click();
  const afterClick = progress(await waitSaved(page, s => s.mainQuest.meditate === 'claimed', 'reward'));
  assert(afterClick.qi > before.qi);
  assert.equal(afterClick.stones - before.stones, 8);
  assert.equal(afterClick.lastSavedAt, START, 'no idle ticks during the manual action');
  await openSettings(page);
  await button(page, '震屏 开').click(); // deliberate second save
  const persisted = progress(await waitSaved(page, s => s.screenShakeEnabled === false, 'toggle'));
  assert.equal(persisted.stones, afterClick.stones);
  await page.reload();
  await hub(page).waitFor();
  assert.deepEqual(progress(await atLoad(page)), persisted, 'wrong pre-boot save');
  const reloaded = progress(await saved(page));
  assert.deepEqual(reloaded, persisted, 'progress changed across same-time reload');
  await button(page, /^冲开灵海穴/).waitFor(); // real UI has advanced to the next quest
  const viewport = page.viewportSize();
  const screenshot = await takeShot(page, screenshotsDir, 'classic-' + viewport.width + '.png');
  return { viewport, emptyAtBoot: true, before, afterClick, persisted, reloaded, screenshot };
}

function rights(raw) {
  const s = JSON.parse(raw);
  return {
    schema: s.schemaVersion, realm: s.realmIndex, stones: s.spiritStones,
    copies: s.ownedRelics.filter(id => id === SWORD).length,
    worn: s.equippedRelics.includes(SWORD), inherited: s.inheritedRelicIds.includes(SWORD),
    selected: s.epochInheritance?.id === SWORD, holder: s.sectTeaching['1']?.relicId,
    disciple: s.sect.disciples.find(d => d.id === 1)?.name,
  };
}

async function replace(page, input) {
  await page.locator('#save-import').fill(input);
  await button(page, '导入并替换当前进度').click();
  await settings(page).waitFor({ state: 'hidden' });
  return saved(page);
}

async function rollback(launch, url, log, raw, screenshotsDir) {
  const original = digest(raw);
  const expected = rights(raw);
  assert.deepEqual(expected, {
    schema: 21, realm: 10, stones: 97531, copies: 1,
    worn: false, inherited: false, selected: false, holder: SWORD, disciple: '问叶',
  });
  let backup, broken, restored;
  let context = await launch();
  try {
    const page = await visit(context, url, log, START - 5_000);
    assert.equal(await atLoad(page), null);
    await openSettings(page);
    await reachImportTime(page);
    assert.deepEqual(rights(await replace(page, raw)), expected, 'JSON import');
    await hub(page).click();
    await settings(page).waitFor();
    const permission = await page.evaluate(async () =>
      (await navigator.permissions.query({ name: 'clipboard-write' })).state);
    assert.equal(permission, 'denied', 'clipboard must not be used');
    await button(page, '复制存档').click();
    const code = await page.locator('#save-export').inputValue();
    backup = Buffer.from(code, 'base64').toString('utf8');
    assert.deepEqual(rights(backup), expected, 'UI base64 export');
    assert.equal(digest(backup), original, 'export byte drift');

    // The only direct storage write: damage the working copy, not the held original.
    broken = backup.slice(0, -12);
    await page.evaluate(([key, text]) => localStorage.setItem(key, text), [KEY, broken]);
    await page.clock.setSystemTime(START - 5_000);
    await page.reload();
    assert.equal(digest(await atLoad(page)), digest(broken));
    await waitSettings(page);
    await reachImportTime(page);
    await page.getByText(/存档无法读取，已保护原码/).waitFor();
    assert.equal(digest(await saved(page)), digest(broken), 'invalid copy was overwritten');
    restored = await replace(page, code);
    assert.deepEqual(rights(restored), expected, 'base64 restoration');
    assert.equal(digest(restored), original, 'restoration byte drift');
    const damaged = await page.evaluate(key => localStorage.getItem(key + ':damaged'), KEY);
    assert.equal(digest(damaged), digest(broken), 'damaged bytes not retained');
  } finally {
    await context.close();
  }

  context = await launch(); // new Chromium process, SAME isolated temporary profile
  try {
    const page = await visit(context, url, log, JSON.parse(restored).lastSavedAt);
    const prior = await atLoad(page);
    assert.equal(digest(prior), digest(restored), 'saved bytes not recovered after browser restart');
    const afterRestart = rights(await saved(page));
    assert.deepEqual(afterRestart, expected);
    await page.locator('.hub-mountain[data-realm="10"]').waitFor();
    assert.equal(digest(raw), original);
    return {
      originalSha256: original, exportedSha256: digest(backup), damagedSha256: digest(broken),
      invalidCopyPreserved: true, restoredSha256: digest(restored), restartInputSha256: digest(prior),
      clipboard: 'denied', expected, afterRestart,
      screenshot: await takeShot(page, screenshotsDir, 'restored.png'),
    };
  } finally {
    await context.close();
  }
}

export async function browser({ url, chromium, executablePath, tempDir, raw, screenshotsDir }) {
  const target = new URL(url);
  assert(target.protocol === 'http:' && target.hostname === '127.0.0.1' && target.port);
  await mkdir(screenshotsDir, { recursive: true });
  const home = await mkdtemp(join(tempDir, 'g01-ui-'));
  const options = {
    headless: true, executablePath,
    env: { ...process.env, HOME: home, TMPDIR: home, XDG_CACHE_HOME: home, XDG_CONFIG_HOME: home },
  };
  const common = { locale: 'zh-CN', reducedMotion: 'reduce', serviceWorkers: 'block' };
  const log = { warnings: {}, errors: [], otherMessages: 0 };
  const client = await chromium.launch(options);
  const version = client.version();
  const visits = [];
  try {
    for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
      const context = await client.newContext({ ...common, viewport });
      try { visits.push(await fresh(context, url, log, screenshotsDir)); }
      finally { await context.close(); }
    }
  } finally {
    await client.close();
  }
  const launch = () => chromium.launchPersistentContext(join(home, 'restore-only'), {
    ...options, ...common, viewport: { width: 390, height: 844 },
  });
  const recovery = await rollback(launch, url, log, raw, screenshotsDir);
  assert.deepEqual(log.errors, [], 'page exceptions, console errors or resource failures');
  return { chromium: version, visits, recovery, console: log };
}
