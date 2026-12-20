// Open local files only. No preview server or remote asset is needed to use the gallery.
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolve } from 'node:path';
const root = resolve(process.argv[2]);
const browser = await createRequire(import.meta.url)(process.env.PW_PATH).chromium.launch();
const rows = [];
try {
  for (const phone of [true, false]) {
    const p = await browser.newPage({
      viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      hasTouch: phone,
      isMobile: phone,
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('request', (r) => {
      if (!r.url().startsWith('file:')) errors.push(r.url());
    });
    await p.goto(pathToFileURL(root + '/index.html').href);
    const act = async (l) => l[phone ? 'tap' : 'click']();
    await act(p.locator(phone ? '#ph' : '#pc'));
    const links = await p
      .locator('a[href]')
      .evaluateAll((list) => list.map((a) => a.href).filter((x) => !x.includes('#')));
    for (const link of links) assert(fs.statSync(fileURLToPath(link)).size > 0, link);
    for (const stage of ['bare', 'unspent1', 'storm4', 'storm9']) {
      await act(p.locator('[data-stage=' + stage + ']'));
      await p.waitForFunction((k) => {
        const img = document.querySelector('.cover img');
        return img.complete && img.naturalWidth === 390 && img.src.endsWith('-' + k + '.jpg');
      }, stage);
    }
    await act(p.locator('figure a:visible').first());
    await p.waitForFunction(() => document.querySelector('dialog[open] img')?.naturalWidth > 0);
    const width = await p.locator('dialog img').evaluate((el) => el.naturalWidth);
    assert.equal(width, phone ? 390 : 1280);
    await p.keyboard.press('Escape');
    const movies = p.locator('.movie').filter({ hasText: phone ? '手机' : '桌面' });
    const titles = await movies.evaluateAll((list) => list.map((a) => a.getAttribute('href')));
    assert.equal(titles.length, 9);
    for (const link of titles) {
      await act(p.locator('a.movie[href="' + link + '"]'));
      await p.waitForFunction((s) => {
        const v = document.querySelector('video');
        return v.currentSrc.endsWith(s) && v.videoWidth > 0 && v.currentTime > 0;
      }, link);
      await p.locator('video').evaluate((v) => v.pause());
    }
    await p.locator('#q').fill('storm9.jpg');
    assert.equal(await p.locator('#more a:visible').count(), 4);
    assert.deepEqual(errors, []);
    rows.push({ phone, width, links: links.length, titles, errors });
    await p.close();
  }
  console.log(JSON.stringify(rows, null, 2));
} finally {
  await browser.close();
}
