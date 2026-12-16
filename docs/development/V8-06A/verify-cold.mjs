/** Compare two already-built production previews, without accessing a player save.
 * Usage: PLAYWRIGHT_MODULE=/.../playwright CHROME_BIN=/.../chrome node verify-cold.mjs baselineURL newURL synthetic-old-r0.json
 */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const [base, next, fixture] = process.argv.slice(2);
assert.ok(base && next && fixture);
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const old = JSON.parse(readFileSync(fixture, 'utf8'));
assert.equal(old.schemaVersion, 21);
assert.equal(old.realmIndex, 0);
assert.ok(!old.lives?.prologue);
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined, headless:true });
const reports = [];
try {
  for (const [name, ctx] of [
    ['desktop',{viewport:{width:1280,height:800}}],
    ['phone',{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}],
  ]) {
    for (const [label, url] of [['base',base],['new',next]]) {
      const context = await browser.newContext(ctx);
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', e=>errors.push(String(e)));
      page.on('response', res=>{ if (!res.ok() && res.status() >= 400) errors.push(String(res.status())+' '+res.url()); });
      await page.addInitScript(({snapshot})=>{
        if (!localStorage.getItem('wendao_changsheng_save_v1')) {
          localStorage.setItem('wendao_changsheng_save_v1', JSON.stringify({...snapshot, lastSavedAt:Date.now()}));
        }
      }, {snapshot:old});
      // Explicit testing opt-in still must not bypass the pre-existing-save check.
      await page.goto(new URL('?prologue=1', url).href, {waitUntil:'networkidle'});
      await page.locator('.hub-mountain').waitFor({state:'visible'});
      const stats = await page.evaluate(() => {
        const resources = performance.getEntriesByType('resource').map(r=>({
          path:new URL(r.name).pathname, bytes:r.transferSize, bodyBytes:r.encodedBodySize,
        }));
        const navigation = performance.getEntriesByType('navigation')[0];
        return {resources, htmlBytes:navigation.encodedBodySize};
      });
      const unexpected = stats.resources.filter(r=>/OpeningPrologue|InkAvg|portraits\/|opening-prologue|TiandaoTheatre|TiandaoCabinet|ChronicleBook|StoryHub/.test(r.path));
      assert.deepEqual(unexpected, [], label+' '+name);
      assert.deepEqual(errors, [], label+' '+name);
      const jsCssBytes=stats.resources.filter(r=>/\.(js|css)$/.test(r.path)).reduce((n,r)=>n+r.bodyBytes,0);
      reports.push({label,name,jsCssBytes,...stats});
      await context.close();
    }
  }
  for (const form of ['desktop','phone']) {
    const [b,n] = reports.filter(x=>x.name===form);
    assert.ok(n.jsCssBytes-b.jsCssBytes < 4096, [form,b.jsCssBytes,n.jsCssBytes].join(' '));
  }
  console.log(JSON.stringify({browser:browser.version(), sceneOrPortraitRequests:0,reports},null,2));
} finally { await browser.close(); }
