// Player path adapted from the 24C journey. No writes to the game after starting the generated new file.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {argument,makeDir,pairedInput,pw,inputs,key,serving,launchOptions,json,sum,t,snapshot,errorsFor} from './browser-common.mjs';
const {phase,dist,dir}=argument(),{origin,server}=await serving(dist),engine=await inputs();
const browser=await pw.chromium.launch(launchOptions),testSeeds=(process.env.V8_SEEDS||'17,42,73').split(',').map(Number);
function futureWait(p,ms){return p.waitForTimeout(ms)}
async function walk(phone,seed){
 const choice={17:'equip',42:'keep',73:'undo'}[seed];assert(choice);
 const device=phone?'phone':'desktop',tag=device+'-'+seed,folder=makeDir(dir,tag),view=phone?{width:390,height:844}:{width:1280,height:800};
 const fresh=pairedInput(phase,tag,engine.fresh(seed));fs.writeFileSync(path.join(folder,'input.v21.json'),fresh);
 const ctx=await browser.newContext({viewport:view,hasTouch:phone,isMobile:phone,deviceScaleFactor:phone?2:1,locale:'zh-CN',timezoneId:'Asia/Shanghai',serviceWorkers:'block',recordVideo:{dir:folder,size:{width:Math.floor(view.width/2),height:Math.floor(view.height/2)}},storageState:{cookies:[],origins:[{origin,localStorage:[{name:key,value:fresh}]}]}});
 const p=await ctx.newPage(),start=Date.now(),log={phase,tag,seed,device,choice,view,browser:browser.version(),input:sum(fresh),inputType:'unmodified native createInitialState + serializeSave, fixed seed',html:sum(fs.readFileSync(path.join(dist,'index.html'))),errors:[],console:[],shots:[],actions:[],checks:{}};
 errorsFor(p,log);await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 p.setDefaultTimeout(15000);await p.clock.install({time:t});
 await p.addInitScript(n=>{Math.random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)},seed);
 const at=(s)=>typeof s==='string'?p.locator(s).first():p.getByText(s).first();
 const click=async s=>{const a=at(s);await a.waitFor({state:'visible'});const r=await a.boundingBox();await a[phone?'tap':'click']();log.actions.push({target:String(s),atMs:Date.now()-start,method:phone?'tap':'click',bounds:r&&[r.x,r.y,r.width,r.height].map(n=>+n.toFixed(1))});};
 const shot=async(name)=>{
   await futureWait(p,phase==='round2'?260:180);await p.evaluate(()=>document.fonts.ready);
   const pic=path.join(folder,name+'.jpg'),img=await p.screenshot({path:pic,type:'jpeg',quality:75,scale:'css',timeout:24000});
   const v=await p.evaluate(k=>({title:document.title,text:document.body.innerText,raw:localStorage.getItem(k),scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight]}),key);
   assert(v.raw);assert.deepEqual(v.scroll,[view.width,view.height],tag+': '+name+' root overflow');
   const rawname=name+'.v21.json';fs.writeFileSync(path.join(folder,rawname),v.raw);
   const s=snapshot(JSON.parse(v.raw));log.shots.push({name,atMs:Date.now()-start,photo:name+'.jpg',sha256:sum(img),save:rawname,saveSha:sum(v.raw),...s,screen:v.text,scroll:v.scroll});json(path.join(folder,'record.json'),log);console.log(tag,name,s.bouts,s.choice);return s;
 };
 const stable=(a,b,field)=>assert.deepEqual(a[field],b[field],tag+' duplicate '+field);
 try{
  await p.goto(origin);await at('.hub-quest-slip').waitFor();await shot('home');
  await click('[data-guide=dantian]');await shot('breath');
  await p.waitForFunction(()=>{const s=document.querySelector('.hub-quest-slip')?.innerText||'';return s.includes('穴')&&!s.includes('吐纳')});
  await click('.hub-quest-slip');await at('[data-inner-act=unseal]:enabled').waitFor();await shot('node');await click('[data-inner-act=unseal]');await shot('unsealed');
  await click(/^归山$/);await click('.hub-quest-slip');await at('[data-guide=tower-enter]').waitFor();await shot('tower');await click('[data-guide=tower-enter]');await shot('fight');
  await at('[data-try-relic][data-pick=true]').waitFor({timeout:180000});const loot=await shot('five');
  assert.equal(loot.frontier,5);assert.equal(loot.bouts,5);assert(loot.originals.length>=3);
  assert.deepEqual([loot.herbs.green_spirit_grass,loot.herbs.corrosive_vine],[8,4],tag+' official combined fifth-floor material');
  const silk=loot.originals.find(o=>o.species==='relic_silk_sword'),cleaver=loot.originals.find(o=>o.species==='relic_iron_cleaver');assert(silk&&cleaver);assert.match(silk.source,/tower:4:frontier/);assert.match(cleaver.source,/tower:5:frontier/);
  await click('[data-try-relic][data-pick=true]');await shot('compare');await click(/^同敌试战$/);await at('.trial-battle .duel').waitFor();await shot('no-award-preview');
  if(choice==='keep'){await click('.trial-battle button[aria-label^=查看]');await shot('identity');await click('.trial-battle dialog[open] button');}
  await click('[data-trial='+(choice==='keep'?'keep':'equip')+']');const decision=await shot('decision');
  assert.equal(decision.choice,choice==='keep'?loot.choice:silk.id);stable(loot,decision,'herbs');
  if(choice==='undo'){await click('[data-trial=undo]');const undo=await shot('undo');assert.equal(undo.choice,loot.choice);}
  await click('[data-trial=retry]');await at('[data-tower=rematch]').waitFor({timeout:120000});const replay=await shot('replay');assert.equal(replay.bouts,6);assert.equal(replay.choice,choice==='equip'?silk.id:loot.choice);
  assert.equal(await p.locator('[data-try-relic]').count(),0);
  await click('[data-tower=rematch]');await at('.vt-gate[data-tower-floor="5"] [data-guide=tower-enter]').waitFor();
  const options=at('.vt-gate[data-tower-floor="5"] [data-tower=options]');await options.waitFor();
  if(await options.getAttribute('aria-expanded')==='false')await click('[data-tower=options]');
  await at('[data-tower=auto]').waitFor();
  if(await at('[data-tower=auto]').getAttribute('aria-pressed')==='true')await click('[data-tower=auto]');
  await shot('manual-preparation');await click('[data-guide=tower-enter]');await at('[data-tower=retry]').waitFor({timeout:90000});const defeat=await shot('manual-loss');
  await click('[data-tower=retry]');await at('[data-tower=retry]').waitFor({timeout:90000});const second=await shot('manual-retry');assert.equal(defeat.bouts,7);assert.equal(second.bouts,8);
  for(const step of [decision,replay,defeat,second])for(const field of ['stones','herbs','originals','paid','head','queue'])stable(loot,step,field);
  await click(/^归山$/);await shot('home-again');await p.reload();await at('.hub-quest-slip').waitFor();const reopened=await shot('refresh');assert.equal(reopened.choice,replay.choice);stable(loot,reopened,'originals');stable(loot,reopened,'herbs');
  assert.deepEqual(log.errors,[]);assert.deepEqual(log.console.filter(r=>r.type==='error'),[]);
  log.checks={frontier:loot.frontier,classicRewardBeacon:loot.paid,first:{grass:loot.herbs.green_spirit_grass,vine:loot.herbs.corrosive_vine},observedChoices:[loot.choice,decision.choice,replay.choice,reopened.choice],manualLosses:[defeat.bouts,second.bouts],held:loot.originals,repeatPaid:false};log.ok=true;
 }catch(e){log.failure={message:e.message,stack:e.stack};await shot('failure').catch(()=>{});throw e}
 finally{json(path.join(folder,'record.json'),log);await ctx.close();const video=p.video();await video.saveAs(path.join(folder,'journey.webm'));await video.delete()}
}
try{for(const seed of testSeeds){const runs=(process.env.V8_DEVICES||'desktop,phone').split(',');assert(runs.length&&runs.every(d=>d==='phone'||d==='desktop'));const both=await Promise.allSettled(runs.map(d=>walk(d==='phone',seed)));if(both.some(x=>x.status==='rejected'))throw Error(both.filter(x=>x.status==='rejected').map(x=>x.reason.stack).join('\n'))}}
finally{await browser.close();await server.close()}
