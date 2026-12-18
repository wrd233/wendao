import assert from 'node:assert/strict';
const wood='relic_wooden_sword',blade='relic_iron_cleaver';
const wearing=s=>s.equippedBySlot.weapon;
const keys=s=>[s.ownedRelics,s.relicStars,s.relicInscriptions,s.natalWeaponId];
const firstEntry=(at,selector)=>at(selector).filter({visible:true}).first();
async function dismiss(io){
 const {at,use}=io;const e=at('.scene-intro-enter:visible');if(await e.waitFor({state:'visible',timeout:650}).then(()=>true,()=>false))await use(e,'关闭初访卷，进入场景');}
async function enterTower(io){const {use,at,see}=io;await use(firstEntry(at,'[data-hub-entry=combat],[data-hub-entry=dock-combat]'),'由仙山进入锁妖塔');await see('[data-guide=tower-enter]');await dismiss(io);}
async function hall(io){const {use,at,see}=io;await use(firstEntry(at,'[data-hub-entry=gear],[data-hub-entry=dock-gear]'),'由仙山进入主兵堂');await see('.weapon-hall');await dismiss(io);}
async function settle(io,name){
 const {at,snap,see,use,step,stateAt}=io;
 await use('[data-guide=tower-enter]:visible','入场：'+name);
 await see('[data-ink=canvas]',15000);await snap(name+'-combat');const r=await see('[data-outcome]',100000);
 const battle=await r.evaluate(e=>({floor:Number(e.closest('[data-tower-floor]')?.dataset.towerFloor??0),ticks:Number(e.dataset.ticks),outcome:e.dataset.outcome,hp:Number(e.dataset.remainingHp),foe:Number(e.dataset.remainingEnemyHp)}));
 assert(battle.ticks>0);step(name,battle);await r.evaluate(e=>Promise.all(e.getAnimations({subtree:true}).filter(a=>a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{}))));await io.page.waitForTimeout(420);await snap(name+'-result');return {game:await stateAt(name+'-after'),battle};
}
async function selected(io,id){await io.use('[data-weapon="'+id+'"]','试装 '+id);assert.equal(await io.at('[data-weapon="'+id+'"]').getAttribute('aria-pressed'),'true');}
async function confirmWear(io,id){await io.use(io.btn('换上主兵'),'确认佩戴 '+id);await io.page.waitForFunction(([k,w])=>JSON.parse(localStorage.getItem(k)).equippedBySlot.weapon===w,[io.key,id]);}
export async function freshRoute(io){
 const {page,at,see,use,snap,stateAt,step,key}=io;
 const first=await stateAt('00-natural-no-import');assert.equal(first.realmIndex,0);assert.deepEqual(first.ownedRelics,[wood]);assert.equal(first.bestTowerWave,0);
 if(await at('[data-avg=skip]:visible').count())await use('[data-avg=skip]:visible','略过序幕');
 await snap('01-no-import-immortal-mountain');await use('[data-guide=dantian]:visible','主动吐纳');await enterTower(io);await snap('02-first-tower');
 const auto=at('[data-tower=auto]');if(await auto.getAttribute('aria-pressed')!=='true')await use(auto,'进入首战前主动选托管');await use('[data-guide=tower-enter]','启动自然首战');await see('[data-ink=canvas]',10000);await snap('03-first-ink-fight');
 await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).bestTowerWave>=1||Boolean(document.querySelector('[data-outcome]')),key,{timeout:120000});
 const after=await stateAt('04-natural-first-credit');assert(after.bestTowerWave>first.bestTowerWave||await at('[data-outcome=loss]').isVisible());await snap('04-first-score');step('actual-empty-save-segment',{old:first.bestTowerWave,new:after.bestTowerWave,initialStones:first.spiritStones,afterStones:after.spiritStones,noInjectedSave:true,preselectedSystemAuto:true});
}
export async function productionRoute(io){
 const {page,at,use,btn,see,stateAt,step,raw,snap,reload,key}=io;
 if(await at('[data-avg=skip]:visible').count())await use('[data-avg=skip]:visible','略过序幕');
 await use('[aria-label="存档与设置"]','打开正式存档设置');await use('[data-save-tab=local]','本地导入');
 await at('#save-import').fill(raw);await use(btn('导入并替换当前进度'),'确认导入公开合成 F4 档');await at('dialog[data-sheet="shell:save"]').waitFor({state:'detached'});
 await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).bestTowerWave===4,key);const old=await stateAt('00-frontier-no-blade');assert.equal(wearing(old),wood);assert(!old.ownedRelics.includes(blade));
 await enterTower(io);assert.equal(await at('.vt-gate').getAttribute('data-tower-floor'),'5');
 const auto=at('[data-tower=auto]');if(await auto.getAttribute('aria-pressed')!=='true')await use(auto,'第五层主动选择托管');
 await snap('01-fifth-before-award');const a=await settle(io,'02-earned-at-fifth');assert.equal(a.battle.outcome,'win');assert.equal(a.game.bestTowerWave,5);
 assert.deepEqual(a.game.ownedRelics.filter(x=>!old.ownedRelics.includes(x)),[blade,'relic_silk_sword']);assert.equal(a.game.relicStars[blade],1);assert.equal(wearing(a.game),wood);
 await reload();await hall(io);await selected(io,blade);await snap('03-preview-not-ownership-or-wear');const trial=await stateAt('03-only-preview');assert.equal(wearing(trial),wood);
 await use('[data-gear=return]','撤回，不穿');const canceled=await stateAt('04-after-cancel');assert.deepEqual(keys(canceled),keys(trial));assert.equal(wearing(canceled),wood);
 await selected(io,blade);if(io.phase==='r2'){await reload();await hall(io);assert.equal(wearing(await io.read()),wood);assert.equal(await at('[data-weapon="'+wood+'"]').getAttribute('aria-pressed'),'true');await snap('04b-page-refresh-cancels-only-preview');await selected(io,blade);}
 await confirmWear(io,blade);const worn=await stateAt('05-confirm-wear');assert.equal(wearing(worn),blade);const plan=s=>[s.towerInk.form,s.towerInk.stance,s.towerInk.auto];assert.deepEqual(plan(worn),plan(canceled));await snap('05-cleaver-equipped');
 await reload();await enterTower(io);await use('[data-tower=floor]','打开真实塔图');await use('[data-post="5"]','点名第五层原敌，而非新前沿');await see('.vt-gate[data-tower-floor="5"]');
 // Same enemy, same saved plan. Progress, equipment and elapsed steps are reported separately from controlled trial.
 const b=await settle(io,'06-rematch-same-fifth');assert.equal(b.battle.outcome,'win');assert.equal(b.game.bestTowerWave,5);assert.deepEqual(keys(a.game),keys(b.game));assert.equal(wearing(b.game),blade);
 await reload();await hall(io);await selected(io,wood);await confirmWear(io,wood);await reload();const ret=await stateAt('07-reloaded-original-again');assert.equal(wearing(ret),wood);assert.deepEqual(ret.ownedRelics,a.game.ownedRelics);await snap('07-restored-and-reloaded');step('actual-award-no-second-copy',{source:'F5 frontier first clear',granted:a.game.ownedRelics.filter(x=>!old.ownedRelics.includes(x)),firstTicks:a.battle.ticks,repeatTicks:b.battle.ticks,repeatHead:b.game.pendingCuratedPick,restored:wearing(ret),plan:plan(ret)});
}

// Supplemental continuous branch from the actual preceding run, no extra imported rank/loot/gear.
// To make a real loss possible, continue five levels, then choose native manual control and
// hold fire against the same F10 king. Do not imply that a loss due to input was caused by a weapon.
export async function recoverFromLoss(io){
 const {page,at,use,see,snap,stateAt,step,reload}=io;
 await hall(io);await selected(io,blade);await confirmWear(io,blade);await reload();await enterTower(io);
 const auto=at('[data-tower=auto]');
 if(await auto.getAttribute('aria-pressed')!=='true')await use(auto,'主动托管：从六层实战前进');
 await see('.vt-gate[data-tower-floor="6"]');const lift=await settle(io,'08-five-victories');
 assert.equal(lift.battle.outcome,'win');assert.equal(lift.game.bestTowerWave,10);
 async function same10(){await reload();await enterTower(io);await use('[data-tower=floor]','回到真实塔图');await use('[data-post="10"]','点名相同第十层王');await see('.vt-gate[data-tower-floor="10"]');}
 await same10();if(await auto.getAttribute('aria-pressed')==='true')await use(auto,'切本人亲控：观察不使主动招式的实际反例');
 await snap('09-original-manual-not-auto');const lost=await settle(io,'09-actual-first-defeat');assert.equal(lost.battle.outcome,'loss');assert(lost.battle.foe>0);assert.equal(wearing(lost.game),blade);assert.equal(lost.game.bestTowerWave,10);
 await reload();await hall(io);await selected(io,wood);await confirmWear(io,wood);await reload();
 await enterTower(io);await use('[data-tower=floor]','换回旧竹后打开塔图');await use('[data-post="10"]','用旧竹再见同一层王');await see('.vt-gate[data-tower-floor="10"]');
 if(await auto.getAttribute('aria-pressed')!=='true')await use(auto,'明确重新托管，不把输入差异归功于装备');
 const retry=await settle(io,'10-same-enemy-after-first-loss');assert.equal(wearing(retry.game),wood);assert.equal(retry.game.bestTowerWave,10);assert.equal(retry.battle.outcome,'win');
 await reload();const durable=await stateAt('11-after-defeat-and-retry-reloaded');assert.equal(wearing(durable),wood);assert.equal(durable.bestTowerWave,10);
 step('genuine-loss-then-return',{before:lift.battle,loss:lost.battle,manual:true,after:retry.battle,afterAuto:true,sameFloor:10,old:wood,causalClaim:false});
}
