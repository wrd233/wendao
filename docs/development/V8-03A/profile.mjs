/** Independent production-only probe. No game imports, screenshot pauses, mock
 * clock or model injection. Run from the game root; see PERF.md. */
import { readdir, readFile, writeFile, mkdtemp } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { makeInventory, recipes } from './screens/seed.mjs';
const req=createRequire(resolve('package.json'));
const pw=process.env.PW_PATH || 'playwright';
const {chromium}=req(pw);
const {preview}=await import(pathToFileURL(req.resolve('vite/package.json').replace(/package\.json$/, 'dist/node/index.js')));
const dist=resolve(process.env.V8_DIST || 'dist');
const label=process.argv[2] || 'final';
const runs=(process.env.RUNS || 'storm,venom').split(',');
const profiles=[['phone',390,844,2],['desktop',1280,800,1]];
const key='wendao_changsheng_save_v1';
const sha=b=>createHash('sha256').update(b).digest('hex');
const out=await mkdtemp(join(tmpdir(),'wendao-v803a-profile-'));
console.log('Evidence:',out);
const report={
  label,started:new Date().toISOString(), node:process.version, playwright:req(pw+'/package.json').version,
  index:sha(await readFile(join(dist,'index.html'))), cold:[], battles:[], errors:[],
};
const write=()=>writeFile(join(out,'profile.json'),JSON.stringify(report,null,2)+'\n');
const files=(await readdir(join(dist,'assets'))).filter(name=>name.endsWith('.js'));
const counts=[];
for(const name of files){
  const data=await readFile(join(dist,'assets',name));
  counts.push({name,bytes:data.byteLength,gzip:gzipSync(data).byteLength});
}
counts.sort((a,b)=>b.bytes-a.bytes);
report.assets={jsCount:counts.length,max:counts[0],over500:counts.filter(row=>row.bytes>500000).length,
  battle:counts.filter(row=>/^(CombatPanel|GearPanel|InkDuel|RefiningPanel|TowerPreparation|gearMechanisms|attunement)-/.test(row.name))};
console.log(report.assets);
const server=await preview({configFile:false,publicDir:false,build:{outDir:dist},preview:{host:'127.0.0.1',port:0,strictPort:true,open:false}});
const origin='http://127.0.0.1:'+server.httpServer.address().port;
let browser;
const setup=async ([name,width,height,dpr],quiet=false) => {
  const phone=name==='phone';
  const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:dpr,isMobile:phone,hasTouch:phone,
    serviceWorkers:'block',locale:'zh-CN',reducedMotion:quiet?'reduce':'no-preference'});
  assert.deepEqual((await ctx.storageState()).origins,[]);
  const page=await ctx.newPage();
  page.setDefaultTimeout(9000);
  page.on('console',msg=>{ if(['error','warning'].includes(msg.type()))report.errors.push([name,msg.type(),msg.text().slice(0,150)]) });
  page.on('pageerror',err=>report.errors.push([name,err.message.slice(0,150)]));
  page.on('response',resp=>{ if(resp.status()>=400 || !resp.url().startsWith(origin+'/')) report.errors.push([name,resp.status(),new URL(resp.url()).pathname.slice(0,100)]) });
  return {page,ctx};
};
async function cold(profile) {
  const {page,ctx}=await setup(profile);
  const cdp=await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
  try{
    await page.goto(origin,{waitUntil:'networkidle'});
    await page.waitForFunction(()=>document.querySelector('.hub-mountain button.cloud-seat:not(:disabled)') &&
      Array.from(document.querySelectorAll('.hub-mountain img')).filter(img=>img.getClientRects().length).every(img=>img.complete&&img.naturalWidth));
    const requests=await page.evaluate(()=>['navigation','resource'].flatMap(kind=>performance.getEntriesByType(kind))
      .filter(r=>r.name.startsWith(location.origin+'/')).map(r=>[new URL(r.name).pathname,r.encodedBodySize,r.decodedBodySize]));
    const total=(re,field=1)=>requests.reduce((n,r)=>n+(re.test(r[0])?r[field]:0),0);
    const row={name:profile[0],total:total(/./), js:total(/\.js$/), css:total(/\.css$/), images:total(/\.webp$/),decodedJS:total(/\.js$/,2), requests};
    report.cold.push(row);console.log('Opening',row.name,row.js,row.total,row.requests.length);
    assert(!requests.some(([path])=>/CombatPanel-|InkDuel-|GearPanel-|RefiningPanel-|TowerPreparation-/.test(path)));
    assert(row.js>0 && row.css>0);
    assert(row.js<=350000,'cold JS budget: '+row.js+' bytes');
  }finally{await ctx.close();await write()}
}

// Passive rAF observer. Read only the game's published projection. Long-frame
// events cover only this battle, including floor changes; no GPU FPS inference.
function playthrough(){
  const start=performance.now(), trace=[], longTasks=[], longAnimation=[], issues=[], observers=[];
  for (const [type,bag] of [['longtask',longTasks],['long-animation-frame',longAnimation]]){
    if (!PerformanceObserver.supportedEntryTypes.includes(type))continue;
    const observer=new PerformanceObserver(entries=>{
      for(const {startTime,duration} of entries.getEntries())if(startTime>=start)bag.push([Math.round(startTime-start),Math.round(duration)]);
    });
    observer.observe({type,buffered:false});observers.push(observer);
  }
  return new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error('climb timeout')),85000);
    let host=null,stage=null,canvas=null,previous=null;
    const finish=(outcome)=>{
      clearTimeout(timeout);for(const o of observers)o.disconnect();
      const raw={trace,longTasks,longAnimation,issues,outcome};
      resolve(raw);
    };
    function sample(t){
      stage ||= document.querySelector('[data-ink-duel]');
      if(!stage)return requestAnimationFrame(sample);
      host ||= document.querySelector('[data-tower-flow]');
      canvas ||= document.querySelector('[data-ink=canvas]');
      if(!stage.isConnected || !host?.isConnected || !canvas?.isConnected)return reject(Error('canvas detached'));
      const d=stage.dataset;
      const floor=+d.floor,flow=host.dataset.towerFlow;
      if(document.hidden || !document.hasFocus())issues.push('foreground lost');
      const dt=previous===null?null:+(t-previous).toFixed(2);
      trace.push([+(t-start).toFixed(2),dt,floor,flow,+d.tick,+d.enemies||0,+d.beads||0,canvas.dataset.strokes||'',+d.momentum||0,+d.kills||0,+d.charge||0,+d.picked||0,+d.wave||0,+d.bestStreak||0]);
      previous=t;
      if(flow==='defeat' || flow==='blocked' || flow==='boss')return setTimeout(()=>finish(flow),90);
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  });
}
const ratio=(x,y)=>Math.round(x*100/y)/100;
function distSummary(rows){
  const sorted=rows.slice().sort((a,b)=>a-b);
  const q=p=>sorted[Math.max(0,Math.ceil(sorted.length*p)-1)];
  return rows.length?{n:rows.length,Hz:ratio(1000*rows.length,rows.reduce((s,x)=>s+x,0)),p50:q(.5),p95:q(.95),p99:q(.99),max:q(1),
    over25:sorted.filter(n=>n>25).length,over50:sorted.filter(n=>n>50).length}:null;
}
function analyse({trace,...other}) {
  const floorInfo=[],running=[],busy=[],crossing=[],all=[];
  for(let f=1;f<=5;f++){
    const rows=trace.filter(r=>r[2]===f&&r[3]==='running');
    if (!rows.length)continue;
    const first=rows[0],last=rows.at(-1), intervals=rows.slice(1).map(r=>r[1]);
    const phase=trace.find(r=>r[2]===f&&r[3]!=='running');
    const next=trace.find(r=>r[2]===f+1&&r[3]==='running');
    const peak=field=>rows.reduce((n,row)=>Math.max(n,row[field]),0);
    const strokes=[...new Set(rows.flatMap(r=>r[7]?r[7].split(' '):[]))];
    // A gap is not a dropped frame. Credit time to the sampled projection until the next paint,
    // not to its predecessor or to the result layer. Older builds have no live-enemy projection.
    let unopposedMs=null;
    if(peak(5)>0 && phase){
      let gap=0, longest=0;
      for(let i=0;i<rows.length;i++){
        const r=rows[i];
        gap=r[4]>0 && r[5]===0 ? gap+(rows[i+1]??phase)[0]-r[0] : 0;
        longest=Math.max(longest,gap);
      }
      unopposedMs=+longest.toFixed(1);
    }
    const same=rows.slice(1).filter((row,i)=>row[4]===rows[i][4]).length;
    floorInfo.push({floor:f,first:first.slice(0,5),last:last.slice(0,5),staleTicks:same,staleAfterStart:rows.slice(1).filter((r,i)=>r[4]>0&&r[4]===rows[i][4]).length,
       status:phase?.[3],terminalTick:phase?.[4],maxAlive:peak(5),maxBeads:peak(6),strokes,terminalPaint:phase?.[7]||null,unopposedMs,
       carryIn:first[8],carryOut:phase?.[8],chargeIn:first[10],chargeOut:phase?.[10],kills:phase?.[9],picked:phase?.[11],waves:phase?.[12],bestStreak:phase?.[13],
       interval:distSummary(intervals),ticksPerSecond:ratio(1000*(last[4]-first[4]),last[0]-first[0]),crossing:next&&phase?+(next[0]-phase[0]).toFixed(1):null});
    if(f<=4)running.push(...intervals);
    for(const r of rows.slice(1))if (r[5]>=8 || (r[6]>0 && !!r[7]))busy.push(r[1]);
  }
  for(const r of trace.slice(1)){ all.push(r[1]);if(r[3]!=='running')crossing.push(r[1]); }
  const outliers=trace.filter(r=>r[1]>25).map(([t,dt,f,phase,tick,enemies,beads])=>({t,dt,f,phase,tick,enemies,beads}));
  return {...other,floorInfo,overall:distSummary(all),horde:distSummary(running),busy:distSummary(busy),crossing:distSummary(crossing),outliers};
}
async function climb(profile, scenario){
  const quiet=scenario==='quiet', recipe=recipes[quiet?'storm':scenario];
  const {page,ctx}=await setup(profile,quiet);
  const use=async target=>{const el=typeof target==='string'?page.locator(target):target;
    if (profile[0]==='phone')await el.tap();else await el.click()};
  try{
    await page.goto(origin,{waitUntil:'networkidle'});
    const original=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
    const inventory=makeInventory(original,1);
    inventory.equippedBySlot={...inventory.equippedBySlot,weapon:recipe.weapon,artifact:recipe.gear};
    inventory.equippedRelics=[recipe.weapon,recipe.gear];
    await use('button[aria-label="存档与设置"]');
    await page.locator('#save-import').fill(JSON.stringify(inventory));
    await use(page.getByRole('button',{name:'导入并替换当前进度',exact:true}));
    await page.locator('#save-import').waitFor({state:'hidden'});
    await use('[data-hub-entry=dock-combat]');
    await use('[data-form="'+recipe.form+'"]');
    await use('[data-stance="'+recipe.stance+'"]');
    const check=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
    assert.deepEqual(check.equippedRelics,inventory.equippedRelics);
    assert(check.towerInk.auto && check.towerInk.form===recipe.form);
    const finished=page.evaluate(playthrough);
    await use('[data-guide=tower-enter]');
    const raw=await finished;
    const stats=analyse(raw);
    const final=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
    const result={traceSha256:sha(JSON.stringify(raw)+'\n'),name:profile[0],scenario,equipped:check.equippedRelics,best:final.bestTowerWave,bouts:final.towerInk.bouts,...stats};
    report.battles.push(result);
    console.log(profile[0],scenario,'horde',stats.horde,'boss',stats.floorInfo.at(-1)?.interval,'busy',stats.busy,'finish',stats.outcome,result.best);
    await writeFile(join(out,profile[0]+'-'+scenario+'.json'),JSON.stringify(raw)+'\n');
    assert.equal(result.best,5);assert.equal(result.bouts,5);
    assert.equal(stats.outcome,'boss');assert.deepEqual(stats.issues,[]);
    assert.equal(stats.floorInfo.length,5);
    for(const f of stats.floorInfo){
      if(f.floor<5){
        assert(f.crossing>=800&&f.crossing<=1200,'interlude '+f.crossing);
        if(label!=='baseline'){
          assert(f.maxBeads>0 && f.kills===20+f.floor*4 && f.carryOut>0,'horde witness missing '+JSON.stringify(f));
          assert.equal(f.picked,f.kills);assert.equal(f.waves,4);assert(f.bestStreak>1);
          const next=stats.floorInfo[f.floor];
          assert.equal(next.carryIn,f.carryOut);assert.equal(next.chargeIn,f.chargeOut);
        }
      }
      if(f.interval.n>60)assert(f.ticksPerSecond>112&&f.ticksPerSecond<127,'simulation cadence '+f.ticksPerSecond);
    }
    if(label!=='baseline'){
      assert(stats.busy?.n>0,'no busy samples');
      const painted=new Set(stats.floorInfo.flatMap(f=>f.strokes));
      for(const mark of scenario==='venom'?['毒雾','毒爆']:['分剑','链雷'])assert(painted.has(mark),'no visible '+mark);
    }
    assert.deepEqual(report.errors,[]);
  } catch(error){
    report.errors.push(String(error).slice(0,500));
    console.error('Failure',String(error),await page.evaluate(()=>document.body.innerText.slice(0,280)));throw error;
  } finally{await ctx.close();await write()}
}
try{
  browser=await chromium.launch({executablePath:process.env.CHROME||undefined,headless:true,args:['--disable-background-networking']});
  report.chrome=browser.version();
  for(const profile of profiles){
    if(process.env.SCREEN&&profile[0]!==process.env.SCREEN)continue;
    await cold(profile);
    if(process.env.COLD_ONLY!=='1')for(const scenario of runs)await climb(profile,scenario);
  }
  assert.equal(report.assets.over500,0);
  assert.deepEqual(report.errors,[]);
  report.ended=new Date().toISOString();
} finally{await browser?.close();await server.close();await write()}
