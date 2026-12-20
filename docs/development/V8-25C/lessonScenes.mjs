// Controlled V21. Focus checks, native drill, Dao routing and a separate first gesture after reopening.
import { createRequire } from 'node:module';
import { preview } from 'vite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
const [dist, fixtures, out, ...subset] = process.argv.slice(2);
const { chromium } = createRequire(import.meta.url)(process.env.PW_PATH);
const server = await preview({
  configFile: false,
  publicDir: false,
  build: { outDir: resolve(dist) },
  preview: { host: '127.0.0.1', port: 0 },
});
const browser = await chromium.launch();
const url = 'http://127.0.0.1:' + server.httpServer.address().port;
fs.mkdirSync(out, { recursive: true });
const systems =
  'meridian combat gear arena school alchemy clones sect cave market codex refining talents laws prestige'.split(
    ' ',
  );
const seed = {
  ...JSON.parse(fs.readFileSync(fixtures + '/sword.v21.json')),
  sceneIntrosSeen: systems,
  unlockedSystems: systems,
  realmIndex: 11,
  ascensionCount: 1,
  immortalRank: 5,
};
const rows = [];
try {
  for (const phone of process.env.PHONE ? [process.env.PHONE === 'yes'] : [false, true]) {
    const ctx = await browser.newContext({
      viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      hasTouch: phone,
      isMobile: phone,
      reducedMotion: 'reduce',
      serviceWorkers: 'block',
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(60000);
    await p.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
    await p.clock.setFixedTime(seed.lastSavedAt);
    await p.addInitScript((s) => localStorage.setItem('wendao_changsheng_save_v1', JSON.stringify(s)), seed);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    const act = async (l) => {
      await l.waitFor({ state: 'visible' });
      if (phone) await l.tap();
      else {
        await l.focus();
        await p.keyboard.press('Enter');
      }
    };
    for (const id of subset.length ? subset : systems) {
      const row = { phone, id };
      rows.push(row);
      try {
        await p.goto(url);
        await p.waitForSelector('.hub-mountain');
        if (id === 'meridian') await p.screenshot({ path: out + '/end-' + phone + '.jpg' });
        const dock = p.locator('[data-hub-entry=dock-' + id + ']');
        if (await dock.isVisible()) await act(dock);
        else {
          await act(p.locator('[data-hub-entry=gates]'));
          await act(p.locator('[data-route=' + id + ']'));
        }
        const info = p.locator('.scene-info-btn');
        await info.waitFor();
        await p.waitForTimeout(350);
        if (await p.locator('dialog[open]').count()) await p.keyboard.press('Escape');
        if (id === 'prestige') {
          if (!(await p.locator('[data-ferry-coach]').count()))
            await act(p.getByText('回渡口', { exact: true }).first());
          await act(p.locator('[data-ferry-coach]'));
          await act(p.locator('[data-ferry-try]'));
          await p.screenshot({ path: out + '/' + id + phone + '-spot.jpg' });
          await p.keyboard.press('Escape');
          await p.waitForSelector('.ferry-inquiry', { state: 'detached' });
          row.ok = true;
          row.native = 'ferry';
        } else {
          await act(info);
          await p.waitForSelector('dialog[open]');
          await p.screenshot({ path: out + '/' + id + phone + '-help.jpg' });
          {
            await act(p.getByText('在画面上指给我看'));
            await p.waitForSelector('.guide-spotlight');
            row.anchor = await p.locator('.guide-spotlight').evaluate((el) => ({
              class: el.className,
              tag: el.tagName,
              guide: el.dataset.guide,
              focus: el.contains(document.activeElement),
              count: document.querySelectorAll('dialog[open]').length,
            }));
            assert.equal(row.anchor.count, 0);
            assert(row.anchor.focus);
            await p.waitForSelector('.sd-spot-frame');
            await p.waitForTimeout(320);
            row.geometry = await p.evaluate(() => {
              const box = (s) => document.querySelector(s).getBoundingClientRect();
              const a = box('.sd-spot-frame'),
                b = box('.sd-spot-tip');
              return {
                count: document.querySelectorAll('.sd-spot-frame').length,
                inside: b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth,
                overlap:
                  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
                  Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)),
              };
            });
            assert.equal(row.geometry.count, 1);
            assert(row.geometry.inside);
            assert.equal(row.geometry.overlap, 0);
            await p.screenshot({ path: out + '/' + id + phone + '-spot.jpg' });
          }
          await p.keyboard.press('Escape');
          await p.waitForSelector('.guide-spotlight', { state: 'detached' });
          await act(info);
          await p.waitForSelector('dialog[open]');
          await p.keyboard.press('Escape');
          await p.waitForSelector('dialog[open]', { state: 'detached' });
          row.focus = await p.evaluate(() => document.activeElement.className);
          if (['gear', 'alchemy', 'sect', 'market', 'talents', 'meridian', 'cave'].includes(id)) {
            await act(p.locator('.singularity-stamp').first());
            await act(p.getByText('指点下一步', { exact: true }));
            await p.waitForSelector('.sd-spot-frame');
            await p.waitForTimeout(420);
            await p.screenshot({ path: out + '/' + id + phone + '-dao.jpg' });
            row.dao = await p.locator('.dao-advance').innerText();
            await act(p.locator('.dao-advance'));
            await p.waitForTimeout(450);
            row.arrival = await p.evaluate(() => ({
              scene: document.querySelector('.game-scene')?.dataset.scene,
              sheet: document.querySelector('dialog[open]')?.dataset.sheet,
              focus: document.activeElement.outerHTML.slice(0, 160),
            }));
            await p.screenshot({ path: out + '/' + id + phone + '-arrival.jpg' });
          }
          // Repeat from the same control state, take the highlighted action, then record its destination.
          await p.goto(url);
          await p.waitForSelector('.hub-mountain');
          if (await dock.isVisible()) await act(dock);
          else {
            await act(p.locator('[data-hub-entry=gates]'));
            await act(p.locator('[data-route=' + id + ']'));
          }
          await info.waitFor();
          await p.waitForTimeout(350);
          if (await p.locator('dialog[open]').count()) await p.keyboard.press('Escape');
          await act(info);
          await act(p.getByText('在画面上指给我看'));
          await p.waitForSelector('.sd-spot-frame');
          row.first = await p.locator('.guide-spotlight').evaluate((el) => el.outerHTML.slice(0, 220));
          await act(p.locator('.guide-spotlight'));
          await p.waitForTimeout(480);
          row.result = (await p.locator('body').innerText()).slice(-200);
          await p.screenshot({ path: out + '/' + id + phone + '-acted.jpg', quality: 72 });
          row.ok = true;
        }
      } catch (e) {
        row.error = e.message.slice(0, 220);
        row.screen = (await p.locator('body').innerText()).slice(-120);
        await p.screenshot({ path: out + '/' + id + phone + '-error.jpg' }).catch(() => {});
      }
      row.errors = errors.splice(0);
      console.log(JSON.stringify(row));
      fs.writeFileSync(out + '/report.json', JSON.stringify(rows, null, 2));
    }
    await ctx.close();
  }
  assert(rows.every((r) => r.ok && !r.errors.length));
} finally {
  await browser.close();
  await server.close();
}
