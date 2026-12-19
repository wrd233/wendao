// Isolated native Chrome visibility observation. No personal browser session or online service.
// Playwright operates verified official controls only; that separate client DISCONNECTS before
// actual tab switch. The remaining raw CDP observer never forces visibility or freezes the page.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),crypto=require('node:crypto'),assert=require('node:assert/strict'),{spawn}=require('node:child_process');
const D=__dirname,base=path.join(D,'payload/dist'),fixture=fs.readFileSync(path.join(D,'payload/fifth.json'),'utf8'),fix=JSON.parse(fixture),out=path.join(D,'evidence');fs.mkdirSync(out,{recursive:true});
const key='wendao_changsheng_save_v1', bin=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',pw=process.env.PW_PATH||'/opt/homebrew/lib/node_modules/clawdbot/node_modules/playwright-core';
const save=(name,v)=>fs.writeFileSync(path.join(out,name),typeof v==='string'?v:JSON.stringify(v,null,2)+'\n');
const sha=v=>crypto.createHash('sha256').update(v).digest('hex'),wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=12000){let end=Date.now()+ms;while(Date.now()<end){const x=await fn().catch(()=>null);if(x)return x;await wait(60)}throw Error('wait timed out')}
async function setup(port,origin,mode){
 const {chromium}=require(pw);const b=await chromium.connectOverCDP('http://127.0.0.1:'+port),ctx=b.contexts()[0],page=ctx.pages()[0];page.setDefaultTimeout(12000);const trace=[],errors=[];
 await page.setViewportSize({width:1280,height:800});
 const at=q=>page.locator(q),btn=name=>page.getByRole('button',{name,exact:true});
 try{
  await page.clock.setFixedTime(new Date(fix.lastSavedAt));await page.goto(origin);await at('.hub-fixed-dock').waitFor();
  const click=async (o,label)=>{const l=typeof o==='string'?at(o):o;await l.waitFor({state:'visible'});const t=await l.innerText().catch(()=>label);await l.click();trace.push({label,text:t.slice(0,80)});};
  page.on('pageerror',e=>errors.push(e.message));if(await at('[data-avg=skip]').isVisible())await click('[data-avg=skip]','dismiss intro');
  await click('[aria-label="存档与设置"]','open local save');await click('[data-save-tab=local]','choose local tab');
  await at('#save-import').fill(fixture);await click(btn('导入并替换当前进度'),'explicitly import isolated on-disk fixture');
  await at('dialog[data-sheet="shell:save"]').waitFor({state:'detached'});await page.waitForFunction(([k,w])=>JSON.parse(localStorage.getItem(k)).bestTowerWave===w,[key,fix.bestTowerWave]);
  await click('[aria-label="存档与设置"]','open settings');await click('[data-save-tab=power]','power');
  await click('[data-power='+mode+']',mode);await at('html[data-ink-power='+mode+']').waitFor({state:'attached'});await click(at('dialog[open]').getByRole('button',{name:'关闭弹窗'}),'close settings');
  const direct=at('[data-hub-entry=combat]:visible,[data-hub-entry=dock-combat]:visible').first();
  if(await direct.isVisible())await click(direct,'tower');else{await click('[data-hub-entry=gates]:visible','gates');await click('[data-route=combat]:visible','tower');}
  await at('[data-guide=tower-enter]').waitFor();
  const intro=at('.scene-intro-enter:visible').first();if(await intro.waitFor({state:'visible',timeout:850}).then(()=>true,()=>false))await click(await btn('踏入此境').isVisible()?btn('踏入此境'):intro,'enter scene');
  await click('[data-tower=floor]','real map');const map=at('dialog[data-sheet="combat:atlas"]');
  if(await at('[data-post="5"]').isVisible())await click('[data-post="5"]','floor 5');else{await click(map.locator('summary').filter({hasText:'寻一位旧敌'}),'choose real known enemy');await map.getByLabel('重回层数').fill('5');await click(map.locator('button[type=submit]'),'accept 5');}
  await at('.vt-gate[data-tower-floor="5"]').waitFor();await click('[data-guide=tower-enter]','actually enter 5');await at('[data-ink=canvas]').waitFor();
  await page.waitForFunction(()=>Number(document.querySelector('[data-ink-duel]')?.dataset.enemies)>=1&&window.__native25.frames>=10,null,{timeout:35000});
  save(mode+'-input.json',{errors,trace,fixtureSha:sha(fixture),source:'V21 export from real seed 17 fifth-floor result; official local import, game menu and input',gestures:await page.evaluate(()=>__native25.gestures)});if(errors.length)throw Error(errors.join(';'));
 }catch(e){await page.screenshot({path:path.join(out,mode+'-setup-error.jpg'),type:'jpeg',quality:68}).catch(()=>{});save(mode+'-setup-problem.json',{error:String(e),trace,body:(await page.locator('body').innerText().catch(()=>'' )).slice(-2500)});throw e;}
 // Socket closes on process exit. Do not call browser.close(): the underlying Chrome is a distinct process.
}
let obs=()=>{const m=window.__native25={frames:0,hiddenPaint:0,vis:[],gestures:[],density:0};const d=CanvasRenderingContext2D.prototype.drawImage;CanvasRenderingContext2D.prototype.drawImage=function(...args){if(this.canvas.matches('[data-ink=canvas]')&&args.length===3&&args[1]===0&&args[2]===0){m.frames++;if(document.hidden)m.hiddenPaint++;m.density=Math.max(m.density,Number(document.querySelector('[data-ink-duel]')?.dataset.enemies??0));}return d.apply(this,args);};
 document.addEventListener('visibilitychange',e=>m.vis.push([e.isTrusted,document.visibilityState,m.frames,performance.now(),Number(document.querySelector('[data-ink-duel]')?.dataset.tick??-1)]));
 document.addEventListener('pointerdown',e=>m.gestures.push([e.isTrusted,e.pointerType,e.target.closest('button,summary')?.textContent.trim().slice(0,50)]),true);
};
if(process.argv[2]==='setup'){setup(+process.argv[3],process.argv[4],process.argv[5]).then(()=>process.exit(0),e=>{console.error(String(e));process.exit(1)});}
else {
const files=[];function walk(rel=''){for(const ent of fs.readdirSync(path.join(base,rel),{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){let p=path.join(rel,ent.name);if(ent.isDirectory())walk(p);else if(ent.isFile())files.push([p,sha(fs.readFileSync(path.join(base,p)))]);}}walk();files.sort((a,b)=>a[0].localeCompare(b[0]));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.webp':'image/webp','.ico':'image/x-icon','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.wav':'audio/wav','.ogg':'audio/ogg'};
const srv=http.createServer((q,res)=>{try{const k=decodeURIComponent(new URL(q.url,'http://127.0.0.1').pathname),full=path.resolve(base,'.'+(k==='/'?'/index.html':k));assert(full.startsWith(base+path.sep)&&!k.startsWith('/.netlify/')&&q.method==='GET');const x=fs.readFileSync(full);res.writeHead(200,{'content-type':mime[path.extname(full)]||'application/octet-stream','cache-control':'no-cache','content-length':x.length});res.end(x)}catch{res.writeHead(404);res.end()}});
async function modeRun(mode,origin){
 const profile=fs.mkdtempSync(path.join(D,'browser-profile-'+mode+'-')),proc=spawn(bin,[...(process.env.CHROME_HEADLESS==='1'?['--headless=new']:[]),'--user-data-dir='+profile,'--remote-debugging-port=0','--window-size=1280,900','--disable-background-networking','--disable-sync','--disable-component-update','--disable-extensions','--no-first-run','--no-default-browser-check','--disable-client-side-phishing-detection','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost','about:blank'],{stdio:'ignore'});
 let ws,close,controllerDisconnected=false,record={mode,port:Number(new URL(origin).port),realTabSwitch:true,source:'same live tab, no lifecycle emulation, no synthetic game state or synthetic visibility event',captured:[]};
 try{
  const f=path.join(profile,'DevToolsActivePort');await until(async()=>fs.existsSync(f));const [port,wpath]=fs.readFileSync(f,'utf8').trim().split('\n');ws=new WebSocket('ws://127.0.0.1:'+port+wpath);await new Promise((yes,no)=>{ws.onopen=yes;ws.onerror=no});
  let n=0, pending=new Map();const nativeErrors=[];ws.onmessage=({data})=>{const v=JSON.parse(data);if(v.method==='Runtime.exceptionThrown')nativeErrors.push(v.params.exceptionDetails?.exception?.description?.slice(0,550)??v.params.exceptionDetails?.text);if(!pending.has(v.id))return;const [yes,no]=pending.get(v.id);pending.delete(v.id);if(v.error)no(Error(JSON.stringify(v.error)));else yes(v.result)};
  const cmd=(method,params={},sessionId)=>new Promise((yes,no)=>{const id=++n;pending.set(id,[yes,no]);ws.send(JSON.stringify({id,method,params,sessionId}))});
  close=()=>cmd('Browser.close').catch(()=>{});record.version=(await cmd('Browser.getVersion')).product;
  const tid=(await cmd('Target.getTargets')).targetInfos.find(x=>x.type==='page').targetId;
  const {sessionId}=await cmd('Target.attachToTarget',{targetId:tid,flatten:true});
  const pg=(x,args)=>cmd(x,args,sessionId);
  await pg('Page.enable',{});await pg('Runtime.enable',{});await pg('Page.addScriptToEvaluateOnNewDocument',{source:'('+obs.toString()+')()'});
  const child=spawn(process.execPath,[__filename,'setup',port,origin,mode],{stdio:'inherit'});const code=await new Promise(r=>child.once('exit',r));assert.equal(code,0,'official launch controls failed');controllerDisconnected=true;
  const ev=async(exp)=>(await pg('Runtime.evaluate',{expression:exp,returnByValue:true})).result.value;
  const read=()=>ev("({clock:performance.now(),vis:document.visibilityState,focused:document.hasFocus(),frames:__native25.frames,hiddenPaint:__native25.hiddenPaint,maxEnemies:__native25.density,tick:Number(document.querySelector('[data-ink-duel]')?.dataset.tick??-1),paused:Boolean(document.querySelector('[data-ink=resume]')),power:document.documentElement.dataset.inkPower,events:[...__native25.vis]})");
  await cmd('Target.activateTarget',{targetId:tid});await wait(120);const pre=await read();record.before=pre;assert(pre.tick>0&&pre.frames>0&&pre.power===mode);
  async function shot(name){const img=Buffer.from((await pg('Page.captureScreenshot',{format:'jpeg',quality:76,fromSurface:true})).data,'base64');const file=mode+'-'+name+'.jpg';fs.writeFileSync(path.join(out,file),img);record.captured.push({file,sha256:sha(img)});}
  await shot('active5');const tw=(await cmd('Browser.getWindowForTarget',{targetId:tid})).windowId;
  const other=(await cmd('Target.createTarget',{url:'about:blank#v825b-neutral',newWindow:false,background:false})).targetId;assert.equal((await cmd('Browser.getWindowForTarget',{targetId:other})).windowId,tw,'different native window');await cmd('Target.activateTarget',{targetId:other});
  const h=await until(async()=>{let x=await read();return x.vis==='hidden'&&x.events.some(e=>e[0]===true&&e[1]==='hidden')?x:null;},4000);record.hiddenStart=h;
  await wait(1650);const q=await read();record.hiddenEnd=q;assert.equal(q.vis,'hidden');assert.equal(q.frames,h.frames);assert.equal(q.tick,h.tick);assert.equal(q.hiddenPaint,0);
  await cmd('Target.activateTarget',{targetId:tid});const returned=await until(async()=>{let x=await read();return x.vis==='visible'&&x.events.some(e=>e[0]===true&&e[1]==='visible')?x:null;},5000);record.returned=returned;
  // A real screen may remain paused awaiting the user's release; use its visible Resume button if present.
  let moved=await until(async()=>{let x=await read();return x.tick>q.tick&&x.frames>q.frames?x:null;},1500).catch(()=>null);
  if(!moved){const loc=await ev("(()=>{const b=document.querySelector('[data-ink=resume]');if(!b)return null;const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");assert(loc,'game did not resume and has no visible resume control');for(const type of ['mousePressed','mouseReleased'])await pg('Input.dispatchMouseEvent',{type,...loc,button:'left',clickCount:1});record.actualResumeClick=true;moved=await until(async()=>{let x=await read();return x.tick>q.tick&&x.frames>q.frames?x:null;},3500);}
  record.resumed=moved;record.hiddenMillis=q.clock-h.clock;assert(record.hiddenMillis>=1500);assert.equal(moved.hiddenPaint,0);await shot('visible-resumed');record.nativeErrors=nativeErrors;assert.deepEqual(nativeErrors,[]);record.ok=true;console.log(mode,pre.tick,h.tick,q.tick,moved.tick,'blits',h.frames,q.frames,moved.frames,'hidden ms',record.hiddenMillis);
 }catch(e){record.ok=false;record.error=String(e);console.error(mode,String(e));throw e}
 finally{record.playwrightDetachedBeforeObservation=controllerDisconnected;await Promise.race([close?.(),wait(600)]);ws?.close();if(proc.exitCode===null){proc.kill('SIGTERM');await Promise.race([new Promise(r=>proc.once('exit',r)),wait(1800)])}record.ourBrowserStopped=proc.exitCode!==null||proc.signalCode!==null;fs.rmSync(profile,{recursive:true,force:true});save(mode+'-result.json',record);}
}
(async()=>{await new Promise((ok,no)=>srv.once('error',no).listen(0,'127.0.0.1',ok));const port=srv.address().port;assert(port<4100||port>4108);const origin='http://127.0.0.1:'+port, modes=process.argv.slice(2);const overall={distSHA:sha(JSON.stringify(files)),distFiles:files.length,fixtureSHA:sha(fixture),modes,headless:process.env.CHROME_HEADLESS==='1',revision:process.env.V825_REVISION||'use the immutable distribution fingerprint above; codex/v8-25b-craft',evidenceScope:'Mac native tabs (new Headless if CHROME_HEADLESS=1); not physical phone, not a cold-size measurement, not a win/loss test'};try{for(const m of modes){assert(['rich','eco','still'].includes(m));await modeRun(m,origin);}overall.ok=true;}finally{await new Promise(ok=>srv.close(ok));overall.serverStopped=!srv.listening;save('summary.json',overall)}})().catch(e=>{console.error(e.message);process.exitCode=1});
}
