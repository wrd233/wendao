// Real game UI only. Test saves are confined to fresh, network-isolated browser contexts.
// Node 24, Playwright Core outside the game. Fixed Date for an offline-free comparison.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {frozenOrigin26} from '../../V8-26B/browser/frozen-http.mjs';
const [dist,input,out,phase,mode]=process.argv.slice(2);
for(const p of [dist,input,out])assert(path.isAbsolute(p??''),'absolute dist/save/new evidence directory');
assert(['base','r1','r2'].includes(phase)&&['heritage','crowded','full','restore','quota'].includes(mode));
assert(!fs.existsSync(out),'will not overwrite evidence');
const key='wendao_changsheng_save_v1',source=fs.readFileSync(input,'utf8'),s=JSON.parse(source);
assert.equal(s.schemaVersion,21);assert(s.relicLifetime&&s.relicLifetime.items.length>=2);
const hash=x=>createHash('sha256').update(x).digest('hex'),json=(p,v)=>fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n');
const port=await frozenOrigin26(dist),origin=port.origin,req=createRequire(path.join(process.cwd(),'package.json')),pw=req(process.env.PW_PATH);
const browser=await pw.chromium.launch({executablePath:process.env.CHROME,args:['--disable-dev-shm-usage','--no-sandbox','--enable-unsafe-swiftshader']});
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'seed.v21.json'),source);
const read=o=>Object.fromEntries(o.relicLifetime.items.map(i=>[i.id,{id:i.id,species:i.species,source:i.source,aspect:i.aspect27??0,innate:i.innate,stars:i.stars,refine:i.refine,enhance:i.enhance??0,locked:!!i.locked,used:i.used,phase:i.phase,holder:i.holder,scars:i.scars}]));
const before=read(s),old='old:relic_wooden_sword';assert(before[old]);
async function run(phone){
 const dv=phone?'phone':'desktop',vp=phone?{width:390,height:844}:{width:1280,height:800},dir=path.join(out,dv);fs.mkdirSync(dir);
 const ctx=await browser.newContext({viewport:vp,locale:'zh-CN',isMobile:phone,hasTouch:phone,deviceScaleFactor:1,timezoneId:'Asia/Shanghai',serviceWorkers:'block',storageState:{cookies:[],origins:[{origin,localStorage:[{name:key,value:source}]}]},recordVideo:{dir,size:phone?vp:{width:800,height:500}}});
 const p=await ctx.newPage();await p.clock.setFixedTime(s.lastSavedAt);p.setDefaultTimeout(18000);
 const t=performance.now(),ms=()=>Math.round(performance.now()-t);
 const log={phase,mode,device:dv,viewport:vp,chromium:browser.version(),input:hash(source),html:hash(fs.readFileSync(path.join(dist,'index.html'))),steps:[],actions:[],console:[],pageErrors:[],http:[],ok:false};
 let pop=0;const transitions=[];const chunk=fs.readdirSync(path.join(dist,'assets')).find(x=>/^worldStore-[\w-]+\.js$/.test(x));assert(chunk);
 await p.exposeBinding('__receipt28State',(_,o)=>{transitions.push({...o,ms:ms()});});
 async function observe(){await p.evaluate(async c=>{if(window.__watched28)return;const m=await import('/assets/'+c),h=Object.values(m).find(v=>typeof v?.subscribe==='function'&&typeof v?.getState==='function'&&typeof v.getState().beginInk==='function');if(!h)throw Error('production Store absent');window.__watched28=true;h.subscribe((b,a)=>{const ra=a.relicLifetime?.rev??-1,rb=b.relicLifetime?.rev??-1;if(ra!==rb||a.spiritStones!==b.spiritStones||a.herbs.green_spirit_grass!==b.herbs.green_spirit_grass){window.__receipt28State({revisions:[ra,rb],stones:[a.spiritStones,b.spiritStones],grass:[a.herbs.green_spirit_grass,b.herbs.green_spirit_grass],size:[a.relicLifetime?.items.length,b.relicLifetime?.items.length]})}})},chunk)}
 const events=[];await p.exposeBinding('__receipt28Pointer',(_,a)=>events.push({...a,ms:ms()}));await p.addInitScript(()=>document.addEventListener('pointerdown',e=>{const el=e.target.closest?.('button,summary,input');window.__receipt28Pointer({trusted:e.isTrusted,type:e.pointerType,x:e.clientX,y:e.clientY,label:el?.innerText?.trim().slice(0,90)??'',uid:el?.getAttribute('data-original')??null})},true));
 await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin&&['GET','HEAD'].includes(r.request().method())?r.continue():r.abort());p.on('console',msg=>log.console.push([ms(),msg.type(),msg.text()]));p.on('pageerror',e=>log.pageErrors.push(String(e)));p.on('response',r=>log.http.push([ms(),r.status(),new URL(r.url()).pathname]));
 const loc=q=>typeof q==='string'?p.locator(q).first():q;
 async function tap(q,which){const a=loc(q),before=events.length;await a.waitFor();await a[phone?'tap':'click']();for(let i=0;i<35&&events.length<=before;i++)await p.waitForTimeout(25);const witnessed=events.slice(before).find(e=>e.trusted&&e.type===(phone?'touch':'mouse'));assert(witnessed,'untrusted '+which);log.actions.push({which,event:witnessed,ms:ms()});}
 async function shot(id){const x=await p.evaluate(k=>{const z=document.querySelector('.zz');return {raw:localStorage.getItem(k),viewport:[innerWidth,innerHeight],root:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],object:z?.getAttribute('data-relic-id')??null,page:z?.getAttribute('data-page')??null,quote:z?.getAttribute('data-quoted')??null,note:z?.querySelector('[role=status]')?.innerText??null,visible:z?.querySelector('section')?.innerText?.slice(0,1000)??null}},key);assert(x.raw);assert.deepEqual(x.root,[vp.width,vp.height]);const st=JSON.parse(x.raw),img=await p.screenshot({type:'jpeg',quality:74,scale:'css'});fs.writeFileSync(path.join(dir,id+'.v21.json'),x.raw);fs.writeFileSync(path.join(dir,id+'.jpg'),img);delete x.raw;await p.waitForTimeout(25);const changes=transitions.slice(pop);pop=transitions.length;log.steps.push({id,changes,save:hash(fs.readFileSync(path.join(dir,id+'.v21.json'))),image:hash(img),bouts:st.towerInk.bouts,stones:st.spiritStones,count:st.relicLifetime.items.length,...x,ms:ms()});json(path.join(dir,'run.json'),log);return st;}
 async function hall(){await loc('.hub-mountain').waitFor();await observe();const direct=p.locator('[data-hub-entry=dock-gear]:visible,[data-hub-entry=gear]:visible').first();if(await direct.isVisible())await tap(direct,'进藏剑阁');else{await tap('[data-hub-entry=gates]:visible','开山门');await tap('[data-route=gear]:visible','进藏剑阁')}const intro=p.getByRole('button',{name:'踏入此境',exact:true});if(await intro.waitFor({timeout:950}).then(()=>true,()=>false))await tap(intro,'合初访卷');await loc('.zz').waitFor();await tap('[data-original="'+old+'"]','选青竹旧藏本件');assert.equal(await loc('.zz').getAttribute('data-relic-id'),old);}
 const ledger=(n,stone,grass)=>{const c=log.steps.find(i=>i.id===n).changes,rev=c.filter(i=>i.revisions[0]!==i.revisions[1]);assert.equal(rev.length,1,n+' one committed original-ledger change');assert.equal(rev[0].stones[1]-rev[0].stones[0],stone,n+' actual stone debit');assert.equal(rev[0].grass[1]-rev[0].grass[0],grass,n+' actual grass debit');return rev[0];};
 const free=(n)=>{const c=log.steps.find(i=>i.id===n).changes;assert(c.every(i=>i.revisions[0]===i.revisions[1]&&i.stones[1]>=i.stones[0]&&i.grass[1]>=i.grass[0]),n+' no debit/commit');};
 const btn=n=>p.locator('.zz').getByRole('button',{name:n,exact:true}).first(),tab=n=>p.locator('.zz [data-relic-tab="'+n+'"]');const go=n=>tap(tab(n),'翻至'+n);
 const confirm=()=>tap('.zz [data-confirm]','本人确认');const receipt=async id=>{await loc('.zz[data-deal=false]').waitFor();return shot(id)};
 try{await p.goto(origin);await hall();const first=await shot('00-old');assert.deepEqual(read(first),before);
 if(mode==='heritage'){
  assert.equal(s.relicLifetime.contract,old);const original=before[old];assert(original.used===35&&original.enhance===5&&original.scars.length===8);
  await go('器传');await shot('01-older-history');await go('雷痕');await shot('02-eight-independent-rights');
  const right=original.scars.find(x=>x.choice==='open');assert(right);

  await tap(p.locator('.zz article').getByRole('button',{name:'暂缓',exact:true}).first(),'本人决定暂缓一痕，不弃不炼');
  await loc('.zz[data-deal=true]').waitFor();await shot('03-defer-offer');await confirm();const deferred=await receipt('04-deferred');const ori=read(deferred)[old];assert.equal(ori.scars.length,8);assert.equal(ori.scars.filter(i=>i.id===right.id)[0].choice,'later');assert.equal(ori.scars.filter(i=>i.choice==='taken').length,original.scars.filter(i=>i.choice==='taken').length);ledger('04-deferred',0,0);
  await go('温养');await tap(btn('另铸青竹剑'),'原物不动，预览另铸同名竹剑');await loc('.zz[data-quoted=smith]').waitFor();const sq=await shot('05-smith-quote');assert.deepEqual(read(sq),read(deferred));await tap('.zz [data-cancel]','先不铸');const q0=await receipt('06-smith-cancelled');assert.deepEqual(read(q0),read(deferred));free('05-smith-quote');free('06-smith-cancelled');
  await tap(btn('另铸青竹剑'),'另铸同名青竹剑');await confirm();const both=await receipt('07-siblings');const news=both.relicLifetime.items.filter(i=>!before[i.id]);assert.equal(news.length,1);const target=news[0].id;assert.equal(news[0].species,original.species);assert.notEqual(target,old);ledger('07-siblings',-12,-1);assert.deepEqual(read(both)[old],ori);
  await tap('[data-original="'+target+'"]','选同名新坯而不是旧剑');await go('器传');await tap(btn('锁定'),'为新坯单独加锁');await confirm();const locked=await receipt('08-new-locked');assert(read(locked)[target].locked);ledger('08-new-locked',0,0);assert.deepEqual(read(locked)[old],ori);
  await go('温养');await tap('[data-relic-grow]','预检同名新坯强化');await loc('.zz[data-quoted=enhance]').waitFor();const q=await shot('09-quality-price');assert.deepEqual(read(q),read(locked));await tap(btn('同敌试战'),'同敌试演不付费');await loc('.zz .duel').waitFor();const trial=await shot('10-free-duel');assert.equal(trial.towerInk.bouts,locked.towerInk.bouts);free('10-free-duel');assert.deepEqual(read(trial),read(locked));await tap('.zz [data-cancel]','放弃本次报价');const cancelled=await receipt('11-cancelled');assert.deepEqual(read(cancelled),read(locked));free('11-cancelled');
  await tap('[data-relic-grow]','重新报价');await confirm();const pay=await receipt('12-paid');ledger('12-paid',-12,0);assert.equal(read(pay)[target].enhance,1);assert(read(pay)[target].locked);assert.deepEqual(read(pay)[old],ori);
  await p.reload();await hall();const rest=await shot('13-reloaded');assert.deepEqual(read(rest),read(pay));assert(rest.spiritStones>=pay.spiritStones);assert.equal(rest.relicLifetime.slots.weapon,old);log.result={old,retainedSource:ori.source,olderUses:ori.used,olderEnhance:ori.enhance,purchased:target,newEnhance:1,smithPaid:12,upgradePaid:12,herbs:1,repeatPaid:0,scarId:right.id,scars:ori.scars.length,chosen:'later',newThunderClaims:0};
 }else{
  await tap(btn('温养'),'查看养成与工坊');await tap(btn('另铸青竹剑'),'试开普通炉');const orig=s.relicLifetime.items.length;assert.equal(orig,mode==='full'?384:383);
  if(mode==='full'){await p.locator('.zz [role=status]').waitFor();const a=await shot('01-denied');assert.equal(await loc('.zz').getAttribute('data-deal'),'false');assert.deepEqual(read(a),before);free('01-denied');assert.deepEqual(a.relicLifetime.smith,s.relicLifetime.smith);await p.reload();await hall();const b=await shot('02-reload-no-consumption');assert.deepEqual(read(b),before);log.result={count:orig,charge:0,offer:false};
  }else{await loc('.zz[data-quoted=smith]').waitFor();const q=await shot('01-forge-quote');assert.deepEqual(read(q),before);
   if(mode==='quota'){
    await p.evaluate(k=>{const setter=Storage.prototype.setItem;window.__refused28=[];Storage.prototype.setItem=function(n,v){if(n===k&&JSON.parse(v).relicLifetime?.items.length===384){const prior=this.getItem(k);window.__refused28.push({prior,proposal:v});throw new DOMException('isolated QA disk cannot accept this original', 'QuotaExceededError');}return setter.call(this,n,v)}},key);
    await confirm();await p.waitForFunction(()=>window.__refused28?.length>0);const rejected=await receipt('quota-refused');const probe=await p.evaluate(()=>window.__refused28[0]);fs.writeFileSync(path.join(dir,'immediately-before-refusal.v21.json'),probe.prior);fs.writeFileSync(path.join(dir,'proposed-not-saved.v21.json'),probe.proposal);const bad=JSON.parse(probe.proposal),prior=JSON.parse(probe.prior);assert.equal(prior.relicLifetime.items.length,383);assert.equal(bad.relicLifetime.items.length,384);assert.deepEqual(read(rejected),read(prior));assert.equal(rejected.relicLifetime.smith.n,s.relicLifetime.smith.n);assert.equal(read(bad)[Object.keys(read(bad)).at(-1)].source,'smith:plain:'+(s.relicLifetime.smith.n+1));log.rejected={saved:hash(probe.prior),attempt:hash(probe.proposal),actualAtRefusal:log.steps.at(-1).save};
    await p.reload();await hall();const loaded=await shot('quota-reloaded');assert.deepEqual(read(loaded),before);await tap(btn('温养'),'恢复后查看养成');await tap(btn('另铸青竹剑'),'重新开启真正报价');await loc('.zz[data-quoted=smith]').waitFor();
   }
   await confirm();const paid=await receipt('02-received');const diff=paid.relicLifetime.items.filter(v=>!before[v.id]);assert.equal(diff.length,1);assert.equal(paid.relicLifetime.items.length,384);const body=diff[0];assert.equal(body.species,'relic_wooden_sword');assert.equal(body.source,'smith:plain:'+(s.relicLifetime.smith.n+1));ledger('02-received',-12,-1);await p.reload();await hall();const re=await shot('03-after-refresh');assert.deepEqual(read(re),read(paid));assert(re.spiritStones>=paid.spiritStones);log.result={count:384,uid:body.id,source:body.source,charge:12,green:1};
  }
 }
 assert.deepEqual(log.pageErrors,[]);assert.deepEqual(log.console.filter(x=>x[1]==='error'),[]);assert.deepEqual(log.http.filter(x=>x[1]>=400),[]);log.ok=true;
 }catch(e){log.failure=String(e.stack);await p.screenshot({path:path.join(dir,'rejected.jpg'),timeout:4000}).catch(()=>{});fs.writeFileSync(path.join(dir,'failure.txt'),await p.locator('body').innerText().catch(()=>''));}
 finally{const vid=p.video();await ctx.close();await vid.saveAs(path.join(dir,'play.webm'));await vid.delete();log.elapsedMs=ms();json(path.join(dir,'run.json'),log);console.log(JSON.stringify({mode,dv,ok:log.ok,fail:log.failure,steps:log.steps.length,actions:log.actions.length,result:log.result}));}
 return log.ok;
}
try{const ok=await Promise.all([run(false),run(true)]);if(ok.some(x=>!x))process.exitCode=1;}finally{await browser.close();await port.close();}
