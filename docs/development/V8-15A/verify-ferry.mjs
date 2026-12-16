import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {join,resolve,basename} from 'node:path';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {setTimeout as wait} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';
import {key,now,seeds} from './ferry-fixtures.mjs';

const pwd=process.cwd();
const {preview}=await import(pathToFileURL(join(pwd,'node_modules/vite/dist/node/index.js')));
const {chromium}=createRequire(import.meta.url)(process.env.PW_PATH||'playwright');
const phase=process.argv[2]||'final';
const dist=resolve(process.argv[3]||'dist');
assert(process.argv[4], 'Provide a new evidence directory outside the repository.');
const output=resolve(process.argv[4]);
assert(output!==pwd&&!output.startsWith(pwd+'/'),'Evidence must stay outside the worktree.');
await mkdir(output);
const hash=data=>createHash('sha256').update(data).digest('hex');
const fixtures=await seeds(pwd);
const primary='[data-hub-entry=gates]';
const report={phase, node:process.version, seeds:Object.fromEntries(Object.values(fixtures).map(f=>[f.name,hash(f.raw)])),profiles:[],errors:[],warnings:[]};
const server=await preview({configFile:false,publicDir:false,build:{outDir:dist},preview:{host:'127.0.0.1',port:0,strictPort:true,open:false}});
const origin='http://127.0.0.1:'+server.httpServer.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined, headless:true});
report.chromium=browser.version();
const bytes=async paths=>{
  const assets={};
  for(const path of new Set(paths)){
    const data=await readFile(join(dist,path==='/'?'index.html':path));
    assets[basename(path)||'index.html']=[data.length,gzipSync(data).length];
  }
  const total=i=>Object.values(assets).reduce((n,a)=>n+a[i],0);
  return {assets,raw:total(0),gzip:total(1)};
};
const html=await readFile(join(dist,'index.html'),'utf8');
report.initial=await bytes(['/',...[...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g)].map(m=>m[1])]);
console.log(phase,'HTML + static JS/CSS',report.initial.raw,'B',report.chromium);

async function play(phone, name, policy={}) {
  const touch=phone?'phone':'desktop';
  const prefix=touch+'-'+name+(policy.suffix?'-'+policy.suffix:'');
  const seed=fixtures[name];
  const info={prefix,actions:[],screens:[],checks:[],writes:[]};
  report.profiles.push(info);
  const viewport=phone?{width:390,height:844}:{width:1280,height:800};
  const c=await browser.newContext({viewport,isMobile:phone,hasTouch:phone,deviceScaleFactor:phone?2:1,
    locale:'zh-CN',timezoneId:'Asia/Shanghai',reducedMotion:policy.reduce?'reduce':'no-preference',
    storageState:{cookies:[],origins:[{origin,localStorage:[{name:key,value:seed.raw}]}]}});
  await c.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  const p=await c.newPage();
  p.setDefaultTimeout(5000);
  await p.clock.setFixedTime(now);
  // Match only the entropy drawn synchronously by the final, trusted click.
  // This makes the game's random leyline, destiny and log IDs comparable;
  // no game function, timer or page state is overwritten.
  if (policy.pair) await p.addInitScript(()=>{
    document.addEventListener('click',event=>{
      if(!event.isTrusted||!event.target.closest('[data-story=rebirth]'))return;
      const random=Math.random;
      let n=0x815a17;
      Math.random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
      setTimeout(()=>{Math.random=random},0);
    },true);
  });
  const cdp=await c.newCDPSession(p);
  await cdp.send('DOMStorage.enable');
  const rawUpdates=[];
  for(const event of ['domStorageItemAdded','domStorageItemUpdated','domStorageItemRemoved']){
    cdp.on('DOMStorage.'+event,e=>{
      if(e.key===key)rawUpdates.push(e.newValue);
      info.writes.push([e.key,hash(e.newValue||'').slice(0,10)]);
    });
  }
  p.on('pageerror',e=>report.errors.push([prefix,e.message]));
  p.on('console',m=>{
    if(['warning','error'].includes(m.type()))(m.type()==='warning'?report.warnings:report.errors).push([prefix,m.text()]);
  });
  const paths=[];
  p.on('response',r=>{
    if(r.status()>=400)report.errors.push([prefix,r.status(),r.url()]);
    if(r.url().startsWith(origin+'/'))paths.push(new URL(r.url()).pathname);
  });
  const el=s=>typeof s==='string'?p.locator(s):s;
  const by=(name,scope=p)=>scope.getByRole('button',{name,exact:typeof name==='string'});
  const visible=async s=>el(s).waitFor({state:'visible'});
  const gone=async s=>el(s).waitFor({state:'hidden'});
  const text=async()=>await p.locator('body').innerText();
  const raw=()=>p.evaluate(k=>localStorage.getItem(k),key);
  const main=async()=>JSON.parse(await raw());
  const check=(ok,label,detail)=>{
    info.checks.push([label,!!ok,detail]);assert(ok,prefix+': '+label+' '+JSON.stringify(detail??''));
  };
  const bounds=btn=>btn.evaluate(b=>{
    const r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
    const top=document.elementFromPoint(x,y);
    return {name:(b.getAttribute('aria-label')||b.innerText||b.title||b.id||'').trim().replace(/\s+/g,' ').slice(0,32),
      x:Math.round(x),y:Math.round(y),w:+r.width.toFixed(1),h:+r.height.toFixed(1),hit:b.contains(top),focus:b===document.activeElement};
  });
  const use=async(s,tag='')=>{
    const btn=el(s);
    await visible(btn);
    await btn.scrollIntoViewIfNeeded();
    let b=await bounds(btn);
    if(!b.hit) {
      await btn.evaluate(t=>t.scrollIntoView({block:'center',inline:'center',behavior:'instant'}));
      await wait(180);
      b=await bounds(btn);
    }
    info.actions.push([tag||b.name,b.w,b.h,b.hit,b.focus]);
    assert(b.hit,prefix+' unreachable '+JSON.stringify(b));
    // The existing settings opener in the mountain HUD measures only 36×36.
    if(phase!=='before'&&b.name!=='存档与设置')assert(b.w>=44&&b.h>=44,prefix+' small '+JSON.stringify(b));
    if(phone)await btn.tap();else await btn.click();
  };
  const snap=async(id,settle=360)=>{
    await wait(settle);
    const geometry=await p.evaluate(()=>{
      const root=document.querySelector('dialog[open]:modal[data-avg=stage]')||Array.from(document.querySelectorAll('dialog[open]:modal')).at(-1)||document;
      const misses=[],small=[];
      let live=0;
      for(const b of root.querySelectorAll('button:not([disabled])')){
        const r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
        if(r.width<1||r.height<1||x<0||x>=innerWidth||y<0||y>=innerHeight||getComputedStyle(b).visibility!=='visible')continue;
        let clipped=false;
        for(let a=b.parentElement;a;a=a.parentElement){
          const box=a.getBoundingClientRect(),style=getComputedStyle(a);
          if((style.overflowY!=='visible'&&(y<box.top||y>=box.bottom))||(style.overflowX!=='visible'&&(x<box.left||x>=box.right)))clipped=true;
        }
        if(clipped)continue;
        live++;
        const name=(b.getAttribute('aria-label')||b.innerText||b.title||'').trim().replace(/\s+/g,' ').slice(0,16);
        if(!b.contains(document.elementFromPoint(x,y)))misses.push(name);
        if(r.width<43.9||r.height<43.9)small.push([name,Math.round(r.width),Math.round(r.height)]);
      }
      const active = document.activeElement;
      return {w:innerWidth,h:innerHeight,dx:document.documentElement.scrollWidth-innerWidth,dy:document.documentElement.scrollHeight-innerHeight,
        focus:(active?.getAttribute('aria-label')||active?.innerText||'').trim().slice(0,20),live,small,misses};
    });
    const file=touch+'-'+id+'.jpg';
    const data=await p.screenshot({path:join(output,file),quality:88,type:'jpeg',scale:'css',timeout:3000});
    info.screens.push({file,...geometry,sha256:hash(data)});
    if(phase!=='before'&&!id.startsWith('error-')){
      assert(!geometry.dx&&!geometry.dy&&!geometry.misses.length&&!geometry.small.length,
        prefix+' geometry '+file+' '+JSON.stringify(geometry));
    }
    console.log(file,geometry.live,'visible;',geometry.misses.length,'misses;',geometry.small.length,'small;',geometry.dx,geometry.dy,'overflow');
  };
  const cold=async()=>{
    await cdp.send('Page.enable');
    await cdp.send('Page.navigate',{url:origin+'/'});
    let ready=false;
    for(let i=0;i<120;i++){
      await wait(80);
      ready=(await cdp.send('Runtime.evaluate',{expression:"!!document.querySelector('[data-hub-entry=gates]')",returnByValue:true,userGesture:false})).result.value;
      if(ready)break;
    }
    check(ready,'进入仙山');
    await wait(500);
    info.cold=await bytes(paths);
    await wait(2200);
    info.idle=await bytes(paths);
    for(const [id,result] of [['首帧',info.cold],['预热',info.idle]]) {
      check(!Object.keys(result.assets).some(n=>/(PrestigePanel|ferry|ascension|SkyRite|SkyStage|StoryFarewell|DestinyStage)/i.test(n)),id+'无渡口资源');
    }
    if(phase!=='before'){
      check(report.initial.raw<=1100536&&info.cold.raw<=1537637,'冷启动未超过固定基线', [report.initial.raw,info.cold.raw]);
      check(info.idle.raw<=2616950,'进入仙山后空闲预取未超基线',info.idle.raw);
    }
    console.log(prefix,'cold',info.cold.raw,'idle',info.idle.raw);
  };
  const hub=()=>visible(primary);
  const enter=async()=>{
    await hub();
    await use(primary);
    await use(p.locator('.hub-mountain-stamp').filter({hasText:/轮回|渡口/}));
  };
  const show=async(label)=>console.log(label,(await text()).replace(/\s+/g,' ').slice(-650));
  async function exercise(route){
    try {
      await route();
    }catch(err){
      console.log('FAIL',prefix,err.message.slice(0,500));
      report.errors.push([prefix,err.message.slice(0,550)]);
      await show('CURRENT').catch(()=>{});
      await snap('error-'+name+(policy.suffix||''),0).catch(()=>{});
    }finally{
      await c.close();
      await writeFile(join(output,'report.json'),JSON.stringify(report,null,2));
    }
  }
  return {use,by,p,el,visible,gone,snap,show,info,check,main,raw,rawUpdates,cold,hub,enter,exercise,seed,cdp,text};
}

async function before(phone,name){
  const h=await play(phone,name,{pair:name==='first'});
  const {p,enter,use,by,snap,show,exercise,visible,cold}=h;
  await exercise(async()=>{
    if(name==='first')await cold();else await p.goto(origin);
    await enter();
    if(name==='sky'){
      await visible(by('叩仙门'));
      await snap('sky');
      await use(by('叩仙门'));
      await use('[data-guide=ascend-start]');
      await snap('trial',1250);
    }else{
      await visible('[data-guide=prestige-rebirth]');
      await snap(name);
      if(name==='first'){
        await use('[data-guide=prestige-rebirth]');
        await visible('[data-story=next]');
        await snap('farewell');
        await use('[data-story=next]');
        await use('[data-story=rebirth]');
        await visible('[data-guide=destiny-choice]');
        await visible('[data-avg=stage]');
        await snap('parting',970);
        await use('[data-avg=close]');
        await h.gone('[data-avg=stage]');
        await snap('destiny',460);
      }
    }
  });
}


async function coach(h,phone) {
  const {p,el,use,visible,gone,raw,info,check,snap}=h;
  const first=await raw(),start=info.writes.length;
  const prompt='[data-ferry-coach]';
  await use(prompt);
  const outcome='[data-ferry-result]';
  let initial;
  for(let step=1;step<=4;step++){
    const stage='dialog[data-ferry-step="'+step+'"]';
    await visible(stage);
    const geom=await el(stage).evaluate(d=>{
      const t=d.querySelector('[data-ferry-target]'),b=t.getBoundingClientRect(),c=d.querySelector('[data-ferry-tip]').getBoundingClientRect();
      const halo=getComputedStyle(t,'::before');
      return {size:[Math.round(b.width),Math.round(b.height)],halo:halo.content,edge:halo.borderTopWidth,
        shade:getComputedStyle(d,'::backdrop').backgroundColor,inView:b.top>0&&b.bottom<=innerHeight&&b.left>=0&&b.right<=innerWidth,
        gap:Math.round(c.top-b.bottom),focus:document.activeElement?.tagName,modal:d.matches(':modal')};
    });
    check(geom.inView&&geom.gap>=0&&geom.halo!=='none'&&geom.shade!=='rgba(0, 0, 0, 0)'&&geom.modal,'问津第'+step+'步亮框/遮罩/不压字',geom);
    const before=await el(outcome).innerText();
    if(step===1)initial=before;
    await use('[data-ferry-try]');
    const after=await el(outcome).innerText();
    check(after!==before,'问津试选 '+step,[before,after]);
    if(step===3){
      await use('[data-ferry-prev]');
      await visible('[data-ferry-step="2"]');
      await use('[data-ferry-next]');
      await visible(stage);
      check((await el(outcome).innerText())===after,'上一步后保留演练');
    }
    await snap('guide-'+step,190);
    await use('[data-ferry-next]');
  }
  await gone('[data-ferry-step]');
  const focus=()=>el(prompt).evaluate(t=>t===document.activeElement);
  check(await focus(),'问津结束焦点归位');
  await use(prompt);
  await visible('[data-ferry-step="1"]');
  check(await el(outcome).innerText()===initial,'重温从第一步重新试');
  if(phone)await use('[data-ferry-exit]');else await p.keyboard.press('Escape');
  await gone('[data-ferry-step]');
  check(await focus(),'主动退出焦点归位');
  check(first===await raw()&&info.writes.length===start,'问津前后逐字节不变、无储存事件',{before:hash(first),after:hash(await raw()),writes:info.writes.slice(start)});
}

async function sign(h,phone,skip,extended){
  const {use,el,visible,gone,check,snap,info,p,main}=h;
  const stage='[data-avg=stage][data-volume=ferry-farewell]',advance='[data-avg=advance]',done='[data-story=rebirth]';
  const epoch=(await main()).reincarnationCount;
  await use('[data-ferry-farewell]');
  await visible(stage);
  const shortcut=el('[data-avg=skip]');
  check((await shortcut.innerText()).includes('跳过告别'),'跳过入口显式');
  if(skip){
    await use(shortcut);
  }else{
    const lines=[];
    for(let i=0;i<8;i++){
      if(await el(done).isVisible())break;
      await visible(stage+'[data-beat="'+i+'"]');
      const line=await el('.ink-avg-speech').textContent();
      lines.push(line);
      // Read the entire line and then continue, never dispatch a state event.
      if(await el(stage).getAttribute('data-ready')!=='true')await use(advance);
      await visible(stage+'[data-ready=true]');
      if(extended&&i===2){
        await snap('farewell',520);
        await use('[data-avg=history]');
        await visible('[data-avg=backlog]');
        await use('[data-avg=back]');
        check((await el('.ink-avg-speech').textContent())===line,'回看归还原句');
      }
      if(extended&&i===6)await snap('sleeve',480);
      await use(advance);
      await p.waitForFunction(i=>{
        const d=document.querySelector('[data-avg=stage]');
        return d?.dataset.beat!==String(i)||!!document.querySelector('[data-story=rebirth]');
      },i);
    }
    info.lines=lines;
    if((await main()).lives.plan.gift)check(lines.some(t=>t.includes('清玄'))&&lines.some(t=>t.includes('折云霜锋')),'赠出的真剑与亲传入戏');
    check(lines.length>=6&&lines.length<=8&&new Set(lines).size===lines.length,'逐拍读完，六至八句',lines.length);
  }
  await visible(done);
  await visible('[data-ferry-reconsider]');
  await p.waitForFunction(()=>document.activeElement?.matches('[data-ferry-reconsider]'));
  check((await main()).reincarnationCount===epoch,'未确认不兵解，首焦点为重看托付');
  if(extended)await snap('confirm');
}

async function pack(h,extended) {
  const {use,el,visible,check,snap,main,seed}=h;
  await use('[data-ferry-sail]');
  const review='[data-ferry-review]';
  await visible(review);
  const story=await el(review).innerText();
  const count=await el('[data-ferry-mark]').count();
  check(count>=3&&count<=5,'卷内三至五道实绩',count);
  check(/元婴|化神/.test(story)&&/45|四十五/.test(story),'回望取自境界与塔层',story.slice(0,205));
  if(extended)await snap('review',1350);
  await use('[data-ferry-next]');
  const desk='[data-ferry-destinations]';
  await visible(desk);
  const details=await el(desk).innerText();
  check(['随身带走','留于世间','归于天地'].every(t=>details.includes(t)),'三去向同屏可读',details.slice(0,320));
  await use('[data-ferry-bag]');
  for(const [slot,id] of Object.entries({relic:'relic_thunder_box',core:'sword_core',fire:'moon',curio:'merchant_weights'})){
    await use('[data-ferry-slot='+slot+']');
    const item='[data-ferry-item="'+id+'"]';
    await use(item);
    check((await el(item).getAttribute('aria-pressed'))==='true','放入 '+id);
    if(slot==='relic'&&extended)await snap('bag');
  }
  await use('[data-ferry-return]');
  await use('[data-ferry-world]');
  await use('[data-story=leave-cave]');
  if(seed.name==='elder'){
    await use('[data-story=leave-sect]');
    await use('[data-story=leave-recipe]');
  }
  await use('[data-story=leave-gift]');
  check(await el('[data-story=pick][data-key=relic_thunder_box]').count()===0,'带走的真物不能再赠');
  await use('[data-story=pick][data-key=relic_cloud_sword]');
  await use('[data-story=give]');
  await visible('[data-story=take-back]');
  if(extended)await snap('bequest');
  await use('[data-ferry-return]');
  await visible(desk);
  const projected=Number(await el(desk).getAttribute('data-fruits'));
  const balance=Number(await el(desk).getAttribute('data-balance'));
  const s=await main();
  check(s.lives.plan.gift?.item==='relic_cloud_sword'&&s.lives.plan.cave,'临行托付入卷，尚未交割');
  check(projected===seed.gain(s)&&balance===projected+s.daoFruits,'道果预报与既有引擎一致',{gain:projected,balance});
  if(extended){
    await snap('destinations',580);
    await use('[data-ferry-tree]');
    await visible('[data-ferry-return]');
    await snap('prospects');
    await use('[data-ferry-return]');
  }
  return balance;
}


const resets=new Map();
async function land(h,phone,{kind,packed=true,extended=false,mode='rich',balance,appoint=false}) {
  const {p,main,el,visible,rawUpdates,check,info,by,use,snap,gone,seed,hub,enter}=h;
  const prior=await main(),start=rawUpdates.length;
  await use('[data-story=rebirth]');
  await visible('[data-guide=destiny-choice]');
  const animation=await el('[data-guide=destiny-choice]').evaluate(node=>{
    return Array.from(node.querySelectorAll('.fate-turn'),turn=>turn.getAnimations().map(a=>{
      const t=a.effect.getTiming();
      return [t.duration,t.delay,a.effect.getKeyframes()[0].transform];
    }));
  });
  const choiceEvents=rawUpdates.slice(start).filter(x=>JSON.parse(x).pendingDestinyChoices.length===3);
  check(choiceEvents.length===1,'落印只写一次新世',choiceEvents.length);
  const bytes=choiceEvents[0], next=JSON.parse(bytes);
  check(seed.valid(bytes)&&next.schemaVersion===21,'V21 实档可读');
  check(next.reincarnationCount===prior.reincarnationCount+1&&next.realmIndex===0&&
    next.daoFruits===balance&&next.reincarnationChronicle.at(-1)?.peakTowerWave===45,'换世次数/重修/道果/塔层一致',
  {life:next.reincarnationCount+1,realm:next.realmIndex,fruits:next.daoFruits,tower:next.reincarnationChronicle.at(-1)?.peakTowerWave});
  const last=next.lives.history.at(-1);
  if(packed){
    check(next.ownedRelics.includes('relic_thunder_box')&&next.phantomRelicIds.includes('relic_thunder_box')
      &&next.ownedStarCores.includes('sword_core')&&next.spiritFires.includes('moon')
      &&next.ownedCurios.includes('merchant_weights'),'行囊四类带入新世');
    check(last.students[0]?.gift?.id==='relic_cloud_sword'&&last.students[0].gift.onDeparture&&
      !next.ownedRelics.includes('relic_cloud_sword')&&last.estate.cave.decor.includes('tea'),
    '临行赠剑唯一、旧宅留茶席',{who:last.students[0]?.name,item:last.students[0]?.gift?.name,end:last.end,start:next.lives.start});
    check(next.lives.start-last.end===61,'相隔六十一年');
    if(seed.name==='elder')check(last.estate.sect==='青石门'&&last.estate.recipe.name==='雨初歇','宗门与亲笔方留在人间');
  }
  info.reset={hash:hash(bytes),bytes:Buffer.byteLength(bytes),kind};
  const pair=phone?'phone':'desktop';
  if(kind==='read')resets.set(pair,bytes);
  if(kind==='walk')resets.set(pair+'-elder',bytes);
  if(kind==='familiar'){
    const read=resets.get(pair+'-elder');
    check(read===bytes,'历世同一行囊同钟同熵：直渡与读完逐字一致',
      {read:read&&hash(read),direct:hash(bytes),different:read?Object.keys(next).filter(k=>JSON.stringify(next[k])!==JSON.stringify(JSON.parse(read)[k])):undefined});
  }
  if(kind==='skip'){
    const read=resets.get(pair);
    check(read===bytes,'同钟同熵：读完与跳过，新世 V21 全字节相同',
      {read:read&&hash(read),skip:hash(bytes),different:read?Object.keys(next).filter(k=>JSON.stringify(next[k])!==JSON.stringify(JSON.parse(read)[k])):undefined});
  }
  const star='[data-destiny-id]';
  await visible(el(star).first());
  const ids=await el(star).evaluateAll(nodes=>nodes.map(n=>n.dataset.destinyId));
  check(ids.length===3&&new Set(ids).size===3&&String(ids)===String(next.pendingDestinyChoices),'三签与真存档逐项相同',ids);
  check(await el('.fate-advice').count()===3&&await el('.fate-effect').count()===3,'三签各有路线和实效');
  info.flip=animation;
  if(mode==='still')check(animation.every(a=>!a.length),'极静不翻转',animation);
  else check(animation.every(a=>a.length===1)&&animation[2][0][1]>animation[1][0][1]&&animation[1][0][1]>animation[0][0][1],'三签按序揭开',animation);
  if(extended){
    await snap('destiny-turn',250);
    await snap('destiny',840);
    const rects=await el(star).evaluateAll(nodes=>nodes.map(n=>{
      const r=n.getBoundingClientRect();
      return {full:r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth,trim:[...n.querySelectorAll('strong,.fate-advice,.fate-effect')].filter(x=>x.scrollWidth>x.clientWidth+1||x.scrollHeight>x.clientHeight+1).length};
    }));
    check(rects.every(r=>r.full&&!r.trim),'三签与文案均不裁切',rects);
    await use('[data-destiny-doctrine]');
    await visible('[data-destiny-doctrine][aria-expanded=true]');
    await use('[data-destiny-doctrine]');
    await p.reload();
    await visible(el(star).first());
    check(String((await main()).pendingDestinyChoices)===String(ids),'刷新不重新抽签');
  }
  if(kind==='free'){
    await use('[data-destiny-designate]');
    const choices=by(/^择此签/,el('dialog[data-sheet="prestige:designate"]'));
    await visible(choices.first());
    const available=await choices.evaluateAll(nodes=>nodes.map(n=>n.dataset.ferryFree));
    check(available.length===3&&ids.every(id=>available.includes(id)),'已在三签的三枚，不列为收费钦定');
    await snap('free');
    await use(choices.first());
    const chosen=await main();
    check(chosen.daoFruits===balance&&ids.includes(chosen.activeDestinyId)&&chosen.pendingDestinyChoices.length===0,'钦定页原三签仍不扣果');
    return;
  }
  if(appoint){
    await wait(740);
    await use('[data-destiny-reroll]');
    const again=await main();
    check(again.daoFruits===balance-5&&again.pendingDestinyChoices.length===3,'重推只扣 5 道果');
    await use('[data-destiny-designate]');
    const designate='dialog[data-sheet="prestige:designate"]';
    await visible(designate);
    const paid=by(/^钦定/,el(designate)).first();
    const nextId=await paid.getAttribute('data-ferry-designate');
    await use(paid);
    const chosen=await main();
    check(chosen.daoFruits===balance-20&&chosen.activeDestinyId===nextId&&!again.pendingDestinyChoices.includes(nextId)&&chosen.pendingDestinyChoices.length===0,'钦定另扣 15 道果并生效');
    return;
  }
  if(!extended)return;
  await use(el(star).nth(1));
  await visible(by('择此命格'));
  await use(by('择此命格'));
  await gone(star);
  const saved=await main();
  check(saved.activeDestinyId===ids[1]&&saved.pendingDestinyChoices.length===0&&saved.daoFruits===balance,'正常择命不耗道果',saved.activeDestinyId);
  await p.reload();
  await hub();
  check((await main()).activeDestinyId===ids[1],'已定命格刷新保留');
  await enter();
  await visible('[data-ferry-tier="2"]');
  check(!await el('[data-ferry-sail]').count()&&!await el('[data-ferry-quick]').count(),'新生未至元婴，不再催促兵解');
  await snap('second');
  await use('[data-ferry-upgrades]');
  await visible(el('[data-ferry-fruit]').first());
  await snap('tree');
  await use('dialog[open] .ink-close');
  await use('[data-ferry-karma]');
  await visible('[data-sheet="prestige:karma"]');
  await snap('karma');
  await use('dialog[open] .ink-close');
}
async function power(h,mode){
  if(mode==='rich'||mode==='reduce')return;
  await h.use('[aria-label="存档与设置"]');
  await h.use('[data-save-tab=power]');
  await h.use('[data-power='+mode+']');
  await h.el('html[data-ink-power='+mode+']').waitFor({state:'attached'});
  await h.use('dialog[open] .ink-close');
}
async function river(h,phone,kind,setting){
  const {el,enter,snap,check,p,visible,main,use,seed,cold}=h;
  const first=kind==='read',elder=['elder','quick','free','walk','familiar'].includes(kind);
  const mode=setting==='reduce'?'still':setting;
  if(first)await cold();else await p.goto(origin);
  await power(h,setting);
  await enter();
  await visible('[data-ferry-tier="'+(elder?2:1)+'"]');
  await visible('[data-ferry-sail]');
  if(first){
    await snap('first',630);
    check(!await el('[data-ferry-karma],[data-ferry-upgrades],[data-ferry-quick],[data-ferry-sky],input[type=range]').count(),'元婴首见不见道果树、劫数、秘境、仙门、捷径');
    await coach(h,phone);
    await use('[data-guide=rebirth-preview]');
    await visible('[data-sheet="prestige:preview"]');
    await snap('mirror');
    await use('dialog[open] .ink-close');
  }
  if(elder){
    await visible('[data-ferry-quick]');
    await visible('[data-ferry-upgrades]');
    await visible('[data-ferry-karma]');
    if(['quick','free','familiar'].includes(kind)){
      if(kind==='quick')await snap('elder');
      const s=await main();
      await use('[data-ferry-quick]');
      await visible('[data-story=rebirth]');
      check(!await el('[data-avg=stage],[data-ferry-review]').count()&&(await main()).reincarnationCount===1,'熟路直渡省去演出，仍待确认');
      if(kind==='quick')await snap('quick');
      await land(h,phone,{kind,mode,packed:false,balance:s.daoFruits+seed.gain(s),appoint:kind==='quick'});
      return;
    }
  }
  if(kind==='walk'){
    const s=await main();
    await use('[data-ferry-sail]');
    await use('[data-ferry-next]');
    await sign(h,phone,false,false);
    await land(h,phone,{kind,mode,packed:false,balance:s.daoFruits+seed.gain(s)});
    return;
  }
  const balance=await pack(h,first);
  await sign(h,phone,kind==='skip',first);
  await land(h,phone,{kind,mode,extended:first,balance});
}


async function meet(h,phone,kind){
  const {use,visible,el,gone,enter,raw,main,info,check,p,snap}=h;
  const name={alone:'守卷人',sword:'陆青松',sect:'阿生'}[kind];
  await p.goto(origin);
  await enter();
  await use('[data-ferry-sail]');
  await use('[data-ferry-next]');
  const desk='[data-ferry-destinations]';
  await visible(desk);
  const bytes=await raw(),writes=info.writes.length;
  await use('[data-ferry-farewell]');
  await visible('[data-avg=stage][data-beat="0"]');
  const line=await el('.ink-avg-speech').textContent();
  check(line.includes(name),'来送行的是'+name,line);
  if(await el('[data-avg=stage]').getAttribute('data-ready')!=='true')await use('[data-avg=advance]');
  await visible('[data-avg=stage][data-ready=true]');
  await snap('cast-'+kind,520);
  await use('[data-avg=close]');
  await visible(desk);
  check(await raw()===bytes&&info.writes.length===writes,'退出告别不兵解，不改存档');
  await use('[data-ferry-back]');
  await visible('[data-ferry-review]');
  if(phone)await use('dialog[open] .ink-close');else await p.keyboard.press('Escape');
  await gone('[data-ferry-review]');
  await p.reload();
  await visible(primary);
  check(!(await main()).reincarnationCount,'离开后刷新仍是首世');
}


async function passSky(h,phone,setting,failed=false) {
  const {p,use,visible,el,check,info,by,main,snap,raw,seed,enter}=h;
  const full=setting==='rich'&&!failed,mode=setting==='reduce'?'still':setting;
  await p.goto(origin);
  await power(h,setting);
  await enter();
  await visible('[data-sky-enter]');
  if(full) {
    await snap('sky',740);
    await use(by('回渡口'));
    await visible('[data-ferry-tier="3"]');
    await snap('tier-3');
    await use('[data-ferry-sky]');
    await visible('[data-sky-enter]');
  }
  await use('[data-sky-enter]');
  const start='[data-guide=ascend-start]';
  if(full)await snap('gate');
  await use(start);
  const trial='[data-sky-trial]';
  await visible(trial);
  const first=await main();
  check((await el(trial).getAttribute('data-power'))===mode,'渡劫遵守动效选择',mode);
  check(first.ascensionTrial?.hp===132&&first.ascensionTrial.lawCharges===2&&first.ascensionTrial.relicCharges===1,'九雷开局气血与资源');
  check((await el('[data-sky-life]').count())===2,'实血与残影均在');
  if(failed) {
    await el('[data-sky-result=failure]').waitFor({state:'visible',timeout:19000});
    const s=await main();
    check(!s.ascensionTrial&&s.realmIndex===10&&s.ascensionCount===0&&s.qi<first.qi,'不护身未渡成，灵气回落、仍为大乘',{qi:s.qi});
    await snap('failed');
    await use('[data-sky-dismiss]');
    return;
  }
  // Values independent from the painted HUD. Strikes 1–8 persist their
  // damage; strike 9 writes the upper realm directly, not a ninth snapshot.
  const guards=['law','spirit','relic',null,'law','spirit','spirit','spirit','spirit'];
  const expected=[131,125,125,101,99,90,80,68];
  let law=2,relic=1;
  info.strikes=[];
  for(let i=0;i<9;i++){
    const num=i+1,guard=guards[i];
    const sel=trial+'[data-strike="'+num+'"]';
    await visible(sel+'[data-window=open]');
    if(num===2&&full)await snap('trial',10);
    if(guard) {
      const last=await main();
      if(!phone&&num===6){await p.keyboard.press('1');info.actions.push(['键盘 1']);}
      else await use('[data-sky-guard="'+guard+'"]');
      await visible(sel+'[data-guard="'+guard+'"]');
      const s=await main(),t=s.ascensionTrial;
      const recovered=seed.recovered(last,s);
      const cost=+(recovered-s.spirit).toFixed(5);
      if(guard==='law')law--;
      if(guard==='relic')relic--;
      check(t.strike===i&&t.guard===guard&&t.lawCharges===law&&t.relicCharges===relic&&cost===(guard==='spirit'?48:0)&&
        await el('[data-sky-guard]:enabled').count()===0,'第'+num+'道仅护一次，实耗一致',{cost,law,relic});
      if(num===1){
        await p.reload();
        await visible(sel+'[data-guard=law]');
        const resumed=await main();
        check(resumed.ascensionTrial.guard==='law'&&resumed.ascensionTrial.lawCharges===1&&
          resumed.ascensionTrial.hp===132&&resumed.ascensionTrial.strike===0,'已护未落雷时刷新，保留第 1 道法则护持、不重扣');
        if(full)await snap('resumed',15);
      }
      if(num===3&&full)await snap('shield',70);
    }
    if(i<8) {
      await visible(trial+'[data-strike="'+(num+1)+'"]');
      const t=(await main()).ascensionTrial;
      const hp=Number(await el('[aria-label="护体气血"][role=meter]').getAttribute('aria-valuenow'));
      info.strikes.push([num,guard,t.hp,t.lastHit.absorbed,t.lastHit.damage,t.insight]);
      check(t.strike===num&&t.hp===expected[i]&&hp===t.hp,'第'+num+'雷落下，气血与磁盘一致',t.hp);
      if(num===4){
        await wait(90);
        const bars=await el('[data-sky-life]').evaluateAll(nodes=>nodes.map(n=>({
          id:n.dataset.skyLife,width:+n.getBoundingClientRect().width.toFixed(2),duration:getComputedStyle(n).transitionDuration,
        })));
        info.bars=bars;
        if(full)await snap('impact',0);
        if(mode==='rich')check(bars.find(b=>b.id==='echo').width>bars.find(b=>b.id==='actual').width,'失血后残影晚于实血',bars);
        if(mode==='still')check(bars[0].width===bars[1].width,'极静血条即时对齐',bars);
      }
    }
  }
  await visible('[data-sky-result=success]');
  const end=await main();
  check(seed.valid(await raw())&&end.realmIndex===11&&end.ascensionCount===1&&end.immortalSource>0&&
    !end.ascensionTrial&&end.reincarnationChronicle.at(-1).ending==='ascension','九雷渡成，仅一次仙源',{realm:end.realmIndex,source:end.immortalSource,count:end.ascensionCount});
  if(full)await snap('ascended',790);
  await use('[data-sky-dismiss]');
  await p.reload();
  await enter();
  await visible(by('重入凡尘'));
  const reloaded=await main();
  check(reloaded.ascensionCount===1&&reloaded.immortalSource===end.immortalSource&&reloaded.realmIndex===11,'太初真仙刷新无重复飞升');
  if(full)await snap('immortal');
}
async function current(phone,route) {
  const [kind,setting='rich']=route.split(':');
  const sky=kind==='sky'||kind==='fail';
  const extra=['alone','sword','sect'].includes(kind);
  const name=extra?kind:sky?'sky':['quick','elder','familiar','walk','free'].includes(kind)?'elder':'first';
  const h=await play(phone,name,{suffix:kind+'-'+setting,pair:['read','skip','walk','familiar'].includes(kind),reduce:setting==='reduce'});
  await h.exercise(()=>extra?meet(h,phone,kind):sky?passSky(h,phone,setting,kind==='fail'):river(h,phone,kind,setting));
}


try{
  for(const phone of [false,true]){
    if(process.env.DEVICE && !!phone!==(process.env.DEVICE==='phone'))continue;
    for(const scene of (process.env.CASES||(phase==='before'?'first,elder,sky':'read,skip:eco,quick:reduce,elder:still,sky,walk:still,familiar:eco,free:still,alone,sword,sect,sky:eco,sky:still,sky:reduce,fail:still')).split(',')){
      if(phase==='before')await before(phone,scene);else await current(phone,scene);
    }
  }
}finally{
  await browser.close();
  await server.close();
  await writeFile(join(output,'report.json'),JSON.stringify(report,null,2));
}
console.log('Errors:',report.errors.length,'warnings:',report.warnings.length);
if(report.errors.length||report.warnings.length) process.exitCode=1;
