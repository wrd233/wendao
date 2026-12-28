import assert from 'node:assert/strict';
import { createServer, preview } from 'vite';
import { chromium } from 'playwright';

const ssr = await createServer({
  configFile: false,
  esbuild: { jsx: 'automatic' },
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, ws: false, hmr: false, watch: null },
});
const fixtures = await ssr.ssrLoadModule('/src/test/uiAuditFixtures.ts');
const { serializeSave, SAVE_KEY } = await ssr.ssrLoadModule('/src/engine/saveEngine.ts');
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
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
  if (selector === '[data-quick-growth]' && (await page.locator(selector).isEnabled())) {
    const motion = await page.locator(selector).evaluate((el) => {
      const s = getComputedStyle(el);
      return {
        reduce: matchMedia('(prefers-reduced-motion: reduce)').matches,
        transform: s.transform,
        duration: s.transitionDuration,
      };
    });
    assert.equal(motion.duration, '0s');
    assert.equal(motion.transform, motion.reduce ? 'none' : 'matrix(0.96, 0, 0, 0.94, 0, 1.88)');
  }
  await page.waitForTimeout(duration);
  if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  else await page.mouse.up();
  await cdp.detach();
}
// Render the public components with their production stylesheet. All 27 entries
// must decode, even if no single character can wear all realms at once.
async function checkMaterials() {
  const { createElement: h } = await import('react');
  const { renderToStaticMarkup: render } = await import('react-dom/server');
  const { RealmBadge, TowerBadge, TitleBadge } = await ssr.ssrLoadModule(
    '/src/components/visuals/Badges.tsx',
  );
  const { GameSlotGrid } = await ssr.ssrLoadModule('/src/components/gameUi/GameSlotGrid.tsx');
  const { VictoryStamp } = await ssr.ssrLoadModule('/src/components/gameUi/VictoryStamp.tsx');
  const { REALMS } = await ssr.ssrLoadModule('/src/data/realms.ts');
  const { readFile, mkdir } = await import('node:fs/promises');
  if (process.env.AUDIT_DIR) await mkdir(process.env.AUDIT_DIR, { recursive: true });
  const index = await readFile('dist/index.html', 'utf8');
  const css = index.match(/href="([^"]*mount-[^"]+\.css)"/)[1];
  const sheet = await browser.newPage({ viewport: { width: 720, height: 488 }, serviceWorkers: 'block' });
  const slots = ['common', 'rare', 'epic', 'legendary', 'mythic', 'immortal'].map((rank, i) => ({
    id: rank,
    name: ['凡品', '灵品', '玄品', '传奇', '天品', '仙品'][i],
    rank,
    icon: h('img', { src: '/art/unified/relic/relic_wooden_sword.webp', alt: '', width: 48, height: 48 }),
  }));
  const medal = (node, label) => h('figure', { key: label }, node, h('figcaption', null, label));
  const gallery = render(
    h(
      'main',
      null,
      h(
        'section',
        null,
        REALMS.map(({ name }, index) => medal(h(RealmBadge, { index, size: 62 }), name)),
      ),
      h(
        'section',
        null,
        [1, 21, 36, 56, 76, 101, 116].map((floor) =>
          medal(h(TowerBadge, { floor, size: 62 }), floor + ' 层'),
        ),
        ['tribulation', 'true_immortal', 'golden_immortal'].map((title, i) =>
          medal(h(TitleBadge, { title, size: 62 }), ['天劫', '真仙', '金仙'][i]),
        ),
      ),
      h(GameSlotGrid, { items: slots, columns: 6, label: '品阶', onPick: () => {} }),
      h('div', { className: 'app-shell' }, h(VictoryStamp, { active: true }, '首破')),
    ),
  );
  await sheet.route('**/material-sample', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `
    <!doctype html><meta charset="utf-8"><link rel="stylesheet" href="${css}">
    <style>body{padding:18px}section{display:flex;justify-content:space-evenly;flex-wrap:wrap;margin-bottom:14px}
    figure{min-width:65px;text-align:center;font-size:12px}section:first-child figure{width:16%}
    main .ui-grid{max-width:580px;margin:auto}main .app-shell{display:block;height:auto;text-align:center;padding:12px}
    .ui-seal{display:inline-block;background:#a32c24;padding:4px 10px;border:2px solid #f6d699}</style>${gallery}`,
    }),
  );
  await sheet.goto(url + 'material-sample');
  const count = await sheet.evaluate(async () => {
    const frames = [...document.querySelectorAll('.rarity-frame')].map((el) => {
      const img = new Image();
      img.src = getComputedStyle(el).borderImageSource.match(/url\("(.+)"\)/)[1];
      return img;
    });
    const all = [...document.querySelectorAll('.craft-medal'), ...frames];
    await Promise.all(all.map((img) => img.decode()));
    return new Set(all.map((img) => img.src)).size;
  });
  assert.equal(count, 27);
  for (const reduced of [false, true]) {
    await sheet.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
    const style = await sheet.evaluate(() => ({
      frames: [...document.querySelectorAll('.rarity-frame')].map(
        (el) => getComputedStyle(el, '::after').animationName,
      ),
      duration: getComputedStyle(document.querySelector('[data-frame=mythic]'), '::after').animationDuration,
      strike: getComputedStyle(document.querySelector('.ui-seal')).animationName,
    }));
    assert.deepEqual(style.frames, [
      'none',
      'none',
      'none',
      'none',
      ...Array(2).fill(reduced ? 'none' : 'frame-sheen'),
    ]);
    assert.equal(style.duration, reduced ? '0s' : '4.5s');
    assert.equal(style.strike, reduced ? 'none' : 'seal-strike');
  }
  if (process.env.AUDIT_DIR)
    await sheet.screenshot({ path: process.env.AUDIT_DIR + '/materials.png', fullPage: true });
  await sheet.close();
  console.log(count, 'materials decoded; seal and both sheen modes passed');
}

try {
  await checkMaterials();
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
    if (!reduced)
      assert.equal(
        await page.locator('dialog[open]').evaluate((el) => getComputedStyle(el).animationDuration),
        '0.18s',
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
  assert.equal(await disabled.evaluate((el) => getComputedStyle(el).animationName), 'denied');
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
  await ssr.close();
  await browser.close();
  server.httpServer.close();
}
