// Run against a frozen production build. All play happens through controls.
// Only synthetic on-disk fixtures are passed in, before the first navigation.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp, writeFile, readFile, mkdir, copyFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { preview } from 'vite';
import { SAVE, seed, TEACH } from '../V8-04/support/seed.mjs';
import { manifest, sha } from '../V8-05A/support/driver.mjs';
import { book, bk, enter, file, guest, herb, old, pathOf, saved, same, volume } from '../V8-05A/support/paths.mjs';

const argv = process.argv.slice(2);
const phase = argv[0] ?? 'final';
const ROOT = process.env.V8_TMP || tmpdir();
const require = createRequire(import.meta.url);
const pw = process.env.PW_PATH || 'playwright';
const dist = resolve(process.env.V8_DIST || 'dist');
const boat = 'night-ferry', reed = 'reed-ferry';
const avg = id => '[data-avg="' + id + '"]';
const st = (id, key) => '[data-story="' + id + '"]' + (key ? '[data-key="' + key + '"]' : '');
const op = id => '[data-prologue="' + id + '"]';
const choice = id => '[data-choice="' + id + '"]';
const builtin = id => bk('builtin') + '[data-volume="' + id + '"]';
const stage = avg('stage');
const jargon = /执笔|封存|指针|回执|核账|先验录像|版本号|越权|白名单|底层数据|JSON|SKU|schema|TiandaoArcPack|载荷|幂等|落盘|持久化|触发条件|序列化|热加载|资金流水|协议版本|脚本引擎|运行时|CLI|payload|数据结构|字段|账本|接口|调试/i;
const theatreRequest = /InkAvg|Theatre|OpeningPrologue|opening-prologue|\/portraits\/|night-ferry|pine-furnace|second-lamp|ChronicleBook/i;

async function play() {
  assert(['base','probe','round1','final'].includes(phase));
  const out = await mkdtemp(join(ROOT, 'v806a-' + phase + '-'));
  console.log('Evidence:', out);
  const hashes = await manifest();
  await writeFile(join(out, 'distribution.sha256'), hashes);
  const report = {
    phase, started: new Date().toISOString(), node: process.version, playwright: require(pw + '/package.json').version,
    files: hashes.trim().split('\n').length, manifest: sha(hashes), runs: [], warnings: [], errors: [], issues: [],
  };
  const store = () => writeFile(join(out,'report.json'), JSON.stringify(report, null, 2) + '\n');
  const server = await preview({ configFile: false, publicDir: false, build: { outDir: dist },
    preview: { host: '127.0.0.1', port: 0, open: false, strictPort: true } });
  let browser;
  try {
    const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
    browser = await require(pw).chromium.launch({
      executablePath: process.env.CHROME || undefined, headless: true,
      args: ['--disable-background-networking','--mute-audio'],
    });
    report.chromium = browser.version();
    async function journey(size, id, fn, { raw, reduced=false, query='', reader=false, skipIntro=false, slow=false } = {}) {
      if (phase === 'probe' && ((process.env.ONE && process.env.ONE !== size) ||
        (process.env.ONLY && !process.env.ONLY.split(',').includes(id)))) return;
      const touch = size === 'phone';
      const name = size + '-' + id;
      const ctx = await browser.newContext({
        viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 800 },
        deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch, locale: 'zh-CN',
        reducedMotion: reduced ? 'reduce' : 'no-preference', serviceWorkers: 'block',
        storageState: raw && { cookies: [], origins: [{ origin, localStorage: [{ name: SAVE, value: typeof raw === 'string' ? raw : JSON.stringify(raw) }] }] },
      });
      if (!raw) assert.deepEqual((await ctx.storageState()).origins, []);
      const info = { name, started: new Date().toISOString(), touch, reduced, query, reader,
        seed: raw && sha(JSON.stringify(raw)), actions: [], screens: [], checks: [], requests: [] };
      report.runs.push(info);
      // Local fixture for the bare URL's ordinary-reader arm only. No app
      // variable, save value or clock is set by this script. External requests
      // are blocked on all paths.
      if (reader) await ctx.addInitScript(home => {
        if (location.origin === home) Object.defineProperty(navigator,'webdriver',{value:false});
      }, origin);
      await ctx.route('**/*', async route => {
        const u = new URL(route.request().url());
        if (u.origin === origin) {
          info.requests.push(u.pathname);
          if (slow && /OpeningPrologue-.*\.js$/.test(u.pathname)) await new Promise(r=>setTimeout(r,1800));
          return route.continue();
        }
        if (u.protocol === 'data:' || u.protocol === 'blob:') return route.continue();
        report.errors.push([name, 'unwanted external request']);
        return route.abort();
      });
      const page = await ctx.newPage();
      page.setDefaultTimeout(6200);
      Object.assign(info, page.viewportSize());
      page.on('pageerror', e => report.errors.push([name,'page',e.message]));
      page.on('response', r => {
        if (r.status() >= 400) report.errors.push([name, r.status(), new URL(r.url()).pathname]);
      });
      page.on('console', m => {
        if (m.type() === 'warning') report.warnings.push([name,m.text().slice(0,230)]);
        if (m.type() === 'error') report.errors.push([name,'console',m.text().slice(0,230)]);
      });
      const by = s => typeof s === 'string' ? page.locator(s) : s;
      const ready = (s, timeout) => by(s).waitFor({ state: 'visible', timeout });
      const gone = s => by(s).waitFor({ state: 'hidden' });
      const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), SAVE);
      const wait = ms => page.waitForTimeout(ms);
      const check = (ok, what, actual = true) => {
        assert(ok, what + ': ' + JSON.stringify(actual));
        info.checks.push([what, actual]);
      };
      const note = (ok, what, actual = true) => ok ? check(ok, what, actual) : report.issues.push({ name, what, actual });
      async function use(sel, label, via = '') {
        const el = by(sel);
        await ready(el);
        await el.scrollIntoViewIfNeeded();
        await el.evaluate(e => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
        const box = await el.evaluate(e => {
          const r = e.getBoundingClientRect(), x = r.x + r.width/2, y = r.y + r.height/2;
          const target = document.elementFromPoint(x,y);
          return { hit: e === target || e.contains(target), w: +r.width.toFixed(2), h: +r.height.toFixed(2),
            x: Math.round(x), y: Math.round(y), focused: document.activeElement === e,
            avg: !!e.closest('[data-avg],[data-prologue],[data-book=opening]') };
        });
        const step = { action:label, via:via || (touch ? 'tap':'click'), ...box };
        info.actions.push(step);
        if (box.avg && (!box.hit || box.w < 43.98 || box.h < 43.98)) report.issues.push({ name, what:'剧场中心或触控尺寸',actual:step });
        if (via) await el.press(via);
        else if (touch) await el.tap();
        else await el.click();
      }
      const press = async (key, label) => {
        info.actions.push({action:label, via:key});
        await page.keyboard.press(key);
      };
      async function shot(id, delay = 350) {
        if (delay) await wait(delay);
        const metrics = await page.evaluate(() => {
          const root = document.documentElement, stage = document.querySelector('[data-avg=stage]');
          const shown = stage || document.querySelector('dialog[open]') || document.body;
          const locals = [...shown.querySelectorAll('[data-local-scroll],.ink-dialog-scroll,.cs-pane,[data-avg=line]')].filter(e => e.clientWidth);
          const focused = document.activeElement;
          const rect = e => {
            if (!e) return null;
            const b = e.getBoundingClientRect();
            return [b.x,b.y,b.width,b.height].map(x => +x.toFixed(1));
          };
          return { copy: shown.innerText,
            focus: focused.dataset.choice || focused.dataset.avg || focused.dataset.prologue || focused.dataset.story || focused.dataset.book || focused.tagName,
            inside: !!stage && stage.contains(focused),
            overflow: [Math.max(0,root.scrollWidth - innerWidth), Math.max(0,root.scrollHeight - innerHeight),
              Math.max(0,...locals.map(e => e.scrollWidth - e.clientWidth))],
            view: [innerWidth,innerHeight], ...(stage && {
              stage: rect(stage), beat: stage.dataset.index, phase: stage.dataset.phase,
              portraits: [...stage.querySelectorAll('[data-portrait]')].map(e => ({
                id:e.dataset.portrait,active:e.dataset.active,box:rect(e),loaded:[...e.querySelectorAll('img')].every(s => s.complete && s.naturalWidth > 0)
              })), line: rect(stage.querySelector('[data-avg=line]')),
              choices: [...stage.querySelectorAll('[data-avg=choices] button')].map(rect),
            }) };
        });
        const { copy, ...frame } = metrics;
        const file = name + '-' + id + '.jpg';
        if (jargon.test(copy)) report.issues.push({name,what:'黑话',actual:[file,copy.match(jargon)[0]]});
        if (Math.max(...frame.overflow)>1) report.issues.push({name,what:'外层或局部横向溢出',actual:[file,frame.overflow]});
        if (frame.stage && frame.portraits.some(p=>!p.loaded)) report.issues.push({name,what:'立绘缺图',actual:file});
        const bytes = await page.screenshot({ path:join(out,file),type:'jpeg',quality:90,scale:'css' });
        info.screens.push({file,sha256:sha(bytes),...frame});
        await writeFile(join(out,file+'.txt'), copy);
        return copy;
      }
      const t = { page, name, size, touch, reduced, raw, out, info, wait, by, ready, gone, read, check, note, use, shot, press };
      try {
        await page.goto(origin + query);
        await ready('.hub-mountain');
        await page.waitForFunction(k=>!!localStorage.getItem(k), SAVE);
        assert.equal(await page.evaluate(()=>matchMedia('(prefers-reduced-motion:reduce)').matches),reduced);
        if (raw || skipIntro) {
          await wait(880);
          const cold = info.requests.filter(path => theatreRequest.test(path));
          check(!cold.length && !await by(stage).count(), '入山不自动加载剧场、人物或卷目',cold);
          if (typeof raw !== 'string') await overlays(t);
        }
        await fn(t);
        console.log(name, 'ok', info.checks.length, 'checks', info.actions.length, 'actions', info.screens.length, 'shots');
      } catch(e) {
        report.errors.push([name,e.stack?.split('\n').slice(0,8)]);
        console.error(name,e.stack?.split('\n').slice(0,9).join('\n'));
        await shot('error',0).catch(()=>{});
      } finally {
        info.finished = new Date().toISOString();
        await ctx.close();
        await writeFile(join(out,name+'.json'), JSON.stringify(info,null,2)+'\n');
      }
    }
    const runDevice = async size => {
      const input = phase === 'base' ? out : process.env.V8_BASE;
      assert(input, 'Pass V8_BASE, the temporary baseline run directory.');
      if (phase === 'base') await journey(size,'opening',baseMountain);
      const raw = JSON.parse(await readFile(join(input,size+'-fresh.json'),'utf8'));
      assert.equal(raw.realmIndex,0);
      assert(!raw.lives?.prologue && !raw.tiandao);
      // A copy of a never-played r0 save, with a current timestamp to avoid
      // offline rewards. No other alterations to this fixture.
      const oldSave = () => ({...raw,lastSavedAt:Date.now()});
      if (phase === 'base') {
        await journey(size,'legacy',baseLegacy,{raw:oldSave()});
        await journey(size,'pupil',basePupil,{raw:seed(raw)});
        return;
      }
      const query = '?prologue=1';
      await journey(size,'opening',opening,{query});
      await journey(size,'skip',skip,{reader:true});
      await journey(size,'old',stored,{raw:oldSave(),query});
      await journey(size,'broken',broken,{raw:'{"schemaVersion":21,"qi":',query});
      await journey(size,'automated',optout,{skipIntro:true});
      await journey(size,'slow',race,{query,slow:true});
      await journey(size,'legacy',legacy,{raw:oldSave(),reduced:true});
      const savedV1 = JSON.parse(await readFile(join(input,size+'-legacy-save.json'),'utf8'));
      await journey(size,'continued',continued,{raw:{...savedV1,lastSavedAt:Date.now()}});
      const previous = JSON.parse(await readFile(join(input,size+'-v2-save.json'),'utf8'));
      await journey(size,'old-v2',oldVolume,{raw:{...previous,lastSavedAt:Date.now()},reduced:true,query});
      await journey(size,'pupil',pupil,{raw:seed(raw),reduced:true,query});
      await journey(size,'optout',optout,{reader:true,query:'?skipPrologue=1',skipIntro:true});
      await journey(size,'gallery',gallery,{raw:oldSave()});
      await journey(size,'margins',margins,{raw:oldSave(),reduced:true});
    };
    await Promise.all(['desktop','phone'].map(runDevice));
    assert(report.runs.length);
    assert.equal(await manifest(),hashes,'production output changed while playing');
    assert.deepEqual(report.errors,[]);
    assert.deepEqual(report.warnings,[]);
    if (phase === 'final') assert.deepEqual(report.issues,[]);
    report.passed = true;
  } finally {
    report.finished = new Date().toISOString();
    await store();
    await browser?.close();
    await server.close();
  }
}

async function overlays(t) {
  const cards = 'dialog[data-sheet="shell:curated"]';
  const offline = 'dialog[data-sheet="shell:offline"]';
  if (await t.by(offline).isVisible()) await t.use(offline+' .ink-close','合上出关简报');
  if (await t.by(cards).isVisible()) await t.use(t.page.getByRole('button',{name:'暂缓择取'}),'暂缓择取');
  await t.gone('dialog[open]');
}
async function take(t,id) {
  if (id===reed) await file(t,old,'鹭渡来书');
  else await t.use(builtin(id),'翻开 '+id);
  await t.ready(bk('cover'));
  await t.use(bk('confirm'),'收入匣中');
  await t.ready(volume(id,'ready'));
  await t.use(volume(id,'ready')+' '+bk('read'),'读 '+id);
}
async function baseMountain(t) {
  const s = await t.read();
  t.check(s.realmIndex===0&&!s.lives?.prologue&&!s.tiandao,'旧程序生成未入门初始档',[s.schemaVersion,s.realmIndex,s.qi]);
  await writeFile(join(t.out,t.size+'-fresh.json'),JSON.stringify(s));
  await t.shot('mountain',650);
  await t.use(book,'长生录');
  await t.shot('book');
  await t.use(bk('tiandao'),'天机阁');
  await take(t,boat);
  await t.ready(choice('ask'));
  await t.shot('night',1200);
  await writeFile(join(t.out,t.size+'-v2-save.json'),JSON.stringify(await t.read()));
}
async function baseLegacy(t) {
  await enter(t);
  await take(t,reed);
  await t.ready(choice('keep'));
  await t.shot('letter',950);
  await t.use(choice('keep'),'留灯');
  await t.ready(bk('result'));
  const s = await t.read();
  t.check(same(pathOf(s,reed),['keep']),'基线读过第一封',pathOf(s,reed));
  await writeFile(join(t.out,t.size+'-legacy-save.json'),JSON.stringify(s));
}
async function basePupil(t) {
  await t.use(st('lamp'),'飞鸿');
  await t.use(st('candidate','1:qingxuan'),'清玄');
  await t.ready(st('admit'));
  await t.shot('guest');
}

const firstBeat = stage+'[data-index="0"]';
const beat = i => stage+'[data-index="'+i+'"]';
const done = i => beat(i)+'[data-ready=true]';
const pause = t => t.use(avg('auto'),'切换自动');
const at = async t => +(await t.by(stage).getAttribute('data-index'));
const line = async t => (await t.by(avg('line')).textContent()).replace(/\s/g,'');
const onStage = async t => {
  await t.ready(stage);
  const area = await t.by(stage).evaluate(e => {
    const r = e.getBoundingClientRect();
    return [Math.round(r.width),Math.round(r.height),innerWidth,innerHeight];
  });
  t.note(area[0] >= area[2]-2 && area[1] >= area[3]-2,'满幅而非抽屉局部',area);
};
async function choiceFocus(t,expected) {
  const first = await t.by(expected).evaluate(e=>e===document.activeElement);
  t.note(first,'首枚可选签获得焦点 · '+expected);
}
const hold = async t => {
  const s = t.by(stage);
  return [await s.getAttribute('data-index'),await s.getAttribute('data-phase'),await s.getAttribute('data-ready')];
};
async function reread(t) {
  const before = t.info.requests.length;
  await t.page.reload();
  await t.ready(book);
  await t.wait(760);
  await overlays(t);
  const theatre = t.info.requests.slice(before).filter(path=>theatreRequest.test(path));
  t.check(!theatre.length && !await t.by(stage).count(),'刷新不再唤起剧场且无相关下载',theatre);
}
async function opening(t) {
  const {use,ready,shot,read,by,gone,check,wait,note} = t;
  await ready(firstBeat);
  const start = Date.now();
  await onStage(t);
  check(!await by(op('sword')).count() && !(await read()).lives?.prologue,'开卷未曾替玩家写下起心');
  await ready(done(0));
  await shot('snow',140);
  await ready(done(1),12000);
  await shot('keeper',250);
  await ready(done(3),16500);
  await shot('traveler',350);
  const active = await by(stage+' [data-portrait][data-active=true]').evaluateAll(es=>es.map(e=>e.dataset.portrait));
  check(same(active,['traveler']),'旅人开口，听者退后',active);
  await ready(done(4),12000);
  await shot('answer',290);
  check(await by('[data-portrait=keeper][data-active=true]').count()===1,'守卷人答话，视线换边');
  await ready(op('sword'),28000);
  const durationMs = Date.now()-start;
  t.info.autoMs = durationMs;
  note(durationMs>=30000 && durationMs<=50000, '序章连续自动至起心耗时（毫秒）',durationMs);
  const text = await shot('intent',800);
  check(['为手中剑','为炉中丹','为看遍九州'].every(t=>text.includes(t)),'三念同在，不急着替玩家选');
  await choiceFocus(t,op('sword'));
  const title = await by(stage+' h3').evaluate(e=>({
    text:e.innerText, lines:Math.round(e.getBoundingClientRect().height/parseFloat(getComputedStyle(e).lineHeight)),
  }));
  note(title.text.includes('初世起心') && title.lines===1,'起心题签不留孤行',title);
  const before = await read(), mark = t.touch?'travel':'sword';
  if (!t.touch && phase==='final') await t.press('Enter','初世起心 '+mark);
  else await use(op(mark),'初世起心 '+mark);
  await gone(stage);
  const after = await read();
  check(after.lives?.prologue===mark && before.lifeDoctrine===after.lifeDoctrine &&
    after.spiritStones===before.spiritStones && after.realmIndex===0, '卷首真实存入，不发奖不换流派',mark);
  await shot('mountain');
  note(await by('.cloud-seat').evaluate(e=>document.activeElement===e),'退场焦点交给吐纳');
  await use('.cloud-seat','第一缕吐纳');
  await reread(t);
  check((await read()).lives?.prologue===mark && !!(await read()).mainQuest.meditate,'吐纳与题记均跨刷新');
  await use(book,'长生录');
  await ready(bk('motive'));
  const memo = await by(bk('motive')).innerText();
  check(memo.includes(t.touch?'九州':'剑'),'卷首先见本人题记',memo);
  await shot('book');
  await use(bk('opening'),'重温初入');
  await ready(firstBeat);
  await shot('replay',780);
  await use(avg('skip'),'略过重温');
  await gone(stage);
  await ready(bk('opening'));
  check((await read()).lives?.prologue===mark,'重温不改先前题记');
  await use(bk('tiandao'),'天机阁');
  await take(t,boat);
  await night(t);
}

async function skip(t) {
  await t.ready(firstBeat);
  t.check(!await t.page.evaluate(()=>navigator.webdriver),'普通读者条件，空白网址自动开场');
  if (t.touch) await t.use(avg('skip'),'立即跳过');
  else await t.press('Escape','跳过序章');
  await t.gone(stage);
  t.check((await t.read()).lives?.prologue==='blank','跳过不强写愿望');
  await reread(t);
  t.check((await t.read()).lives?.prologue==='blank','跳过状态可复读');
}
async function stored(t) {
  t.check((await t.read()).realmIndex===0 && !(await t.read()).lives?.prologue,'旧档虽未入门，不补题记');
  await t.use(book,'旧档重翻长生录');
  await t.use(bk('opening'),'从卷首点重温');
  await t.ready(firstBeat);
  await t.use(avg('skip'),'略过旧档序章');
  await t.gone(stage);
  t.check(!(await t.read()).lives?.prologue,'旧档回看不写入起心');
}
async function broken(t) {
  await t.ready('dialog[data-sheet="shell:save"]');
  const bytes = await t.page.evaluate(k=>localStorage.getItem(k),SAVE);
  t.check(bytes===t.raw,'损坏存档保留原字节，停在原生修复入口');
}
async function optout(t) {
  t.check(!(await t.read()).lives?.prologue && await t.by('.cloud-seat').isVisible(),'直接入山，没有杜撰题记');
}
async function race(t) {
  await t.use('.cloud-seat','序章较慢，先吐纳');
  await t.wait(2260);
  t.check(t.info.requests.some(p=>/OpeningPrologue-.*\.js$/.test(p)) && !(await t.by(stage).count()),'开场文件迟到也不打断已开始修行的玩家');
  await reread(t);
  t.check(!!(await t.read()).mainQuest.meditate && !(await t.read()).lives?.prologue,'玩家实际吐纳，无题记');
}

async function night(t) {
  const { touch, use, ready, gone, shot, by, read, wait, check, press, note } = t;
  await ready(firstBeat);
  await onStage(t);
  const installed = await read(), script = saved(installed,boat).pack.scenes[0].beats;
  const first = await hold(t);
  check(first[1]==='typing' && !await by('[data-choice]').count(),'文字未落，不催选择',first);
  if (touch) await use(avg('advance'),'轻点补第一句');
  else await press('Space','补全第一句');
  await ready(done(0));
  check(await line(t)===script[0].text,'补全时不跳句',await line(t));
  if (touch) await use(avg('advance'),'轻点步入下句');
  else await press('Enter','步入下句');
  await ready(done(1));
  check(await at(t)===1 && await line(t)===script[1].text,'读到柳听潮第一句',await line(t));
  await shot('boat',500);
  await wait(1400);
  check(await at(t)===1 && !await by(choice('ask')).count(),'不自动时停在眼前这一句');
  await pause(t);
  await use(avg('history'),'听见的前文');
  await ready(avg('backlog'));
  const log = await by(avg('backlog')+' li p').allTextContents();
  check(same(log,script.slice(0,2).map(s=>s.text)),'回看只见已读两拍，无后文',log);
  await shot('history');
  await wait(3100);
  check(await at(t)===1 && await by(stage).getAttribute('data-paused')==='true','在回看中暂停自动');
  if (touch) await use(avg('back'),'接着读');
  else await press('Escape','Esc 仅收回看');
  await gone(avg('backlog'));
  await ready(done(3),14000);
  await shot('night',190);
  check(await by('[data-portrait=ferryman-guest][data-active=true]').count()===1 &&
    await by('[data-portrait=liu-tingchao][data-active=false]').count()===1, '斗笠客开口，船家倾听');
  check(!await by(choice('ask')).count(),'半幕尚未见抉择');
  await ready(done(5),11000);
  await shot('boat-answer',210);
  check(await by('[data-portrait=liu-tingchao][data-active=true]').count()===1 &&
    await by('[data-portrait=ferryman-guest][data-active=false]').count()===1,'柳听潮接话，斗笠客退后');
  await ready(choice('ask'),17500);
  const visible = await shot('choices',680);
  const locked = [choice('inspect'),choice('recognise')];
  check((await by(locked.join(',')).count())===2 && (await by(locked.map(x=>x+':disabled').join(',')).count())===2
    && visible.includes('鬼市') && visible.includes('梁子'),'未辨宝或结怨的两签灰显，说明去向');
  await choiceFocus(t,choice('ask'));
  note(same(pathOf(await read(),boat),[]),'自动停在抉择，不代答');
  await use(choice('ask'),'问船钱');
  await ready(bk('result'));
  check(same(pathOf(await read(),boat),['ask']),'第一封只记一次问船钱');
  await shot('sent',540);
  await use(bk('next'),'续读票背');
  await ready(firstBeat);
  check((await by(stage).innerText()).includes('票背') && !(await by(choice('row')).count()),'第二幕回到第一拍');
  await ready(done(0));
  await shot('paper',280);
  await use(avg('skip'),'跳过至下一处抉择');
  await ready(choice('row'));
  check(same(pathOf(await read(),boat),['ask']),'跳过并不替玩家撑船');
  await shot('paper-choices',650);
  await choiceFocus(t,choice('row'));
  await use(choice('row'),'替他掌篙');
  await ready(bk('result'));
  check(same(pathOf(await read(),boat),['ask','row']),'掌篙只生效一次');
  await use(bk('next'),'头一回坐船');
  await ready(firstBeat);
  await use(avg('skip'),'跳至茶叙');
  await use(choice('tea'),'邀他吃茶');
  await ready(bk('result'));
  await shot('ending',700);
  const expected=['ask','row','tea'];
  check(same(pathOf(await read(),boat),expected),'坐船、吃茶这一条路读完');
  await press('Escape','Esc 收卷');
  await ready(volume(boat,'finished'));
  note(await by(volume(boat)).evaluate(e=>e===document.activeElement),'收卷后焦点回到原书');
  await press('Escape','Esc 回到书中');
  await ready(bk('tiandao'));
  await press('Escape','Esc 回山');
  await gone('dialog[open]');
  await reread(t);
  check(same(pathOf(await read(),boat),expected),'整卷分支刷新无重领');
  await use(book,'重翻长生录');
  await use(bk('lands'),'山河纪');
  const text = await shot('lands');
  check(text.includes('柳听潮头一回坐自己的船'),'结局在山河纪可追溯');
}

// Read a legacy scene line by line, checking every displayed phrase against
// the unmodified body held in the previous save or imported file.
async function legacyBody(t,id,n,frame) {
  await t.ready(done(0));
  const pack = saved(await t.read(),id).pack;
  const scene = pack.scenes[n], target = scene.body.replace(/\s/g,'');
  t.check(!scene.beats,'旧卷没有分镜 · '+scene.title,pack.version);
  const lines = [];
  for (let i=0;i<40;i++) {
    await t.ready(done(i));
    const current = await line(t);
    assert(current);
    lines.push(current);
    if (i===0) await t.shot(frame,320);
    if (lines.join('').length >= target.length) break;
    t.check(!await t.by(avg('choices')).count(),'读完之前不出签 · '+scene.title+' '+(i+1));
    await t.use(avg('advance'),'读下一拍');
  }
  t.check(lines.length>1 && lines.join('')===target,'旧文拆拍不改一字 · '+scene.title,lines);
  await t.ready(avg('choices'));
  await t.use(avg('history'),'回看整封');
  await t.ready(avg('backlog'));
  const history = await t.by(avg('backlog')+' li p').allTextContents();
  t.check(history.join('').replace(/\s/g,'')===target,'前文不缺字 · '+scene.title);
  if (!n) await t.shot('memory');
  await t.use(avg('back'),'回到抉择');
  await t.gone(avg('backlog'));
}
async function finishReed(t) {
  const before = await t.read();
  await legacyBody(t,reed,1,'herbs');
  await t.use(choice('tea'),'收下青灵草');
  await t.ready(bk('result'));
  const next = await t.read();
  t.check(same(pathOf(next,reed),['keep','tea']) && herb(next)===herb(before)+2,
    'v1 留灯以后收下两株草',[herb(before),herb(next)]);
  await t.shot('end');
  await reread(t);
  const fresh = await t.read();
  t.check(same(pathOf(fresh,reed),['keep','tea']) && herb(fresh)===herb(next),'重进不重领旧卷草药');
}
async function legacy(t) {
  await enter(t,!t.touch);
  await take(t,reed);
  await onStage(t);
  await legacyBody(t,reed,0,'letter');
  const active = await t.by(stage).evaluate(e=>e.getAnimations({subtree:true})
    .filter(a=>a.playState==='running' && Number(a.effect?.getComputedTiming()?.duration)>25).map(a=>a.animationName || a.constructor.name));
  t.note(active.length===0,'减动模式无持续动效',active);
  await t.use(choice('keep'),'留灯');
  await t.ready(bk('result'));
  t.check(same(pathOf(await t.read(),reed),['keep']),'v1 第一封只记留灯');
  await t.use(bk('next'),'读第二封');
  await finishReed(t);
}
async function continued(t) {
  t.check(same(pathOf(await t.read(),reed),['keep']),'接续基线写好的未完 v1');
  await t.use(st('lamp'),'从飞鸿入口拆信');
  await t.use(st('mail'),'第二封旧信');
  await t.ready(firstBeat);
  const initial = await hold(t);
  t.check(initial[1]==='typing','非减动模式旧卷也逐字浮现',initial);
  await t.use(avg('skip'),'跳过旧信演出');
  await t.ready(choice('tea'));
  t.check(same(pathOf(await t.read(),reed),['keep']),'旧信略过不赠药');
  await t.use(avg('close'),'回到灯下');
  await t.gone(stage);
  await t.use(st('mail'),'再读此信');
  await t.ready(firstBeat);
  // Without reduced motion, wait for each natural sentence before advancing.
  await finishReed(t);
}
async function oldVolume(t) {
  const current = saved(await t.read(),boat);
  t.check(current.pack.version===2 && !!current.builtin && !current.pack.scenes[0].beats,'旧 v2 夜渡卷保留原貌');
  await enter(t);
  await t.use(volume(boat,'ready')+' '+bk('read'),'重读旧藏夜渡');
  await legacyBody(t,boat,0,'letter');
  await t.use(avg('close'),'先不回信');
  await t.ready(volume(boat,'ready'));
  t.check(same(saved(await t.read(),boat),current),'旧 v2 收卷无进度或格式变化');
}
async function pupil(t) {
  const { use, ready, by, read, check, shot, gone } = t;
  await use(st('lamp'),'山门飞鸿');
  await use(st('candidate','1:qingxuan'),'见清玄');
  await onStage(t);
  await ready(done(0));
  check(!await by(st('admit')).count(),'尚未听清来意，不急着收徒');
  await use(avg('advance'),'先问');
  await use(avg('advance'),'听来意');
  await ready(done(2));
  await shot('guest',400);
  await use(avg('skip'),'略至相问');
  await ready(st('admit'));
  check(!(await read()).lives?.students.length,'略过拜师演出并未收徒');
  await use(st('admit'),'收为亲传');
  await gone(stage);
  await use(st('teach'),'传技');
  await use(st('pick',TEACH),'青云御剑诀');
  await use(st('give'),'传授');
  await use(st('letter'),'拆信');
  await ready(done(0));
  check((await line(t)).includes('青云御剑诀'),'亲传信读出真正所授之技');
  await shot('letter',420);
  await use(avg('skip'),'看她的难处');
  await ready(st('answer','free'));
  await shot('counsel');
  await use(st('answer','free'),'试一月');
  await ready(st('reply'));
  const s = await read();
  check(s.lives.students[0].choice==='free' && s.lives.students[0].technique===TEACH && !s.tiandao,
    '传技后真有来信，亲传抉择不挤占客卷');
  await use(st('reply'),'读回信');
  await ready(done(0));
  await shot('reply');
  await use(avg('skip'),'展信');
  await gone(stage);
  await reread(t);
  check((await read()).lives.students[0].read===1,'回书刷新仍为天地元年已读');
}

async function gallery(t) {
  const {use,ready,shot,by,gone,read,check} = t;
  await enter(t);
  for (const [id,actor,first,decision] of [['pine-furnace','lu-qinghe',1,'paper'],['second-lamp','xiaoman',0,'finger']]) {
    await take(t,id);
    await ready(done(0));
    if (first) await use(avg('advance'),'听见 '+actor);
    await ready(done(first));
    await ready('[data-portrait="'+actor+'"][data-active=true][data-visible=true]');
    const frame = await shot(id,480);
    check(frame.includes(id==='second-lamp'?'吞灯':'少了一横'),'馆藏对白与题名 '+id);
    await use(avg('skip'),'跳至抉择');
    await ready(choice(decision));
    await use(choice(decision),'落下 '+decision);
    await ready(bk('result'));
    check(same(pathOf(await read(),id),[decision]),'馆藏动作只生效一次 '+id);
    await use(avg('close'),'回到天机阁');
    await gone(stage);
    await ready(volume(id,'ready'));
  }
  check(!await by('dialog[open] '+avg('stage')).count(),'转场后未残留剧场');
}

async function margins(t) {
  // A legal 72-character guest line. Verify that the next line starts at the top.
  const pack = JSON.parse(guest.toString('utf8'));
  const long = '我那时年少，我把那半扇山门，照着门外的模样刻在石上。来往三十余年，磨去了一寸，照旧开不得。后来有人唤我进去。想来，他只轻轻地推了一下，门便开了。';
  assert.equal(long.length,72);
  pack.scenes[0].beats = [
    { speaker:'陆小满', portrait:'xiaoman', side:'left', text:long },
    { speaker:'你', portrait:'traveler', side:'right', text:'门开着。进来坐。' },
  ];
  const bad = structuredClone(pack);
  bad.scenes[0].beats[0].portrait = 'unknown-guest';
  await enter(t);
  await file(t,Buffer.from(JSON.stringify(bad)),'画中人未识');
  await t.ready(bk('notice')+'[role=alert]');
  t.check(!saved(await t.read(),pack.id) && !t.info.requests.some(path=>path.includes('/portraits/')),
    '未识画中人不收卷、不发起人物请求',await t.by(bk('notice')).innerText());
  await file(t,Buffer.from(JSON.stringify(pack)),'砚池听雨');
  await t.ready(bk('cover'));
  t.check(!saved(await t.read(),pack.id),'验看长拍来卷时还没收入匣中');
  await t.use(bk('confirm'),'收入砚池听雨');
  await t.use(volume(pack.id,'ready')+' '+bk('read'),'读砚池听雨');
  await t.ready(done(0));
  t.check((await line(t))===long && (await t.by('[data-portrait=xiaoman][data-active=true]').count())===1,
    '导入带画中人的 v2，七十二字一句不漏');
  await t.shot('guest',550);
  if (t.touch) {
    await t.page.setViewportSize({width:320,height:568});
    await t.shot('narrow',580);
    await t.page.setViewportSize({width:844,height:390});
    await t.shot('landscape',500);
  }
  await t.use(avg('advance'),'长句之后再续一句');
  await t.ready(choice('turn'));
  await choiceFocus(t,choice('turn'));
  t.check(await t.by(avg('advance')).evaluate(e=>e.scrollTop===0) &&
    (await line(t))===pack.scenes[0].beats[1].text,'续句从头显字，落到两枚签');
  if (t.touch) {
    await t.shot('landscape-choice');
    await t.page.setViewportSize({width:320,height:568});
    await t.shot('narrow-choice');
    await t.page.setViewportSize({width:390,height:844});
  }
  await t.use(choice('turn'),'翻过来瞧');
  await t.ready(bk('result'));
  await t.use(bk('next'),'第二幕接回旧卷文');
  await legacyBody(t,pack.id,1,'mixed');
  await t.use(choice('keep'),'还留着吧');
  await t.ready(bk('result'));
  await reread(t);
  t.check(same(pathOf(await t.read(),pack.id),['turn','keep']),'客卷混合有拍与无拍两幕，整卷分支重开仍在');
}

// Copy a small, deterministic evidence set into a *new* directory. The raw
// (synthetic) games, debug text, and absolute paths stay in temporary storage.
// Each phase keeps its machine traces, including digests of unstaged frames.
async function archive([base, first, last, target, extra]) {
  assert(base && first && last && target,'archive BASE_DIR ROUND1_DIR FINAL_DIR NEW_DIR [FIRST_MARGINS_DIR]');
  const phases = [['base',base],['round1',first],['final',last]];
  if (extra) phases.push(['supplement',extra]);
  await mkdir(target);
  const sums = [];
  let firstDigest;
  for (const [label,source] of phases) {
    const report = JSON.parse(await readFile(join(source,'report.json'),'utf8'));
    assert.equal(report.phase,label==='supplement'?'probe':label);
    assert.equal(report.passed,true);
    const hashes = await readFile(join(source,'distribution.sha256'));
    assert.equal(sha(hashes),report.manifest);
    if (label==='round1') firstDigest=report.manifest;
    if (label==='supplement') assert.equal(report.manifest,firstDigest);
    const dir = join(target,label);
    await mkdir(dir);
    const actions = report.runs.flatMap(r=>r.actions);
    const rects = actions.filter(a=>a.hit!==undefined);
    const clicks = rects.filter(a=>a.avg);
    report.stats = {
      contexts:report.runs.length, checks:report.runs.reduce((sum,r)=>sum+r.checks.length,0),
      actions:actions.length, controls:rects.length, centerHits:rects.filter(a=>a.hit).length,
      theatreControls:clicks.length, theatreMinimum:clicks.length ?
        [Math.min(...clicks.map(a=>a.w)),Math.min(...clicks.map(a=>a.h))] : null,
      frames:0, archived:0,
    };
    for (const run of report.runs) {
      // The trace is enough to reproduce a missing frame. Keep extra proof
      // from the legacy saves, but not every duplicate of the same dialogue.
      for (const shot of run.screens) {
        const name = shot.file;
        assert(/^(desktop|phone)-[a-z0-9-]+\.jpg$/.test(name));
        const bytes = await readFile(join(source,name));
        assert.equal(sha(bytes),shot.sha256);
        report.stats.frames++;
        const key = name.replace(/^(desktop|phone)-/,'').replace(/\.jpg$/,'');
        const core = /^(opening-(snow|intent|night|choices|paper-choices|boat-answer|book)|gallery-pine-furnace|pupil-guest)$/.test(key);
        const story = /^(opening-(traveler|keeper|history|ending|mountain|lands)|gallery-second-lamp|legacy-letter|old-v2-letter|pupil-letter)$/.test(key);
        shot.archived = label==='base' || core || label==='final' && story ||
          (label==='final' || label==='supplement') && /^margins-(landscape|narrow)/.test(key);
        if (shot.archived) {
          report.stats.archived++;
          await copyFile(join(source,name),join(dir,name));
          sums.push(shot.sha256+'  '+label+'/'+name);
        }
      }
    }
    const json = JSON.stringify(report,null,2)+'\n';
    await writeFile(join(dir,'report.json'),json);
    await writeFile(join(dir,'distribution.sha256'),hashes);
    sums.push(sha(json)+'  '+label+'/report.json',report.manifest+'  '+label+'/distribution.sha256');
    console.log(label,report.stats);
  }
  await writeFile(join(target,'SHA256SUMS'),sums.sort().join('\n')+'\n');
}

if (phase==='archive') await archive(argv.slice(1));
else await play();
