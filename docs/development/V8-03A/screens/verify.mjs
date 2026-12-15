/** Production-only V8-03A probe: drive real controls. Never reads React,
 *  invokes the game store or engine, writes a save directly or alters time.
 *  Synthetic roles cross the same "存档与设置" import as a player. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { recipes,makeInventory } from './seed.mjs';
const require = createRequire(resolve('package.json'));
const pw = process.env.PW_PATH || 'playwright';
const {chromium} = require(pw);
const {preview} = await import(pathToFileURL(require.resolve('vite/package.json').replace(/package\.json$/, 'dist/node/index.js')));
const label = process.argv[2] ?? 'after';
assert(['baseline','round1','after','discovery'].includes(label));
const dist = resolve(process.env.V8_DIST || 'dist');
const out = await mkdtemp(join(tmpdir(),'wendao-v803a-' + label + '-'));
const sha = b => createHash('sha256').update(b).digest('hex');
const stamp = () => new Date().toISOString();
const KEY = 'wendao_changsheng_save_v1';
const res = {
  label, started:stamp(), source:process.env.V8_TREE || null,
  index:sha(await readFile(join(dist,'index.html'))), node:process.version,
  playwright:require(pw+'/package.json').version, errors:[], warnings:[], runs:[],
};
const write = () => writeFile(join(out,label+'.json'),JSON.stringify(res,null,2)+'\n');
console.log('Evidence',out,stamp());
const server = await preview({ configFile:false,publicDir:false,build:{outDir:dist},
  preview:{host:'127.0.0.1',port:0,strictPort:true,open:false} });
const origin='http://127.0.0.1:'+server.httpServer.address().port;
let browser;
const isBase = label==='baseline' || label==='discovery';

const profiles = [['phone',390,844,true],['desktop',1280,800,false]];
try {
  browser=await chromium.launch({executablePath:process.env.CHROME || undefined,headless:true,args:['--disable-background-networking']});
  res.chrome=browser.version();
  for (const [name,width,height,touch] of profiles) {
    if (process.env.SCREEN && process.env.SCREEN!==name) continue;
    const scenarios = (process.env.PATHS || (label==='after'?'storm,venom,late,quiet,orbit':'storm,venom,late')).split(',');
    for(const scenario of scenarios) {
      const reduced = scenario==='quiet';
      const ctx=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,
        deviceScaleFactor:touch?2:1,reducedMotion:reduced?'reduce':'no-preference',locale:'zh-CN',serviceWorkers:'block'});
      assert.deepEqual((await ctx.storageState()).origins,[]);
      await ctx.route('**/*',route=>{
        if (new URL(route.request().url()).origin===origin) return route.continue();
        res.errors.push('Unexpected external request');
        return route.abort();
      });
      const p=await ctx.newPage();
      p.setDefaultTimeout(7100);
      p.on('console',msg=>{if(msg.type()==='error')res.errors.push(msg.text());if(msg.type()==='warning')res.warnings.push(msg.text())});
      p.on('pageerror',err=>res.errors.push('exception:'+err.message));
      p.on('response',r=>{if(r.status()>=400)res.errors.push(r.status()+':'+new URL(r.url()).pathname)});
      const rec={name,width,height,touch,scenario,reduced,actions:[],checks:[],screens:[],saves:[],findings:[],audio:{}};
      const cdp=await ctx.newCDPSession(p);
      await cdp.send('WebAudio.enable');
      cdp.on('WebAudio.audioNodeCreated',({node})=>{
        const src=node.nodeType;
        rec.audio[src]=(rec.audio[src]||0)+1;
      });
      res.runs.push(rec);
      const start=Date.now();
      const record=(operation,detail={})=>rec.actions.push({ms:Date.now()-start,operation,...detail});
      const check=(ok,why)=>{
        if(!ok&&label==='round1') { rec.findings.push(why);console.warn('R1 finding',scenario,why);return; }
        assert(ok,why);rec.checks.push(why);
      };
      const button=(name,scope=p)=>scope.getByRole('button',{name,exact:typeof name==='string'});
      const $=s=>p.locator(s);
      const fill=async (selector, value) => {await $(selector).fill(value)};
      const read=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),KEY);
      const state=async note=>{
        const s=await read();
        const {realmIndex:realm,spiritStones:stones,bestTowerWave:best,towerPeakWave:peak,towerRewardWave:reward, towerInk:t, soundEnabled:sound}=s;
        rec.saves.push({note,realm,stones,best,peak,reward,sound,gear:s.equippedRelics,arts:s.equippedTechniques,
          bouts:t.bouts,conquered:t.conquered,seen:t.seen,form:t.form,stance:t.stance,auto:t.auto});
        return s;
      };
      const use=async target=>{
        const b=typeof target==='string'?$(target):target;
        const meta=await b.evaluate(el=>{
          const r=el.getBoundingClientRect();
          return {name:el.getAttribute('aria-label')||el.innerText.replace(/\s+/g,' ').slice(0,45),w:+r.width.toFixed(1),h:+r.height.toFixed(1)};
        });
        if(touch)await b.tap();else await b.click();
        record(meta.name,{w:meta.w,h:meta.h});
        if(label==='discovery')console.log('Used',meta.name);
      };
      const inspect=async()=>{
        await p.waitForTimeout(290);
        console.log(await p.evaluate(()=>{
          const top=document.querySelector('dialog[open]')||document.body;
          return JSON.stringify({text:top.innerText.replace(/\s+/g,' ').slice(0,400),
            buttons:[...top.querySelectorAll('button')].filter(n=>n.getClientRects().length).map(el=>(el.getAttribute('aria-label')||el.innerText).slice(0,34)+ (el.disabled?'*':''))})
        }));
      };
      const shot=async(tag,wait=345)=>{
        if(wait)await p.waitForTimeout(wait);
        const sample=await p.evaluate(measure);
        const file=[label,name,scenario,tag].join('-')+'.jpg';
        const bytes=await p.screenshot({path:join(out,file),type:'jpeg',quality:91,scale:'css'});
        const delta=sample.duel?await p.evaluate(()=>({...document.querySelector('[data-ink-duel]')?.dataset,
          strokes:document.querySelector('[data-ink=canvas]')?.dataset.strokes??''})):null;
        rec.screens.push({file,hash:sha(bytes),...sample,afterFrame:delta});
        console.log(file,sample.text.slice(0,70),sample.duel?.tick??'',sample.strokes??'');
        check(sample.dim[0]===width&&sample.dim[1]===height&&sample.dim[2]<=width&&sample.dim[3]<=height,tag+' · 外层尺寸');
        if(label==='after')check(!/执笔|指针|回执|封存|核账|先验录像|版本号|未决工序|展开账本|收起账本/.test(sample.text),tag+' · 术语');
        return sample;
      };
      const close=()=>use('dialog[open] .ink-close');
      const client={$,p,button,check,use,state,read,record,shot,inspect,close,rec,ctx,scenario,name,touch};
      try{
        await p.goto(origin,{waitUntil:'domcontentloaded'});
        await $('.hub-mountain').waitFor();await p.evaluate(()=>document.fonts.ready);
        const s0=await state('原生新档');
        check(s0.realmIndex===0&&s0.schemaVersion===21&&!s0.bestTowerWave&&s0.spiritStones===75,'空白独立角色');
        const fixture=makeInventory(s0,scenario==='late'?6:1);
        if(scenario==='orbit'){
          fixture.ownedRelics.push('relic_star_cannon');fixture.historicalRelics.push('relic_star_cannon');
          fixture.relicStars.relic_star_cannon=1;fixture.relicSpiritExp.relic_star_cannon=0;
          fixture.relicInscriptions.relic_cloud_sword={id:'reflux_etch',tierId:'silver'};
        }
        await use('button[aria-label="存档与设置"]');
        await fill('#save-import',JSON.stringify(fixture));
        await use(button('导入并替换当前进度'));
        await $('#save-import').waitFor({state:'hidden'});
        await $('.hub-mountain').waitFor();
        const loaded=await state('合成角色导入');
        for(const k of ['realmIndex','ownedRelics','equippedRelics','relicInscriptions','towerRewardWave','bestTowerWave','soundEnabled'])assert.deepEqual(loaded[k],fixture[k],k);
        check(loaded.towerInk.bouts===0,'未进行过战斗');
        if(reduced){
          await use('button[aria-label="存档与设置"]');await use(button(/音效.*开/));await close();
          check(await p.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches),'减动测试上下文');
        }
        if(label==='discovery')await inspect();
        if(scenario==='late')await late(client);
        else await journey(client);
        assert.deepEqual(res.errors,[]);
        assert.deepEqual(res.warnings,[]);
        rec.ms=Date.now()-start;
      } catch (e){
        console.error(String(e).slice(0,1200));
        await inspect().catch(()=>{});
        await p.screenshot({path:join(out,'failed-'+name+'-'+scenario+'.jpg'),scale:'css'}).catch(()=>{});
        res.errors.push({name,scenario,message:String(e).slice(0,450)});
        throw e;
      }finally{await ctx.close();await write()}
    }
  }
  res.ended=stamp();
  assert(!res.runs.some(r=>r.findings.length),'首轮存在未达成的体验项，详见 findings');
  console.log('Passed',res.chrome,stamp(),res.runs.map(r=>[r.name,r.scenario,r.checks.length,r.actions.length,r.screens.length]));
}finally{await browser?.close();await server.close();await write()}
function measure(){
  const d=document.querySelector('dialog[open]')||document.body;
  const areas=[...d.querySelectorAll('button,[data-ink=stick],summary')].filter(e=>e.checkVisibility({opacityProperty:true,visibilityProperty:true}));
  const important='[data-gear],[data-tower],[data-guide=tower-enter],.scene-back-btn,.ink-primary,.ink-close,[data-ink]';
  const targets=areas.filter(e=>e.matches(important)&&!e.disabled).map(e=>{
    const r=e.getBoundingClientRect(), x=r.x+r.width/2, y=r.y+r.height/2;
    return [e.getAttribute('aria-label')||e.innerText.replace(/\s+/g,' ').slice(0,30),...([r.x,r.y,r.width,r.height].map(v=>+v.toFixed(1))),
      e.contains(document.elementFromPoint(x,y)), !!e.closest('[data-local-scroll]')];
  });
  const ds=document.querySelector('[data-ink-duel]')?.dataset;
  const sc=d.querySelector('.ink-dialog-scroll');
  return {dim:[innerWidth,innerHeight,document.documentElement.scrollWidth,document.documentElement.scrollHeight],
    text:d.innerText.replace(/\s+/g,' ').slice(0,920),targets,focus:document.activeElement?.getAttribute('aria-label')||document.activeElement?.tagName,
    panels:[...d.querySelectorAll('[data-local-scroll]')].map(a=>[a.className,a.clientWidth,a.scrollWidth,a.clientHeight,a.scrollHeight]),
    scrolled:sc?.scrollTop,duel:ds?{...ds}:null,strokes:document.querySelector('[data-ink=canvas]')?.dataset.strokes };
}
async function journey(c){
  const {$,p,button,use,close,shot,inspect,state,scenario}=c;
  const r=scenario==='orbit'?{...recipes.storm,gear:'relic_star_cannon'}:recipes[scenario]??recipes.storm;
  await use('[data-hub-entry=dock-gear]');
  await $('.weapon-hall').waitFor();
  await use($('.weapon-rack button').filter({hasText:r.names[0]}));
  await shot('hall');
  await use(button('换上主兵'));
  await use(isBase?button('全身构筑与功法'):'[data-gear=library]');
  if(label==='discovery')await inspect();
  await use(isBase?$('.scene-library button[aria-label^="'+r.names[1]+'"]'):'[data-relic="'+r.gear+'"]');
  await shot('item');
  await use(isBase?button('装入秘宝位'):'[data-gear=equip]');
  await close();
  await shot('gear');
  if(isBase)await use(button('赏兵'));
  else {
    assert.deepEqual((await $('[data-gear=seals] [data-seal]').evaluateAll(els=>els.map(x=>x.dataset.seal))).sort(),
      scenario==='venom'?['bell','venom']:scenario==='orbit'?['orbit','reflux','split']:['split','storm']);
    await use('[data-gear=seals]');await shot('seals');await close();
  }
  await use(isBase?button('入塔试剑'):'[data-gear=climb]');
  await use('[data-form="'+r.form+'"]');
  await use('[data-stance="'+r.stance+'"]');
  await use('[data-tower=prepare]');
  await shot('kit');
  if(!isBase) {
    const stamps=$('dialog[open] [data-gear=seals]');
    await use(stamps);await shot('origins');await use(stamps);
  }
  if(label==='discovery')await inspect();
  await use('[data-tower=ready]');
  const s=await state('装配后');
  assert.deepEqual(s.equippedRelics,[r.weapon,r.gear]);
  c.rec.beforeArena={...c.rec.audio};
  await use('[data-guide=tower-enter]');
  await $('[data-ink=canvas]').waitFor();
  if(scenario==='quiet')await quietRun(c);
  else if(scenario==='orbit')await orbitRun(c);
  else await battle(c);
}
async function late(c) {
  const {$,p,button,use,close,shot,inspect}=c;
  await use('[data-hub-entry=gates]');
  await use(button('引雷台'));
  await $('.altar-relic').waitFor();
  await use(isBase?'.altar-relic':'[data-gear=altar]');
  await use(isBase?$('dialog[open] button[aria-label^="折云霜锋"]'):'[data-etch-relic=relic_cloud_sword]');
  await shot('altar');
  await use(button('十二铭文'));
  await shot('etchings');
  await close();
  await use('.scene-back-btn');
  await use('[data-hub-entry=dock-gear]');
  await use(isBase?button('全身构筑与功法'):'[data-gear=library]');
  await use(isBase?$('.scene-library button[aria-label^="折云霜锋"]'):'[data-relic=relic_cloud_sword]');
  await shot('blade');
  await use(isBase?button('全套'):'[data-gear=set]');
  await shot('set');
  if(label==='after')await equipLate(c);
}

async function witness(p){
  return p.evaluateHandle(key=>{
    const born=performance.now(), canvas=document.querySelector('[data-ink=canvas]');
    const events=[], issues=new Set(), combat={}, counts={}, cueEvents=[], durations=[];
    let raf=0, prev=null, rendered=0, prevFloor=0, lastTime=0, previousStrokes='';
    const now=()=>Math.round(performance.now()-born);
    const observe=()=>{
      const host=document.querySelector('[data-tower-flow]'),stage=document.querySelector('[data-ink-duel]');
      if(!host||!stage||!canvas.isConnected){issues.add('切离战场');return}
      const {towerFlow:flow,towerFloor}=host.dataset, floor=+towerFloor;
      if(prev?.flow===flow&&prev?.floor===floor)return;
      const s=JSON.parse(localStorage.getItem(key));
      const d=stage.dataset;
      const ev={ms:now(),floor,flow,tick:+d.tick,charge:+d.charge, momentum:+d.momentum || 0,hp:+d.hp,enemyHp:+d.enemyHp,
        kills:+d.kills,picked:+d.picked,wave:+d.wave,streak:+d.bestStreak,casts:+d.casts,counters:+d.counters,interrupts:+d.interrupts,
        strokes:canvas.dataset.strokes,
        best:s.bestTowerWave,peak:s.towerPeakWave,reward:s.towerRewardWave,bouts:s.towerInk.bouts,stones:s.spiritStones,road:s.towerInk.momentum};
      if(flow==='running'&&prev?.flow==='passing')durations.push(ev.ms-prev.ms);
      events.push(ev); prev=ev;
    };
    function frame(t){
      const host=document.querySelector('[data-tower-flow]'),stage=document.querySelector('[data-ink-duel]');
      if(host&&stage&&host.dataset.towerFlow==='running'){
        const d=stage.dataset,floor=+host.dataset.towerFloor;
        const strokes=canvas.dataset.strokes||'';
        if(floor===+d.floor&&d.status==='running'){
          const m=combat[floor]??(combat[floor]={firstTick:+d.tick,firstCharge:+d.charge,firstMomentum:+d.momentum||0,
            maxBeads:0, maxKills:0,maxPicked:0,maxStreak:0,maxMomentum:0,maxWave:0,maxEnemies:0,maxCounters:0,maxCasts:0,
            maxVisible:0, warnings:{},maxEmpty:0,alerts:[],strokes:{},motion:[],frames:0});
          if(prevFloor===floor&&lastTime)m.motion.push(+(t-lastTime).toFixed(1));
          m.frames++;m.lastTick=+d.tick;
          const max=(attr,key)=>m[attr]=Math.max(m[attr],+d[key]||0);
          for(const k of ['beads','kills','picked','streak','momentum','wave','enemies','counters','casts'])max('max'+k[0].toUpperCase()+k.slice(1),k);
          if(d.warning)m.warnings[d.warning]=(m.warnings[d.warning]||0)+1;
          if(floor===5){
            const change=[d.warning,+d.interrupts,+d.casts,+d.counters,d.tell];
            if(!m.alerts.length||m.alerts.at(-1).slice(1).join('|')!==change.join('|'))m.alerts.push([+d.tick,...change]);
          }
          if(!+d.enemies&&+d.kills&&+d.wave<+d.waves){
            m.since??=+d.tick;
            if(+d.tick-m.since>m.maxEmpty){m.maxEmpty=+d.tick-m.since;m.emptyAt=[m.since,+d.tick,+d.wave]}
          }else delete m.since;
          const active=strokes?strokes.split(' '):[];
          for(const k of active)m.strokes[k]=(m.strokes[k]||0)+1;
          m.maxVisible=Math.max(m.maxVisible,active.length);
          if(strokes&&strokes!==previousStrokes&&cueEvents.length<40)cueEvents.push([floor,+d.tick,strokes,+d.enemies,+d.beads]);
          previousStrokes=strokes;
          prevFloor=floor;lastTime=t;
        }
      }else{prevFloor=0;lastTime=0}
      raf=requestAnimationFrame(frame);rendered++;
    }
    const observer=new MutationObserver(records=>{
      for(const r of records){
        for(const n of r.removedNodes)if(n===canvas||n.contains(canvas))issues.add('画布移除');
        for(const n of r.addedNodes)if(n.matches?.('[data-guide=tower-enter]')||n.querySelector?.('[data-guide=tower-enter]'))issues.add('过场返回塔门');
      }
      observe();
    });
    observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-tower-flow','data-tower-floor']});
    observe(); raf=requestAnimationFrame(frame);
    return ()=>{
      cancelAnimationFrame(raf);observer.disconnect();
      const stats=a=>{
        if(!a.length)return null;
        const v=a.filter(v=>v>0).sort((a,b)=>a-b);
        const n=v.length;
        return {n,hz:+(1000*n/v.reduce((a,b)=>a+b,0)).toFixed(1),
          p50:v[Math.floor(n*.5)],p95:v[Math.min(n-1,Math.floor(n*.95))],maximum:v[n-1],over50:v.filter(n=>n>50).length};
      };
      const growth=stats([2,3,4].flatMap(f=>combat[f]?.motion??[]));
      for(const m of Object.values(combat))m.motion=stats(m.motion);
      return {events,issues:[...issues],durations,combat,growth,cueEvents,rendered,same:canvas===document.querySelector('[data-ink=canvas]')};
    }
  },KEY)
}

async function battle(c){
  const {p,$,check,rec,use,state,shot,scenario}=c;
  const w=await witness(p);
  const stop=async()=>{ rec.trace=await w.evaluate(fn=>fn());await w.dispose();};
  const reached=async(floor,phase='running')=>p.waitForFunction(([f,a])=>{
    const host=document.querySelector('[data-tower-flow]');
    return host?.dataset.towerFlow===a && +host.dataset.towerFloor===f;
  },[floor,phase],{timeout:31000});
  const awaitTick=async(floor,tick)=>p.waitForFunction(([f,t])=>{
    const d=document.querySelector('[data-ink-duel]')?.dataset;
    return d&&+d.floor===f&&+d.tick>=t;
  },[floor,tick],{timeout:9000});
  try {
    if(isBase){
      await awaitTick(1,90);await shot('early',0);
    } else {
      await awaitTick(1,label==='after'?(scenario==='venom'?148:206):90);await shot('early',0);
    }
    await reached(1,'passing');
    await shot('crossing',190);
    if(!isBase){
      for(const f of [2,3,4]){
        await reached(f);
        const targets=label==='after'
          ?scenario==='venom'?[0,0,280,281,163]:[0,0,330,208,198]
          :scenario==='venom'?[0,0,274,280,284]:[0,0,329,194,198];
        await awaitTick(f,targets[f]);
        await shot('horde'+f,0);
      }
      await reached(5);
      await awaitTick(5,48);await shot('arrival',0);
      await awaitTick(5,222);await shot('firstguard',0);
      if(label==='after'){
        await awaitTick(5,scenario==='venom'?312:278);
        await shot('reaction',0);
      }
    }else{await reached(2);await reached(3);await reached(4);await reached(5)}
    if(isBase){
      await p.waitForFunction(()=>document.querySelector('[data-ink-duel]')?.dataset.warning,null,{timeout:9000});
      await shot('boss',145);
    }else{
      await awaitTick(5,470);await shot('boss',0);
    }
    await reached(5,'boss'); await shot('won',385);
  } finally { await stop(); }
  const {trace:t}=rec;
  check(t.same&&!t.issues.length,'同画布连战');
  check(t.durations.length===4&&t.durations.every(ms=>ms>=800&&ms<=1200),'每次小关过场 800–1200ms');
  const ends=t.events.filter(e=>e.flow==='passing'||e.flow==='boss');
  check(ends.length===5&&ends.every((e,i)=>e.floor===i+1&&e.bouts===i+1&&e.best===i+1&&e.enemyHp===0&&e.hp>0),'逐层首次获胜并在捷报前落档');
  const s=await state('第五层');
  check(s.bestTowerWave===5&&s.towerInk.bouts===5&&s.towerInk.conquered.includes(5),'通关王关，无多开');
  check(t.combat[5].warnings.white>0,'守关王白尖可见');
  if(!isBase) {
    const f=t.combat[5],a=Object.values(t.combat).slice(0,4);
    const marks=new Set([...a,f].flatMap(m=>Object.keys(m.strokes)).concat(ends.flatMap(e=>e.strokes?.split(' ')??[])));
    console.log('QA',scenario,rec.audio,f.alerts,ends.map(e=>[e.kills,e.picked,e.momentum,e.charge,e.stones]),a.map(e=>[e.maxEmpty,e.emptyAt]),[...marks]);
    check(ends.every((e,i)=>e.stones===[111,159,219,291,371][i]),'只发原有逐层首通奖励');
    check(ends.slice(0,4).every((e,i)=>e.kills===[24,28,32,36][i]&&e.kills===e.picked&&e.wave===4),'四波妖潮，120 灵珠结清');
    check(a.every(m=>m.maxBeads>0&&m.maxStreak>1&&m.maxWave===4),'灵珠入场，连斩可见');
    check(a.every(m=>m.maxEmpty<120),'两波敌间无整秒空场');
    check(ends.slice(0,4).every((e,i)=>e.momentum===25*(i+1))&&f.firstMomentum===100&&f.firstCharge===100,'战势 25/50/75/100 与满神通入王关');
    check((scenario==='venom'?['毒雾','毒爆','金钟']:['分剑','链雷','虚空剑']).every(k=>marks.has(k)),'对应混搭真正在画布落笔');
    check(f.alerts.some(a=>a[0]<306&&a[1]==='white'),'王关第一道白尖留出化解机会');
    if(label==='round1')check(ends.at(-1).counters>0,'神识化解不被神通抢先打断');
    if(label==='after'){
      check(a.every(m=>m.maxEmpty<=15),'小层无超过 15 刻的连续空场');
      const tell=f.alerts.find(v=>v[1]==='white'), cast=f.alerts.find(v=>v[3]>0);
      check(tell&&cast&&cast[0]-tell[0]>=48,'起手神通为第一道白尖留出至少 0.40s');
      if(scenario==='venom'){
        const counter=f.alerts.find(v=>v[4]>0);
        check(counter&&counter[0]<cast[0]&&ends.at(-1).counters>0,'佩钟先化解后发神通');
        check(f.strokes['金钟']>0&&f.strokes['巨刃']>0,'非终帧可见金钟和巨刃');
      }else check(cast[2]>0,'剑雷白尖先可见，再由神通断法');
    }
  }
  if(label==='after'){
    check(rec.audio.Oscillator>0&&rec.audio.AudioBufferSource>0,'实战确有 Web Audio 音源');
    await restored(c,s);
  }
  console.log('Trace',scenario,JSON.stringify({durations:t.durations,growth:t.growth,last:t.events.at(-1)}));
}

/** Equipment sources are verified as actual equipped items, not just previews. */
async function equipLate(c){
  const {p,$,check,use,shot,state,close}=c;
  await close();
  if(await $('dialog[open]').isVisible()) await close();
  for(const id of ['relic_cloud_sword','relic_qingming_robe']){
    await use('[data-relic="'+id+'"]');
    await use('[data-gear=equip]');
    await close();
  }
  await use('[data-guide=gear-techniques]');
  await use('[data-technique=tech_sword_rain_intent]');
  await shot('pair');
  await use('[data-guide=gear-technique-tech_sword_rain_intent]');
  if(await $('dialog[open]').isVisible())await close();
  const equipped=await state('青冥二件、双功法、霆鸣实装');
  check(['relic_cloud_sword','relic_qingming_robe'].every(id=>equipped.equippedRelics.includes(id))&&equipped.relicInscriptions.relic_cloud_sword?.id==='storm_etch','已穿两件同套与霆鸣原器');
  check(['tech_qingyun_sword','tech_sword_rain_intent'].every(id=>equipped.equippedTechniques.includes(id)),'已运转两门功法');
  await shot('activated');
  await use('[data-gear=seals]');
  const origin=await shot('lineage');
  check(/青冥剑君两件/.test(origin.text)&&/霆鸣/.test(origin.text)&&/青霄万剑劫/.test(origin.text),'战印可追到套装、铭文和合击');
  await close();
  await use('[data-gear=climb]');
  await use('[data-form=sword]');
  await use('[data-stance=A]');
  await use('[data-tower=prepare]');
  await shot('activekit');
  await use('[data-tower=ready]');
  await use('[data-guide=tower-enter]');
  await $('[data-ink=canvas]').waitFor();
  const w=await witness(p);
  try{
    await p.waitForFunction(()=>/链雷/.test(document.querySelector('[data-ink=canvas]')?.dataset.strokes||''),null,{timeout:14500});
    await shot('proc',0);
    await p.waitForFunction(()=>document.querySelector('[data-tower-flow]')?.dataset.towerFlow==='passing');
  }finally{c.rec.trace=await w.evaluate(fn=>fn());await w.dispose()}
  const t=c.rec.trace;
  check(t.events.some(e=>e.flow==='passing'&&e.kills===24),'高境首层实战过关');
  const marks=t.combat[1].strokes;
  check(marks['分剑']&&marks['链雷'],'高境实战分剑、链雷可见');
}

async function restored(c,before){
  const {p,$,check,use,shot,state}=c;
  await p.reload({waitUntil:'domcontentloaded'});
  await $('.hub-mountain').waitFor();
  await use('[data-hub-entry=dock-combat]');
  await $('[data-guide=tower-enter]').waitFor();
  await shot('restored');
  const s=await state('重新载入后');
  for(const field of ['spiritStones','bestTowerWave','towerPeakWave','equippedRelics','equippedTechniques'])assert.deepEqual(s[field],before[field],field);
  for(const field of ['bouts','conquered','seen','form','stance'])assert.deepEqual(s.towerInk[field],before.towerInk[field],field);
  check(+(await $('.vt-gate').getAttribute('data-tower-floor'))===before.bestTowerWave+1,'刷新接到下一层');
}

/** Fresh role, real muted toggle. Keep actual play paced by rAF, not mocks. */
async function quietRun(c){
  const {p,$,rec,check,use,shot,state,touch}=c;
  check(await p.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches),'减动媒体查询生效');
  const wait=(f,t)=>p.waitForFunction(([f,t])=>{
    const d=document.querySelector('[data-ink-duel]')?.dataset;
    return d&&+d.floor===f&&+d.tick>=t;
  },[f,t],{timeout:13000});
  const w=await witness(p);
  try{
    await wait(1,70);
    await use('[data-ink=hold]');
    await wait(1,206);
    await shot('reduced',0);
    await wait(2,5);
    await use('[data-ink=pause]');
    const d=await shot('paused');
    check(d.duel?.hold==='true'&&+d.duel.momentum>=25,'带势入下层，留招跨层');
    const tick=d.duel.tick;
    await p.waitForTimeout(180);
    check(await $('[data-ink-duel]').getAttribute('data-tick')===tick,'暂停停在原刻');
  }finally{rec.trace=await w.evaluate(fn=>fn());await w.dispose()}
  await use('[data-ink=leave]');
  await $('[data-guide=tower-enter]').waitFor();
  const s=await state('第二层主动收招');
  check(s.towerInk.bouts===2&&s.towerInk.conquered.join(',')==='1'&&s.spiritStones===111&&s.bestTowerWave===1,'收招既不丢已赢层，也不提前结第二层');
  await use('[data-guide=tower-enter]');
  await wait(2,1);
  const ds=await $('[data-ink-duel]').evaluate(e=>({...e.dataset}));
  rec.reenter=ds;
  check(+ds.momentum<25&&+ds.charge>=71&&+ds.charge<100&&ds.hold==='false','退场后不复用上一段的势、留招和神通');
  await use('[data-ink=dash]');
  await p.waitForFunction(()=>document.querySelector('[data-ink-duel]').dataset.control==='manual');
  await shot('takeover',60);
  await use('[data-ink=mode]');
  await p.waitForFunction(()=>document.querySelector('[data-ink-duel]').dataset.control==='auto');
  await use('[data-ink=pause]');
  await use('[data-ink=leave]');
  const repeat=await state('收招后重进同一层');
  check(repeat.towerInk.bouts===3&&repeat.towerInk.conquered.join(',')==='1'&&repeat.spiritStones===111,'共开场三次，第一层仅发奖一次');
  await restored(c,repeat);
  const saved=await state('静音刷新保持');
  check(!saved.soundEnabled,'静音开关已保存');
  check(['Oscillator','AudioBufferSource'].every(k=>(rec.audio[k]||0)===(rec.beforeArena[k]||0)),'实战静音无新增 Web Audio 音源');
}

/** Additional role: relic changes via the same library. Replay is not fabricated by a test-only endpoint. */
async function orbitRun(c){
  const {p,$,rec,check,use,shot,state}=c;
  const w=await witness(p);
  const go=async f=>p.waitForFunction(floor=>{
    const d=document.querySelector('[data-ink-duel]')?.dataset;
    const a=document.querySelector('[data-ink=canvas]')?.dataset.strokes;
    return +d?.floor===floor && a?.includes('星阵') && (a.includes('回元')||a.includes('灵珠'));
  },f,{timeout:12000});
  try {
    await go(1);await shot('orbit1',0);
    await go(2);await shot('orbit2',0);
    await go(3);await shot('orbit3',0);
  }finally{rec.trace=await w.evaluate(fn=>fn());await w.dispose()}
  const marks=Object.values(rec.trace.combat).flatMap(k=>Object.keys(k.strokes));
  check(['星阵','星环','回元','分剑'].every(k=>marks.includes(k)),'星轨阵盘、回元、分剑同战可见');
  await use('[data-ink=pause]');
  await use('[data-ink=leave]');
  const s=await state('阵盘主动收招');
  check(s.bestTowerWave===2&&s.spiritStones===159,'阵盘未结第三层');
}
