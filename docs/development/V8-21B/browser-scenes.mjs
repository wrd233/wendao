import assert from 'node:assert/strict';
import { projection } from './browser-shared.mjs';
import { arenaHooks,cardHooks } from './browser-hooks.mjs';

const three=['relic_jiuxiao_armor','relic_shennian_mask','relic_danhuo_robe'];
const heavy='relic_iron_cleaver';
async function arena(io){const {use,at,button}=io;await use('[data-hub-entry=gates]');await use(button('论道台'));await at('[data-guide=arena-ladder]').waitFor();}
async function gear(io){await io.use(io.at('[data-hub-entry=gear],[data-hub-entry=dock-gear]').filter({visible:true}).first());await io.at('[data-scene=gear]').waitFor();}
async function openPick(io){if(!await io.at('.curated-card').first().isVisible())await io.use(io.page.getByRole('button',{name:/天机择宝，待择/}));await io.at('.curated-card').first().waitFor();}
async function ret(io){await io.use('.scene-back-btn');await io.at('.hub-mountain').waitFor();}
async function duel(io,label){const {at,shot,use,step}=io;await use('[data-guide=arena-ladder]');await at('canvas.duel-canvas').waitFor();await use('[aria-label="开启辅助托管"]');await shot(label+'-fight');
  await at('.duel-result-overlay').waitFor({timeout:120000});
  const result=await at('.duel-result-overlay').getAttribute('aria-label');step(label+'-result',{result});assert.equal(result,'论道大捷');await arenaHooks(io,label==='first');}
async function reload(io){await io.page.reload();await io.at('.hub-mountain').waitFor();}
export async function runGold(io,raw){const {at,button,main,use,step,shot,profile}=io;
  await io.importSave(raw);const first=projection(await io.stateAt('start'));assert.equal(first.owned.length,26);assert.equal(first.head,null);
  await arena(io);assert((await at('.arena-focus-title').innerText()).includes('陆青松'));await shot('arena-prize');step('published-prize',{visible:await at('.arena-prize-grid').innerText()});
  await duel(io,'first');await at('.curated-card').first().waitFor();const win=projection(await io.stateAt('first-credit'));const economic=s=>[s.stones,s.tokens,s.essence,s.ever,s.won,s.cores,s.head,s.queue];
  assert.deepEqual([win.stones-first.stones,win.tokens-first.tokens],[520,2]);assert.deepEqual(win.won,['lu_qingsong']);assert(win.cores.includes('fortune_core'));assert.equal(new Set(win.head).size,3);
  step('first-posted',{freshHead:win.head,stones:win.stones,tokens:win.tokens,cores:win.cores,won:win.won});await shot('won-new-chest');await use(button('暂缓择取'));await shot('first-receipt');
  await use(button('返回论道榜'));await ret(io);await gear(io);const prior=projection(await main());
  await use('[data-weapon='+heavy+']');await at('[data-weapon='+heavy+'][aria-pressed=true]').waitFor();await shot('weapon-preview');
  assert.equal((await main()).equippedBySlot.weapon,'relic_silk_sword');await use('[data-gear=return]');assert.deepEqual(projection(await main()),prior);
  await use('[data-weapon='+heavy+']');await use(button('换上主兵'));await at('[data-gear=climb]').first().waitFor();const worn=projection(await io.stateAt('equip-confirmed'));assert.equal(worn.equipped.weapon,heavy);
  assert.deepEqual(economic(worn),economic(win));step('real-equip',{old:first.equipped.weapon,new:worn.equipped.weapon,previewCancelledWithoutMutation:true});await reload(io);
  assert.deepEqual(projection(await main()),worn);await arena(io);await use('[data-arena-id=lu_qingsong]');await at('.arena-replay-note').waitFor();await shot('rematch-prize');await duel(io,'second');
  const repeat=projection(await io.stateAt('repeat-credit'));assert.deepEqual(economic(repeat),economic(worn));step('kept-old-head',{head:repeat.head,queue:repeat.queue,stones:repeat.stones,tokens:repeat.tokens});await shot('repeat-old-claim');
  await use(button('开启天机择宝'));await at('.curated-card').first().waitFor();await shot('old-head-open'); const chosen=repeat.head[0];await io.stateAt('before-choice');await use(at('.curated-choose-btn').first());
  await at('.curated-card').first().waitFor({state:'detached'});const taken=projection(await io.stateAt('after-choice'));assert.equal(taken.head,null);assert.deepEqual(taken.queue,[]);assert.equal(taken.equipped.weapon,heavy);await reload(io);
  assert.deepEqual(projection(await main()),taken);step('old-head-consumed-once',{chosen,post: taken,headBefore:repeat.head});profile.issues.push('复战保有旧匣时胜页沿用同一开启按钮；本次未新增奖励。');
}
export async function runOriginal(io,raw,mode){const {at,button,main,use,step,shot,profile}=io;
  await io.importSave(raw);const initial=projection(await io.stateAt('start'));assert.deepEqual(initial.head,three.map(x=>'relic:'+x));await reload(io);await openPick(io);
  await cardHooks(io,['armor','ornament','armor'],three,[initial.realm>=4,false,initial.realm>=4]);
  const titles=await at('.curated-card-title').allInnerTexts();assert.equal(titles.length,3);await shot('three-originals');
  const cards=await at('.curated-card').evaluateAll(xs=>xs.map(e=>{const r=e.getBoundingClientRect();return {t:Math.round(r.top),b:Math.round(r.bottom),bottom:innerHeight};}));
  const choice=at('.curated-choose-btn').nth(mode==='original-foundation'?1:mode==='original-fire'?2:0);await io.revealCard(choice);if(profile.swipes)await shot('third-card-swiped');await io.stateAt('before-choice');await use(choice);await at('.curated-card').first().waitFor({state:'detached'});
  const id=mode==='original-foundation'?three[1]:mode==='original-fire'?three[2]:three[0];const slot=mode==='original-foundation'?'ornament':'armor';const taken=projection(await io.stateAt('after-choice'));assert.equal(taken.head,null);assert.equal(taken.stars[id],1);assert(taken.owned.includes(id));assert.equal(taken.equipped[slot],null);
  await gear(io);await use('[data-gear=library]');await use('[data-relic='+id+']');await at('[data-gear=equip]').waitFor();const lock=await at('[data-gear=equip]').isDisabled();assert.equal(lock,mode==='original-foundation');await shot(lock?'owned-but-locked':'try-armor');
  if(!lock){await use('[data-gear=equip]');await at('[data-gear=from-relic]').waitFor();await shot('armor-confirmed');}
  await reload(io);assert.equal((await main()).equippedBySlot[slot],lock?null:id);assert.equal((await main()).pendingCuratedPick,null);
  step('original-actual-grant',{itemId:id,slot,lock,rank:taken.stars[id],initialHead:initial.head,titles,cards,headAfter:null,equippedAfter:(await main()).equippedBySlot[slot]});
  profile.issues.push('现有选择面板没有按原件查询其真实装备位的联动；取物不等于自动佩戴。');
}
export async function runTower(io,raw,mode){const {use,at,main,shot,step}=io;await io.importSave(raw);const before=projection(await main());await use(io.at('[data-hub-entry=combat],[data-hub-entry=dock-combat]').filter({visible:true}).first());
  const losing=mode==='tower-45';await at('[data-tower-floor="'+(losing?45:5)+'"]').waitFor();await shot('tower-source');const auto=at('[data-tower=auto]');if(await auto.getAttribute('aria-pressed')!=='true')await use(auto);await use('[data-guide=tower-enter]');
  await at('canvas').filter({visible:true}).first().waitFor();await shot('frontier-live');await at('[data-outcome]').waitFor({timeout:120000});const outcome=await at('[data-outcome]').getAttribute('data-outcome');await shot('tower-settlement');
  const battle=await at('[data-outcome]').evaluate(n=>({hp:n.dataset.remainingHp,foe:n.dataset.remainingEnemyHp,ticks:n.dataset.ticks}));const end=projection(await main());if(losing){assert.equal(outcome,'loss');assert.equal(end.frontier,before.frontier);assert.deepEqual(end.owned,before.owned);assert.deepEqual(end.stars,before.stars);assert.equal(end.head,null);await reload(io);assert.deepEqual(projection(await main()),end);step('real-defeat',{battle,from:before.frontier,to:end.frontier,relics:end.owned,head:end.head});return;}
  assert.equal(outcome,'win');assert.equal(end.frontier,5);assert(end.owned.includes(heavy));assert(!before.owned.includes(heavy));assert.equal(end.stars[heavy],1);assert.equal(end.head,null);
  await reload(io);assert.equal((await main()).relicStars[heavy],1);step('real-frontier',{outcome,battle,from:before.frontier,to:end.frontier,newIds:end.owned.filter(id=>!before.owned.includes(id)),stones:end.stones,essence:end.essence});
  // Same newly earned object, same opponent, no profile replacement in between.
  await gear(io);await use('[data-weapon='+heavy+']');await at('[data-weapon='+heavy+'][aria-pressed=true]').waitFor();
  await shot('new-blade-preview');assert.notEqual((await main()).equippedBySlot.weapon,heavy);await use(io.button('换上主兵'));assert.equal((await io.stateAt('new-blade-worn')).equippedBySlot.weapon,heavy);
  await reload(io);assert.equal((await main()).equippedBySlot.weapon,heavy);
  await use(io.at('[data-hub-entry=combat],[data-hub-entry=dock-combat]').filter({visible:true}).first());await use('[data-tower=floor]');await use('[data-post="5"]');
  await at('[data-tower-floor="5"]').waitFor();await use('[data-guide=tower-enter]');await at('canvas').filter({visible:true}).first().waitFor();await shot('old-floor-new-blade');
  await at('[data-outcome]').waitFor({timeout:120000});assert.equal(await at('[data-outcome]').getAttribute('data-outcome'),'win');const second=projection(await io.stateAt('old-floor-win'));
  assert.equal(second.equipped.weapon,heavy);assert.equal(second.frontier,5);assert.deepEqual(second.owned,end.owned);assert.deepEqual(second.stars,end.stars);assert.equal(second.head,null);
  await shot('old-floor-no-regrant');const replay=await at('[data-outcome]').evaluate(n=>({hp:n.dataset.remainingHp,foe:n.dataset.remainingEnemyHp,ticks:n.dataset.ticks}));step('same-loot-same-foe',{battle:replay,weapon:second.equipped.weapon,newDrops:[],stars:second.stars[heavy],frontier:second.frontier});
}

// Fresh-save control: no import, injected game state, accelerated clock or outcome override.
export async function runFresh(io,origin){
  const {page,at,main,use,step,shot}=io;await page.goto(origin);await at('.hub-mountain').waitFor();
  await page.waitForFunction(()=>!!localStorage.getItem('wendao_changsheng_save_v1'));
  const start=await io.stateAt('natural-start');assert.equal(start.realmIndex,0);assert.deepEqual(start.ownedRelics,['relic_wooden_sword']);
  const control=at('[data-hub-entry=combat],[data-hub-entry=dock-combat]').filter({visible:true}).first();await use(control);
  const enter=at('.scene-intro-enter');const target=at('[data-guide=tower-enter]');await enter.or(target).first().waitFor();
  if(await enter.isVisible())await use(enter);
  // The production first-visit sheet can arrive a frame after the stage becomes visible.
  await target.waitFor();await at('.scene-intro-enter').waitFor({timeout:500}).then(()=>use(enter),()=>{});
  await shot('natural-first-gate');const auto=at('[data-tower=auto]');if(await auto.getAttribute('aria-pressed')!=='true')await use(auto);
  await use(target);await at('canvas').filter({visible:true}).first().waitFor();await shot('natural-first-fight');
  await page.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('wendao_changsheng_save_v1'));return s.bestTowerWave>=2||document.querySelector('[data-outcome]');},{},{timeout:120000});
  const after=await io.stateAt('natural-floor-result');assert(after.bestTowerWave>0||await at('[data-outcome=loss]').isVisible());await shot('natural-first-gains');
  assert.equal(after.realmIndex,0);assert.equal(after.pendingCuratedPick,null);step('natural-first-run',{realm:after.realmIndex,from:start.bestTowerWave,to:after.bestTowerWave,ownedBefore:start.ownedRelics,ownedAfter:after.ownedRelics,stonesBefore:start.spiritStones,stonesAfter:after.spiritStones,box:false,won:after.bestTowerWave>start.bestTowerWave});
}
