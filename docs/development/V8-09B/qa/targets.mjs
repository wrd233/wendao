import assert from 'node:assert/strict';
import {mkdtemp, writeFile} from 'node:fs/promises';
import {resolve, join} from 'node:path';
import {chrome, viewport, manifest, sha, host} from './driver.mjs';
import {tmpdir} from 'node:os';
import {seed,KEY,baseSave} from './seed.mjs';

const [baseFile, treeFile] = process.argv.slice(2);
assert.ok(treeFile && baseFile, 'Specify base and candidate production directories');
const root = resolve(treeFile);
const old = await baseSave(resolve(baseFile));
const listing = await manifest(root);
const path = await mkdtemp(join(process.env.STAR_TMP||tmpdir(),'chart-147-'));
const browser = await chrome();
const report = {manifest:sha(listing), browser:browser.version(), reduced:true, views:[]};
const {server,url} = await host(root);
console.log(path);

async function verify(touch) {
  const dimensions = viewport(touch);
  const label = touch ? 'phone' : 'desktop';
  const initial = seed(old);
  const context = await browser.newContext({...dimensions, reducedMotion:'reduce',
    storageState:{cookies:[], origins:[{origin:url, localStorage:[{name:KEY,value:JSON.stringify(initial)}]}]}});
  const run = {label, viewport:dimensions.viewport, groups:[], errors:[]};
  report.views.push(run);
  await context.route('**/*', route => new URL(route.request().url()).origin === url
    ? route.continue() : route.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(6500);
  page.on('pageerror', e => run.errors.push(e.message));
  page.on('console', m => { if (['error','warning'].includes(m.type())) run.errors.push(m.text()) });
  const use = locator => touch ? locator.tap() : locator.click();
  const $ = query => page.locator(query);
  try {
    await page.goto(url);
    await use($('[data-hub-entry=gates]'));
    await use($('.hub-mountain-stamp:has-text("问道星盘")'));
    await $('.armillary-dial').waitFor();
    const houses = await $('[data-palace]').evaluateAll(ns=>ns.map(n=>n.dataset.palace));
    assert.equal(new Set(houses).size,11);
    for(const group of houses) {
      if(group!=='path') await use($('[data-palace='+group+']'));
      const kind = group==='constellations' ? 'star' : 'node';
      const attr = 'data-'+kind;
      await $('['+attr+']').first().waitFor();
      const filename = label+'-'+group+'.jpg';
      await page.screenshot({path:join(path,filename), quality:92, type:'jpeg', scale:'css'});
      const measure = await $('.talent-chart-stage').evaluate((el, k)=>{
        const frame = element => {
          const {x,y,width,height}=element.getBoundingClientRect();
          const hit=element.contains(document.elementFromPoint(x+width/2,y+height/2));
          return {width,height,hit};
        };
        const ctrls = [...el.querySelectorAll('button')].filter(el=>el.checkVisibility({
          opacityProperty:true,visibilityProperty:true})&&el.offsetWidth>0).map(frame);
        return {horizontal:el.scrollWidth-el.clientWidth, buttons:ctrls.length,
          smallest:Math.min(...ctrls.map(c=>Math.min(c.width,c.height))),
          misses:ctrls.filter(c=>!c.hit).length,
          ids:[...el.querySelectorAll('['+k+']')].map(n=>n.getAttribute(k))};
      },attr);
      const entry = {group,filename,kind,measure,read:[]};
      run.groups.push(entry);
      assert.ok(measure.smallest>=43.99 && measure.horizontal===0 && measure.misses===0,
        JSON.stringify({group,measure}));
      for (const id of measure.ids) {
        const target = $('['+attr+'='+id+']');
        await use(target);
        const dialog = $('dialog[open]');
        await dialog.waitFor();
        const actual=await dialog.getAttribute('data-sheet');
        assert.equal(actual,'talents:'+kind+':'+id);
        await page.keyboard.press('Escape');
        await dialog.waitFor({state:'detached'});
        const focused = await target.evaluate(el=>el===document.activeElement);
        entry.read.push({id,actual,focused});
        assert.ok(focused,'Focus escaped '+id);
      }
      if(group!=='path') await use($('[data-star-action=back]'));
      await $('.armillary-dial').waitFor();
    }
    const counts = {};
    for(const [kind,total] of [['node',135],['star',12]]) {
      const ids = run.groups.filter(x=>x.kind===kind).flatMap(x=>x.read.map(r=>r.id));
      assert.equal(ids.length,total);
      counts[kind] = new Set(ids).size;
      assert.equal(counts[kind],total);
    }
    const finalState=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),KEY);
    for(const key of ['talentRanks','unlockedTalents','talentPoints','litConstellations',
      'activeConstellations','starCoreSockets','talentPresets']) assert.deepEqual(finalState[key],initial[key],key);
    assert.deepEqual(run.errors,[]);
    console.log(label,counts,'Opened, closed and restored focus on all 147. Read-only: OK.');
  } finally { await context.close() }
}

try {
  for(const touch of [false,true]) await verify(touch);
  assert.equal(await manifest(root),listing);
  console.log('Build SHA-256',report.manifest);
} finally {
  await writeFile(join(path,'report.json'),JSON.stringify(report,null,2));
  await browser.close();
  await server.close();
}
