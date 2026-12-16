// Measure completed animation intervals in a Chromium phone-shaped touch
// context. This measures frame scheduling, not a real mobile GPU counter.
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, relative } from 'node:path';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { preview } from 'vite';
import { SAVE, rack } from './seed.mjs';
const require = createRequire(import.meta.url);
const lib = process.env.PW_PATH || 'playwright';
const before = resolve(process.argv[2]);
const after = resolve(process.argv[3]);
const count = Number(process.env.PAIRS || 6);
assert(Number.isInteger(count) && count >= 1);
const out = await mkdtemp(join(process.env.V8_TMP || tmpdir(), 'v806b-motion-'));
const sha = b=>createHash('sha256').update(b).digest('hex');
const phase = process.argv[4] || 'final';
console.log('Output:',out);
const errors = [];
const report = {phase,started:new Date().toISOString(),node:process.version,playwright:require(lib+'/package.json').version,
  view:[390,844,2],cpu:4,network:{offline:false,latency:200,downloadThroughput:200000,uploadThroughput:93750,connectionType:'cellular4g'},
  profile:'apply network + CPU before entering gear, begin events after gear visible and images loaded',runs:[],errors};
const persist = () => writeFile(join(out,'motion-'+phase+'.json'),JSON.stringify(report,null,2)+'\n');

async function build(dir) {
  const files = [];
  for (const f of await readdir(dir, {recursive:true,withFileTypes:true})) {
    if (!f.isFile()) continue;
    const p=join(f.parentPath,f.name);
    files.push(sha(await readFile(p))+'  '+relative(dir,p));
  }
  return sha(files.sort((a,b)=>a.slice(66)<b.slice(66)?-1:1).join('\n')+'\n');
}

const serve = dist=>preview({configFile:false,publicDir:false,build:{outDir:dist},preview:{
  host:'127.0.0.1',port:0,strictPort:true,open:false}});
const origin = server=>'http://127.0.0.1:'+server.httpServer.address().port;
const quantile = (samples,p=.5)=>[...samples].sort((a,b)=>a-b)[Math.ceil(samples.length*p)-1];
const metric = x=>Math.round(x*100)/100;

async function fresh(browser,url) {
  const context=await browser.newContext();
  try {
    const p=await context.newPage();
    await p.goto(url);
    await p.waitForFunction(key=>!!localStorage.getItem(key),SAVE);
    return await p.evaluate(key=>JSON.parse(localStorage.getItem(key)),SAVE);
  } finally { await context.close() }
}

// All work inside the page below is passive. Report only counts/timings;
// no listeners cancel events, alter focus, or inspect the game's state.
function watch() {
  const start=performance.now(), frames=[], tasks=[], loaf=[], clicks=[], changes=[];
  let live=true, id;
  const frame=t=>{ if (live) {frames.push(t); id=requestAnimationFrame(frame)} };
  const observers=[];
  for (const [type,list] of [['longtask',tasks],['long-animation-frame',loaf]]) {
    if (!PerformanceObserver.supportedEntryTypes.includes(type)) throw Error(type+' not observable');
    const obs=new PerformanceObserver(batch=>{
      for (const e of batch.getEntries()) if (e.startTime>=start) list.push([e.startTime,e.duration]);
    });
    obs.observe({type, buffered:false});
    observers.push(obs);
  }
  let previous=!!document.querySelector('dialog[open]');
  const observeSheet=new MutationObserver(()=>{
    const open=!!document.querySelector('dialog[open]');
    if (open!==previous) {changes.push([performance.now(),open]);previous=open;}
  });
  observeSheet.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
  const clock=e=>clicks.push([performance.now(),e.type,e.isTrusted]);
  for (const event of ['pointerdown','click']) document.addEventListener(event,clock,{capture:true,passive:true});
  id=requestAnimationFrame(frame);
  return {stop:()=>{
    live=false;
    cancelAnimationFrame(id);
    observeSheet.disconnect();
    observers.forEach(obs=>obs.disconnect());
    for (const event of ['pointerdown','click']) document.removeEventListener(event,clock,true);
    return {frames,tasks,loaf,clicks,changes};
  }};
}

function windowed(raw,index) {
  const time=raw.clicks.filter(e=>e[1]==='pointerdown')[index][0];
  const active=raw.frames.filter(t=>t>=time && t<time+600);
  const prior=raw.frames.filter(t=>t<time).at(-1);
  assert(active.length>4 && Number.isFinite(prior));
  const deltas=active.map((t,i)=>metric(t-(i?active[i-1]:prior)));
  const selected=a=>a.filter(([start])=>start>=time && start<time+600).map(([,duration])=>metric(duration));
  return {
    fps:metric(active.length*1000/(active.at(-1)-prior)),p95:quantile(deltas,.95),
    over25:deltas.filter(d=>d>25).length,over50:deltas.filter(d=>d>50).length,
    longTasks:selected(raw.tasks),longFrames:selected(raw.loaf),deltas,
  };
}

async function measure(browser, url, raw, pair, version) {
  const save=rack(raw);
  const context=await browser.newContext({
    viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,locale:'zh-CN',
    serviceWorkers:'block',reducedMotion:'no-preference',
    storageState:{cookies:[],origins:[{origin:url,localStorage:[{name:SAVE,value:JSON.stringify(save)}]}]},
  });
  try {
    const p=await context.newPage();
    p.setDefaultTimeout(8000);
    p.on('console',msg=>{if (msg.type()==='error') errors.push([version,pair,msg.text()])});
    p.on('pageerror',err=>errors.push([version,pair,err.message]));
    p.on('response',r=>{if(r.status()>=400 || !r.url().startsWith(url+'/')) errors.push([version,pair,r.status(),new URL(r.url()).pathname])});
    await p.goto(url);
    const gear=p.locator('[data-hub-entry=dock-gear]');
    await gear.waitFor();
    const cdp=await context.newCDPSession(p);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions',report.network);
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:report.cpu});
    await gear.tap();
    await p.locator('.moon-window').waitFor();
    await p.waitForFunction(()=>[...document.images].every(img=>img.complete));
    await p.waitForTimeout(750);
    assert.equal(await p.evaluate(()=>document.hidden),false);
    const observe=await p.evaluateHandle(watch);
    await p.waitForTimeout(190);
    await p.locator('[data-guide=gear-inspect]').tap();
    await p.locator('dialog[open]').waitFor();
    await p.waitForTimeout(720);
    const panel=()=>p.locator('dialog[open] .ink-dialog-scroll').evaluate(el=>({
      scroll:el.scrollTop,height:el.clientHeight,content:el.scrollHeight,
      filter:getComputedStyle(el.closest('dialog'),'::backdrop').backdropFilter,
      wash:getComputedStyle(document.querySelector('.v5-shell'),'::after').backdropFilter,
      visibility:getComputedStyle(document.querySelector('.v5-shell'),'::after').visibility,
      back:getComputedStyle(document.querySelector('.scene-back-btn')).backdropFilter,
      title:el.closest('dialog').querySelector('.ink-dialog-heading')?.getBoundingClientRect().top,
    }));
    const first=await panel();
    const move=(type,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:y?[{x:180,y}]:[]});
    await move('touchStart',680);
    for (let i=1;i<=12;i++) {
      await move('touchMove',680-24*i);
      await p.waitForTimeout(8);
    }
    await move('touchEnd');
    await p.waitForTimeout(810);
    const last=await panel();
    if (version==='candidate' && phase==='final') {
      for (const actual of [first,last]) assert.deepEqual([actual.wash,actual.back,actual.filter],['none','none','none']);
    }
    assert(last.scroll-first.scroll>100,'real sheet failed to scroll');
    assert(last.title>=0 && last.title<844 && first.title===last.title,'header moved');
    await p.locator('dialog[open] .ink-close').tap();
    await p.locator('dialog[open]').waitFor({state:'hidden'});
    await p.waitForTimeout(750);
    const data=await observe.evaluate(fn=>fn.stop());
    await observe.dispose();
    assert.deepEqual(data.changes.map(([,open])=>open),[true,false]);
    assert(data.clicks.every(e=>e[2]));
    assert.deepEqual(data.clicks.map(e=>e[1]),['pointerdown','click','pointerdown','pointerdown','click']);
    const transitions=data.changes.map(([stamp,open],i)=>{
      const start=data.clicks.filter(e=>e[1]==='click')[i][0];
      const frame=data.frames.filter(t=>t>=stamp)[1];
      assert(Number.isFinite(frame));
      return {open,clickToDom:metric(stamp-start),clickToSecondRaf:metric(frame-start)};
    });
    const observation={version,pair,first,last,transitions,
      open:windowed(data,0),scroll:windowed(data,1),close:windowed(data,2)};
    report.runs.push(observation);
    console.log(version,pair,'fps',...['open','scroll','close'].map(k=>observation[k].fps),'scroll',last.scroll,'px');
    await persist();
  } finally { await context.close() }
}

function summary(version) {
  const observations=report.runs.filter(r=>r.version===version);
  assert.equal(observations.length,count);
  const aggregate=name=>{
    const samples=observations.map(r=>r[name]);
    const times=samples.flatMap(s=>s.deltas);
    const total=key=>samples.reduce((sum,s)=>sum+s[key],0);
    return {fpsMedian:quantile(samples.map(s=>s.fps)),p95ms:quantile(times,.95),worstMs:Math.max(...times),
      intervals:times.length,over25:total('over25'),over50:total('over50'),
      longTasks:samples.flatMap(s=>s.longTasks).length,longFrames:samples.flatMap(s=>s.longFrames).length};
  };
  return Object.fromEntries(['open','scroll','close'].map(name=>[name,aggregate(name)]));
}

let browser,base,final;
try {
  report.hashes={base:await build(before),candidate:await build(after)};
  base=await serve(before);
  final=await serve(after);
  browser=await require(lib).chromium.launch({
    executablePath:process.env.CHROME||undefined,headless:true,args:['--disable-background-networking','--mute-audio'],
  });
  report.chromium=browser.version();
  const raw=await fresh(browser,origin(base));
  for (let i=0;i<count;i++) {
    for (const version of (i%2 ? ['candidate','base'] : ['base','candidate'])) {
      await measure(browser,origin(version==='base'?base:final),raw,i+1,version);
    }
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual(report.hashes,{base:await build(before),candidate:await build(after)});
  report.summary={base:summary('base'),candidate:summary('candidate')};
  report.passed=true;
  console.log(JSON.stringify(report.summary));
} catch(error) {
  errors.push(error.stack);
  throw error;
} finally {
  report.finished=new Date().toISOString();
  await persist();
  await browser?.close();
  await base?.close();
  await final?.close();
}
