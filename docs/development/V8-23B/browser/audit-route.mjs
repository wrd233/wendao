// Inputs are genuine Playwright mouse/touch on an audit renderer or existing production controls.
// No worldStore.setState, browser storage write, fake win, timer speedup or script-click is used.
import assert from 'node:assert/strict';import {join} from 'node:path';
export async function auditRoute(io){
 const {start,late}=await import('./checkpoint.mjs');
 const {at,page,see,use,read,stateAt,step,snap,phone,key,origin,dir,writeFile,phase}=io;
 const tester=async()=>{await page.goto(origin+'/audit/');await see('#status');};
 const get=async()=>JSON.parse(await at('#observed').textContent());
 const last=async()=>JSON.parse(await at('#relay').textContent());
 const exact=async id=>(await get()).book.items.find(x=>x.id===id);
 const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
 const logs=[];
 async function select(kind,id,value){
  if(id)await at('#object').selectOption(id);
  await at('#operation').selectOption(kind);if(value)await at('#name').fill(value);
 }
 async function quote(kind,id,value){await select(kind,id,value);const prev=await raw();await use('#quote','试演 '+kind+' '+(id||''));const q=await last();assert.equal(await raw(),prev,'quote wrote storage');logs.push(q);return q;}
 async function confirm(tag){await use('#commit','确认 '+tag);const v=await last();logs.push(v);assert.equal(v.ok,true,tag+':'+v.reason);return v;}
 async function act(k,id,x){const q=await quote(k,id,x);assert.equal(q.ok,true,k+': '+JSON.stringify(q));await confirm(k);return q;}
 async function match(q,tag){
  const expected=q.after;await use('#game','去正式场景复算 '+tag);await see('.hub-fixed-dock');
  await use(at('[data-hub-entry=combat],[data-hub-entry=dock-combat]').filter({visible:true}).first(),'真的入塔');await see('[data-guide=tower-enter]');
  const enter=at('.scene-intro-enter:visible');if(await enter.waitFor({state:'visible',timeout:500}).then(()=>true,()=>false))await use(enter,'进入塔前');
  await use('[data-tower=floor]','点塔图');await use('[data-post="5"]','仍选同敌第五层');await see('.vt-gate[data-tower-floor="5"]');
  const auto=at('[data-tower=auto]');if(await auto.getAttribute('aria-pressed')!=='true')await use(auto,'选择封存的御剑甲托管');
  await use('[data-guide=tower-enter]','正式打同一场 '+tag);await see('[data-ink=canvas]',20000);
  const r=await see('[data-outcome]',120000);const played=await r.evaluate(e=>({ticks:Number(e.dataset.ticks),hp:Number(e.dataset.remainingHp),enemyHp:Number(e.dataset.remainingEnemyHp),won:e.dataset.outcome==='win'}));
  const asked={ticks:expected.ticks,hp:expected.hp,enemyHp:expected.enemyHp,won:expected.won};
  step('frozen-vs-actual-'+tag,{asked,played});await stateAt(tag+'-actual');await snap(tag+'-same-enemy-settled');assert.deepEqual(played,asked,'actual tower startup/save path differs from the sealed trial: '+tag);
  await tester();
 }
 async function importCheckpoint(s,label){await page.goto(origin);await see('.hub-fixed-dock');
  const modal=at('[data-avg=skip]:visible');if(await modal.count())await use(modal,'略过无关开卷');
  await use('[aria-label="存档与设置"]','进入原游戏存档页');await use('[data-save-tab=local]','本地玉匣');await at('#save-import').fill(s);await use(io.btn('导入并替换当前进度'),'经原有校验导入 '+label);await at('dialog[data-sheet="shell:save"]').waitFor({state:'detached'});
  await page.waitForFunction(([k,idx])=>JSON.parse(localStorage.getItem(k)).realmIndex===idx,[key,JSON.parse(s).realmIndex]);};
 try{
 const initial=start();await writeFile(join(dir,'input-early.v21.json'),initial);await importCheckpoint(initial,'炼气圆满合成档');
 await tester();const main=(await get()).book.items.find(x=>x.species==='relic_wooden_sword'&&x.holder==='self').id;
 assert.equal((await exact(main)).scars.length,0);await act('rename',main,'照水青竹');await stateAt('01-old-named');
 if(phase==='r2'){
  const idBefore=await raw();await act('enhance',main);const once=await raw();assert.notEqual(once,idBefore);
  const dup=await confirm('同一锤票重发');assert(dup.duplicate);assert.equal(await raw(),once);
  await quote('enhance',main);await page.evaluate(k=>{const old=Storage.prototype.setItem;Storage.prototype.setItem=function(key,v){if(key===k)throw new DOMException('isolated intentional quota test','QuotaExceededError');return old.call(this,key,v);};},key);
  await use('#commit','故意写盘失败：不许扣钱');const fault=await last();assert.equal(fault.ok,false);assert.equal(await raw(),once);logs.push(fault);await snap('01b-failed-write-no-charge');
  await stateAt('01b-unchanged-after-quota');await page.reload();await see('#status');const restored=await exact(main);assert.equal(restored.enhance,1);step('targeted-save-fault',{failure:fault.reason,replayedFirstTicket:dup.duplicate,restored:restored.id,originalPrimaryBytesUnchanged:true});
 }
 const no=await quote('bind',main);assert.equal(no.ok,false);assert.equal(no.reason,'realm-or-unproven-use');
 await act('plain');const plain=(await get()).book.items.find(x=>x.source.startsWith('smith:plain:')).id;assert.notEqual(main,plain);assert.equal((await exact(plain)).scars.length,0);
 await snap('01-two-ordinary-independent');const names=await get();step('genuine-smith-plain',{old:main,new:plain,book:names.book.items});
 await use('#game','回正式游戏，渡劫前原物仍在身');await see('[data-guide=breakthrough]:visible');
 await use('[data-guide=breakthrough]:visible','开真实筑基劫');await see('.tribulation-scene[data-window]',10000);
 await stateAt('02-true-rite-start');await snap('02-actual-rite-start');
 const action=at('dialog[open]').getByRole('button',{name:/神识护持/});let mid=false,guards=0;
 for(let i=0;i<800;i++){
  const live=await read();if(live.realmIndex===2)break;
  if(!mid&&live.tribulation?.strike>=1){
   const prior=await stateAt('03-mid-strike-before');await page.reload({waitUntil:'domcontentloaded'});await see('.tribulation-scene[data-window]',8000);
   const after=await stateAt('03-mid-strike-after');assert(after.tribulation&&after.tribulation.targetRealmIndex===prior.tribulation.targetRealmIndex);assert(after.tribulation.strike>=prior.tribulation.strike);
   assert(prior.tribulation.companion23&&after.tribulation.companion23);assert.deepEqual(after.tribulation.companion23,prior.tribulation.companion23);
   await snap('03-real-mid-strike-reload');mid=true;
  }
  if(await action.isVisible()&&await action.isEnabled()){
   const hit=await action.evaluate(b=>{if(b.disabled)return;const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;if(!b.contains(document.elementFromPoint(x,y)))return;return {x,y,mark:globalThis.__e23.length};}).catch(()=>null);
   if(hit){if(phone)await page.touchscreen.tap(hit.x,hit.y);else await page.mouse.click(hit.x,hit.y);const p=await page.evaluate(m=>({g:__e23.slice(m),guard:document.querySelector('.tribulation-scene[data-window]')?.dataset.guard}),hit.mark);
    if(p.guard==='spirit'&&p.g.some(([t,kind,tr])=>t==='pointerdown'&&tr&&kind===(phone?'touch':'mouse'))){guards++;io.info.actions.push({label:'真实护持一道',events:p.g});}}
  }await page.waitForTimeout(65);
 }
 const finished=await stateAt('04-rite-success');assert.equal(finished.realmIndex,2);assert(mid);await snap('04-real-rite-success');
 await tester();const old=await exact(main),other=await exact(plain);assert.equal(old.scars.length,1);assert.equal(old.scars[0].choice,'open');assert.equal(other.scars.length,0);assert(old.used>0);step('only-present-original',{id:main,scar:old.scars[0],unworn:plain,guards});
 await act('bind',main);const oldStars=(await exact(main)).stars;
 let twin;for(let i=0;i<12&&!twin;i++){const q=await act('directed');assert.equal(q.preview.wallet.stones,-80);twin=(await get()).book.items.find(o=>o.innate==='twin')?.id;}
 assert(twin&&twin!==plain&&twin!==main);
 await act('rename',twin,'双节新篁');await act('star',twin);
 assert.equal((await exact(main)).stars,oldStars);assert.equal((await exact(twin)).stars,2);
 const counts=(await get()).book.items.filter(o=>o.species==='relic_wooden_sword'&&o.holder==='self');assert.equal(counts.length,3);await snap('05-three-originals-witness');await stateAt('05-real-handed-swords');
 const p=await quote('equip',twin);assert(p.ok);const beforeTrial=await raw();await use('#trial','封存两柄同型原物，第五层同一敌');const tst=await last();assert(tst.ok,JSON.stringify(tst));
 assert.equal(await raw(),beforeTrial);await writeFile(join(dir,'06-frozen-trial.json'),await at('#tape').textContent());await snap('06-two-originals-trial');await use('#cancel','取消试战后的换装');assert.equal((await get()).book.slots.weapon,main);
 await act('equip',twin);assert.equal((await get()).book.contract,main);assert.equal((await get()).book.slots.weapon,twin);
 await use('#verify-trial','确认后核对试战输入');assert.equal((await last()).ok,true);await stateAt('07-twin-worn-older-bound');if(phase==='r2')await match(tst,'07b-pointed-twin');await act('equip',main);assert.equal((await get()).book.slots.weapon,main);
 await act('defer',main);const paused=await stateAt('08-rite-deferred');assert.equal(paused.relicLifetime.items.find(x=>x.id===main).scars[0].choice,'later');
 await page.reload();await see('#status');assert.equal((await exact(main)).scars[0].choice,'later');
 await act('take',main);assert.equal((await exact(main)).scars[0].choice,'taken');const price=await quote('forge',main);assert(price.ok);assert.deepEqual(price.preview.wallet.herbs,[['green_spirit_grass',-1]]);let t2;
 if(phase==='r2'){const again=await raw();await use('#trial','封存原剑落锤前后同敌输入');t2=await last();assert(t2.ok);assert.equal(await raw(),again);await writeFile(join(dir,'08b-frozen-forge-trial.json'),await at('#tape').textContent());}
 await confirm('真正落锤，扣一份青草');
 const sealed=await stateAt('09-confirmed-thunder');const same=await quote('forge-sealed',main);assert.equal(same.ok,false);assert.equal(same.reason,'unchanged');assert.deepEqual((await stateAt('09-no-second-charge')).herbs,sealed.herbs);
 await snap('09-paid-once-noop-uncharged');if(phase==='r2')await match(t2,'09b-true-thunder');
 await act('carry',main);assert.equal((await get()).book.carry.relic_wooden_sword,main);const early=await raw(),lateInput=late(early);await writeFile(join(dir,'10-authorized-later-rank.v21.json'),lateInput);await stateAt('10-actual-packed-before-skip');await importCheckpoint(lateInput,'只变远期境阶、保留整份真实原物账');
 await tester();assert.equal((await get()).book.contract,main);assert.equal((await exact(main)).scars[0].choice,'taken');await snap('10-prepared-eligibility-identical-objects');
 await use('#game','回正式山门，登渡口');await see('.hub-fixed-dock');await use('[data-hub-entry=gates]','打开山门');await use(at('.hub-mountain-stamp').filter({hasText:/轮回|渡口/}),'去轮回渡口');
 const intro=at('.scene-intro-enter:visible');if(await intro.waitFor({state:'visible',timeout:800}).then(()=>true,()=>false))await use(intro,'进入渡口');
 await use('[data-ferry-sail]','回望本世');await use('[data-ferry-next]','查看正式托付');await snap('11-native-carry-and-departure');await use('[data-ferry-farewell]','诀别与核对');
 const skip=at('[data-avg=skip]:visible');if(await skip.waitFor({state:'visible',timeout:1800}).then(()=>true,()=>false))await use(skip,'略过诀别演出，不略过交易确认');
 await use('[data-story=rebirth]','正式确认兵解，检查原物去向');await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).reincarnationCount>0,key);
 await tester();const final=await get();assert.equal(final.life,1);const held=await exact(main);assert(held.carryWitness||held.phase==='body');assert.equal(held.scars[0].choice,'taken');assert.equal((await exact(twin)).phase,'absent');assert.notEqual((await exact(twin)).holder,'self');
 await stateAt('12-life-two-witness');await snap('12-carry-not-a-duplicate');step('actual-reincarnation',{candidate:main,kept:held,notChosen:await exact(twin),sourceOfEligibility:'separate synthetic realm/later unlocks only; actual UI confirmed'});io.info.auditComplete=true;
 }finally{await writeFile(join(dir,'transactions.json'),JSON.stringify(logs,null,2));}
}
