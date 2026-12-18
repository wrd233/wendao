import { preview } from 'vite';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
const [dist, out, fixture, phase] = process.argv.slice(2),
  key = 'wendao_changsheng_save_v1';
const server = await preview({
  configFile: false,
  publicDir: false,
  build: { outDir: resolve(dist) },
  preview: { host: '127.0.0.1', port: 0 },
});
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
if (phase === 'pupil') {
  const { build } = await import('esbuild');
  const pack = await build({
    stdin: { contents: "export {actLives} from './src/engine/chronicle/lives'", resolveDir: process.cwd() },
    platform: 'node',
    format: 'esm',
    bundle: true,
    write: false,
    define: { 'import.meta.env.DEV': 'false', 'import.meta.env.PROD': 'true' },
  });
  const { actLives } = await import(
    'data:text/javascript;base64,' + Buffer.from(pack.outputFiles[0].contents).toString('base64')
  );
  const initial = JSON.parse(fs.readFileSync(fixture));
  const admission = actLives(initial, { type: 'admit', id: '1:qingxuan' });
  assert(admission?.lives.students.length);
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(out + '/admission.json', JSON.stringify({ ...initial, ...admission }));
}
if (phase === 'silk') {
  const { build } = await import('esbuild');
  const bundle = await build({
    stdin: {
      contents: "export {collectRelics} from './src/engine/equipmentCollection'",
      resolveDir: process.cwd(),
    },
    platform: 'node',
    format: 'esm',
    bundle: true,
    write: false,
    define: { 'import.meta.env.DEV': 'false', 'import.meta.env.PROD': 'true' },
  });
  const { collectRelics } = await import(
    'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64')
  );
  const base = JSON.parse(fs.readFileSync(fixture));
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(
    out + '/silk.json',
    JSON.stringify({ ...base, ...collectRelics(base, ['relic_silk_sword']) }),
  );
}
const browser = await createRequire(import.meta.url)(process.env.PW_PATH).chromium.launch();
fs.mkdirSync(out, { recursive: true });
async function play(phone) {
  const viewport = phone ? { width: 390, height: 844 } : { width: 1280, height: 800 };
  const base = JSON.parse(
    fs.readFileSync(
      phase === 'pupil' ? out + '/admission.json' : phase === 'silk' ? out + '/silk.json' : fixture,
    ),
  );
  if (phase === 'trial') {
    // Controlled scene access only. The fifth-floor export hasn't unlocked the hall.
    base.unlockedSystems = [...new Set([...base.unlockedSystems, 'gear'])];
  }
  if (phase === 'nine') {
    base.spiritStones = 90000;
    base.spirit = 4400;
    base.relicEssence = 12;
  }
  if (phase === 'donor') base.relicEssence = 8;
  if (phase === 'rite') {
    base.spirit = 2600;
    base.relicEssence = 8;
  }
  const ctx = await browser.newContext({
    viewport,
    isMobile: phone,
    hasTouch: phone,
    recordVideo: process.env.STILLS ? undefined : { dir: out, size: viewport },
    storageState: {
      cookies: [],
      origins: [{ origin, localStorage: [{ name: key, value: JSON.stringify(base) }] }],
    },
  });
  const p = await ctx.newPage(),
    log = [],
    errors = [],
    file = out + '/' + (phone ? 'phone' : 'desktop');
  await p.clock.setFixedTime(base.lastSavedAt);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text());
  });
  await p.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
  p.setDefaultTimeout(16000);
  const snap = async (name) => {
    await p.waitForTimeout(430);
    await p.screenshot({ path: file + '-' + name + '.jpg', quality: 90 });
    const entry = await p.evaluate((key) => {
      let s = JSON.parse(localStorage.getItem(key));
      return {
        text: document.body.innerText,
        book: s.relicLifetime,
        stones: s.spiritStones,
        herbs: s.herbs,
        essence: s.relicEssence,
        spirit: s.spirit,
        layout: [...document.querySelectorAll('.zz [data-local-scroll]')].map((e) => [
          e.scrollTop,
          e.scrollHeight,
          e.clientHeight,
        ]),
        buttons: [...document.querySelectorAll('.zz button')]
          .filter((b) => b.offsetWidth && b.getBoundingClientRect().width > 0)
          .map((b) => {
            const r = b.getBoundingClientRect(),
              el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            return [b.innerText, b.contains(el), r.width, r.height];
          }),
        focus: document.activeElement.outerHTML.slice(0, 100),
        scroll: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
      };
    }, key);
    log.push({ name, ...entry });
    console.log(phone, name, entry.text.slice(-110).replaceAll('\n', ' '));
    return entry.book;
  };
  const click = async (selector) => {
    const l = p.locator(selector).first();
    log.push({ selector, time: Date.now(), box: await l.boundingBox() });
    await l[phone ? 'tap' : 'click']();
  };
  const hall = async () => {
    await p.goto(origin);
    await p.waitForSelector('[data-hub-entry]');
    await p.waitForTimeout(700);
    if (await p.locator('[data-hub-entry=dock-gear]:visible').count())
      await click('[data-hub-entry=dock-gear]:visible');
    else {
      await click('[data-hub-entry=gates]');
      await click('[data-route=gear]');
    }
    await p.waitForTimeout(900);
    if (await p.locator('.scene-intro-enter:visible').count()) await click('.scene-intro-enter:visible');
    await p.waitForSelector('.weapon-hall,.zz');
    return snap('hall' + log.length);
  };
  try {
    await hall();
    if (phase === 'composition') {
      await p.addStyleTag({
        content:
          '.zz .armament{transform:rotate(67deg);height:76%}.zz .moon{height:60%;border-radius:55% 50% 55% 60%}.zz .stamp{right:3%;top:7%}',
      });
      await snap('alternative');
      return;
    }
    if (phase === 'base') return;
    const action = async (label) => click('.zz button:text-is("' + label + '")');
    const confirm = () => click('.zz [data-confirm]');
    if (phase === 'pupil') {
      await action('温养');
      await action('另铸青竹剑');
      await confirm();
      const id = (await snap('new')).items.at(-1).id;
      await click('[data-original="' + id + '"]');
      await action('器传');
      await p.getByPlaceholder('为它题名').fill('听潮');
      await action('题名');
      await confirm();
      const fold = async () => click('.zz summary:has-text("传承与师徒")');
      await fold();
      await action('借出');
      await confirm();
      const pupil = 'pupil:' + base.lives.students[0].id;
      assert.equal((await snap('loan')).items.find((x) => x.id === id).holder, pupil);
      await action('收回');
      await confirm();
      assert.equal((await snap('return')).items.find((x) => x.id === id).holder, 'self');
      await fold();
      await action('赠予，失去所有权');
      await snap('offer');
      await confirm();
      assert.equal((await snap('given')).items.find((x) => x.id === id).owner, pupil);
      await hall();
      await click('[data-original="' + id + '"]');
      await action('器传');
      const gift = await snap('proof');
      assert.equal(gift.items.find((x) => x.id === id).name, '听潮');
      assert.equal(gift.items.find((x) => x.id === id).owner, pupil);
      assert.equal(await p.locator('.zz button:text-is("试穿")').count(), 0);
      assert.deepEqual(errors, []);
      return;
    }
    if (phase === 'trial') {
      await click('[data-weapon=relic_wooden_sword]');
      await action('试穿');
      await click('.zz summary:has-text("试战层数")');
      await p.getByLabel('试战层数', { exact: true }).selectOption('5');
      await action('同敌试战');
      await snap('comparison');
      await click('[data-cancel]');
      await click('[data-weapon=relic_silk_sword]');
      await action('温养');
      await action('强化');
      await p.keyboard.press('Escape');
      await p.waitForSelector('[data-confirm]', { state: 'detached' });
      await snap('cancel');
      assert.deepEqual(errors, []);
      return;
    }
    if (phase === 'silk') {
      await click('[data-weapon=relic_silk_sword]');
      await action('试穿');
      await confirm();
      await snap('silk');
      await click('[data-gear=climb]');
      await click('[data-guide=tower-enter]');
      await p.waitForSelector('[data-tower=rematch],[data-tower=retry]', { timeout: 150000 });
      const b = await snap('frontier');
      assert(b.methods.includes('silk-tether'));
      await hall();
      await action('立契');
      await action('与此器立契');
      await confirm();
      await action('自由炼器');
      await p.locator('.weave ~ label select').nth(2).selectOption('1');
      await p.getByLabel('牵引', { exact: true }).check();
      await action('试演');
      await snap('pull');
      await action('落锤');
      await confirm();
      const forged = await snap('fitted');
      assert(forged.items.find((x) => x.id === forged.slots.weapon).installed.shape.tether);
      assert.deepEqual(errors, []);
      return;
    }
    if (phase === 'nine') {
      await action('温养');
      for (let n = 1; n <= 9; n++) {
        await click('.zz summary:has-text("铭文")');
        await action('银纹');
        await confirm();
        const guard = p.locator('button:has-text("神识护持")');
        await guard.waitFor({ timeout: 7500 });
        for (let k = 0; k < 9; k++) {
          if (await p.getByText('收回法宝').count()) break;
          await guard.click({ timeout: 4200 }).catch(() => {});
        }
        await click('button:has-text("收回法宝")');
        const book = await snap('scar' + n);
        assert.equal(book.items[0].scars.length, n);
        assert.equal(book.items[0].scars.at(-1).choice, 'open');
        if (n === 1) {
          await action('立契');
          await action('与此器立契');
          await confirm();
          await action('雷痕');
          for (const [label, expected] of [
            ['暂缓', 'later'],
            ['舍弃', 'declined'],
            ['反悔', 'open'],
            ['炼化', 'taken'],
            ['反悔', 'open'],
          ]) {
            await action(label);
            await confirm();
            assert.equal((await snap('choice' + expected + label)).items[0].scars[0].choice, expected);
          }
          await action('暂缓');
          await confirm();
          await action('温养');
        }
      }
      await action('雷痕');
      await snap('nine');
      await click('.zz article:last-of-type button:text-is("炼化")');
      await confirm();
      const last = await hall();
      assert.equal(last.items[0].scars.at(-1).choice, 'taken');
      assert.equal(last.items[0].scars[0].choice, 'later');
      assert.equal(await p.locator('dialog[open]').count(), 0);
      assert.deepEqual(errors, []);
      return;
    }
    if (phase === 'rite') {
      await action('温养');
      await click('.zz summary:has-text("铭文")');
      await action('银纹');
      await snap('inscribe');
      await confirm();
      const guard = p.locator('button:has-text("神识护持")');
      await guard.waitFor();
      for (let i = 0; i < 9; i++) {
        if (await p.getByText('收回法宝').count()) break;
        await guard.click({ timeout: 4200 }).catch(() => {});
      }
      await click('button:has-text("收回法宝")');
      await snap('scar');
      await action('立契');
      await action('与此器立契');
      await snap('vow');
      await confirm();
      const bound = await snap('bound');
      assert.equal(bound.contract, bound.slots.weapon);
      await action('自由炼器');
      await p.locator('.weave ~ label select').nth(0).selectOption('ward');
      await p.locator('.weave ~ label select').nth(2).selectOption('1');
      await action('落锤');
      await confirm();
      const zero = await snap('zero');
      assert.equal(zero.items[0].installed.shape.payload, 'native');
      await action('雷痕');
      await snap('story');
      await action('炼化');
      await confirm();
      await action('自由炼器');
      await p.locator('.weave ~ label select').first().selectOption('return');
      await p.getByLabel('引雷', { exact: true }).check();
      await action('试演');
      await snap('storm');
      await action('落锤');
      await confirm();
      const storm = await snap('installed');
      assert.equal(storm.items[0].installed.sources.length, 1);
      assert.deepEqual(errors, []);
      return;
    }
    await action('温养');
    await snap('growth');
    await action('强化');
    await snap('cost');
    await confirm();
    for (let i = 0; i < 2; i++) {
      await action('另铸青竹剑');
      await confirm();
    }
    const book = await snap('three'),
      before = book.slots.weapon,
      other = book.items.at(-1).id;
    assert.notEqual(before, other);
    if (phase === 'donor') {
      await click('[data-original="r1"]');
      await action('器传');
      await action('锁定');
      await confirm();
      await click('[data-original="' + before + '"]');
      await action('温养');
      await click('.zz summary:has-text("化去")');
      await click('.zz button:has-text("化去"):has-text("第 1 印")');
      await snap('protected');
      assert.equal(await p.locator('[data-confirm]').count(), 0);
      assert.match(await p.locator('.zz [role=status]').innerText(), /检查锁/);
      await click('.zz button:has-text("化去"):has-text("第 2 印")');
      await snap('sacrifice');
      assert.match(await p.locator('.zz em').innerText(), /第 2 印/);
      await confirm();
      const after = await snap('star');
      assert.equal(after.items.find((x) => x.id === before).stars, 2);
      assert(after.items.find((x) => x.id === 'r1').locked);
      assert(!after.items.some((x) => x.id === 'r2'));
      assert.deepEqual(errors, []);
      return;
    }
    async function wear(id) {
      await click('[data-original="' + id + '"]');
      await action('试穿');
      await snap('compare' + id);
      await action('同敌试战');
      await snap('trial' + id);
      await confirm();
      assert.equal((await snap('worn' + id)).slots.weapon, id);
      assert.equal((await hall()).slots.weapon, id);
    }
    await wear(other);
    await wear(before);
    await action('器传');
    await snap('history');
    await action('自由炼器');
    await snap('forge');
    await action('试演');
    await snap('forecast');
    assert.deepEqual(errors, []);
  } catch (e) {
    await snap('failure').catch(() => {});
    throw e;
  } finally {
    fs.writeFileSync(file + '.json', JSON.stringify({ log, errors }));
    await ctx.close();
    if (p.video()) {
      await p.video().saveAs(file + '.webm');
      await p.video().delete();
    }
  }
}
try {
  for (const r of await Promise.allSettled([play(false), play(true)])) if (r.reason) throw r.reason;
} finally {
  await browser.close();
  await server.close();
}
