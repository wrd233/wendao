// Run from the repository root against a complete, frozen production build.
// No imports from src/, calls into the app, user profile, or saves on disk.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { join, resolve, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as wait } from 'node:timers/promises';
import { gzipSync } from 'node:zlib';
import { preview } from 'vite';
import { SAVE, seed } from '../V8-04/support/seed.mjs';
import { isolatedChrome, open, point, press, until } from './chrome.mjs';

const [mode = 'verify', directory = 'dist'] = process.argv.slice(2);
assert(['baseline','verify'].includes(mode), 'verify.mjs baseline|verify [dist]');
const base = mode === 'baseline';
const dist = resolve(directory);
const output = await mkdtemp(join(process.env.V808_TMP || tmpdir(), 'v808-' + mode + '-'));
console.log('Production evidence:', output);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const dsp = /^\/assets\/soundscape-[\w-]+\.js$/;
const settings = '[aria-label="存档与设置"]', closeSettings = 'dialog[open] .ink-close';
const avg = '[data-ink-mute=avg]', hub = '[data-ink-mute=hub]', master = '[data-ink-mute=settings]';
const stage = 'dialog[data-avg=stage][open]', mixKey = 'wendao:ink-mix:1';
const tracks = ['ambient','music','effects'], defaults = [65,55,80];
const report = { mode, start: new Date().toISOString(), node: process.version,
  host: process.platform + '-' + process.arch, chunks: [], runs: [] };
const save = () => writeFile(join(output, 'report.json'), JSON.stringify(report, null, 2) + '\n');
async function manifest() {
  const files = (await readdir(dist, { recursive:true, withFileTypes:true })).filter(f => f.isFile())
    .map(f => relative(dist, join(f.parentPath, f.name))).sort();
  assert(files.includes('index.html'));
  const lines = [];
  for (const path of files) lines.push(digest(await readFile(join(dist,path))) + '  ' + path);
  return lines.join('\n') + '\n';
}
const before = await manifest();
await writeFile(join(output,'dist.sha256'), before);
report.manifest = digest(before);
for (const file of (await readdir(join(dist,'assets'))).sort().filter(f => f.endsWith('.js'))) {
  const bytes = await readFile(join(dist, 'assets', file));
  assert(bytes.length <= 500000, file + ' exceeds 500kB');
  report.chunks.push([file, bytes.length, gzipSync(bytes).length]);
}
const engine = report.chunks.filter(([f]) => dsp.test('/assets/' + f));
assert.equal(engine.length, base ? 0 : 1, 'Expected one independently loadable soundscape chunk');
const server = await preview({ configFile:false, publicDir:false, build:{ outDir:dist },
  preview:{ host:'127.0.0.1', port:0, open:false, strictPort:true } });
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;

async function harness(browser, touch, id, initial, fn) {
  const name = (touch ? 'phone-' : 'desktop-') + id;
  const run = { name, touch, width:touch ? 390 : 1280, height:touch ? 844 : 800,
    requests:[], problems:[], lifecycle:[], cancelled:[], nodes:{}, frames:[], actions:[], checks:[], samples:{} };
  report.runs.push(run);
  const check = (ok, label, value = true) => {
    assert(ok, label + ' · ' + JSON.stringify(value));
    run.checks.push([label,value]);
  };
  const same = (actual, expected, label) => {
    assert.deepEqual(actual, expected, label);
    run.checks.push([label,actual]);
  };
  let ctx;
  try {
    const data = initial ? [[SAVE, JSON.stringify({ ...initial, lastSavedAt:Date.now() })]] : [];
    if (id === 'mixer') data.push([mixKey, '{"ambient":0.23,"music":0.59,"effects":0.87}']);
    if (id === 'zero') data.push([mixKey, '{"ambient":0,"music":0,"effects":0}']);
    ctx = await open(browser, run, origin, data, '?prologue=1');
    const { read, page, ready, audio } = ctx;
    const raw = () => read(k => JSON.parse(localStorage.getItem(k)), SAVE);
    await until('initial V21 snapshot', () => read(k => !!localStorage.getItem(k), SAVE));
    const gone = selector => until('closed ' + selector, () => read(s => !document.querySelector(s), selector));
    const shot = async (key, delay = 360) => {
      await wait(delay);
      const layout = await read(() => {
        const root = document.documentElement;
        return [innerWidth,innerHeight,root.scrollWidth,root.scrollHeight,scrollX,scrollY];
      });
      const data = await ctx.frame(), filename = name + '-' + key + '.webp';
      await writeFile(join(output, filename), data);
      run.frames.push([filename, data.length, digest(data), layout]);
      same(layout,[run.width,run.height,run.width,run.height,0,0], '单屏无外溢 ' + key);
    };
    const control = async selector => {
      await ready(selector);
      return until('visible control ' + selector, () => read(sel => {
        const el = document.querySelector(sel);
        if (!el || el.disabled) return null;
        const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        if (!el.contains(document.elementFromPoint(x,y))) {
          el.scrollIntoView({ block:'nearest', inline:'nearest' });
          return null;
        }
        const box = [r.x,r.y,r.width,r.height].map(n => +n.toFixed(2));
        return { x, y, box, pressed:el.getAttribute('aria-pressed'), text:el.getAttribute('aria-label') || el.innerText,
          inside:r.x >= 0 && r.y >= 0 && r.right <= innerWidth + .01 && r.bottom <= innerHeight + .01 };
      },selector));
    };
    const hit = async (selector, fraction) => {
      const { x, y, box, inside, text } = await control(selector);
      if (selector.includes('data-ink-')) {
        check(box[2] >= 43.99 && box[3] >= 43.99 && inside && !!text,
          '可达且不小于 44 ' + selector, box);
      }
      const to = fraction === undefined ? x : box[0] + box[2] * fraction;
      run.actions.push([selector, fraction === undefined ? (touch ? 'tap' : 'click') : 'drag', box]);
      await point(page, touch, x, y, to);
      await wait(75);
    };
    const state = async (selector, value) => {
      const info = await control(selector);
      same(info.pressed, String(value), selector + ' pressed');
    };
    const unloaded = async label => {
      const detail = [run.requests.filter(u => dsp.test(u)).length,run.lifecycle.length,Object.keys(run.nodes).length];
      same(detail, [0,0,0], '无声景请求 / 上下文 / 节点 · ' + label);
    };
    const sound = async (playing, label) => {
      const sample = await until('sound ' + label, async () => {
        const s = await audio();
        const ok = playing ? s.times.length === 1 && s.times[0][0] === 'running' && s.outputs === 1 :
          s.times.every(t => t[0] === 'suspended') && s.outputs === 0;
        return ok && s;
      }, 2700);
      await wait(135);
      const next = await audio();
      const a = sample.times[0]?.[1], b = next.times[0]?.[1];
      check(playing ? b > a : b === a, '音频时钟 ' + label, [sample, next]);
      return next;
    };
    await fn({ ...ctx, run, hit, ready, gone, control, raw, shot, check, same, state, unloaded, sound });
    const trace = await read(() => window.v808Audio);
    const external = run.requests.filter(url => /\.(mp3|mp4|wav|m4a|ogg|opus|flac|aac|webm)$/i.test(url));
    same(external, [], '无外置音频下载');
    run.samples.soundscape = run.requests.filter(u => dsp.test(u));
    run.gestures = trace.gestures.length;
    run.visibility = trace.visibility;
    check(run.actions.length && trace.gestures.some(row => row[1] === (touch ? 'touch' : 'mouse')), '受信手势');
    same(run.problems, [], '无控制台、页面、网络异常');
    run.passed = true;
    console.log(name, 'ok:', run.actions.length, 'actions,', run.checks.length, 'checks');
  } catch (e) {
    run.failure = e.stack?.split('\n').slice(0,9) ?? e.message;
    console.error(name, run.failure, run.problems);
    if (ctx) {
      await ctx.frame().then(bytes => writeFile(join(output, name + '-failure.webp'), bytes)).catch(() => {});
      run.debug = await ctx.read(() => [document.body.innerText.slice(-950), window.v808Audio?.ramps.slice(-18)]).catch(() => null);
    }
  } finally {
    await ctx?.close();
    await save();
  }
}

async function cold(t, fresh) {
  if (fresh) await t.ready(stage);
  await until('mountain art', () => t.read(() =>
    [...document.querySelectorAll('.hub-mountain img')].every(i => i.complete && i.naturalWidth)));
  await wait(250);
  const { files, active, intro, mobile } = await t.read(() => ({
    files: [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')]
      .map(e => [new URL(e.name).pathname, e.encodedBodySize, e.decodedBodySize, e.transferSize]),
    active: navigator.userActivation.hasBeenActive, intro: !!document.querySelector('dialog[data-avg=stage][open]'),
    mobile: matchMedia('(pointer:coarse)').matches,
  }));
  t.same([active,intro,mobile], [false,fresh,t.run.touch], '冷启动不附带手势，触控与剧场符合预期');
  t.check(files.every(f => f[1] && f[2]) && !files.some(f => /\/(CombatPanel|ChronicleBook)-/.test(f[0])),
    '冷启动实际传输完整且早于闲时预热');
  const total = i => files.reduce((sum,f) => sum + f[i],0);
  t.run.cold = { encoded:total(1), decoded:total(2), transfer:total(3), files };
  t.same([...new Set(t.run.requests)].filter(path => !files.some(row => row[0] === path)), [], '无首屏在途遗漏');
  if (!base) {
    await t.unloaded('冷启动');
    await t.read(() => {
      document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles:true, pointerType:'mouse', isPrimary:true }));
      document.body.dispatchEvent(new KeyboardEvent('keydown', { bubbles:true, key:'x' }));
      document.body.dispatchEvent(new MouseEvent('click', { bubbles:true }));
    });
    await wait(135);
    await t.unloaded('非受信事件');
  }
}

async function overture(t) {
  await cold(t, true);
  const original = await t.raw();
  t.same([original.schemaVersion,original.realmIndex,original.soundEnabled],[21,0,true],'原生首世 V21');
  await until('守卷人登场', () => t.read(() => document.querySelector('[data-avg=speaker]')?.textContent.includes('守卷人')));
  await t.shot('avg', 2150);
  if (!base) {
    await t.state(avg,true);
    await t.unloaded('剧场未触屏');
    await t.hit(avg);
    await t.state(avg,false);
    await t.unloaded('剧场第一次触屏即静音');
    await t.shot('avg-muted',220);
    await t.hit(avg);
    await t.sound(true,'剧场开声');
    await t.state(avg,true);
    await t.hit('[data-avg=history]');
    await t.hit('[data-avg=back]');
    await t.hit('[data-avg=advance]');
  }
  await t.hit('[data-avg=skip]');
  await t.gone(stage);
  if (!base) {
    await t.state(hub,true);
    await t.sound(true,'序章合卷归山');
    const ramps = await t.read(() => window.v808Audio.ramps);
    t.check(ramps.some(([ms,v,from]) => ms >= 90 && ms <= 270 && from === 1 && v > 0 && v < .65)
      && ramps.some(([ms,v,from]) => ms >= 340 && ms <= 540 && v === 1 && from > 0 && from < .65),'剧场压低与回升',
      ramps.filter(([ms,v]) => (ms >= 90 && ms <= 270 && v > 0 && v < .65) || (ms >= 340 && ms <= 540 && v === 1)));
    await t.hit(hub);
    await t.sound(false,'仙山静音');
  }
}

async function mountain(t) {
  await cold(t,false);
  await t.shot('hub');
  t.run.samples.hud = await t.read(() => {
    const bounds = selector => {
      const b = document.querySelector(selector).getBoundingClientRect();
      return [b.x,b.y,b.width,b.height].map(n => +n.toFixed(2));
    };
    return {
      resources:bounds('.hub-resources'), qi:bounds('.hub-res-item'), dew:bounds('.hub-dew-chip'),
      letters:bounds('.story-lamp'),
    };
  });
  if (!base) {
    await wait(4400);
    t.check(t.run.requests.some(u => u.includes('CombatPanel-')), '实际完成闲时预热');
    await t.unloaded('闲时预热后');
    await t.state(hub,true);
    await t.hit(hub);
    await t.state(hub,false);
    await t.unloaded('仙山第一击静音');
    await t.shot('hub-muted');
    await t.hit('[data-hub-entry=world]');
    await t.hit('[data-world-back]');
    await t.unloaded('静音后进入山河图再归山');
    t.same((await t.raw()).soundEnabled,false,'静音已保存至原开关');
    await t.page('Page.reload');
    await wait(240);
    await t.ready('.hub-mountain');
    await t.state(hub,false);
  }
  await t.hit(settings);
  await t.ready('dialog[data-sheet="shell:save"]');
  if (base) await t.shot('settings');
  else {
    await t.state(master,false);
    await t.unloaded('刷新后仍静音');
    await t.hit('[data-ink-preset=mute]');
    await t.hit(closeSettings);
    await t.unloaded('关闭声音时使用设置');
  }
}

const values = t => t.read(() => [...document.querySelectorAll('[data-ink-track]')].map(el => el.valueAsNumber));
const stored = t => t.read((key, keys) => {
  const mix = JSON.parse(localStorage.getItem(key));
  return keys.map(k => Math.round(100 * mix[k]));
},mixKey,tracks);

async function mix(t) {
  const { read, hit, state, shot, sound, unloaded, check, same, run } = t;
  await t.ready(hub);
  await state(hub,false);
  await hit(settings);
  await t.ready('.ink-mixer');
  await wait(350);
  same(await values(t),[23,59,87],'静音旧档读取设备三轨');
  same(await read(() => [...document.querySelectorAll('[data-ink-track]')].map(e => e.getAttribute('aria-label'))),
    ['山河风物','松风丝竹','金石行止'],'三轨无障碍名称');
  same(await read(() => [...document.querySelectorAll('[data-ink-preset]')].map(e => e.textContent)),
    ['清听全开','仅留金石','静默无声'],'三预设可读');
  await hit('[data-ink-track=music]', .31);
  const muted = await values(t);
  check(muted[1] > 0 && muted[1] < 45 && muted[0] === 23 && muted[2] === 87,'静音拖动单轨',muted);
  same(await stored(t),muted,'静音编辑仅存三轨');
  await state(master,false);
  await unloaded('以静音档操作滑条');
  await hit('[data-ink-preset=all]');
  await sound(true,'清听全开');
  await state(master,true);
  await state('[data-ink-preset=all]',true);
  same(await values(t),defaults,'清听全开三轨');
  await shot('settings');
  await hit('[data-ink-preset=effects]');
  await state('[data-ink-preset=effects]',true);
  same(await values(t),[0,0,80],'仅留金石');
  if (run.touch) await hit('[data-ink-track=effects]', .008);
  else {
    await hit('[data-ink-track=effects]');
    await press(t.page,'Home',36);
    run.actions.push(['effects','Home']);
    await wait(100);
  }
  same(await values(t),[0,0,0],'三轨全零');
  await state(master,true);
  await sound(false,'全零停机');
  for (const enabled of [false,true]) {
    await hit(master);
    await state(master,enabled);
    same(await values(t),[0,0,0],'总开不重写三轨');
    await sound(false,'全零切开关 ' + enabled);
  }
  await hit('[data-ink-preset=all]');
  await sound(true,'重新起声');
  for (const [i,id] of tracks.entries()) {
    await wait(420);
    const count = () => (run.nodes.AudioBufferSource || 0) + (run.nodes.Oscillator || 0);
    const old = await values(t), start = count();
    const fraction = [.28,.73,.42][i];
    await hit('[data-ink-track=' + id + ']',fraction);
    const next = await values(t);
    check(next.every((x,j) => i === j ? Math.abs(x - fraction * 100) <= 6 : x === old[j]),'滑条独立 ' + id,next);
    check(count() > start,'滑动期间实际新增声源 ' + id, count() - start);
    same(await stored(t),next,'偏好已写 ' + id);
  }
  const final = await values(t);
  await hit('[data-ink-preset=mute]');
  await sound(false,'静默无声');
  await state(master,false);
  await state('[data-ink-preset=mute]',true);
  same(await values(t),final,'静默不动三轨');
  await shot('quiet');
  await hit(closeSettings);
  await state(hub,false);
  const save = await t.raw();
  same([save.soundEnabled, save.schemaVersion, ...tracks.map(k => Object.hasOwn(save,k))],
    [false,21,false,false,false],'总开关落 V21，三轨不入存档');
  same(run.requests.filter(url => dsp.test(url)).length,1,'重复启停只拉取一次');
  const n = run.requests.length, contexts = run.lifecycle.filter(x => x[0] === 'contextCreated').length;
  await t.page('Page.reload');
  await wait(260);
  await t.ready(hub);
  await state(hub,false);
  await hit(settings);
  await t.ready('.ink-mixer');
  same(await values(t),final,'刷新后还原三轨');
  same(run.requests.slice(n).filter(url => dsp.test(url)),[],'刷新后仍静音、不请求');
  same(run.lifecycle.filter(x => x[0] === 'contextCreated').length,contexts,'刷新后没有启动新上下文');
  await hit(master);
  await sound(true,'刷新后主动开声');
  same(await values(t),final,'主动开声不重置三轨');
}

async function background(t) {
  await t.switchTab(() => t.sound(false,'另一页签在前'));
  await t.sound(true,'回前台恢复');
  await t.switchTab(() => wait(15));
  await wait(1100);
  await t.sound(true,'迅速切回，过期挂起不生效');
  t.same(await t.read(() => window.v808Audio.visibility), [['hidden',true],['visible',true],['hidden',true],['visible',true]],'可信可见性事件');
}

async function zero(t) {
  const { hit, state, same, unloaded, sound } = t;
  await t.ready(hub);
  await state(hub,true);
  await hit('[data-guide=dantian]');
  await hit(settings);
  await t.ready('.ink-mixer');
  same(await values(t),[0,0,0],'从三轨全零冷启动');
  for (const on of [false,true]) {
    await hit(master);
    await state(master,on);
    same(await values(t),[0,0,0],'三轨全零时不覆盖偏好');
  }
  await unloaded('三轨全零时吐纳与开关');
  await hit('[data-ink-track=effects]', .66);
  await sound(true,'从全零主动推起一轨');
  same(t.run.requests.filter(u => dsp.test(u)).length,1,'只在推起后首次拉取');
  await hit(master);
  await sound(false,'再静音');
}

async function scenes(t) {
  const { read, hit, check, same, sound, ready, run } = t;
  await t.unloaded('首次吐纳前');
  await hit('[data-guide=dantian]');
  await sound(true,'吐纳首击');
  same(run.requests.filter(u => dsp.test(u)).length,1,'触发声景分包');
  await background(t);
  const transition = async (name, selector, target) => {
    const mark = await read(() => window.v808Audio.ramps.length);
    await hit(selector);
    await ready(target);
    await wait(850);
    const fades = await read(i => window.v808Audio.ramps.slice(i).filter(r => r[0] >= 600 && r[0] <= 900),mark);
    // A shared breeze can recede without falling all the way to silence.
    check(fades.some(([,to,from]) => from !== null && to > from) && fades.some(([,to,from]) => from !== null && to < from),'交叉淡入淡出 ' + name,fades);
  };
  await transition('九州','[data-hub-entry=world]','[data-world-map]');
  await hit('[data-world-next]');
  await transition('归山','[data-world-back]',hub);
  await hit('[data-hub-entry=dock-combat]');
  await transition('返照潭','[data-route=explore]','[data-realm=pool]');
  for (const [n,id] of [[5,'pool'],[15,'tomb'],[25,'kiln'],[35,'ferry'],[50,'star']]) {
    if (n !== 5) await transition(id,'[data-scroll-tab="' + n + '"]','[data-realm=' + id + ']');
    const sense = '[data-clue-sense]';
    if ((await t.control(sense)).pressed === 'true') await hit(sense);
    await hit(sense);
    await t.state(sense,true);
    if (id === 'ferry') await t.shot('rain');
  }
  await sound(true,'五境之后');
  same(run.lifecycle.filter(row => row[0] === 'contextCreated').length,1,'切景和后台复用同一上下文');
  same(run.requests.filter(u => dsp.test(u)).length,1,'切景无重复声景请求');
}

try {
  const chrome = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  await isolatedChrome(chrome, async browser => {
    report.chrome = (await browser.call('Browser.getVersion')).product;
    for (const touch of [false,true]) {
      let first;
      await harness(browser,touch,'fresh',null,async t => { first = await t.raw(); await overture(t); });
      assert(first?.schemaVersion === 21);
      const old = seed(first);
      Object.assign(old, { bestTowerWave:50, towerPeakWave:50, towerRewardWave:50, lifeManualTowerWave:50 });
      await harness(browser,touch,'old',old,mountain);
      if (!base) {
        await harness(browser,touch,'mixer',{ ...old, soundEnabled:false },mix);
        await harness(browser,touch,'zero',old,zero);
        await harness(browser,touch,'routes',old,scenes);
      }
    }
  });
  assert.equal(await manifest(), before, 'Production output changed during assessment');
  report.passed = report.runs.every(r => r.passed);
  assert(report.passed, 'Unexpected outcomes; see report.json');
} finally {
  report.end = new Date().toISOString();
  await save();
  await server.close();
}
