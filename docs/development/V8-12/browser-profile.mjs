import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

export const digest = bytes => createHash('sha256').update(bytes).digest('hex');
export const mainKey = 'wendao_changsheng_save_v1';
export const journalKey = 'wendao:meridian-book:v1';
export const api = '/api/cloud-save';
const modal = 'dialog[data-sheet="shell:save"][open]';

// These are counters, not a renderer, visibility shim or clock replacement.
// Existing on-screen canvases paint their base layer once per frame.
function watch() {
  const key='wendao_changsheng_save_v1';
  window.__atBoot=localStorage.getItem(key);
  const set=Storage.prototype.setItem;
  Storage.prototype.setItem=function(k,v) {
    if(this===localStorage && k===key+':beforeReplace')
      set.call(sessionStorage,'backup-match',String(v===localStorage.getItem(key)));
    return set.call(this,k,v);
  };
  const fetchRaw=window.fetch;
  window.fetch=function(...args) {
    if(args[0]==='/api/cloud-save' && args[1]?.method==='PUT')
      window.__cloudPut=localStorage.getItem(key);
    return fetchRaw.apply(this,args);
  };
  const m = window.__inkFrames = { ticks:0, hiddenTicks:0, hiddenDraws:0, visible:[], draws:{}, pending:0 };
  const calls = new Set();
  const raf = requestAnimationFrame.bind(window), stop = cancelAnimationFrame.bind(window);
  window.requestAnimationFrame = fn => {
    const id = raf(t => {
      calls.delete(id);
      m.pending = calls.size;
      m.ticks++;
      if (document.hidden) m.hiddenTicks++;
      fn(t);
    });
    calls.add(id);
    m.pending = calls.size;
    return id;
  };
  window.cancelAnimationFrame = id => { calls.delete(id); m.pending = calls.size; return stop(id); };
  document.addEventListener('visibilitychange', () => {
    m.visible.push({state:document.visibilityState,at:Math.round(performance.now())});
  });
  const proto = CanvasRenderingContext2D.prototype;
  for (const method of ['drawImage', 'setTransform']) {
    const draw = proto[method];
    proto[method] = function (...args) {
      const c = this.canvas;
      if (c.isConnected && (method === 'drawImage' ? args.length === 3 && args[1] === 0 && args[2] === 0 : c.matches('.duel-canvas'))) {
        const key = c.matches('[aria-label^="幻境斗法"]') ? 'dream' : c.matches('[data-ink="canvas"]') ? 'tower' : c.matches('.duel-canvas') ? 'duel' : null;
        if (key) {
          if (document.hidden) m.hiddenDraws++;
          (m.draws[key] ??= []).push(performance.now());
        }
      }
      return draw.apply(this,args);
    };
  }
}

// Check all controls on every photographed page. Off-scroll elements are
// checked for size, but never counted as centre hits until actually on screen.
function geometry() {
  const shell = document.querySelector('dialog[data-sheet="shell:save"][open]');
  const tested = [], misses = [], small = [], offstage = [], skipped = [];
  const round = x=>Math.round(x*10)/10;
  if (shell) for (const el of shell.querySelectorAll('button,input:not([type=file]),textarea')) {
    if (!el.checkVisibility({visibilityProperty:true}) || el.closest('[hidden],[inert]')) continue;
    const b=el.getBoundingClientRect();
    const name=el.dataset.cloud || el.dataset.saveTab || el.dataset.power || el.dataset.pwa || el.id || el.getAttribute('aria-label') || el.innerText.slice(0,10);
    const dimensions=[round(b.width),round(b.height)];
    if (Math.min(...dimensions)<44) small.push([name,...dimensions]);
    if (el.disabled) continue;
    const x=b.left+b.width/2, y=b.top+b.height/2;
    let clipped=false;
    for(let p=el.parentElement;p && p!==document.body;p=p.parentElement) {
      const box=p.getBoundingClientRect();
      if (/(auto|scroll)/.test(getComputedStyle(p).overflowY) && (y<box.top||y>=box.bottom)) clipped=true;
    }
    if (clipped) { skipped.push(name); continue; }
    if (b.left<-.5 || b.right>innerWidth+.5 || y<0 || y>=innerHeight) offstage.push(name);
    if (!el.contains(document.elementFromPoint(x,y))) misses.push(name);
    tested.push(dimensions);
  }
  const doc=document.documentElement;
  const pane=shell?.querySelector('[role=tabpanel]:not([hidden])');
  const words=shell?.innerText || '';
  const jargon=words.match(/\b(?:PWA|DPR|FPS|API|AES|SHA|JSON|BLOB|Token|Cache|Service Worker|HTTP)\b|账本|服务器|客户端|接口|缓存键|加密算法|密文|冲突码/ig);
  return {
    viewport:[innerWidth,innerHeight], overflow:[doc.scrollWidth-doc.clientWidth,doc.scrollHeight-doc.clientHeight],
    tested:tested.length,hits:tested.length-misses.length,
    min:tested.length ? Math.min(...tested.flat()) : null,
    ...(pane && {pane:[pane.clientWidth,pane.clientHeight],innerOverflow:[pane.scrollWidth-pane.clientWidth,pane.scrollHeight-pane.clientHeight]}),
    ...(small.length && {small}), ...(misses.length && {misses}), ...(offstage.length && {offstage}),
    ...(skipped.length && {skipped}), ...(jargon && {jargon}),
  };
}

async function start(chromium) {
  // Fresh process per device. Playwright's normal focus emulation masks native
  // visibility changes. noDefaults + native window minimize/restore avoids it.
  const dir = await mkdtemp(join(tmpdir(),'v812-profile-'));
  const child = spawn(process.env.CHROME || chromium.executablePath(), [
    '--headless','--disable-background-networking','--disable-component-update','--no-first-run',
    '--disable-default-apps','--no-default-browser-check','--disable-dev-shm-usage','--mute-audio',
    '--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--user-data-dir='+dir,
    ...(process.env.ISOLATED_CHROME === '1' ? ['--no-sandbox'] : []),'about:blank',
  ], {stdio:['ignore','ignore','pipe'],env:{...process.env,HOME:dir,XDG_CACHE_HOME:dir}});
  const exited = new Promise(resolve => child.once('exit', resolve));
  const close=async () => {
    if (child.exitCode === null && !child.killed) child.kill();
    await Promise.race([exited,wait(3000)]);
    await rm(dir,{recursive:true,force:true,maxRetries:3});
  };
  try {
    const debug = await new Promise((resolve,reject) => {
      const timer=setTimeout(()=>reject(Error('Chromium did not start')),30000);
      child.once('error',reject);
      child.once('exit',()=>{clearTimeout(timer);reject(Error('Chromium startup exited'));});
      child.stderr.on('data', line => {
        const url=String(line).match(/DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/[^\s]+)/);
        if(url) {clearTimeout(timer); resolve(url[1]);}
      });
    });
    const browser=await chromium.connectOverCDP(debug,{noDefaults:true});
    return {browser,close:async()=>{await browser.close();await close();}};
  } catch(error) {await close();throw error;}
}

export async function connect(chromium,{phone,origin,dir,report}) {
  const label=phone?'phone':'desktop', width=phone?390:1280, height=phone?844:800, dpr=phone?3:1;
  const info={label,width,height,dpr,input:phone?'touch':'mouse',steps:[],screens:[],interactions:0,http:[],networkSignals:[]};
  report.profiles.push(info);
  const proc=await start(chromium);
  try {
    report.chromium=proc.browser.version();
    const context=proc.browser.contexts()[0];
    const page=context.pages()[0] ?? await context.newPage();
    page.setDefaultTimeout(30000);
    const cdp=await context.newCDPSession(page);
    await cdp.send('Network.enable');
    const {windowId}=await cdp.send('Browser.getWindowForTarget');
    const size=async h=>cdp.send('Emulation.setDeviceMetricsOverride',{
      width,height:h,screenWidth:width,screenHeight:height,deviceScaleFactor:dpr,mobile:phone,
    });
    await size(height);
    await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:phone});
    await cdp.send('Emulation.setTimezoneOverride',{timezoneId:'Asia/Shanghai'});
    await cdp.send('Emulation.setLocaleOverride',{locale:'zh-CN'});
    if(phone) await cdp.send('Emulation.setUserAgentOverride',{userAgent:
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/'+report.chromium+' Mobile Safari/537.36'});
    const windowState = state=>cdp.send('Browser.setWindowBounds',{windowId,bounds:{windowState:state}});
    await page.addInitScript(watch);
    const resources=[];
    cdp.on('Network.responseReceived',({response:r,loaderId})=>{
      const u=new URL(r.url);
      if(u.origin!==origin) return;
      resources.push({loaderId,path:u.pathname,status:r.status,sw:!!r.fromServiceWorker,source:r.serviceWorkerResponseSource??null});
    });
    page.on('pageerror',e=>report.errors.push([label,e.name,e.message.slice(0,180)]));
    page.on('console', m=>{
      const text=m.text().slice(0,240);
      if(m.type()==='error'){
        if (m.location().url===origin+api && /Failed to load resource:.*(?:409|ERR_INTERNET_DISCONNECTED|ERR_FAILED)/.test(text)) info.networkSignals.push(text);
        else report.errors.push([label,text]);
      }
      if (m.type()==='warning' && !report.warnings.includes(text)) report.warnings.push(text);
    });
    const at=selector=>page.locator(selector);
    const use=async target=>{
      const el=typeof target==='string'?at(target):target;
      if(phone) {
        await el.click({trial:true});
        const {x,y}=await el.evaluate(element=>{
          const b=element.getBoundingClientRect();
          const x=b.left+b.width/2,y=b.top+b.height/2;
          if(!element.contains(document.elementFromPoint(x,y))) throw Error('tap centre obstructed');
          return {x,y};
        });
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      } else await el.click();
      info.interactions++;
    };
    const step=(id,detail={})=>{info.steps.push({id,...detail}); console.log(label,id,JSON.stringify(detail).slice(0,420));};
    const snap=async id=>{
      await wait(340);
      const g=await page.evaluate(geometry);
      const name=label+'-'+id+'.jpg';
      // Capture at CSS resolution without Playwright resetting native CDP
      // metrics to DPR=1. Redact only actual seal text (including selections).
      const mask=await page.addStyleTag({content:
        '[data-cloud=secret]:not([value^="•"]), [data-cloud=find-input]:not(:placeholder-shown) {color:transparent!important;'+
        'text-shadow:none!important;-webkit-text-fill-color:transparent!important;caret-color:transparent!important;}'+
        '[data-cloud=secret]::selection, [data-cloud=find-input]::selection {color:transparent!important;background:transparent!important;}'});
      const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:88,fromSurface:true,
        clip:{x:0,y:0,width,height:g.viewport[1],scale:1/dpr}});
      await mask.evaluate(e=>e.remove());
      const bytes=Buffer.from(data,'base64');
      await writeFile(join(dir,name),bytes);
      assert.equal(await page.evaluate(()=>devicePixelRatio),dpr);
      info.screens.push({name,sha256:digest(bytes),...g});
      const issues=g.misses||g.small||g.offstage||g.jargon||g.innerOverflow?.[0]||g.overflow.some(n=>n!==0);
      if(issues) console.log('layout',name,g);
      assert.deepEqual(g.viewport,[width,id==='keyboard'?432:height]);
      if(report.phase==='final') assert(!issues, name+': '+JSON.stringify(g));
    };
    const read=key=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    const main=()=>read(mainKey);
    const side=()=>read(journalKey);
    const hub=()=>at('.hub-mountain').waitFor();
    const tab=async name=>{
      const b='[data-save-tab='+name+']';
      if(await at(b).getAttribute('aria-selected')!=='true') await use(b);
      await at(b+'[aria-selected=true]').waitFor();
    };
    const open=async (name='cloud')=>{
      if(!await at(modal).isVisible()) await use('[aria-label="存档与设置"]');
      await at(modal).waitFor();
      if(report.phase!=='baseline') await tab(name);
    };
    const shut=async()=>{
      await use(modal+' .ink-close');
      await at(modal).waitFor({state:'detached'});
    };
    return {phone,width,height,dpr,origin,info,report,resources,context,cdp,page,at,use,step,snap,main,side,hub,tab,open,shut,size,windowState,close:proc.close};
  } catch(e) {await proc.close();throw e;}
}
