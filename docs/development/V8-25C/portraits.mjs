// Controlled V21 starts only. All writes after navigation go through actual game controls.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { preview } from 'vite';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
const [dist, out, fixtures, ...cases] = process.argv.slice(2);
const packed = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
export {readLifetime} from './src/engine/natalCraft/lifetime/core'
export {collectRelics} from './src/engine/equipmentCollection'
export {crossLife23} from './src/engine/natalCraft/lifetime/carry'
export {parseSave} from './src/engine/saveEngine'
`,
  },
  platform: 'node',
  format: 'esm',
  bundle: true,
  write: false,
  define: { 'import.meta.env.DEV': 'false', 'import.meta.env.PROD': 'true' },
});
const { readLifetime, collectRelics, crossLife23, parseSave } = await import(
  'data:text/javascript;base64,' + Buffer.from(packed.outputFiles[0].contents).toString('base64')
);
const key = 'wendao_changsheng_save_v1',
  bamboo = 'relic_wooden_sword',
  species = [bamboo, 'relic_silk_sword', 'relic_iron_cleaver', 'relic_water_mirror'];
const load = (name) => JSON.parse(fs.readFileSync(fixtures + '/' + name + '.v21.json'));
const sword = load('sword'),
  s = load('sect0');
const gallery = { ...s, ...collectRelics(s, species.slice(1)) };
const after = crossLife23(
  s,
  { ...s, reincarnationCount: s.reincarnationCount + 1, phantomRelicIds: [bamboo] },
  [bamboo],
);
const seeds = { gallery, after, sword, rites: { ...s, spiritStones: 90000, spirit: 4400, relicEssence: 12 } };
fs.mkdirSync(out, { recursive: true });
const server = await preview({
  configFile: false,
  publicDir: false,
  build: { outDir: resolve(dist) },
  preview: { host: '127.0.0.1', port: 0 },
});
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
const browser = await createRequire(import.meta.url)(process.env.PW_PATH).chromium.launch();
async function run(name, phone) {
  const file = out + '/' + (phone ? 'phone' : 'desktop') + '-' + name;
  const seed = seeds[name],
    viewport = phone ? { width: 390, height: 844 } : { width: 1280, height: 800 };
  assert(parseSave(JSON.stringify(seed), seed.lastSavedAt));
  const recordVideo =
    process.env.VIDEO && ['rites', 'sword'].includes(name)
      ? { dir: out, size: phone ? { width: 292, height: 632 } : { width: 640, height: 400 } }
      : undefined;
  const ctx = await browser.newContext({
    viewport,
    isMobile: phone,
    hasTouch: phone,
    recordVideo,
    storageState: {
      cookies: [],
      origins: [{ origin, localStorage: [{ name: key, value: JSON.stringify(seed) }] }],
    },
  });
  const p = await ctx.newPage(),
    errors = [],
    log = [];
  p.setDefaultTimeout(45000);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text());
  });
  await p.clock.setFixedTime(seed.lastSavedAt);
  const press = async (selector) => {
    const loc = p.locator(selector).first();
    log.push({ selector, at: Date.now(), box: await loc.boundingBox() });
    await loc[phone ? 'tap' : 'click']();
  };
  const action = (text) => press('.zz button:text-is("' + text + '")');
  const pay = () => press('[data-confirm]');
  const snap = async (label) => {
    await p.waitForTimeout(260);
    const row = await p.evaluate((key) => {
      const s = JSON.parse(localStorage.getItem(key)),
        z = document.querySelector('.zz');
      return {
        book: s.relicLifetime,
        stones: s.spiritStones,
        essence: s.relicEssence,
        text: document.body.innerText,
        id: z?.dataset.relicId,
        shape: z?.querySelector('.heirloom')?.dataset,
        scroll: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
        moment: z?.dataset.moment,
        items: [...document.querySelectorAll('[data-original]')].map((el) => [
          el.dataset.original,
          el.getAttribute('aria-label'),
          el.offsetWidth,
        ]),
      };
    }, key);
    await p.screenshot({ path: file + '-' + label + '.jpg', quality: 88 });
    log.push({ label, ...row });
    console.log(file.split('/').pop(), label, row.id, row.stones, row.moment);
    assert.equal(row.scroll[0], viewport.width);
    return row;
  };
  const hall = async () => {
    await p.goto(origin);
    await p.waitForSelector('[data-hub-entry]');
    await p.waitForTimeout(700);
    if (await p.locator('[data-hub-entry=dock-gear]:visible').count())
      await press('[data-hub-entry=dock-gear]:visible');
    else {
      await press('[data-hub-entry=gates]');
      await press('[data-route=gear]');
    }
    await p.waitForSelector('.zz');
    if (await p.locator('.scene-intro-enter:visible').count()) await press('.scene-intro-enter:visible');
  };
  try {
    await hall();
    if (name === 'gallery') {
      for (const id of species) {
        await press('[data-weapon=' + id + ']');
        const row = await snap(id);
        assert(row.shape);
        assert.equal(row.id, readLifetime(seed).items.find((o) => o.species === id).id);
      }
    } else if (name === 'after') {
      const row = await snap('projection');
      assert.match(row.text, /投影/);
      assert.equal(row.book.items[0].phase, 'projection');
      assert.equal(row.book.items[0].carryWitness, true);
      assert.equal(await p.locator('[data-relic-grow]').count(), 0);
      await action('器传');
      await snap('history');
    } else if (name === 'sword') {
      await snap('start');
      await action('温养');
      await action('强化');
      await snap('quote');
      await press('[data-cancel]');
      assert.equal((await snap('cancel')).stones, 4000);
      await action('强化');
      await pay();
      const first = await snap('sharpen');
      assert.equal(first.stones, 3988);
      assert.equal(first.book.items[0].enhance, 1);
      await press('.debit summary');
      assert.match((await snap('receipt')).text, /4000 → 3988/);
      await action('器传');
      await press('.zz summary:has-text("静观旧影")');
      await action('砺刃');
      const replay = await snap('silent');
      assert.deepEqual(replay.book, first.book);
      assert.equal(replay.stones, first.stones);
      if (await p.locator('.memory').count()) await press('.memory');
      await action('温养');
      for (let i = 0; i < 2; i++) {
        await action('另铸青竹剑');
        await pay();
      }
      for (const id of [first.id, 'r1', 'r2']) {
        await press('[data-original="' + id + '"]');
        const row = await snap('stamp' + (id === first.id ? '0' : id));
        assert.equal(row.id, id);
        assert.equal(row.items.length, 3);
      }
    } else if (name === 'rites') {
      await snap('bare');
      await action('温养');
      for (let n = 1; n <= 9; n++) {
        await press('.zz summary:has-text("铭文")');
        await action('银纹');
        await pay();
        const guard = p.locator('button:has-text("神识护持")');
        await guard.waitFor();
        for (let k = 0; k < 9; k++) {
          if (await p.getByText('收回法宝').count()) break;
          await guard[phone ? 'tap' : 'click']({ timeout: 6000 }).catch(() => {});
        }
        await press('button:has-text("收回法宝")');
        const row = await snap('scar' + n);
        assert.equal(row.book.items[0].scars.length, n);
        if (n === 1) {
          await action('立契');
          await action('与此器立契');
          await snap('offer');
          await pay();
          const bound = await snap('seal');
          assert.equal(bound.book.contract, bound.id);
        } else await action('归鞘');
        if ([1, 4, 9].includes(n)) await snap('unspent' + n);
        await action('雷痕');
        await press('.zz article:last-of-type button:text-is("炼化")');
        await pay();
        if ([1, 4, 9].includes(n)) {
          await action('自由炼器');
          await action('细调');
          await action('自动全取');
          await action('收起');
          await action('落锤');
          await snap('strike' + n);
          await pay();
          await action('归鞘');
          const row = await snap('storm' + n);
          assert.equal(row.book.items[0].installed.sources.length, n);
          assert.equal(+row.shape.sources, n);
        }
        if (n < 9) await action('温养');
      }
      await hall();
      const end = await snap('reload');
      assert.equal(end.book.items[0].installed.sources.length, 9);
      await action('器传');
      await snap('remember');
      await press('.zz button:has-text("全部经历")');
      await snap('all');
      await press('.zz summary:has-text("静观旧影")');
      for (const text of ['结契', '渡劫']) {
        await action(text);
        const row = await snap('again' + text);
        assert.equal(row.stones, end.stones);
        assert.deepEqual(row.book, end.book);
      }
    }
    assert.deepEqual(errors, []);
  } catch (e) {
    errors.push(e.message);
    await snap('failure').catch(() => {});
    throw e;
  } finally {
    fs.writeFileSync(file + '.json', JSON.stringify({ seed, errors, log }));
    await ctx.close();
    if (p.video()) {
      await p.video().saveAs(file + '.webm');
      await p.video().delete();
    }
  }
}
try {
  for (const name of cases.length ? cases : Object.keys(seeds))
    for (const phone of [true, false]) await run(name, phone);
} finally {
  await browser.close();
  await server.close();
}
