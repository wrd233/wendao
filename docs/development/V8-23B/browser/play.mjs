// Run from checkout. No dependency is installed by this script. Local production files are served read-only.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdir,stat,readFile,readdir,writeFile} from 'node:fs/promises';
import {resolve,extname,join,sep} from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {coldRecorder} from '../../V8-22B/qa/cold-resources.mjs';
import {recordScene} from '../../V8-22B/qa/record.mjs';
import {productionRoute,freshRoute,recoverFromLoss} from './routes.mjs';
import {auditRoute} from './audit-route.mjs';
import {giftRoute} from './gift-route.mjs';

const [phase,distP,inputP,outP,...lanes]=process.argv.slice(2);
assert(['base','r1','r2','probe'].includes(phase)&&distP&&inputP&&outP);
const dist=resolve(distP),out=resolve(outP),input=resolve(inputP),digest=x=>createHash('sha256').update(x).digest('hex');
const req=createRequire(import.meta.url),pwName=process.env.PW_PATH||'playwright',pw=req(pwName);
const key='wendao_changsheng_save_v1',html=await readFile(join(dist,'index.html'));
assert(html.includes('type="module"')&&!html.includes('/@vite/client'));
const raw=await readFile(input,'utf8'),fixture=JSON.parse(raw);assert.equal(fixture.bestTowerWave,4);assert(!fixture.ownedRelics.includes('relic_iron_cleaver'));
const files=[];async function hashwalk(sub=''){for(const d of (await readdir(join(dist,sub),{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){const n=join(sub,d.name);if(d.isDirectory())await hashwalk(n);else if(d.isFile())files.push([n,digest(await readFile(join(dist,n)))]);}}await hashwalk();
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.webp':'image/webp','.ico':'image/x-icon','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.wav':'audio/wav','.ogg':'audio/ogg'};
const auditRoot=process.env.QA_AUDIT_DIST&&resolve(process.env.QA_AUDIT_DIST);
const server=createServer(async(req,res)=>{try{const name=new URL(req.url,'http://127.0.0.1').pathname,isAudit=name.startsWith('/audit/'),base=isAudit?auditRoot:dist;assert(base);const local=isAudit?name.slice('/audit'.length):name,file=resolve(base,'.'+decodeURIComponent(local==='/'?'/index.html':local));assert(file.startsWith(base+sep));assert(['GET','HEAD'].includes(req.method));assert((await stat(file)).isFile());res.writeHead(200,{'content-type':mime[extname(file)]||'application/octet-stream','cache-control':'no-store'});res.end(req.method==='HEAD'?'':await readFile(file));}catch{res.writeHead(404);res.end();}});
await mkdir(out,{recursive:true});assert.equal((await readdir(out)).length,0,'refusing to mix evidence into a previous run');if(process.env.QA_DEVICE)assert(['desktop','phone'].includes(process.env.QA_DEVICE));
await new Promise((ok,no)=>server.once('error',no).listen(0,'127.0.0.1',ok));const port=server.address().port;assert(port<4100||port>4108);
const origin='http://127.0.0.1:'+port;let browser;
const report={phase,time:new Date().toISOString(),node:process.version,pw:req(pwName+'/package.json').version,seededFixtureSHA:digest(raw),productionFiles:files.length,distSHA:digest(JSON.stringify(files)),indexSHA:digest(html),port,fixtures:{fresh:'empty storage, wall clock, no import/no fast-forward',frontier:'production settings import of sealed V21 cultivation rank '+fixture.realmIndex+' F4 frontier, deterministic 17 initial; no awarded cleaver; stationary calendar only, never advances time/ticks'},profiles:[]};
if(auditRoot)report.auditOnly={scriptSHA:digest(await readFile(join(auditRoot,'probe.js'))),htmlSHA:digest(await readFile(join(auditRoot,'index.html'))),sourceManifestSHA:digest(await readFile(join(auditRoot,'inputs.json'))),notPartOfProduction:true};
await writeFile(join(out,'production-manifest.json'),JSON.stringify(files)+'\n');
try{
browser=await pw.chromium.launch({executablePath:process.env.CHROME||undefined,args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});report.chromium=browser.version();
for(const lane of lanes.length?lanes:['fresh','frontier']){
 const devices=process.env.QA_DEVICE?[process.env.QA_DEVICE]:['desktop','phone'];const one=async device=>{
 const phone=device==='phone',width=phone?390:1280,height=phone?844:800,dir=join(out,device+'-'+lane);
 await mkdir(dir,{recursive:true});const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:phone,isMobile:phone,locale:'zh-CN',timezoneId:'Asia/Shanghai',serviceWorkers:'block'});
 const info={lane,device,width,height,actions:[],steps:[],shots:[],saves:[],errors:[],warnings:[],network:[]};
 assert.deepEqual((await ctx.storageState()).origins,[]);const page=await ctx.newPage();page.setDefaultTimeout(45000);
 const start=process.hrtime.bigint(),time=()=>Math.round(Number(process.hrtime.bigint()-start)/1e6),at=s=>page.locator(s),btn=name=>page.getByRole('button',{name,exact:true});let rec;
 try{
 await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==origin||u.pathname.startsWith('/.netlify/')||!['GET','HEAD'].includes(r.request().method())){info.errors.push(['external/write',u.origin,u.pathname]);return r.abort();}return r.continue();});
 page.on('pageerror',e=>info.errors.push(['uncaught',e.message]));page.on('console',m=>{if(m.type()==='error')info.errors.push(['console',m.text()]);if(m.type()==='warning')info.warnings.push(m.text())});page.on('response',r=>{const u=new URL(r.url());info.network.push([time(),r.status(),u.pathname]);if(r.status()>=400)info.errors.push(['http',r.status(),u.pathname]);});
 const trustedTrace=[];await page.exposeBinding('__saveGesture23',(_,e)=>trustedTrace.push(e));
 await ctx.addInitScript(()=>{globalThis.__e23=[];for(const name of ['pointerdown','click'])document.addEventListener(name,e=>{const row=[e.type,e.pointerType,e.isTrusted,performance.now(),e.target.closest('button')?.textContent?.trim()?.slice(0,50)];__e23.push(row);globalThis.__saveGesture23(row).catch(()=>{});},true);});
 if(lane==='frontier'||lane==='lifetime'||lane==='gift')await page.clock.setFixedTime(fixture.lastSavedAt);
 const read=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)??'null'),key);
 const stateAt=async label=>{const raw=await page.evaluate(k=>localStorage.getItem(k),key);assert(raw);const f=label+'.v21.json';await writeFile(join(dir,f),raw);info.saves.push({label,file:f,sha256:digest(raw),size:Buffer.byteLength(raw),ms:time()});return JSON.parse(raw);};
 const see=async(o,timeout)=>{const l=typeof o==='string'?at(o):o;await l.waitFor({state:'visible',timeout});return l;};
 const use=async(o,label)=>{const l=await see(o);await l.scrollIntoViewIfNeeded();const mark=trustedTrace.length;
 // The press must be on the actual visible control, not a DOM dispatch.
 if(phone)await l.tap();else await l.click();
 for(let i=0;i<20&&trustedTrace.length===mark;i++)await new Promise(r=>setTimeout(r,12));const g=trustedTrace.slice(mark);assert(g.some(([t,p,tr])=>t==='pointerdown'&&p===(phone?'touch':'mouse')&&tr),label);
 info.actions.push({label,ms:time(),events:g});};
 const snap=async label=>{await page.evaluate(()=>document.fonts.ready);const size=await page.evaluate(()=>[innerWidth,innerHeight]);assert.deepEqual(size,[width,height]);
 const bytes=await page.screenshot({type:'jpeg',quality:78,scale:'css',timeout:45000});await writeFile(join(dir,label+'.jpg'),bytes); info.shots.push({label,ms:time(),sha256:digest(bytes)});};
 const cold=lane==='fresh'?await coldRecorder(page,origin):null;
 if(process.env.QA_VIDEO==='1'&&lane==='frontier')rec=await recordScene(ctx,page,join(dir,'real-play.mp4'),phone);
 await page.goto(origin,{waitUntil:'domcontentloaded'});await see('.hub-fixed-dock');
 if(cold){const first=await cold.sample('first dock');const settled=await page.waitForLoadState('networkidle').then(()=>true,()=>false);const quiet=await cold.sample('quiet before first input');info.coldNavigation={settled,first,quiet};await cold.close();}
 await page.waitForFunction(k=>!!localStorage.getItem(k),key);
 const step=(name,details)=>info.steps.push({name,ms:time(),...details});const reload=async()=>{await page.reload({waitUntil:'domcontentloaded'});await see('.hub-fixed-dock');};
 const o={page,at,btn,read,stateAt,use,see,snap,step,reload,key,phone,info,phase,raw,origin,dir,writeFile};
 if(lane==='frontier'){await productionRoute(o);if(process.env.QA_EXTENDED_LOSS==='1')await recoverFromLoss(o);}else if(lane==='fresh')await freshRoute(o);else if(lane==='lifetime')await auditRoute(o);else if(lane==='gift')await giftRoute(o);else throw Error('unknown lane');
 assert.deepEqual(info.errors,[]); info.ok=true;
 }catch(e){info.ok=false;info.err=String(e.stack).slice(0,3500);console.error(device,lane,info.err);await page.screenshot({path:join(dir,'failure.jpg'),timeout:6000}).catch(()=>{});info.diagnostic=await page.locator('body').innerText().catch(()=>null);}
 finally{if(rec)try{info.video=await rec()}catch(e){info.ok=false;info.videoError=String(e)}await ctx.close();await writeFile(join(dir,'actions.json'),JSON.stringify(info,null,2)+'\n');report.profiles.push({device,lane,ok:info.ok,actions:info.actions.length,shots:info.shots.length,saves:info.saves.length,errors:info.errors.length,reason:info.err,video:info.video?.frames});}
 };if(process.env.QA_SERIAL==='1'){for(const device of devices)await one(device);}else await Promise.all(devices.map(one));await writeFile(join(out,'summary.json'),JSON.stringify(report,null,2)+'\n');
}
}finally{await browser?.close();await new Promise(r=>server.close(r));report.complete=report.profiles.length>0&&report.profiles.every(x=>x.ok);report.cleanup={closed:!server.listening,browserClosed:!browser?.isConnected()};await writeFile(join(out,'summary.json'),JSON.stringify(report,null,2)+'\n');}
console.log(JSON.stringify(report.profiles));if(!report.complete)process.exitCode=1;
