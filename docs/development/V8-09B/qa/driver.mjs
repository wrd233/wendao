// V8-09B. Fresh production-only contexts, no dev hooks or post-navigation fixture writes.
import assert from 'node:assert/strict';
import { readFile, readdir, writeFile, mkdtemp } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { KEY, baseSave, seed } from './seed.mjs';

export const sha = b => createHash('sha256').update(b).digest('hex');
export const env = { playwright:process.env.PW_PATH || 'playwright', executablePath:process.env.CHROME || undefined };
export const require = createRequire(import.meta.url);
export const vite = root => createRequire(resolve(root,'package.json'))('vite');
export const viewport = touch => ({
  viewport: touch ? {width:390,height:844}:{width:1280,height:800},
  isMobile:touch, hasTouch:touch, deviceScaleFactor:touch ? 2 : 1, locale:'zh-CN',
  serviceWorkers:'block',
});
export async function chrome() {
  return require(env.playwright).chromium.launch({executablePath:env.executablePath,headless:true,
    args:['--disable-background-networking','--mute-audio']});
}
export async function host(root) {
  const server = await vite(root).preview({ configFile:false, publicDir:false, logLevel:'silent',
    build:{outDir:resolve(root,'dist')}, preview:{host:'127.0.0.1',port:0,open:false,strictPort:true} });
  return {url:'http://127.0.0.1:'+server.httpServer.address().port, server};
}
export async function manifest(root) {
  const dist = resolve(root,'dist');
  const lines = [];
  const files = await readdir(dist,{recursive:true,withFileTypes:true});
  for(const f of files.filter(f => f.isFile())) {
    const path=join(f.parentPath,f.name);
    lines.push(sha(await readFile(path))+'  '+relative(dist,path));
  }
  assert(lines.some(x=>x.endsWith('  index.html')));
  return lines.sort((a,b)=>a.slice(66)<b.slice(66)?-1:1).join('\n')+'\n';
}
export const scene = '.game-scene[data-scene=talents]';
export const law = '.game-scene[data-scene=laws]';
export const avg = 'dialog[open][data-avg=stage]';
export const scope = scene+','+law+','+avg+',dialog[data-sheet^="talents:"],dialog[data-sheet^="laws:"],dialog[data-sheet^="star:"]';
const jargon = /回执|核账|底层|接口|幂等|持久化|数据结构|数据库|数据包|协议版本|指针|调试|schema|localStorage|JSON|版本号|字段|结算口径/i;

async function tester(page, run, summary, out) {
  const {touch, name} = run;
  const wait = ms => page.waitForTimeout(ms);
  const by = target => typeof target==='string' ? page.locator(target) : target;
  const show = (target, timeout=6000) => by(target).waitFor({state:'visible',timeout});
  const gone = target => by(target).waitFor({state:'hidden'});
  const read = () => page.evaluate(key=>JSON.parse(localStorage.getItem(key)),KEY);
  const check = (cond, label, val=!!cond) => {
    assert(cond,label+' '+JSON.stringify(val));
    run.checks.push([label,val]);
  };
  const note = (cond,label,val) => { if(!cond) summary.issues.push([name,label,val]); };
  const action = async (target, label, key) => {
    const el=by(target);
    await show(el);
    await el.scrollIntoViewIfNeeded();
    const hit = await el.evaluate(async (e,scope) => {
      let prior='';
      const end=performance.now()+1050;
      do {
        await new Promise(requestAnimationFrame);
        const b=e.getBoundingClientRect();
        const x=b.left+b.width/2, y=b.top+b.height/2;
        const center=e.contains(document.elementFromPoint(x,y));
        const signature=[x,y,b.width,b.height].map(n=>+n.toFixed(2));
        if((center && signature.join()===prior)||performance.now()>=end)
          return [...signature,center,!!e.closest(scope)];
        prior=signature.join();
      } while(true);
    },scope);
    const [,,width,height,center,ours]=hit;
    const row = [label,key||(touch?'tap':'click'),...hit];
    run.steps.push(row);
    note(center,'中心命中',row);
    note(!ours || Math.min(width,height)>=43.98,'44px',row);
    if(key) await el.press(key);
    else if(touch) await el.tap(); else await el.click();
  };
  async function shot(id,delay=460) {
    if(delay) await wait(delay);
    const file=name+'-'+id+'.jpg';
    const {words,...snapshot}=await page.evaluate((scope)=>{
      const root=document.documentElement, dialog=document.querySelector('dialog[open][data-avg=stage]')||document.querySelector('dialog[open]');
      const body=dialog||document.querySelector('.game-scene')||document.body;
      const b=document.activeElement.getBoundingClientRect();
      const nodes=[...body.querySelectorAll('button')].filter(n=>n.offsetWidth&&n.offsetHeight);
      const ring=nodes.filter(el=>el.matches('[data-palace],[data-law],[data-star],[data-omen-id],[data-star-guess],[data-star-sign]'));
      const geom=ring.map(el=>{
        const box=el.getBoundingClientRect(),x=box.x+box.width/2,y=box.y+box.height/2;
        const label=el.dataset.palace||el.dataset.law||el.dataset.star||el.dataset.omenId||el.dataset.starGuess||el.dataset.starSign||el.innerText;
        return [label,...[box.x,box.y,box.width,box.height].map(x=>+x.toFixed(2)),el.contains(document.elementFromPoint(x,y))];
      });
      const tooSmall=nodes.filter(el=>el.closest(scope) && Math.min(el.offsetHeight,el.offsetWidth)<44)
        .map(el=>[el.ariaLabel||el.innerText.split('\n')[0],el.offsetWidth,el.offsetHeight]);
      const locals=[...body.querySelectorAll('[data-local-scroll],.law-stage,.ink-dialog-scroll')].filter(e=>e.clientWidth);
      const heavy=[...body.querySelectorAll('*')].filter(el=>el.offsetWidth>0 && parseFloat(getComputedStyle(el).backdropFilter.match(/blur\(([\d.]+)/)?.[1]||'0')>=8);
      return {words:body.innerText, controls:nodes.length,geom,tooSmall,
        focused:document.activeElement.dataset.guide||document.activeElement.ariaLabel||document.activeElement.tagName,
        focusVisible:b.width>0&&b.height>0&&b.bottom>0&&b.top<innerHeight&&b.left<innerWidth&&b.right>0,
        blur:heavy.length,dialogs:document.querySelectorAll('dialog[open]').length,
        overflow:[root.scrollWidth-innerWidth,root.scrollHeight-innerHeight,Math.max(0,...locals.map(n=>n.scrollWidth-n.clientWidth))]};
    },scope);
    note(Math.max(...snapshot.overflow)<=1,'溢出',[file,snapshot.overflow]);
    note(!snapshot.blur,'重模糊',[file,snapshot.blur]);
    note(!jargon.test(words),'术语',[file,words.match(jargon)?.[0]]);
    note(!snapshot.tooSmall.length,'小目标',[file,snapshot.tooSmall]);
    const bytes=await page.screenshot({path:join(out,file),scale:'css',type:'jpeg',quality:90});
    run.shots.push({file,hash:sha(bytes),...snapshot});
    await writeFile(join(out,file+'.txt'),words);
    return words;
  }
  async function home() {
    await action('.game-scene .scene-back-btn','归山');
    await show('.hub-mountain');
  }
  async function gates(id='talents') {
    await action('[data-hub-entry=gates]','游历山门');
    const text = id==='talents'?'问道星盘':'天道法则';
    await action(page.locator('.hub-mountain-stamp').filter({hasText:text}),text);
    await show(id==='talents'?scene:law);
  }
  async function close() {
    await action('dialog[open] .ink-close','关闭');
    await gone('dialog[open]');
  }
  async function refresh() {
    await page.reload();
    await show('.hub-mountain');
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.schemaVersion===21,KEY);
  }
  return { phase:summary.phase,page,run,wait,by,show,gone,read,check,note,action,shot,home,gates,close,refresh,touch };
}

export async function execute(phase, baseRoot, root, journeys, fromLegacy = undefined) {
  assert(['base','probe','round1','final'].includes(phase));
  const out=await mkdtemp(join(process.env.STAR_TMP || tmpdir(),'v809b-'+phase+'-'));
  console.log('Evidence:',out);
  const raw=await baseSave(baseRoot);
  const listing=await manifest(root);
  await writeFile(join(out,'dist.sha256'),listing);
  const summary={phase,started:new Date().toISOString(), node:process.version, platform:process.platform+'-'+process.arch,
    playwright:require(env.playwright+'/package.json').version, manifest:sha(listing), files:listing.trim().split('\n').length,
    runs:[],issues:[],errors:[],warnings:[]};
  const save = () => writeFile(join(out,'report.json'),JSON.stringify(summary,null,2)+'\n');
  const {server,url}=await host(root);
  let browser;
  try {
    browser=await chrome();
    summary.browser=browser.version();
    let pending=Promise.resolve();
    await Promise.all([false,true].map(async touch=>{
      const size=touch?'phone':'desktop';
      for(const [subject,fn,kind='full',reduced=false] of journeys) {
        if(phase==='probe'&&((process.env.ONLY&&!process.env.ONLY.split(',').includes(subject))||(process.env.ONE&&process.env.ONE!==size))) continue;
        const initial=fromLegacy ? fromLegacy.get(touch) : seed(raw,kind),name=size+'-'+subject;
        const run={name,touch,reduced,kind,seed:sha(JSON.stringify(initial)),steps:[],checks:[],shots:[],requests:[]};
        summary.runs.push(run);
        const context=await browser.newContext({...viewport(touch),reducedMotion:reduced?'reduce':'no-preference',
          storageState:{cookies:[],origins:[{origin:url,localStorage:[{name:KEY,value:JSON.stringify(initial)}]}]}});
        await context.route('**/*', route => {
          const target=new URL(route.request().url());
          if(target.origin===url||target.protocol==='data:') return route.continue();
          summary.errors.push([name,'external']);
          return route.abort();
        });
        const page=await context.newPage();
        page.setDefaultTimeout(6400);
        page.on('request',r=>run.requests.push(new URL(r.url()).pathname));
        page.on('pageerror',e=>summary.errors.push([name,'page',e.message]));
        page.on('console',msg=>{
          if(msg.type()==='error') summary.errors.push([name,'console',msg.text().slice(0,220)]);
          if(msg.type()==='warning') summary.warnings.push([name,msg.text().slice(0,220)]);
        });
        page.on('response',r=>{if(r.status()>=400)summary.errors.push([name,r.status(),new URL(r.url()).pathname]);});
        page.on('requestfailed',r=>{
          const item=[name,new URL(r.url()).pathname,r.failure()?.errorText];
          if(item[2]==='net::ERR_ABORTED') (summary.cancelled??=[]).push(item); else summary.errors.push(item);
        });
        const api=await tester(page,run,summary,out);
        try {
          await page.goto(url);
          await api.show('.hub-mountain');
          const before=await api.read();
          api.check(before.realmIndex===initial.realmIndex&&before.schemaVersion===21&&before.talentPoints===initial.talentPoints,'旧版 V21 直读');
          api.check(await page.evaluate(()=>matchMedia('(prefers-reduced-motion:reduce)').matches)===reduced,'动效偏好');
          await fn(api);
          console.log(name,'ok',run.checks.length,'checks',run.steps.length,'actions',run.shots.length,'shots');
        } catch(e) {
          const detail=e.stack.split('\n').slice(0,12);
          console.error(name,detail.join('\n'));
          summary.errors.push([name,detail]);
          await api.shot('incomplete',0).catch(()=>{});
        } finally { await context.close(); pending=pending.then(save); await pending; }
      }
    }));
    assert(summary.runs.length);
    assert.equal(await manifest(root),listing,'production build changed mid-test');
    assert.deepEqual(summary.errors,[]);
    assert.deepEqual(summary.warnings,[]);
    if(phase==='final') assert.deepEqual(summary.issues,[]);
    summary.passed=true;
  } finally {
    summary.finished=new Date().toISOString();
    await save();
    await browser?.close(); await server.close();
  }
}
