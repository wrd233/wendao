// Nonpersistent browser contexts. Refuse only writes to this context's save slot.
import { createRequire } from 'node:module';
import { preview } from 'vite';
import { resolve } from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const [dist, fixtures, out] = process.argv.slice(2);
const seed = JSON.parse(fs.readFileSync(fixtures + '/sword.v21.json'));
const key = 'wendao_changsheng_save_v1';
const server = await preview({
  configFile: false,
  publicDir: false,
  build: { outDir: resolve(dist) },
  preview: { host: '127.0.0.1', port: 0 },
});
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
const browser = await createRequire(import.meta.url)(process.env.PW_PATH).chromium.launch();
fs.mkdirSync(out, { recursive: true });
try {
  for (const phone of [false, true]) {
    const ctx = await browser.newContext({
      viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      hasTouch: phone,
      isMobile: phone,
      serviceWorkers: 'block',
      storageState: {
        cookies: [],
        origins: [{ origin, localStorage: [{ name: key, value: JSON.stringify(seed) }] }],
      },
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(45000);
    const prefix = out + '/' + (phone ? 'phone' : 'desktop');
    const data = { phone, errors: [], actions: [] };
    p.on('pageerror', (e) => data.errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') data.errors.push(m.text());
    });
    await p.clock.setFixedTime(seed.lastSavedAt);
    const act = async (s) => {
      data.actions.push(s);
      await p.locator(s).first()[phone ? 'tap' : 'click']();
    };
    const snap = async (name) => {
      data[name] = await p.evaluate((k) => {
        const s = JSON.parse(localStorage.getItem(k));
        return {
          stones: s.spiritStones,
          level: s.relicLifetime?.items[0].enhance ?? 0,
          tracking: s.tracking,
          refused: window.refused ?? 0,
          text: document.body.innerText.slice(-520),
        };
      }, key);
      await p.screenshot({ path: prefix + '-' + name + '.jpg' });
    };
    const hall = async () => {
      await p.goto(origin);
      await act('[data-hub-entry=dock-gear]:visible');
      await p.waitForSelector('.zz');
    };
    const quote = async () => {
      await act('.zz button:text-is("温养")');
      await act('[data-relic-grow]');
      await p.waitForSelector('[data-confirm]');
    };
    try {
      await p.goto(origin);
      await act('.hub-quest-slip');
      await act('.track-options summary');
      await act('.track-options button:text-is("自由修行")');
      await snap('untracked');
      assert.equal(data.untracked.tracking, 'off');
      await hall();
      await act('.scene-info-btn');
      await act('[data-course=grow]');
      await p.waitForSelector('.guide-spotlight');
      await p.keyboard.press('Escape');
      await p.waitForFunction(() => document.activeElement?.matches('.scene-info-btn'));
      data.returnFocus = true;
      await quote();
      await snap('before');
      await p.evaluate((k) => {
        const set = Storage.prototype.setItem;
        window.refused = 0;
        Storage.prototype.setItem = function (name, value) {
          if (this === localStorage && name === k) {
            window.refused++;
            throw new DOMException('isolated write fault', 'QuotaExceededError');
          }
          return set.call(this, name, value);
        };
      }, key);
      await act('[data-confirm]');
      await p.waitForSelector('#save-pane-local [role=status]:has-text("本地存储暂不可写")');
      await snap('refused');
      assert(data.refused.refused > 0);
      assert.deepEqual([data.refused.stones, data.refused.level], [4000, 0]);
      await act('button:text-is("读取最新存档")');
      await act('[data-hub-entry=dock-gear]:visible');
      await p.waitForSelector('.zz');
      await quote();
      await act('[data-confirm]');
      await p.waitForSelector('.debit');
      await snap('recovered');
      await hall();
      await snap('reload');
      for (const r of [data.recovered, data.reload])
        assert.deepEqual([r.stones, r.level, r.tracking], [3988, 1, 'off']);
      assert.deepEqual(data.errors, []);
    } catch (e) {
      await snap('failure');
      throw e;
    } finally {
      fs.writeFileSync(prefix + '.json', JSON.stringify(data, null, 2));
      await ctx.close();
    }
  }
} finally {
  await browser.close();
  await server.close();
}
