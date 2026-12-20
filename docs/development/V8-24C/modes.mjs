import { createRequire } from 'node:module';
import { preview } from 'vite';
import { resolve } from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const [dist, out, fixture] = process.argv.slice(2);
const key = 'wendao_changsheng_save_v1';
const seed = JSON.parse(fs.readFileSync(fixture));
const server = await preview({
  configFile: false,
  publicDir: false,
  build: { outDir: resolve(dist) },
  preview: { host: '127.0.0.1', port: 0 },
});
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
const browser = await createRequire(import.meta.url)(process.env.PW_PATH).chromium.launch();
console.log(browser.version());
fs.mkdirSync(out, { recursive: true });
const rows = [];
try {
  for (const phone of [true, false])
    for (const mode of ['rich', 'eco', 'still']) {
      const name = (phone ? 'phone' : 'desktop') + '-' + mode;
      const ctx = await browser.newContext({
        viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 },
        hasTouch: phone,
        isMobile: phone,
        reducedMotion: mode === 'still' ? 'reduce' : 'no-preference',
        storageState: {
          cookies: [],
          origins: [
            {
              origin,
              localStorage: [
                { name: key, value: JSON.stringify(seed) },
                { name: 'wendao:ink-power', value: mode },
              ],
            },
          ],
        },
      });
      const p = await ctx.newPage();
      const row = { name, errors: [] };
      rows.push(row);
      p.on('pageerror', (e) => row.errors.push(e.message));
      // Playwright's clock replaces Resource Timing, which the PWA needs for first-visit caching.
      await p.addInitScript((at) => {
        const WallClock = Date;
        window.Date = new Proxy(WallClock, {
          get: (target, prop) => (prop === 'now' ? () => at : Reflect.get(target, prop)),
          construct: (target, args) => Reflect.construct(target, args.length ? args : [at]),
          apply: () => new WallClock(at).toString(),
        });
      }, seed.lastSavedAt);
      p.setDefaultTimeout(35000);
      const shot = (s) => p.screenshot({ path: out + '/' + name + '-' + s + '.jpg', quality: 88 });
      const click = async (selector) => {
        const target = p.locator(selector).first();
        if (phone) await target.tap();
        else {
          await target.focus();
          await p.keyboard.press('Enter');
        }
      };
      const open = async () => {
        await p.goto(origin);
        await click('[data-hub-entry=dock-gear]:visible');
        await p.waitForSelector('.zz');
      };
      try {
        await open();
        await p.waitForFunction(() => !!navigator.serviceWorker?.controller);
        await click('.zz button:has-text("问道")');
        await p.waitForSelector('.zz .sd-spot-frame');
        await p.waitForTimeout(500);
        await shot('help');
        row.profile = await p.locator('html').getAttribute('data-ink-power');
        assert.equal(row.profile, mode);
        await p.keyboard.press('Escape');
        await p.waitForSelector('.zz .sd-spot-frame', { state: 'detached' });
        await click('.zz section .main');
        await click('.zz section .main');
        await click('.zz [data-confirm]');
        await p.waitForSelector('.zz [role=status]');
        await shot('online');
        const read = () =>
          p.evaluate((key) => {
            const s = JSON.parse(localStorage.getItem(key));
            return { stones: s.spiritStones, items: s.relicLifetime.items, slots: s.relicLifetime.slots };
          }, key);
        row.online = await read();
        assert.equal(row.online.items[0].enhance, 1);
        await p.waitForTimeout(1000);
        row.resources = await p.evaluate(async () => {
          const all = performance
            .getEntriesByType('resource')
            .map((e) => e.name)
            .filter((x) => x.includes('/assets/'));
          const missing = [];
          for (const url of all) if (!(await caches.match(url))) missing.push(url.split('/').pop());
          return { all: all.map((url) => url.split('/').pop()), missing };
        });
        console.log(name, row.resources.missing);
        assert(row.resources.all.some((f) => f.startsWith('Stage-')));
        await ctx.setOffline(true);
        await p.reload();
        await click('[data-hub-entry=dock-gear]:visible');
        await p.waitForSelector('.zz');
        await shot('offline');
        row.offline = await read();
        assert.deepEqual(row.online, row.offline);
        await click('.zz section .main');
        await click('.zz section .main');
        await click('.zz [data-confirm]');
        await p.waitForSelector('.zz [role=status]');
        row.next = await read();
        assert.equal(row.next.items[0].enhance, 2);
        assert.deepEqual(row.errors, []);
        row.ok = true;
      } catch (e) {
        row.error = e.message.slice(0, 350);
        await shot('error').catch(() => {});
      } finally {
        console.log(name, row.ok, row.error);
        fs.writeFileSync(out + '/modes.json', JSON.stringify(rows, null, 2));
        await ctx.close();
      }
    }
  assert(rows.every((r) => r.ok));
  for (const r of rows) assert.deepEqual(r.next, rows[0].next);
} finally {
  await browser.close();
  await server.close();
}
