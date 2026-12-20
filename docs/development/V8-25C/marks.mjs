// A separate proof sheet uses the production component and its actual bundled art.
// No proof route or props ship with the game.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { resolve } from 'node:path';
import { preview } from 'vite';
import assert from 'node:assert/strict';
const [dist, out] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const files = fs.readdirSync(dist + '/assets');
const paths = ['ItemMark-', 'react-vendor-'].map(
  (key) => '/assets/' + files.find((x) => x.startsWith(key) && x.endsWith('.js')),
);
const server = await preview({
  configFile: false,
  publicDir: false,
  build: { outDir: resolve(dist) },
  preview: { host: '127.0.0.1', port: 0 },
});
const browser = await createRequire(import.meta.url)(process.env.PW_PATH).chromium.launch();
const items = {
  resource: [
    'qi',
    'spiritStones',
    'spirit',
    'relicEssence',
    'daoEssence',
    'reforgeStones',
    'immortalSeekTokens',
    'timeDew',
  ],
  herb: ['green_spirit_grass', 'corrosive_vine', 'crimson_ginseng'],
  pill: ['qi_gathering_pill', 'spirit_focus_pill', 'toxic_fiend_pill'],
  relic: ['relic_wooden_sword', 'relic_silk_sword', 'relic_iron_cleaver', 'relic_water_mirror'],
};
const p = await browser.newPage({ viewport: { width: 1120, height: 932 }, hasTouch: true });
const errors = [],
  rows = [];
p.on('pageerror', (e) => errors.push(e.message));
try {
  await p.route('**/plate', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:22px;background:#152024;font:16px system-ui;color:#ecd7a8}section{display:grid;grid-template-columns:repeat(6,1fr);padding:8px}article{display:flex;gap:3px;align-items:center}label{display:block;margin:8px 0}b{font-size:14px;color:#d8c596}</style><h2>随身物谱　 <b>原尺寸 · 20 / 32 / 48 px</b></h2><main></main>',
    }),
  );
  await p.goto('http://127.0.0.1:' + server.httpServer.address().port + '/plate');
  await p.evaluate(
    async ({ paths, items }) => {
      const { ItemMark } = await import(paths[0]);
      const vendor = Object.values(await import(paths[1]));
      const h = vendor.find((k) => k?.createElement).createElement;
      const root = vendor.find((k) => k?.createRoot).createRoot(document.querySelector('main'));
      root.render(
        ['#192f34', '#f2e6c6'].map((background) =>
          h(
            'section',
            {
              key: background,
              style: { background, color: background === '#192f34' ? '#e4d6b7' : '#253735' },
            },
            Object.entries(items).flatMap(([kind, ids]) =>
              ids.map((id) =>
                h(
                  'div',
                  { key: id },
                  h(
                    'article',
                    null,
                    [20, 32, 48].map((size) => h(ItemMark, { id, kind, size, key: size, interactive: true })),
                  ),
                  h('label', { 'data-label': id }),
                ),
              ),
            ),
          ),
        ),
      );
    },
    { items, paths },
  );
  await p.waitForFunction(
    () =>
      document.querySelectorAll('article img, article svg').length === 108 &&
      [...document.images].every((i) => i.complete && i.naturalWidth),
  );
  await p.evaluate(() =>
    document
      .querySelectorAll('label')
      .forEach((n) => (n.textContent = n.previousSibling.querySelector('button').ariaLabel.slice(2))),
  );
  await p.screenshot({ path: out + '/marks.png', fullPage: true });
  for (const [i, el] of (await p.locator('section:first-child article').all()).entries()) {
    const target = el.locator('button').first(),
      name = await target.getAttribute('aria-label');
    if (i === 0) {
      const cdp = await p.context().newCDPSession(p);
      const box = await target.boundingBox();
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: box.x + 12, y: box.y + 12 }],
      });
      await p.waitForSelector('dialog[open]', { timeout: 3000 });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else if (i % 2) await target.tap();
    else await target.press('Enter');
    const dialog = p.locator('dialog[open]');
    await dialog.locator('strong').waitFor();
    const body = await dialog.innerText();
    rows.push({ name, body, via: i === 0 ? 'hold' : i % 2 ? 'tap' : 'keyboard' });
    if (i === 0) await p.screenshot({ path: out + '/press.jpg' });
    await dialog.getByText('收起').click();
  }
  assert.deepEqual(errors, []);
  for (const row of rows) {
    assert(
      row.body.includes(row.name.slice(2)) && row.body.includes('用于') && row.body.includes('可从'),
      row.body,
    );
  }
} finally {
  fs.writeFileSync(out + '/check.json', JSON.stringify({ paths, items, errors, rows }, null, 2));
  await browser.close();
  await server.close();
}
