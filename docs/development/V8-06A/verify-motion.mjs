/** Supplement: in-scene motion smoke, not a physical-phone GPU benchmark.
 * PLAYWRIGHT_MODULE=/.../playwright CHROME_BIN=/.../chrome node verify-motion.mjs http://127.0.0.1:port/
 */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const [url] = process.argv.slice(2);
assert.ok(url);
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined });
const rows = [];
try {
  for (const [name, width, height, scale, active] of [
    ['desktop',1280,800,1,true],
    ['phone',390,844,2,true],
    ['phone-reduced',390,844,2,false],
  ]) {
    const context = await browser.newContext({viewport:{width,height},deviceScaleFactor:scale,
      hasTouch:scale===2,isMobile:scale===2,reducedMotion:active?'no-preference':'reduce'});
    const page = await context.newPage();
    const cdp=await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
    await page.goto(new URL('?prologue=1',url).href);
    const stage=page.locator('[data-avg=stage]');
    const advance=page.locator('[data-avg=advance]');
    const hit = async loc=>scale===2?loc.tap():loc.click();
    await stage.waitFor({state:'visible'});
    await hit(page.locator('[data-avg=auto]'));
    for (let n=0;n<3;n++) {
      if(await stage.getAttribute('data-ready')==='false') await hit(advance);
      await hit(advance);
    }
    await page.waitForFunction(()=>document.querySelectorAll('[data-portrait][data-visible=true]').length===2);
    const stats = await page.evaluate(async ()=>{
      const modal=document.querySelector('[data-avg=stage]');
      const begin=performance.now();
      const gaps=[];
      let prev=begin;
      await new Promise(resolve=>{
        function frame(now){
          gaps.push(now-prev);
          prev=now;
          if(now-begin>3000) resolve(); else requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      });
      gaps.shift();
      gaps.sort((a,b)=>a-b);
      const animations=modal.getAnimations({subtree:true}).filter(a=>a.playState==='running');
      const backdrop=[...modal.querySelectorAll('*')].filter(e=>getComputedStyle(e).backdropFilter!=='none').length;
      return {frames:gaps.length,medianMs:+gaps[Math.floor(gaps.length*.5)].toFixed(2),p95Ms:+gaps[Math.floor(gaps.length*.95)].toFixed(2),
        over33:gaps.filter(g=>g>33.4).length,runningAnimations:animations.length,backdrop};
    });
    assert.equal(stats.backdrop,0);
    if (!active) assert.equal(stats.runningAnimations,0);
    rows.push({name,width,height,scale,cpuThrottle:4,...stats});
    await context.close();
  }
  console.log(JSON.stringify({browser:browser.version(),rows},null,2));
} finally { await browser.close(); }
