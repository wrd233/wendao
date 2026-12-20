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
const browser = await createRequire(import.meta.url)(process.env.PW_PATH).chromium.launch();
fs.mkdirSync(out, { recursive: true });
async function play(phone) {
  const viewport = phone ? { width: 390, height: 844 } : { width: 1280, height: 800 };
  const base = JSON.parse(fs.readFileSync(fixture));
  if (phase === 'test' || phase === 'old')
    for (const cell of base.caveGrid.flat()) if (cell.farm) cell.farm.progressSec = 0;
  if (phase === 'rite') {
    base.spirit = 2600;
    base.relicEssence = 8;
  }
  const ctx = await browser.newContext({
    viewport,
    isMobile: phone,
    hasTouch: phone,
    recordVideo: process.env.STILLS
      ? undefined
      : { dir: out, size: phone ? { width: 292, height: 632 } : { width: 768, height: 480 } },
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
  p.setDefaultTimeout(30000);
  const snap = async (name) => {
    await p.waitForTimeout(430);
    await p.screenshot({ path: file + '-' + name + '.jpg', quality: 90 });
    const entry = await p.evaluate((key) => {
      let s = JSON.parse(localStorage.getItem(key));
      return {
        debit: document.querySelector('.zz .debit')?.textContent,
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
    const action = async (label) => click('.zz button:text-is("' + label + '")');
    const confirm = () => click('.zz [data-confirm]');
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
      await action('雷痕');
      await snap('story');
      await action('炼化');
      await confirm();
      const sample = await p.evaluate((key) => JSON.parse(localStorage.getItem(key)), key);
      sample.relicLifetime.methods = ['silk-tether'];
      sample.herbs = { green_spirit_grass: 20, corrosive_vine: 20 };
      fs.writeFileSync(file + '-sample.json', JSON.stringify(sample));
    }
    await action('自由炼器');
    await snap('start');
    if (phase === 'old' || phase === 'rite') {
      await p.locator('.weave ~ label select').nth(1).selectOption('relay');
      await snap('relay');
      await p.locator('.weave ~ label select').nth(1).selectOption('crowd');
      await p.locator('.weave ~ label select').nth(2).selectOption('2');
      await action('试演');
      await snap('forecast');
    }
    if (phase === 'stale') {
      await click('[data-forge-preset="1"]');
      const work = p.locator('.silk');
      const shape = await work.getAttribute('data-shape');
      const before = await snap('draft');
      await action('落锤');
      await p.waitForSelector('[data-confirm]');
      // Simulate a concurrent writer in the same isolated context without importing any personal data.
      const writer = await ctx.newPage();
      await writer.route(origin + '/writer', (r) =>
        r.fulfill({ contentType: 'text/html', body: '<title>QA writer</title>' }),
      );
      await writer.goto(origin + '/writer');
      const other = await writer.evaluate((key) => {
        const s = JSON.parse(localStorage.getItem(key));
        s.tracking = s.tracking === 'off' ? 'main' : 'off';
        localStorage.setItem(key, JSON.stringify(s));
        return JSON.stringify(s);
      }, key);
      await writer.close();
      await confirm();
      await p.waitForSelector('#save-pane-local [role=status]:has-text("另一页已更新存档")');
      await snap('blocked');
      assert.equal(await work.getAttribute('data-shape'), shape);
      assert.equal(await p.evaluate((key) => localStorage.getItem(key), key), other);
      assert.deepEqual(JSON.parse(other).relicLifetime, before);
      await p.keyboard.press('Escape');
      await p.waitForSelector('dialog[open]', { state: 'detached' });
      await snap('retained');
      assert.equal(await work.getAttribute('data-shape'), shape);
      log.push({ shape, stale: true });
    }
    if (phase === 'test') {
      const work = p.locator('.silk');
      const tune = async (label) => click('.silk-fine button:text-is("' + label + '")');
      const button = async (label) => click('.silk button:text-is("' + label + '")');
      await click('[data-forge-preset="1"]');
      await snap('preset');
      await button('试演');
      await p.waitForSelector('[data-forge-result="ok"]');
      await snap('forecast');
      await button('重置');
      await button('接力');
      await snap('untethered');
      assert.match(await work.innerText(), /接力要用牵引/);
      await button('牵引');
      const drag = async (sel = '[data-fork]', dx = 40, dy = 95) => {
        const el = p.locator(sel);
        await el.scrollIntoViewIfNeeded();
        const box = await el.boundingBox();
        const x = box.x + 20,
          y = box.y + 20;
        log.push({ drag: [x, y, x + dx, y + dy] });
        if (phone) {
          const c = await ctx.newCDPSession(p);
          for (const [type, touchPoints] of [
            ['touchStart', [{ x, y }]],
            ['touchMove', [{ x: x + dx, y: y + dy }]],
            ['touchEnd', []],
          ])
            await c.send('Input.dispatchTouchEvent', { type, touchPoints });
          await c.detach();
        } else {
          await p.mouse.move(x, y);
          await p.mouse.down();
          await p.mouse.move(x + dx, y + dy, { steps: 5 });
          await p.mouse.up();
        }
      };
      await drag('[data-pull]', -60, 0);
      await snap('pull');
      assert.match(await work.getAttribute('data-shape'), /^回锋/);
      await p.locator('[data-pull]').press('Enter');
      assert.match(await work.getAttribute('data-shape'), /^去势/);
      await drag();
      await snap('drag');
      assert.match(await work.getAttribute('data-shape'), /分枝 2/);
      await button('撤销');
      assert.match(await work.getAttribute('data-shape'), /独锋/);
      await p.locator('[data-fork]').press('Enter');
      assert.match(await work.getAttribute('data-shape'), /分枝 1/);
      const round = async (name) => {
        const shape = await work.getAttribute('data-shape');
        await snap(name + 'Edit');
        await button('落锤');
        await snap(name + 'Quote');
        await click('[data-cancel]');
        await snap(name + 'Cancel');
        assert.equal(await work.getAttribute('data-shape'), shape);
        await button('落锤');
        await confirm();
        await snap(name + 'Applied');
        await hall();
        await action('自由炼器');
        await snap(name + 'Reload');
        assert.equal(await work.getAttribute('data-shape'), shape);
      };
      await round('relay');
      await button('折返');
      await button('引雷');
      await button('试演');
      await snap('relayTrial');
      await round('fold');
      await button('细调');
      await tune('候招');
      await snap('nohold');
      assert.match(await work.innerText(), /先蓄力/);
      await click('.silk-fine>div:has-text("蓄力") button:text-is("1")');
      await snap('overload');
      assert.match(await work.innerText(), /超出承载/);
      await tune('沿途');
      await tune('回锋');
      await button('敌群');
      await button('牵引');
      await tune('自动全取');
      await tune('第1痕');
      await snap('manual');
      await button('收起');
      await round('counterbeat');
      await button('细调');
      await tune('不引雷');
      await button('收起');
      await round('zero');
    }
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
  await play(false);
  await play(true);
} finally {
  await browser.close();
  await server.close();
}
