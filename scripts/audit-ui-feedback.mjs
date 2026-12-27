import { createServer, preview } from 'vite';
import { chromium } from 'playwright';

const ssr = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, hmr: false, watch: null },
});
const fixtures = await ssr.ssrLoadModule('/src/test/uiAuditFixtures.ts');
const { serializeSave, SAVE_KEY } = await ssr.ssrLoadModule('/src/engine/saveEngine.ts');
await ssr.close();
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
import assert from 'node:assert/strict';
const problems = [];
const gates = '[data-hub-entry=gates]';
async function open(index, reduced, poor = false) {
  const state = fixtures.createUiAuditFixture(fixtures.AUDIT_SAVE_IDS[index]);
  if (poor) state.spiritStones = 0;
  fixtures.encodeAuditSave(state);
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
    serviceWorkers: 'block',
  });
  page.setDefaultTimeout(6000);
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text());
  });
  await page.addInitScript(
    ([key, raw]) => {
      localStorage.setItem(key, raw);
      window.taps = [];
      window.sparks = [];
      Object.defineProperty(navigator, 'vibrate', {
        value: (pattern) => {
          window.taps.push(pattern);
          return true;
        },
      });
      new MutationObserver((changes) => {
        for (const c of changes)
          for (const node of c.addedNodes)
            if (node.classList?.contains('tap-sparks')) window.sparks.push(node.childElementCount);
      }).observe(document, { childList: true, subtree: true });
    },
    [SAVE_KEY, serializeSave(state)],
  );
  await page.goto(url);
  await page.waitForSelector(gates);
  assert.equal(
    await page.evaluate(() =>
      performance.getEntriesByType('resource').some((e) => e.name.includes('/soundscape-')),
    ),
    false,
  );
  return page;
}

async function gear(page) {
  await page.locator(gates).click();
  await page.locator('[data-route=gear]').click();
  await page.waitForSelector('[data-scene=gear]');
  if (await page.locator('dialog[open]').count()) await page.locator('dialog[open] .ink-close').click();
  await page.waitForSelector('[data-quick-growth]');
}
async function hold(page, selector, duration, touch = false) {
  const { x, y } = await page.locator(selector).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  const cdp = await page.context().newCDPSession(page);
  if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  else {
    await page.mouse.move(x, y);
    await page.mouse.down();
  }
  await page.waitForTimeout(duration);
  if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  else await page.mouse.up();
  await cdp.detach();
}
try {
  for (const reduced of [false, true]) {
    const page = await open(1, reduced);
    await page.locator(gates).press('Enter');
    await page.waitForSelector('.route-grid');
    await page.waitForFunction(() =>
      performance.getEntriesByType('resource').some((e) => e.name.includes('/soundscape-')),
    );
    assert.equal(
      await page.locator('dialog[open]').evaluate((el) => getComputedStyle(el).animationName),
      reduced ? 'none' : 'unroll',
    );
    assert.equal(
      await page
        .locator('.route-grid > button')
        .first()
        .evaluate((el) => getComputedStyle(el).animationName),
      reduced ? 'none' : 'leaf-in',
    );
    await page.keyboard.press('Escape');
    await page.waitForSelector('dialog[open]', { state: 'detached' });
    assert.equal(await page.evaluate((s) => document.activeElement.matches(s), gates), true);
    await gear(page);
    const level = () => page.locator('.v8-star-row strong').innerText();
    const start = await level();
    await hold(page, '[data-quick-growth]', 900, reduced);
    const after = await level();
    await page.waitForTimeout(450);
    assert.equal(after, await level(), 'release must stop growth');
    assert.ok(parseInt(after.match(/\d+/)[0]) >= parseInt(start.match(/\d+/)[0]) + 2);
    const { taps, sparks } = await page.evaluate(() => ({ taps: window.taps, sparks: window.sparks }));
    assert.equal(taps.length === 0, reduced);
    assert.equal(sparks.length === 0, reduced);
    assert.ok(sparks.every((n) => n === 5));
    console.log({ reduced, start, after, taps, sparks });
    await page.close();
  }
  const poor = await open(1, false, true);
  await gear(poor);
  const disabled = poor.locator('[data-quick-growth]');
  assert.ok(await disabled.isDisabled());
  await hold(poor, '[data-quick-growth]', 40);
  assert.ok(await disabled.evaluate((el) => el.classList.contains('is-shake')));
  assert.deepEqual(await poor.evaluate(() => window.taps.at(-1)), [14, 28, 14]);
  await poor.waitForTimeout(350);
  assert.ok(!(await disabled.evaluate((el) => el.classList.contains('is-shake'))));
  await poor.close();

  const rich = await open(2, false);
  await gear(rich);
  await hold(rich, '[data-quick-growth]', 2300);
  await rich.waitForSelector('[data-star-breakthrough]');
  assert.match(await rich.locator('.v8-star-row strong').innerText(), /20 \/ 20/);
  await rich.close();

  const seat = await open(0, false);
  const breaths = () => seat.locator('[data-hud-target=qi] strong').innerText().then(Number);
  const before = await breaths();
  await hold(seat, '.cloud-seat', 950, true);
  await seat.waitForTimeout(300);
  const after = await breaths();
  assert.ok(after > before + 15, 'touch repeat should beat passive gain');
  console.log({ before, after });
  await seat.close();
  assert.deepEqual(problems, []);
  console.log('PASS keyboard, lazy DSP, motion, touch, hold, cap and insufficient balance');
} finally {
  await browser.close();
  server.httpServer.close();
}
