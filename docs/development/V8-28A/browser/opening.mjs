// A localhost-only reader of the unchanged production game. Only native mouse/touch controls change play.
// V8-24C/journey's three inputs preserved; assert fixed combined-base payouts separately, never edit the old 9/3 gate.
import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict';
import {createRequire} from 'node:module'; import {createHash} from 'node:crypto'; import {preview} from 'vite';
import {coldRecorder} from '../../V8-22B/qa/cold-resources.mjs';
const [dist,out,seedArg,devs='desktop,phone',tag='fixed']=process.argv.slice(2); const seeds=seedArg?.split(',').map(Number);
assert(dist&&out&&seeds?.every(x=>[17,42,73,0].includes(x))&&devs.split(',').every(x=>['desktop','phone'].includes(x)));
const pw=createRequire(import.meta.url)(process.env.PW_PATH||'playwright'), key='wendao_changsheng_save_v1',when=1780056000000;
const sha=x=>createHash('sha256').update(x).digest('hex'),json=(p,v)=>fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n');
const server=await preview({configFile:false,publicDir:false,build:{outDir:path.resolve(dist)},preview:{host:'127.0.0.1',port:0}});
const origin='http://127.0.0.1:'+server.httpServer.address().port; assert(!/^http:\/\/127.0.0.1:410[0-8]$/.test(origin));
const browser=await pw.chromium.launch({executablePath:process.env.CHROME||undefined,args:['--disable-dev-shm-usage','--no-sandbox','--enable-unsafe-swiftshader']});
fs.mkdirSync(out,{recursive:true}); const digest=(dir)=>fs.readdirSync(dir,{withFileTypes:true,recursive:true}).filter(d=>d.isFile()).map(d=>{let f=path.join(d.parentPath||d.path,d.name);return [path.relative(dir,f),sha(fs.readFileSync(f))]}).sort((a,b)=>a[0].localeCompare(b[0]));
const allFiles=digest(path.resolve(dist)),distSHA=sha(JSON.stringify(allFiles)); json(out+'/dist-manifest.json',allFiles);
const storeChunk=allFiles.map(a=>a[0]).find(f=>/assets\/worldStore-[\w-]+\.js$/.test(f));assert(storeChunk);
const repo=process.env.INPUT_TREE||process.cwd(); const {build}=createRequire(path.resolve(repo,'package.json'))('esbuild');
const eng=await build({stdin:{contents:"export {createInitialState, serializeSave} from './src/engine/saveEngine'; export {seededRandom} from './src/utils/random'; export {readGrowthBattle} from './src/engine/natalCraft/growth/battle'",resolveDir:repo},format:'esm',platform:'node',bundle:true,write:false,define:{'import.meta.env.DEV':'false','import.meta.env.PROD':'true'}});
const E=await import('data:text/javascript;base64,'+Buffer.from(eng.outputFiles[0].contents).toString('base64'));
async function run(device,seed){
 const phone=device==='phone',viewport=phone?{width:390,height:844}:{width:1280,height:800},id=device+'-'+seed,dir=out+'/'+id;
 assert(!fs.existsSync(dir),'refusing to overwrite '+dir); fs.mkdirSync(dir);
 const data={id,device,seed,round:tag,viewport,distSHA,browser:browser.version(),timestamp:when,choice:seed===42?'keep':seed===73?'undo':'equip',init:seed?'fixed vanilla initial-state export; real play thereafter':'natural empty storage, no RNG/time overrides',actions:[],console:[],errors:[],requests:[],steps:[],hashes:[]};
 const ctx=await browser.newContext({viewport,locale:'zh-CN',deviceScaleFactor:1,isMobile:phone,hasTouch:phone,timezoneId:'Asia/Shanghai',serviceWorkers:'block', recordVideo:{dir,size:phone?{width:390,height:844}:{width:800,height:500}}}); assert.equal((await ctx.storageState()).origins.length,0);
 const p=await ctx.newPage(), mark=performance.now(),ms=()=>Math.floor(performance.now()-mark),find=s=>typeof s==='string'?p.locator(s).first():p.getByText(s).first();
 // Timeline markers carry native trusted input receipts, not commands evaluated inside React.
 const events=[]; await p.exposeBinding('__v25e',(_,v)=>{events.push({ms:ms(),...v})});
 await p.addInitScript(()=>document.addEventListener('pointerdown',e=>{const a=e.target.closest('button,summary,input,a');window.__v25e({trusted:e.isTrusted,pointer:e.pointerType,x:e.clientX,y:e.clientY,name:a?.innerText?.trim().slice(0,80),attrs:a?.getAttribute('data-trial')||a?.getAttribute('data-tower')||a?.getAttribute('data-guide')||null}).catch(()=>{});},true));
 if(seed){
  const oldNow=Date.now,oldRandom=Math.random; let v; try{Date.now=()=>when;Math.random=E.seededRandom(seed);v=E.serializeSave(E.createInitialState(when,E.seededRandom(seed)),when);}finally{Date.now=oldNow;Math.random=oldRandom}
  if(process.env.V828_BROWSER_FIXED)v=fs.readFileSync(path.join(process.env.V828_BROWSER_FIXED,'fresh-'+seed+'.v21.json'),'utf8');fs.writeFileSync(dir+'/initial.v21.json',v);data.initialSHA=sha(v);
  await p.addInitScript(({v,seed,k})=>{if(location.protocol!=='http:')return;if(!localStorage.getItem(k))localStorage.setItem(k,v);let n=seed;Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296};},{v,seed,k:key}); await p.clock.setFixedTime(when);
 }
 await ctx.tracing.start({screenshots:false,snapshots:false,sources:false});
 await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==origin||u.pathname.startsWith('/.netlify/')||!['GET','HEAD'].includes(r.request().method())){data.errors.push(['refused-request',u.pathname]);return r.abort();}return r.continue()});
 p.on('console',m=>{data.console.push([ms(),m.type(),m.text()]);if(m.type()==='error')data.errors.push(['console',m.text()])});
 p.on('pageerror',e=>data.errors.push(['uncaught',String(e)]));
 p.on('response',r=>{const a=[ms(),r.status(),new URL(r.url()).pathname];data.requests.push(a);if(a[1]>=400)data.errors.push(a)});
 const read=async()=>p.evaluate(async({chunk,key})=>{const m=await import('/'+chunk);const store=Object.values(m).find(x=>typeof x?.getState==='function'&&typeof x.getState().beginInk==='function');if(!store)throw Error('cannot locate loaded world Store');const s=store.getState();return{live:JSON.parse(JSON.stringify(s)),raw:localStorage.getItem(key)}} ,{chunk:storeChunk,key});
 const click=async(sel,label)=>{let t=find(sel),n=events.length;await t.scrollIntoViewIfNeeded();await t[phone?'tap':'click']({timeout:16000});for(let i=0;i<50&&events.length<=n;i++)await p.waitForTimeout(15);const es=events.slice(n);assert(es.some(e=>e.trusted&&e.pointer===(phone?'touch':'mouse')),label);data.actions.push({ms:ms(),label,selector:sel.toString(),events:es});};
 const snap=async name=>{
   await p.waitForTimeout(130);const {live:s,raw}=await read();assert(raw&&s.schemaVersion===21);const dur=JSON.parse(raw),b=s.relicLifetime;
   const meta=await p.evaluate(()=>({text:document.body.innerText,scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],size:[innerWidth,innerHeight],outcome:(()=>{const a=document.querySelector('[data-outcome]');return a?{...a.dataset,floor:a.closest('[data-tower-floor]')?.dataset.towerFloor}:null})(),focus:document.activeElement?.outerHTML.slice(0,180),power:document.documentElement.dataset.inkPower,consolePage:location.pathname}));
   assert.deepEqual(meta.size,[viewport.width,viewport.height]);assert.deepEqual(meta.scroll,meta.size);
   const st={name,ms:ms(),practice:!!s.towerInk.gearPractice,durablePractice:!!dur.towerInk.gearPractice,best:s.bestTowerWave,bouts:s.towerInk.bouts,realm:s.realmIndex,med:s.mainQuest.meditate,opened:s.unlockedNodes,slot:s.equippedBySlot.weapon,original:b?.slots.weapon??null,carriers:E.readGrowthBattle(s).carriers,items:b?.items.map(o=>({id:o.id,species:o.species,used:o.used,source:o.source,spirit:o.spirit,owner:o.owner,holder:o.holder,history:o.history})),durableSlot:dur.relicLifetime?.slots?.weapon,stash:{stones:s.spiritStones,green:s.herbs.green_spirit_grass,vine:s.herbs.corrosive_vine,owned:s.ownedRelics,history:s.awardReceipts},...meta};
   data.steps.push(st);const jpeg=await p.screenshot({type:'jpeg',quality:76,scale:'css'});for(const [f,c]of [[name+'.jpg',jpeg],[name+'.v21.json',raw],[name+'.live.json',JSON.stringify(s)]]){fs.writeFileSync(dir+'/'+f,c);data.hashes.push([f,sha(c)]);}
   console.log(id,name,st.bouts,st.slot,st.original,st.carriers.map(o=>o.id),st.items?.map(o=>o.used));json(dir+'/observations.json',data);return st;
 };
 try{
  const cold=await coldRecorder(p,origin);await p.goto(origin);await p.waitForSelector('.hub-quest-slip');await p.waitForLoadState('networkidle');data.cold=await cold.sample('first quiet before any input or observer import');await cold.close();await snap('00-home');
  await click('[data-guide=dantian]','亲手吐纳'); await snap('01-qi');
  await p.waitForFunction(()=>document.querySelector('.hub-quest-slip')?.innerText.includes('穴')&&!document.querySelector('.hub-quest-slip')?.innerText.includes('吐纳'));
  await click('.hub-quest-slip','从任务签打开经脉');await p.waitForSelector('[data-inner-act=unseal]:enabled');await snap('02-point');
  await click('[data-inner-act=unseal]','亲手冲穴');await snap('03-opened');await click(/^归山$/,'归山');await snap('04-return');
  await click('.hub-quest-slip','正式进入锁妖塔');await p.waitForSelector('[data-guide=tower-enter]');await snap('05-gate');
  await click('[data-guide=tower-enter]','从一层入塔');await p.waitForSelector('[data-ink=canvas]');await snap('06-fight');
  await p.waitForSelector('[data-try-relic][data-pick=true]',{timeout:240000});await snap('07-five');
  await click('[data-try-relic][data-pick=true]','点战利品推荐');await snap('08-compare');
  await click(/^同敌试战$/,'同敌试战（不入账）');await p.waitForSelector('.trial-battle .duel');await snap('09-trial');
  if(seed===42){await click('.trial-battle button[aria-label^=查看]','看器物身份');await snap('09a-object');await click('.trial-battle dialog[open] button','合卷');assert.equal(await p.locator('.trial-battle dialog[open]').count(),0);}
  if(process.env.V825_WRITE_FAILURE==='1'){
   const {testFault}=await import('../../V8-25B/browser/write-failure.mjs');
   await testFault({p,dir,seed,key,path:storeChunk,click,snap,before:await read(),read});
   data.flowComplete=true; return true;
  }
  const decision=seed===42?'keep':'equip';await click('[data-trial='+decision+']','明确'+decision);await p.waitForSelector('[data-trial=retry]');await snap('10-decision');
  if(seed===73){await click('[data-trial=undo]','亲手续换回旧剑');await snap('11-undo');}
  await click('[data-trial=retry]','不刷新，原层再战');await p.waitForSelector('[data-ink=canvas]');await snap('12-rematch-live');
  await p.waitForSelector('[data-tower=rematch]',{timeout:180000});await snap('13-rematch'); assert.equal(await p.locator('[data-try-relic]').count(),0);
  await click('[data-tower=rematch]','再次选择刚才的敌人');if(!await p.locator('[data-tower=auto]').count())await click('[data-tower=options]','展开备战');
  if(await p.locator('[data-tower=auto]').getAttribute('aria-pressed')==='true')await click('[data-tower=auto]','取消托管，手动守塔');await snap('14-manual');
  await click('[data-guide=tower-enter]','亲自派出，无自动输入');await p.waitForSelector('[data-tower=retry]',{timeout:180000});await snap('15-loss');
  await click('[data-tower=retry]','败后重试原敌');await p.waitForSelector('[data-ink=canvas]');await snap('16-retry-live');
  await p.waitForSelector('[data-tower=retry]',{timeout:180000});await snap('17-retry-loss');await click(/^归山$/,'从战果归山'); await snap('18-home');
  await p.reload();await p.waitForSelector('.hub-mountain');await p.waitForTimeout(600);const end=await snap('19-reloaded');const expected=await read();assert(expected.live.towerInk.gearPractice&&JSON.parse(expected.raw).towerInk.gearPractice,'only accepted repeat establishes durable practice');data.postRefresh={choice:end.original,freeBaseline:!seed,primary:await p.locator('.hub-quest-slip:visible,.hub-breakthrough-seal:visible').allTextContents()};assert(data.postRefresh.primary.length>=1,'mounted recommendation or ready breakthrough after refresh');
  assert.deepEqual(data.errors,[]);data.flowComplete=true;
 }catch(e){data.flowComplete=false;data.failure=String(e.stack);console.log(id,'failure',data.failure);await p.screenshot({path:dir+'/rejected.jpg',timeout:3500}).catch(()=>{});fs.writeFileSync(dir+'/failure.txt',await p.locator('body').innerText().catch(()=>''));}
 finally{await ctx.tracing.stop({path:dir+'/input-trace.zip'}).catch(e=>data.errors.push(['trace',String(e)]));const video=p.video();await ctx.close();await video.saveAs(dir+'/continuous.webm');await video.delete();data.videoBytes=fs.statSync(dir+'/continuous.webm').size;data.elapsedMs=ms();json(dir+'/observations.json',data);}
 return data.flowComplete;
}
let ok=true;try{for(const seed of seeds){let outcomes=await Promise.allSettled(devs.split(',').map(d=>run(d,seed)));for(const o of outcomes){if(o.status==='rejected')console.log(o.reason);ok&&=o.status==='fulfilled'&&o.value;}}}finally{await browser.close();await server.close();}if(!ok)process.exitCode=1;
