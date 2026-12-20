import { createRequire } from 'node:module';
import { preview } from 'vite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { build } from 'esbuild';
const [dist, out, choice = 'equip', seed] = process.argv.slice(2);
const { chromium } = createRequire(import.meta.url)(process.env.PW_PATH);
const server = await preview({
  configFile: false,
  publicDir: false,
  build: { outDir: resolve(dist) },
  preview: { host: '127.0.0.1', port: 0 },
});
const browser = await chromium.launch();
fs.mkdirSync(out, { recursive: true });
const when = 1780056000000;
if (seed) {
  const { outputFiles } = await build({
    stdin: {
      contents: `import {createInitialState,serializeSave} from './src/engine/saveEngine';import {seededRandom} from './src/utils/random';export const input=serializeSave(createInitialState(${when},seededRandom(${Number(seed)})),${when})`,
      resolveDir: process.cwd(),
    },
    format: 'esm',
    platform: 'node',
    bundle: true,
    write: false,
    define: { 'import.meta.env.DEV': 'false', 'import.meta.env.PROD': 'true' },
  });
  const { input } = await import(
    'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
  );
  fs.writeFileSync(out + '/initial.json', input);
}
async function walk(phone) {
  const viewport = phone ? { width: 390, height: 844 } : { width: 1280, height: 800 };
  const ctx = await browser.newContext({
    viewport,
    hasTouch: phone,
    isMobile: phone,
    serviceWorkers: 'block',
    recordVideo: { dir: out, size: phone ? { width: 194, height: 422 } : { width: 640, height: 400 } },
  });
  const p = await ctx.newPage(),
    log = [],
    errors = [];
  const path = out + '/' + (phone ? 'phone' : 'desktop');
  p.setDefaultTimeout(90000);
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route('**/*', (r) =>
    r.request().url().startsWith('http://127.0.0.1:') ? r.continue() : r.abort(),
  );
  const snap = async (name) => {
    await p.waitForTimeout(410);
    await p.screenshot({ path: path + '-' + name + '.jpg', quality: 77 });
    const data = await p.evaluate(() => ({
      text: document.body.innerText,
      save: { wendao_changsheng_save_v1: localStorage.getItem('wendao_changsheng_save_v1') },
      carriers: document.querySelector('[data-participants]')?.dataset.participants,
      sources: [...document.querySelectorAll('[data-source-floor]')].map((x) => ({ ...x.dataset })),
      report: { ...document.querySelector('.tf-result')?.dataset },
      trial: { ...document.querySelector('.trial-battle')?.dataset },
      focus: document.activeElement.outerHTML.slice(0, 150),
      scroll: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
      cuts: [...document.querySelectorAll('button,summary')]
        .filter((e) => e.offsetWidth && e.scrollWidth > e.clientWidth + 3 && e.innerText)
        .map((e) => e.innerText),
    }));
    log.push({ name, ...data });
    console.log(phone, name, data.text.slice(-90).replaceAll('\n', ' '), data.cuts);
    assert.deepEqual(data.scroll, [viewport.width, viewport.height]);
  };
  const click = async (s) => {
    log.push({ click: s.toString() });
    await (typeof s === 'string' ? p.locator(s) : p.getByText(s))
      .first()
      [phone ? 'tap' : 'click']({ timeout: 12000 });
  };
  try {
    if (seed) {
      await p.clock.install({ time: when });
      await p.addInitScript(
        ({ input, n }) => {
          if (!localStorage.getItem('wendao_changsheng_save_v1'))
            localStorage.setItem('wendao_changsheng_save_v1', input);
          Math.random = () => {
            n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
            return n / 4294967296;
          };
        },
        { input: fs.readFileSync(out + '/initial.json', 'utf8'), n: Number(seed) },
      );
    }
    await p.goto('http://127.0.0.1:' + server.httpServer.address().port);
    await p.waitForSelector('.hub-quest-slip');
    await snap('home');
    await click('[data-guide=dantian]');
    await snap('qi');
    await p.waitForFunction(
      () =>
        document.querySelector('.hub-quest-slip')?.innerText.includes('穴') &&
        !document.querySelector('.hub-quest-slip')?.innerText.includes('吐纳'),
    );
    await click('.hub-quest-slip');
    await p.waitForSelector('[data-inner-act=unseal]:enabled');
    await snap('node');
    await click('[data-inner-act=unseal]');
    await snap('opened');
    await click(/^归山$/);
    await snap('back');
    await click('.hub-quest-slip');
    await p.waitForSelector('[data-guide=tower-enter]');
    await snap('tower');
    await click('[data-guide=tower-enter]');
    await snap('fight');
    await p.waitForSelector('[data-try-relic][data-pick=true]', { timeout: 180000 });
    await snap('five');
    await click('[data-try-relic][data-pick=true]');
    await snap('compare');
    if (choice === 'keep') {
      await click('.trial-battle button[aria-label^=查看]');
      await snap('identity');
      await click('.trial-battle dialog[open] button');
      await p.waitForSelector('.trial-battle[open]');
      assert.equal(await p.locator('.trial-battle dialog[open]').count(), 0);
    }
    await click(/^同敌试战$/);
    await p.waitForSelector('.trial-battle .duel');
    await snap('same');
    await click('[data-duel=before]');
    await click('[data-duel=slow]');
    await click('[data-duel=replay]');
    await snap('slow');
    await click('[data-duel=key]');
    await snap('key');
    await click('[data-duel=after]');
    await click('[data-trial=' + (choice === 'keep' ? 'keep' : 'equip') + ']');
    await snap('decision');
    if (choice === 'undo') {
      await click('[data-trial=undo]');
      await snap('undo');
    }
    await click('[data-trial=retry]');
    await snap('retry');
    await p.waitForSelector('[data-tower=rematch]', { timeout: 120000 });
    await snap('result');
    assert.equal(await p.locator('[data-try-relic]').count(), 0);

    await click('[data-tower=rematch]');
    if (!(await p.locator('[data-tower=auto]').count())) await click('[data-tower=options]');
    if ((await p.locator('[data-tower=auto]').getAttribute('aria-pressed')) === 'true')
      await click('[data-tower=auto]');
    await snap('manual');
    await click('[data-guide=tower-enter]');
    await p.waitForSelector('[data-tower=retry]');
    await snap('manualOutcome');
    if (await p.locator('button:has-text("回看此战")').count()) {
      await click('button:has-text("回看此战")');
      await p.waitForSelector('[data-review]');
      await snap('review');
      log.push({ review: await p.locator('[data-review]').innerText() });
    }
    await click('[data-tower=retry]');
    await snap('manualRetry');
    await p.waitForSelector('[data-tower=retry]');
    await snap('manualAgain');
    await click(/^归山$/);
    await snap('homeAgain');
    await click(/^仙途录/);
    await snap('quests');
    await p.reload();
    await p.waitForSelector('.hub-breakthrough-seal, .hub-quest-slip');
    await snap('reloaded');
    const saved = JSON.parse(log.at(-1).save.wendao_changsheng_save_v1);
    assert.equal(saved.towerInk.gearPractice, true, 'retry was not persisted');
    assert(!log.at(-1).text.includes('比较新得的法宝'), 'stale comparison on reload');
    assert.deepEqual(errors, []);
  } catch (e) {
    await snap('failure').catch(() => {});
    throw e;
  } finally {
    fs.writeFileSync(path + '.json', JSON.stringify({ log, errors }));
    await ctx.close();
    await p.video().saveAs(path + '.webm');
    await p.video().delete();
  }
}
try {
  for (const x of await Promise.allSettled([walk(false), walk(true)])) if (x.reason) throw x.reason;
} finally {
  await browser.close();
  await server.close();
}
