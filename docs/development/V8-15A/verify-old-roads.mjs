import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { seeds, key, now } from './ferry-fixtures.mjs';

const cwd = process.cwd();
const { preview } = await import(pathToFileURL(join(cwd, 'node_modules/vite/dist/node/index.js')));
const { chromium } = createRequire(import.meta.url)(process.env.PW_PATH || 'playwright');
const out = await mkdtemp(join(tmpdir(),'wendao-old-roads-'));
console.log('OUTPUT',out);
const fixtures = await seeds(cwd);
const server = await preview({ configFile: false, publicDir: false, build: { outDir: resolve(process.argv[2]) },
  preview: { host: '127.0.0.1', port: 0, strictPort: true, open: false } });
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
const evidence = { browser: browser.version(), pages: [], errors: [] };
async function run(name, width, height, mode) {
  const phone = width < 600 || height < 500;
  const label = name + '-' + width;
  const record = { label, size: [width, height], steps: [], frames: [] };
  evidence.pages.push(record);
  const seed = fixtures[name];
  const source = JSON.parse(seed.raw);
  if (mode === 'intro') source.sceneIntrosSeen = source.sceneIntrosSeen.filter(x => x !== 'prestige');
  if (mode === 'old') source.schemaVersion = 20;
  const payload = JSON.stringify(source);
  assert(seed.valid(payload), 'invalid V20/V21 fixture');
  const c = await browser.newContext({ viewport: {width, height}, isMobile:phone, hasTouch:phone,
    deviceScaleFactor:phone ? 2 : 1, locale:'zh-CN', timezoneId:'Asia/Shanghai', storageState:{cookies:[], origins:[
      {origin, localStorage:[{name:key,value:payload}]}]} });
  await c.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  const p = await c.newPage();
  p.setDefaultTimeout(4200);
  await p.clock.setFixedTime(now);
  p.on('pageerror', e => evidence.errors.push(label + ' ' + e.message));
  p.on('console', m => { if (['error','warning'].includes(m.type())) evidence.errors.push(label + ' ' + m.text()); });
  const el = s => typeof s === 'string' ? p.locator(s) : s;
  const read = () => p.evaluate(name => JSON.parse(localStorage.getItem(name)),key);
  async function use(s) {
    const b = el(s);
    await b.waitFor({state:'visible'});
    await b.scrollIntoViewIfNeeded();
    await b.evaluate(btn => btn.scrollIntoView({ block:'center', inline:'center', behavior:'instant' }));
    await p.waitForTimeout(120);
    const status = await b.evaluate(node => {
      const r = node.getBoundingClientRect();
      return { name: (node.innerText || node.getAttribute('aria-label') || node.tagName).trim().slice(0,30),
        hit: node.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)), w:r.width, h:r.height };
    });
    record.steps.push(status);
    assert(status.hit, 'blocked ' + JSON.stringify(status));
    assert(status.w >= 44 && status.h >= 44, 'small ' + JSON.stringify(status));
    if (phone) await b.tap(); else await b.click();
  }
  async function snap(id) {
    await p.waitForTimeout(640);
    const state = await p.evaluate(() => {
      const el=document.querySelector('dialog[open]')||document.querySelector('.ferry-stage')||document.body;
      const clip = [...el.querySelectorAll('button')].filter(b => b.offsetHeight > 0 && b.scrollWidth > b.clientWidth + 2).map(b => b.innerText.slice(0,18));
      return {dx:document.documentElement.scrollWidth-innerWidth, dy:document.documentElement.scrollHeight-innerHeight,
        overflow:el.scrollWidth-el.clientWidth,clip, text: el.innerText.slice(0,145)};
    });
    record.frames.push({id,...state});
    console.log(label,id,JSON.stringify(state));
    await p.screenshot({ path:join(out,label+'-'+id+'.png'), scale:'css', animations:'disabled' });
    assert(state.dx <= 1 && state.dy <= 1 && state.overflow <= 1, 'spill');
    assert.deepEqual(state.clip, [], 'truncated control');
  }
  const esc = async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(120); };
  const sheet = id => p.locator('dialog[open][data-sheet="prestige:'+id+'"]');
  const show = id => sheet(id).waitFor({state:'visible'});
  const named = (id, text) => sheet(id).getByRole('button',{name:text, exact:true});
  try {
    await p.goto(origin + '/');
    await use('[data-hub-entry=gates]');
    await use(p.locator('.hub-mountain-stamp').filter({hasText:/轮回|渡口/}));
    if (mode === 'intro') {
      await show('intro');
      await snap('intro');
      assert.equal(await sheet('intro').locator('.scene-intro-steps').isVisible(), false);
      await use('.scene-intro-enter');
    }
    await p.locator('.ferry-stage').waitFor();
    await snap('river');
    const before = await read();
    if (mode === 'compact') return;
    if (name === 'elder') {
      await use('[data-ferry-karma]');
      await show('karma');
      await snap('karma');
      await use(sheet('karma').locator('.karma-plaque').first());
      await show('karma:sword_abyss');
      await esc();
      await show('karma');
      await esc();
      await use('[data-ferry-upgrades]');
      await show('upgrades');
      await snap('tree');
      await use('[data-ferry-fruit=dao_qi_mult]');
      await show('upgrade:dao_qi_mult');
      await snap('qi');
      assert.match(await sheet('upgrade:dao_qi_mult').innerText(),/×1\s*→\s*×1\.375/);
      await esc();
      await show('upgrades');
      await use('[data-ferry-fruit=dao_auto_meridian]');
      await show('upgrade:dao_auto_meridian');
      await esc();
      await show('upgrades');
      await esc();
      await use('[data-ferry-quick]');
      await show('confirm');
      await snap('quick');
      await esc();
    }
    await use('.ferry-look');
    await show('preview');
    await snap('mirror');
    await use(named('preview','看看临行托付'));
    await p.locator('[data-ferry-destinations]').waitFor();
    await esc();
    await use('.scene-info-btn');
    await show('rules');
    await use(sheet('rules').locator('summary'));
    await snap('rules');
    await use(named('rules','轮回行囊'));
    await show('inherit');
    await snap('inherit');
    await use(named('inherit','临行托付'));
    await p.locator('[data-ferry-destinations]').waitFor();
    await use('[data-ferry-road]');
    await use('.ferry-trial-choice summary');
    await snap('road');
    await esc(); await esc();
    await use('.scene-info-btn');
    await show('rules');
    await use(named('rules','天道试炼'));
    await show('trials');
    await snap('trials');
    assert.equal(await sheet('trials').locator('.calamity-dial').count(), name==='first' ? 0 : 1);
    if(name==='elder') {
      const levels = await sheet('trials').locator('.calamity-step').evaluateAll(nodes => nodes.map(b => {
        const range = document.createRange();
        range.selectNodeContents(b.querySelector('span'));
        return [b.clientWidth+2,b.clientHeight+2, range.getClientRects().length];
      }));
      assert.equal(levels.length,10);
      assert(levels.every(([w,h,lines]) => w>=44 && h>=44 && lines===1),'split or small '+JSON.stringify(levels));
      record.dial = levels;
      await use(sheet('trials').locator('.calamity-step').nth(1));
      await use(sheet('trials').locator('.trial-choice').nth(1));
      await use(named('trials','回到临行前'));
      await p.locator('[data-ferry-destinations]').waitFor();
      await use('[data-ferry-road]');
      assert.match(await p.locator('.ferry-roads').innerText(),/绝丹证道/);
      assert.equal(await p.locator('.calamity-step[aria-checked=true]').innerText(),'一重');
      await esc();
    }
    await esc();
    const after=await read();
    for (const prop of ['reincarnationCount','daoFruits','inheritedRelicIds','inheritedStarCores','inheritedCurios','inheritedSpiritFire','pendingDestinyChoices','nextProofId','calamityLevel','trials']) {
      assert.deepEqual(before[prop], after[prop], label+' changed '+prop);
    }
    assert.equal(after.schemaVersion,21);
    if(name==='elder') {
      await use('[data-ferry-upgrades]');
      await use('[data-ferry-fruit=dao_auto_meridian]');
      await use(sheet('upgrade:dao_auto_meridian').locator('.ink-primary'));
      const learned=await read();
      assert.equal(learned.daoUpgrades.dao_auto_meridian,1);
      assert.equal(learned.daoFruits,before.daoFruits-36);
      await p.reload();
      await p.locator('[data-hub-entry=gates]').waitFor();
      assert.equal((await read()).daoUpgrades.dao_auto_meridian,1);
      record.realLearning=before.daoFruits+' → '+learned.daoFruits+', 1 / 1, restored';
    }
  } catch (error) {
    evidence.errors.push([label, error.message, (await p.locator('body').innerText()).slice(-260)]);
    await p.screenshot({path:join(out,label+'-error.png'),scale:'css'});
  } finally {
    await c.close();
    await writeFile(join(out,'legacy.json'),JSON.stringify(evidence,null,2));
  }
}
try {
  for(const size of [[1280,800],[390,844]]) {
    await run('first',...size,'intro');
    await run('elder',...size,'old');
  }
  await run('elder',320,568,'compact');
  await run('elder',844,390,'compact');
  console.log('ACTIONS',evidence.pages.reduce((n,x)=>n+x.steps.length,0),'ERRORS',JSON.stringify(evidence.errors));
  assert.equal(evidence.errors.length,0);
} finally {
  await browser.close();
  await server.close();
}
