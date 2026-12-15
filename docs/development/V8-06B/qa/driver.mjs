// Only a local production build and isolated browser contexts. No dev
// imports/state setters/clock substitution. All mutations are made by the game.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { preview } from 'vite';
import { SAVE, rack } from './seed.mjs';
const require = createRequire(import.meta.url);
const pw = process.env.PW_PATH || 'playwright';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const dist = resolve(process.env.V8_DIST || 'dist');
const jargon = /执笔|封存|指针|回执|核账|先验录像|版本号|越权|白名单|底层数据|JSON|SKU|schema|载荷|幂等|落盘|持久化|序列化|热加载|资金流水|协议版本|脚本引擎|运行时|CLI|payload|数据结构|字段|账本|接口|调试/i;

async function manifest() {
  const files = [];
  for (const file of await readdir(dist, {recursive: true, withFileTypes: true})) {
    if (!file.isFile()) continue;
    const path = join(file.parentPath, file.name);
    files.push(sha(await readFile(path)) + '  ' + relative(dist, path));
  }
  assert(files.some(f => f.endsWith('  index.html')));
  return files.sort((a, b) => a.slice(66) < b.slice(66) ? -1 : 1).join('\n') + '\n';
}

export async function run(phase, plans, phoneOnly = false) {
  assert(['probe', 'base', 'round1', 'final'].includes(phase));
  const out = await mkdtemp(join(process.env.V8_TMP || tmpdir(), 'v806b-' + phase + '-'));
  const hashes = await manifest();
  console.log('Output:', out);
  const report = {
    phase, started: new Date().toISOString(), node: process.version, playwright: require(pw + '/package.json').version,
    files: hashes.trim().split('\n').length, manifest: sha(hashes), runs: [], errors: [], warnings: [], issues: [],
  };
  await writeFile(join(out, 'manifest.txt'), hashes);
  const write = () => writeFile(join(out, phase+'.json'), JSON.stringify(report, null, 2)+'\n');
  const server = await preview({configFile: false, publicDir: false, build: {outDir: dist},
    preview: {host: '127.0.0.1', port: 0, open: false, strictPort: true}});
  const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
  let browser;
  try {
    browser = await require(pw).chromium.launch({
      executablePath: process.env.CHROME || undefined, headless: true, args: ['--disable-background-networking', '--mute-audio'],
    });
    report.chromium = browser.version();
    const create = async (name, touch, reduce, save) => {
      const ctx = await browser.newContext({
        viewport: touch ? {width:390,height:844} : {width:1280,height:800}, locale:'zh-CN',
        hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1,
        reducedMotion: reduce ? 'reduce' : 'no-preference', serviceWorkers:'block',
        storageState: save && {cookies:[], origins:[{origin,localStorage:[{name:SAVE,value:JSON.stringify(save)}]}]},
      });
      if (!save) assert.deepEqual((await ctx.storageState()).origins, []);
      const p = await ctx.newPage();
      p.setDefaultTimeout(6800);
      p.on('pageerror', error => report.errors.push([name,error.message]));
      p.on('console', msg => {
        if (msg.type()==='error') report.errors.push([name,msg.text().slice(0,160)]);
        if (msg.type()==='warning') report.warnings.push([name,msg.text().slice(0,160)]);
      });
      p.on('request', req => {
        if (!req.url().startsWith(origin+'/') && !req.url().startsWith('data:')) report.errors.push([name,'external URL']);
      });
      p.on('response', res => {
        if (res.status()>=400) report.errors.push([name,new URL(res.url()).pathname,res.status()]);
      });
      await p.goto(origin);
      await p.locator('.hub-mountain').waitFor();
      await p.waitForFunction(key=>!!localStorage.getItem(key), SAVE);
      assert.equal(await p.evaluate(()=>matchMedia('(prefers-reduced-motion:reduce)').matches),reduce);
      return p;
    };
    const empty = await create('fresh',false,false);
    const fresh = await empty.evaluate(key=>JSON.parse(localStorage.getItem(key)),SAVE);
    assert.equal(fresh.realmIndex,0);
    await empty.context().close();
    for (const touch of (phoneOnly ? [true] : [false,true])) {
      const profile = touch ? 'phone' : 'desktop';
      for (const [id, test, reduced=false] of plans) {
        if (phase === 'probe' && (process.env.ONE && process.env.ONE!==profile || process.env.ONLY && process.env.ONLY!==id)) continue;
        const name = profile+'-'+id;
        const source = rack(fresh,id);
        const p = await create(name, touch, reduced, source);
        const rec = { name, ...p.viewportSize(), touch, reduced, seed: sha(JSON.stringify(source)), actions:[], checks:[], frames:[] };
        report.runs.push(rec);
        const check = (ok,label,value=true) => {
          assert(ok, label+': '+JSON.stringify(value));
          rec.checks.push([label,value]);
        };
        const note = (ok,label,value=ok) => ok ? check(ok,label,value) : report.issues.push([name,label,value]);
        const wait = t => p.waitForTimeout(t);
        const $ = target => typeof target === 'string' ? p.locator(target) : target;
        const by = (name) => p.getByRole('button',{name, exact:typeof name==='string'});
        const ready = target => $(target).waitFor({state:'visible'});
        const gone = target => $(target).waitFor({state:'hidden'});
        const read = () => p.evaluate(key=>JSON.parse(localStorage.getItem(key)),SAVE);
        const inspect = target => $(target).evaluate(e=>{
          const r=e.getBoundingClientRect(), x=r.left+r.width/2, y=r.top+r.height/2;
          const hit=document.elementFromPoint(x,y);
          return { center: hit===e||e.contains(hit), w:+r.width.toFixed(1), h:+r.height.toFixed(1),
            x:Math.round(x), y:Math.round(y), focus:document.activeElement===e };
        });
        async function act(target, label, key) {
          const el=$(target);
          await ready(el);
          await el.scrollIntoViewIfNeeded();
          await el.evaluate(el=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
          const box=await inspect(el);
          rec.actions.push([label,key|| (touch?'tap':'click'),box]);
          if (!box.center) report.issues.push([name,'missed center',label,box]);
          if (phase==='final' && name!=='phone-route' && name!=='desktop-route' && Math.min(box.w,box.h)<44)
            report.issues.push([name,'small gear control',label,box]);
          if (key) await el.press(key);
          else if (touch) await el.tap(); else await el.click();
        }
        async function shot(id,delay=325) {
          if (delay>0) await wait(delay);
          const file=name+'-'+id+'.jpg';
          const result = await p.evaluate(()=>{
            const root=document.documentElement;
            const dialog=document.querySelector('dialog[open]');
            const view=dialog||document.querySelector('[data-scene]')||document.body;
            const focus=document.activeElement;
            const selector = '.weapon-reading,.gf-row,.gear-aura-strip,.gear-loadout-zone,.gear-library-bar,.scene-library,.ink-dialog-scroll,.ink-dialog-heading,.hall-actions,.weapon-rack';
            const regions = [...view.querySelectorAll(selector)].filter(el=>el.offsetWidth).map(el=>{
              const r=el.getBoundingClientRect();
              return [el.className.split(' ')[0],Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height),
                el.innerText.replace(/\s/g,'').length,el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight];
            });
            const style = [...view.querySelectorAll('*'),view].filter(el=>el.getClientRects().length && getComputedStyle(el).backdropFilter!=='none');
            return {
              copy:view.innerText, dialogs:document.querySelectorAll('dialog[open]').length,
              overflow:[root.scrollWidth-innerWidth,root.scrollHeight-innerHeight],
              focus:focus.dataset.guide || focus.dataset.gear || focus.getAttribute('aria-label')||focus.tagName,
              blur:style.map(el=>[el.getAttribute('class'),getComputedStyle(el).backdropFilter]),
              backdrop:dialog?getComputedStyle(dialog,'::backdrop').backdropFilter:null, regions,
            };
          });
          const {copy,...metrics}=result;
          if (Math.max(...metrics.overflow)>1 || metrics.dialogs>1) report.issues.push([name,file,'outer overflow or cascade',metrics.overflow]);
          if (jargon.test(copy)) report.issues.push([name,file,'jargon',copy.match(jargon)[0]]);
          const data=await p.screenshot({type:'jpeg',quality:89,scale:'css',path:join(out,file)});
          await writeFile(join(out,file+'.txt'),copy);
          rec.frames.push({file,sha256:sha(data),...metrics});
          await write();
          return copy;
        }
        try {
          await test({p,phase,touch,name,reduced,rec,check,note,act,ready,gone,wait,by,$,read,shot,inspect});
          console.log(name, 'ok', rec.actions.length,'actions',rec.checks.length,'checks',rec.frames.length,'frames');
        } catch(e) {
          report.errors.push([name,e.stack?.split('\n').slice(0,11)]);
          console.error(name,e.stack?.split('\n').slice(0,11).join('\n'));
          await shot('failure',0).catch(()=>{});
        } finally {
          await p.context().close();
          await write();
        }
      }
    }
    assert(report.runs.length>0);
    assert.equal(hashes,await manifest(),'production build changed');
    assert.deepEqual(report.errors,[]);
    assert.deepEqual(report.warnings,[]);
    if (phase==='final') assert.deepEqual(report.issues,[]);
    report.passed=true;
  } finally {
    report.finished=new Date().toISOString();
    await write();
    await browser?.close();
    await server.close();
  }
}
