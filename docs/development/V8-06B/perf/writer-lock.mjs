import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW_PATH || 'playwright');
const origin = new URL(process.argv[2]);
assert(['127.0.0.1','localhost'].includes(origin.hostname), 'Use an isolated loopback production preview');
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
try {
  const context = await browser.newContext({ serviceWorkers:'block' });
  await context.addInitScript(() => {
    const base = Storage.prototype.getItem;
    const reads = window.__v8WriterReads = [];
    Storage.prototype.getItem = function (key) { reads.push(String(key)); return base.call(this,key); };
  });
  const a = await context.newPage();
  const b = await context.newPage();
  await a.goto(origin.href);
  await a.locator('.cloud-seat').click();
  const key = 'wendao_changsheng_save_v1';
  const snapshot = await a.evaluate(k => localStorage.getItem(k),key);
  assert(snapshot);
  await b.goto(origin.href);
  await b.getByRole('heading',{name:'另一页正在修行'}).waitFor();
  assert.equal(await b.locator('.cloud-seat').count(),0);
  assert.deepEqual(await b.evaluate(k=>window.__v8WriterReads.filter(x=>x.includes(k)),key),[]);
  assert.equal(await b.evaluate(k=>window.__v8WriterReads.includes(k),key),false);
  assert.equal(await b.evaluate(k=>localStorage.getItem(k),key),snapshot);
  await a.close();
  await b.getByRole('button',{name:'读取最新存档'}).click();
  await b.locator('.cloud-seat').waitFor();
  assert.equal(await b.evaluate(k=>JSON.parse(localStorage.getItem(k)).schemaVersion,key),21);
  await context.close();
  const fallback = await browser.newContext({ serviceWorkers:'block' });
  await fallback.addInitScript(() => Object.defineProperty(navigator,'locks',{value:undefined}));
  const c = await fallback.newPage();
  await c.goto(origin.href);
  await c.locator('.cloud-seat').click();
  assert.equal(await c.evaluate(k=>JSON.parse(localStorage.getItem(k)).schemaVersion,key),21);
  await fallback.close();
  if (process.env.DELAY_BOOT_STYLE) {
    const slow = await browser.newContext({ serviceWorkers:'block' });
    const p = await slow.newPage();
    let unblock, mark;
    const started = new Promise(resolve => { mark = resolve; });
    const gate = new Promise(resolve => { unblock = resolve; });
    const css = new RegExp(process.env.DELAY_BOOT_STYLE);
    await p.route(css, async route => { mark(); await gate; await route.continue(); });
    await p.goto(origin.href,{ waitUntil:'commit' });
    let timer;
    try {
      await Promise.race([started, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Critical stylesheet not requested')),5000); })]);
      await p.waitForTimeout(750);
      assert.equal(await p.locator('#ink-boot').isVisible(),true,'No unstyled mountain before critical CSS arrives');
    } finally { clearTimeout(timer); unblock(); }
    await p.locator('.cloud-seat').waitFor();
    await slow.close();
    console.log('PASS: isolating a slow critical stylesheet cannot expose an unstyled first frame.');
  }
  console.log('PASS: competing tab neither reads nor writes the V21 save; closing the writer unlocks retry; no-Web-Locks fallback opens and saves.');
} finally {
  await browser.close();
}
