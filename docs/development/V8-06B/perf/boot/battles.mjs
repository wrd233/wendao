import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

async function sandbox(page, url) {
  await page.goto(url + '/?sandbox=sect-rts');
  const time = page.locator('time[aria-label="剩余时间"]');
  async function play() {
    await page.locator('.rts-start-btn').first().click();
    const before = await time.innerText();
    await page.waitForFunction(t => document.querySelector('time[aria-label="剩余时间"]')?.innerText !== t, before);
    return [before, await time.innerText()];
  }
  const first = await play();
  const settings = page.locator('.rts-nav button').first();
  await settings.click();
  const map = page.locator('#rts-settings select').first();
  const count = await map.locator('option').count();
  assert.equal(count, 42);
  const prev = await map.inputValue();
  await map.selectOption({ index: (await map.evaluate(el => el.selectedIndex) + 1) % count });
  const next = await map.inputValue();
  assert.notEqual(prev, next);
  if (await map.isVisible()) await settings.click();
  return { count, prev, next, first, second: await play() };
}

async function dream(page, url) {
  await page.goto(url);
  await page.locator('[data-hub-entry="dock-combat"]').first().click();
  await page.locator('[data-route="dream"]').click();
  await page.locator('[data-tower="dream-enter"]').click();
  const offers = page.locator('[data-dream-boon]');
  await offers.first().waitFor();
  const count = await offers.count();
  assert.equal(count, 3);
  await offers.first().click();
  await page.locator('[data-dream-view="live"]').waitFor();
  const canvas = await page.locator('[data-tower-dream] canvas').first().evaluate(c => [c.width, c.height]);
  assert(canvas.every(n => n > 0));
  await page.waitForFunction(() => /斩妖 [1-9]/.test(document.querySelector('.dream-head')?.textContent || ''));
  await page.getByRole('button', {name: '收招', exact: true}).click();
  await page.locator('[data-tower="dream-leave"]').click();
  await page.locator('[data-route="climb"]').waitFor();
  return { count, canvas, defeatedEnemy: true, returned: true };
}

export async function battles(origin) {
  assert.equal(new URL(origin).hostname, '127.0.0.1');
  const { chromium } = createRequire(import.meta.url)(process.env.PW_PATH || 'playwright');
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  const result = { chromium: browser.version() };
  try {
    for (const play of [sandbox, dream]) {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 }, locale: 'zh-CN', serviceWorkers: 'block',
      });
      try {
        const page = await context.newPage();
        page.setDefaultTimeout(15000);
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
        page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
        result[play.name] = await play(page, origin);
        assert.deepEqual(errors, [], play.name);
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
  return result;
}
