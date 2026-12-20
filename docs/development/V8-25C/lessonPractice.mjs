import { loadavg } from 'node:os';
import { setTimeout as wait } from 'node:timers/promises';
import { createRequire } from 'node:module';
import { preview } from 'vite';
import fs from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const [dist, fixtures, out, ...subset] = process.argv.slice(2);
const { chromium } = createRequire(import.meta.url)(process.env.PW_PATH);
const server = await preview({
  configFile: false,
  publicDir: false,
  build: { outDir: resolve(dist) },
  preview: { host: '127.0.0.1', port: 0 },
});
const url = 'http://127.0.0.1:' + server.httpServer.address().port;
while (loadavg()[0] >= 70) await wait(15000);
const browser = await chromium.launch();
const systems =
  'meridian combat gear arena school alchemy clones sect cave market codex refining talents laws prestige'.split(
    ' ',
  );
const report = [];
fs.mkdirSync(out, { recursive: true });
try {
  for (const phone of process.env.PHONE ? [process.env.PHONE === 'yes'] : [false, true]) {
    const viewport = phone ? { width: 390, height: 844 } : { width: 1280, height: 800 };
    const ctx = await browser.newContext({
      viewport,
      hasTouch: phone,
      isMobile: phone,
      reducedMotion: 'reduce',
      serviceWorkers: 'block',
      recordVideo: process.env.STILLS
        ? undefined
        : { dir: out, size: { width: viewport.width / 2, height: viewport.height / 2 } },
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(35000);
    const faults = [];
    p.on('pageerror', (e) => faults.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') faults.push(m.text());
    });
    await p.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
    await p.clock.setFixedTime(1780056000000);
    await p.addInitScript(() => {
      const seed = sessionStorage.getItem('lessonSeed');
      if (seed) localStorage.setItem('wendao_changsheng_save_v1', seed);
    });
    await p.goto(url);
    for (const task of subset.length
      ? subset
      : ['alchemy', 'warm', 'cave', 'breakthrough', 'arena', 'grow', 'forge', 'contract']) {
      const scene =
        task === 'warm'
          ? 'alchemy'
          : task === 'breakthrough'
            ? 'meridian'
            : ['grow', 'forge', 'contract'].includes(task)
              ? 'gear'
              : task;
      const row = { phone, task, actions: [], images: [] };
      report.push(row);
      const prefix = (phone ? 'phone' : 'desktop') + '-' + task;
      const snap = async (name) => {
        const file = prefix + '-' + name + '.jpg';
        row.images.push(file);
        await p.screenshot({ path: out + '/' + file, quality: 77 });
      };
      const L = (s) => p.locator(s).first();
      const act = async (selector) => {
        const l = L(selector);
        await l.waitFor();
        row.actions.push({
          selector,
          control: await l.evaluate((e) => [e.outerHTML.slice(0, 210), e.textContent.slice(0, 90)]),
          hint: await p.locator('.sd-spot-tip').allTextContents(),
        });
        if (phone) await l.tap();
        else await l.click();
      };
      try {
        const seed = JSON.parse(
          fs.readFileSync(fixtures + '/' + (task === 'breakthrough' ? 'lessonUsed.json' : 'sword.v21.json')),
        );
        Object.assign(seed, { unlockedSystems: systems, sceneIntrosSeen: systems, relicEssence: 9 });
        seed.alchemy.autoCraft = task === 'warm';
        seed.lastSavedAt = 1780056000000;
        if (task === 'contract') {
          // Only a controlled, previous real run can supply the used original for this exercise.
          const used = JSON.parse(fs.readFileSync(fixtures + '/lessonUsed.json'));
          Object.assign(seed, used, {
            realmIndex: 3,
            lastSavedAt: 1780056000000,
            sceneIntrosSeen: systems,
            unlockedSystems: systems,
            relicEssence: 9,
          });
        }
        await p.evaluate((s) => sessionStorage.setItem('lessonSeed', JSON.stringify(s)), seed);
        await p.reload();
        await p.waitForSelector('.hub-mountain');
        const dock = '[data-hub-entry=dock-' + scene + ']';
        if (await L(dock).isVisible()) await act(dock);
        else {
          await act('[data-hub-entry=gates]');
          await act('[data-route=' + scene + ']');
        }
        await p.waitForSelector('.scene-info-btn');
        await p.waitForTimeout(420);
        if (await p.locator('dialog[open]').count()) await p.keyboard.press('Escape');
        if (task === 'contract') await act('[data-original="old:relic_wooden_sword"]');
        const enter = async () => {
          await act('.scene-info-btn');
          await act(
            scene === 'gear' || scene === 'meridian'
              ? '[data-course=' + task + ']'
              : 'button:has-text("在画面上指给我看")',
          );
          await p.waitForSelector('.sd-spot-frame');
        };
        await enter();
        await snap('focus');
        row.negative = await p.evaluate(() => ({
          confirmations: document.querySelectorAll(
            '[data-lesson-outcome=confirmed],[data-arena-verdict=confirmed]',
          ).length,
          focus: document.activeElement.outerHTML.slice(0, 148),
        }));
        assert.equal(row.negative.confirmations, 0);
        await p.keyboard.press('Escape');
        await p.waitForSelector('.sd-spot-frame', { state: 'detached' });
        await enter();
        if (scene === 'alchemy') {
          if (task === 'warm') await p.waitForSelector('.hearth[data-kiln-step=warm]');
          await act('.hearth');
          await p.waitForSelector('.hearth[data-kiln-step=wait],.hearth[data-kiln-step=early]');
          await snap('control');
          await p.waitForSelector('.hearth[data-kiln-step=press]');
          await p.waitForSelector('.sd-spot-tip:has-text("就是现在")');
          await act('.hearth');
        } else if (task === 'cave') {
          if (await L('[data-cave-tool=build][aria-pressed=false]').isVisible())
            await act('[data-cave-tool=build]');
          await p.waitForSelector('[data-study-link] .guide-spotlight');
          await act('.guide-spotlight');
          await p.waitForSelector('.plot-decision .ink-primary');
          await snap('price');
          await act('.plot-decision .ink-primary');
          await act('[data-cave-tool=study]');
        } else if (task === 'breakthrough') await act('[data-guide=breakthrough]');
        else if (task === 'arena') {
          await act('[data-guide=arena-ladder]');
          await p.waitForSelector('[data-arena-verdict=confirmed]', { state: 'attached', timeout: 40000 });
        } else {
          await act('.guide-spotlight');
          await p.waitForTimeout(250);
          await act('.guide-spotlight');
          await snap('preview');
          await act(task === 'forge' ? '[data-try-shape]' : '[data-relic-confirm]');
        }
        if (task === 'breakthrough') {
          row.realmBefore = seed.realmIndex;
          row.realmAfter = await p.evaluate(
            () => JSON.parse(localStorage.getItem('wendao_changsheng_save_v1')).realmIndex,
          );
          assert.equal(row.realmBefore, 0);
          assert.equal(row.realmAfter, 1);
          await p.waitForSelector('[data-guide=breakthrough]:has-text("冲关")');
        }
        if (task !== 'arena' && !(task === 'breakthrough' && process.env.FIRST_ROUND))
          await p.waitForSelector('[data-lesson-outcome=confirmed]');
        row.result = await p.evaluate(
          () =>
            document.querySelector('.realm-celebration h3')?.innerText ||
            document.querySelector('[data-lesson-outcome]')?.innerText ||
            document.querySelector('[data-arena-verdict]')?.dataset.arenaVerdict,
        );
        await snap('result');
        row.ok = true;
      } catch (e) {
        row.error = e.message.slice(0, 290);
        row.screen = (await p.locator('body').innerText()).slice(-400);
        await snap('error');
      }
      row.errors = faults.splice(0);
      console.log(prefix, row.error || row.result, row.screen || '', row.errors);
      fs.writeFileSync(out + '/report.json', JSON.stringify(report, null, 2));
    }
    const video = p.video();
    await ctx.close();
    if (video) fs.renameSync(await video.path(), out + '/' + (phone ? 'phone' : 'desktop') + '.webm');
  }
  assert(report.every((r) => r.ok && !r.errors.length));
} finally {
  await browser.close();
  await server.close();
}
