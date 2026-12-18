// Exercise the real production UI only. No game globals, direct state writes, or replayed victory.
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,readdir,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,relative,isAbsolute} from 'node:path';
import {createRequire} from 'node:module';
import {preview} from 'vite';
import {compileInputs,projection,setup,sha,mainKey} from '../V8-21B/browser-shared.mjs';
import {runGold} from '../V8-21B/browser-scenes.mjs';
const [phase,...requested]=process.argv.slice(2);
assert(['baseline','round1','round2'].includes(phase),'phase: baseline | round1 | round2');
const dist=resolve(process.env.V8_DIST||'dist'), output=resolve(process.env.V8_EVIDENCE||tmpdir());
const rel=relative(process.cwd(),output);assert(isAbsolute(rel)||rel.startsWith('..'),'Evidence must stay outside the worktree');
await mkdir(output,{recursive:true});const path=await mkdtemp(join(output,phase+'-'));
const vectors=await compileInputs(path),when=vectors.fixtureTime,req=createRequire(import.meta.url);
const makePhase=(raw,changes)=>JSON.stringify({...JSON.parse(raw),...changes,lastSavedAt:when});
const f45=makePhase(vectors.fixtures['original-foundation'],{mainQuest:{first_meridian:'claimed',tower_two:'claimed',small_cycle:'claimed',foundation:'claimed'},pendingCuratedPick:null,queuedCuratedPicks:[],unlockedMeridians:['dantian','qi_1','qi_2','sword_1','spirit_1','small_cycle'],bestTowerWave:5,towerRewardWave:5,towerPeakWave:5,imprintedSweepWave:5});
await writeFile(join(path,'input-four-of-five.json'),f45);
const tree=(await readdir(dist,{recursive:true})).sort(), hashes=[];
for(const file of tree)if((await stat(join(dist,file))).isFile())hashes.push(file+'\0'+sha(await readFile(join(dist,file))));
const report={phase,node:process.version,productTree:sha(hashes.join('\n')+'\n'),inputTime:when,profiles:[],errors:[],warnings:[]};
const srv=await preview({configFile:false,publicDir:false,build:{outDir:dist},preview:{host:'127.0.0.1',port:0,strictPort:true,open:false}}),port=srv.httpServer.address().port;
assert(port<4100||port>4108);const origin='http://127.0.0.1:'+port;
let browser;
async function intro(io){const enter=io.at('.scene-intro-enter');if(await enter.waitFor({timeout:750}).then(()=>true,()=>false)) await io.use(enter);}
const hub=(io,scene)=>io.at('[data-hub-entry='+scene+'],[data-hub-entry=dock-'+scene+']').filter({visible:true}).first();
async function wait(io,fn,...args){await io.page.waitForFunction(fn,...args);}
async function loaded(io){await io.at('.hub-mountain').waitFor();await wait(io,k=>!!localStorage.getItem(k),mainKey);}
async function refresh(io){await io.page.reload();await loaded(io);}
const byName=(io,q)=>io.page.getByRole('button',{name:q}).filter({visible:true}).first();
async function actual(io,name){const s=await io.stateAt(name);io.step(name,{realm:s.realmIndex,mainQuest:s.mainQuest,stones:s.spiritStones,essence:s.relicEssence,best:s.bestTowerWave,equipped:s.equippedBySlot.weapon,owned:s.ownedRelics,head:s.pendingCuratedPick?.optionIds??null});return s;}
async function natural(io){
  const {page,at,use,shot,step,main}=io;
  await page.goto(origin);await loaded(io);
  const first=await actual(io,'zero');assert.deepEqual(first.ownedRelics,['relic_wooden_sword']);assert.equal(first.bestTowerWave,0);
  const slip=at('[data-hub-entry=quest]');await shot('breath-before');await use(slip);
  await wait(io,k=>JSON.parse(localStorage.getItem(k)).mainQuest.meditate==='claimed',mainKey);
  // Buy qi only with the player's real manual breath button, not an injected threshold.
  const node=at('[data-guide=meridian-qi_1]').filter({visible:true}).first();
  for(let n=0;n<32&&!await node.isVisible();n++){
    if(await slip.isVisible())await use(slip);
    else if(await at('.scene-intro-enter').isVisible())await use('.scene-intro-enter');
    else await node.waitFor({timeout:2500});
  }
  await node.waitFor();await shot('node-target');await use(node);
  const confirm=byName(io,/冲开此穴|确认冲穴/);if(await confirm.count())await use(confirm);
  await wait(io,k=>JSON.parse(localStorage.getItem(k)).unlockedMeridians.includes('qi_1'),mainKey);
  await refresh(io);await use(hub(io,'combat'));await intro(io);const auto=at('[data-tower=auto]');if(await auto.getAttribute('aria-pressed')!=='true')await use(auto);
  await shot('start-first-expedition');await use('[data-guide=tower-enter]');await at('canvas').filter({visible:true}).first().waitFor();
  const settled=at('[data-outcome]');await settled.waitFor({timeout:180000});await shot('first-frontier');const atFirst=await actual(io,'first-fight-result');const firstOutcome=await settled.getAttribute('data-outcome');
  if(firstOutcome==='loss'){await use('[data-tower=adapt]');await settled.waitFor({state:'detached'});await settled.waitFor({timeout:150000});await shot('loss-adapt-refight');}
  assert.equal(await settled.getAttribute('data-outcome'),'win','natural first boss');
  const s=await actual(io,'first-boss');assert.equal(s.bestTowerWave,5);assert(s.ownedRelics.includes('relic_iron_cleaver'));assert.equal(s.relicStars.relic_iron_cleaver,1);
  await refresh(io);step('gear-at-hub',{offered:await hub(io,'gear').isVisible(),unlocked:(await main()).unlockedSystems.includes('gear')});
  await use(hub(io,'combat'));const progress=at('[data-tower=progress]');
  // Independent automatic frontier advancement may legitimately complete 6 while we compare
  // equipment. Pause it at the real tower lobby, so the fifth-floor replay tests one source.
  await progress.waitFor();if(await progress.getAttribute('aria-pressed')==='true'){await use(progress);await wait(io,k=>JSON.parse(localStorage.getItem(k)).towerAuto.enabled===false,mainKey);}
  const held=await main();step('competing-source-paused',{enabled:held.towerAuto.enabled,at:held.bestTowerWave});
  assert.equal(held.towerAuto.enabled,false);
  await use('[data-tower=floor]');await use('[data-post="5"]');await at('[data-tower-floor="5"]').waitFor();
  await use('[data-tower=prepare]');const kit=at('dialog[data-sheet="combat:prepare"]');
  await use(kit.locator('[data-kit-relic=relic_iron_cleaver]'));await use(kit.locator('.gf-fold summary').first());
  const change=kit.locator('[data-kit=change]');assert(await change.isEnabled(),'first boss actual weapon must be usable');assert.equal((await main()).equippedBySlot.weapon,first.equippedBySlot.weapon);await shot('compare-earned-blade');
  const accept=io.profile.input==='touch';if(accept){await use(change);await wait(io,k=>JSON.parse(localStorage.getItem(k)).equippedBySlot.weapon==='relic_iron_cleaver',mainKey);}else{assert.equal((await main()).equippedBySlot.weapon,first.equippedBySlot.weapon);}
  await use(kit.getByRole('button',{name:'关闭弹窗'}));const decided=await actual(io,'decision');await refresh(io);assert.equal((await main()).equippedBySlot.weapon,decided.equippedBySlot.weapon);await use(hub(io,'combat'));await use('[data-tower=floor]');await use('[data-post="5"]');await at('[data-tower-floor="5"]').waitFor();await use('[data-guide=tower-enter]');await at('canvas').filter({visible:true}).first().waitFor();await shot('revisit-fifth');await settled.waitFor({timeout:120000});
  const done=await actual(io,'rematch');assert.deepEqual(done.ownedRelics,s.ownedRelics);assert.deepEqual(done.relicStars,s.relicStars);assert.equal(done.bestTowerWave,held.bestTowerWave);assert.equal(await settled.getAttribute('data-outcome'),'win');await shot('rematch-result');step('complete-natural',{firstOutcome,firstFrontier:atFirst.bestTowerWave,decision:accept?'equip':'keep',natural:true});
}
// Unlike the main natural lane, deliberately issue no combat inputs in the first attempt.
// This is a controlled counterfactual, never a diagnosis of a real person's hand skill.
async function defeat(io){
  await io.page.goto(origin);await loaded(io);const start=await actual(io,'opening');assert.equal(start.bestTowerWave,0);
  await io.use(hub(io,'combat'));await intro(io);const auto=io.at('[data-tower=auto]');
  if(await auto.getAttribute('aria-pressed')==='true')await io.use(auto);await io.use('[data-guide=tower-enter]');await io.at('canvas').filter({visible:true}).first().waitFor();
  const report=io.at('[data-outcome]');await report.waitFor({timeout:180000});const outcome=await report.getAttribute('data-outcome');await io.shot('first-outcome');
  const failed=await actual(io,'first-expedition');assert.equal(outcome,'loss');assert.equal(failed.bestTowerWave,4,'controlled empty-tape fifth-floor loss');
  const hp=await report.getAttribute('data-remaining-enemy-hp');await io.use('[data-tower=prepare]');const kit=io.at('dialog[data-sheet="combat:prepare"]');
  const helper=kit.locator('[data-tower=auto]');assert.equal(await helper.getAttribute('aria-pressed'),'false');await io.use(helper);await io.shot('same-gear-assist');const before=await actual(io,'enabled-assist');
  assert.deepEqual([before.equippedBySlot,before.spiritStones,before.ownedRelics],[failed.equippedBySlot,failed.spiritStones,failed.ownedRelics]);
  await io.use(kit.locator('[data-tower=ready]'));await report.waitFor({state:'detached'});await report.waitFor({timeout:120000});assert.equal(await report.getAttribute('data-outcome'),'win');
  const end=await actual(io,'same-foe-won');assert.equal(end.bestTowerWave,5);assert.deepEqual(end.equippedBySlot,failed.equippedBySlot);await io.shot('same-enemy-win');
  io.step('free-recovery',{firstEnemyHp:Number(hp),lastEnemyHp:Number(await report.getAttribute('data-remaining-enemy-hp')),decision:'existing-assist',sameFloor:5,shopVisits:0,latentSkillNotInferred:true});
}
async function chapter(io){
  await io.importSave(f45);await refresh(io);const before=await actual(io,'old-before');assert.equal(before.realmIndex,2);assert.equal(before.mainQuest.meditate,undefined);
  await io.use(byName(io,/^仙途录/));const dialog=io.at('dialog[data-sheet="shell:story"]');await dialog.waitFor();await io.shot('four-of-five');
  const story=await dialog.innerText();assert(/4\s*\/\s*5/.test(story),'chapter before must really read 4/5');
  const route=dialog.getByRole('button',{name:/前往.*[吐纳]|前往.*丹田/}).first();let reached='native hub';
  if(await route.count()){await io.use(route);await dialog.waitFor({state:'detached'});reached='chapter link';await intro(io);}
  else await io.use(dialog.getByRole('button',{name:'关闭弹窗'}));
  const breath=io.at('button[data-guide=dantian]').filter({visible:true}).first();await io.use(breath);
  await wait(io,k=>!!JSON.parse(localStorage.getItem(k)).mainQuest.meditate,mainKey);const after=await actual(io,'old-breathed');
  await refresh(io);await io.use(byName(io,/^仙途录/));await dialog.waitFor();assert(/5\s*\/\s*5/.test(await dialog.innerText()));await io.shot('five-after-refresh');io.step('proof',{reached,status:after.mainQuest.meditate,paid:after.spiritStones-before.spiritStones});assert.equal(after.spiritStones-before.spiritStones,8);
}
async function returning(io){
  await io.importSave(vectors.fixtures.gold);const before=await actual(io,'before-leaving');
  await io.page.goto('about:blank');await io.page.clock.setFixedTime(when+8*3600e3);await io.page.goto(origin);
  const dialog=io.at('dialog[data-sheet="shell:offline"]'),quiet=io.at('.quiet-return');await quiet.or(dialog).first().waitFor();if(await quiet.isVisible())await io.use(quiet);await dialog.waitFor();
  await io.shot('return-main');const after=await actual(io,'after-return');assert(after.qi>before.qi||after.spiritStones>before.spiritStones);
  const more=dialog.locator('button[aria-controls=return-ledger-rows]');if(await more.count())await io.use(more);await io.shot('return-details');const action=dialog.locator('button.return-main');const target=await action.innerText();await io.use(action);await dialog.waitFor({state:'detached'});
  const scene=await io.page.locator('[data-scene],.hub-mountain').filter({visible:true}).first().waitFor({timeout:18000}).then(()=>io.page.locator('[data-scene],.hub-mountain').filter({visible:true}).first().evaluate(x=>x.dataset.scene||'home'));
  await io.shot('actual-return-action');await refresh(io);assert.equal(await dialog.isVisible(),false);assert.equal(await quiet.isVisible(),false);const final=await actual(io,'second-open');assert.deepEqual(final.ownedRelics,after.ownedRelics);assert.deepEqual(final.relicStars,after.relicStars);io.step('return-not-paid-twice',{target,scene,beforeQi:before.qi,afterQi:after.qi});
}
async function late(io,blocked312=false){
  const input=blocked312?process.env.V8_LATE312:process.env.V8_LATE;assert(input,'pass unmodified natural seed 2 V21 export');
  const raw=await readFile(input,'utf8'),s=JSON.parse(raw);
  assert.equal(sha(raw),blocked312?'f17696515c241d59cd25cf38db46241e335802bd3640b60e48817f7f651e54b3':'05b058d683b94c96f160609d12e285f1d69bbc477064f164fc64ee69195fd575','wrong natural replay input');
  await io.page.clock.setFixedTime(s.lastSavedAt);await io.importSave(raw);
  const before=await actual(io,'blocked');assert.equal(before.realmIndex,blocked312?10:8);assert.equal(before.bazaar.blueprints.sword_corridor??0,0);
  await io.use('[data-hub-entry=gates]');await io.use(io.button('论道台'));await io.at('[data-guide=arena-ladder]').waitFor();await intro(io);await io.use('[data-arena-id=mo_xuanji]');
  await io.shot('finite-source-offer');await io.use('[data-guide=arena-ladder]');await io.at('canvas.duel-canvas').waitFor();await io.use('[aria-label="开启辅助托管"]');await io.shot('source-fight');
  const result=io.at('.duel-result-overlay');await result.waitFor({timeout:120000});assert.equal(await result.getAttribute('aria-label'),'论道大捷');
  if(await io.at('.curated-card').first().isVisible())await io.use(io.button('暂缓择取'));
  const won=await actual(io,'fixed-prize');assert.equal(won.bazaar.blueprints.sword_corridor,1);assert.equal(won.bazaar.blueprints.taiyin_pool,1);await io.shot('source-receipt');await refresh(io);const re=await actual(io,'fixed-prize-refresh');assert.deepEqual(re.bazaar.blueprints,won.bazaar.blueprints);
  if(blocked312){
    const anchor=won.daoClues.find(c=>c.dao==='cave_world')?.anchor;assert.deepEqual(anchor,{row:3,col:1});
    assert.equal(won.caveGrid[anchor.row][anchor.col].buildingId,null);
    await io.use(hub(io,'cave'));await io.at('[data-cave-tool=archive]').waitFor();if(!won.sceneIntrosSeen.includes('cave')){await io.at('.scene-intro-enter').waitFor({timeout:15000});await io.use('.scene-intro-enter');}else await intro(io);await io.use('[data-cave-tool=archive]');await io.use(byName(io,/奇观建造/));
    await io.use(io.at('dialog[data-sheet="cave:wonders"]').getByRole('button',{name:'剑魄长廊',exact:true}));
    await io.use('[data-guide=cave-building-sword_corridor]');await io.use('[data-guide=cave-cell-3-1]');
    const placement=io.at('.plot-decision button.ink-primary');assert(await placement.isEnabled());const cost=await placement.innerText();await io.shot('corridor-at-anchor');await io.use(placement);
    await wait(io,k=>JSON.parse(localStorage.getItem(k)).caveGrid[3][1].buildingId==='sword_corridor',mainKey,{timeout:20000});
    const placed=await actual(io,'paid-and-placed');assert.equal(placed.caveGrid[3][1].buildingId,'sword_corridor');await io.shot('corridor-built');
    await refresh(io);assert.equal((await io.main()).caveGrid[3][1].buildingId,'sword_corridor');io.step('blueprint-into-building',{anchor,cost,stonesBefore:won.spiritStones,stonesAfter:placed.spiritStones,blueprints:placed.bazaar.blueprints});
  }
  io.step('bounded-source',{seed:2,opening:sha(raw),source:'mo_xuanji',before:before.bazaar.blueprints,after:won.bazaar.blueprints,scope:'true source of corridor and moon pool; not a second-generation core by itself'});
}
async function dry(io) {
  assert(process.env.V8_DRY,'pass the exported 318-herb V21 from return-audit.mjs');
  const raw=await readFile(process.env.V8_DRY,'utf8'),before=JSON.parse(raw);
  assert.equal(before.schemaVersion,21);assert.deepEqual(before.herbs,{green_spirit_grass:318});assert.equal(before.alchemy.batch,null);
  // Restore the original old bytes through the visible import control at a later fixed wall time.
  // Opening at T and only then leaving is a separate genuine 8-hour lane above.
  const elapsed=24*3600+43*60;await io.page.clock.setFixedTime(before.lastSavedAt+elapsed*1000);
  await io.importSave(raw);const dialog=io.at('dialog[data-sheet="shell:offline"]'),quiet=io.at('.quiet-return');await quiet.or(dialog).first().waitFor();
  if(await quiet.isVisible())await io.use(quiet);await dialog.waitFor();const values=await dialog.locator('.letter-garden dd').allInnerTexts();
  const counts=values.map(x=>Number(x.replace(/[^0-9]/g,'')));assert.equal(counts[0],0);assert.equal(counts[1],318);
  const t=await dialog.innerText();await io.shot('dry-account');const after=await actual(io,'dry-after');
  assert.equal(after.herbs.green_spirit_grass??0,0);const firstAfter=JSON.stringify(after.pills);
  const more=dialog.locator('button[aria-controls=return-ledger-rows]');if(await more.count())await io.use(more);await io.shot('dry-details');const action=dialog.locator('button.return-main');
  const actionName=await action.innerText();await io.use(action);await dialog.waitFor({state:'detached'});await refresh(io);assert.equal(await dialog.isVisible(),false);assert.equal(JSON.stringify((await io.main()).pills),firstAfter);
  io.step('dry-account-verified',{basis:'native V21 restore at elapsed wall time',source:sha(raw),elapsed,rows:counts,action:actionName,receipt:t});
}
const lanes={natural,chapter,late,late312:io=>late(io,true),dry,defeat,return:returning,arena:io=>runGold(io,vectors.fixtures.gold)};
try{
  browser=await req(process.env.PW_PATH||'playwright').chromium.launch({executablePath:process.env.CHROME||undefined,args:['--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
  report.chromium=browser.version();
  const jobs=(requested.length?requested:['natural','chapter','return','arena',...(process.env.V8_LATE?['late']:[]),...(process.env.V8_DRY?['dry']:[])]).flatMap(lane=>[false,true].map(phone=>({lane,phone})));
  const parallel=Math.max(1,Math.min(6,Number(process.env.V8_JOBS||2)));
  async function job({lane,phone}){const name=(phone?'phone':'desktop')+'-'+lane;
    const io=await setup(browser,origin,path,name,phone,when,report.errors,report.warnings);report.profiles.push(io.profile);
    // Paired formal runs: fixed seed per fresh document, matching the repository LCG.
    // Real render timing still advances; resource deltas at action boundaries are not RNG cursors.
    const shot=io.shot;io.shot=async label=>{await io.page.getByText('展开玉简中…',{exact:true}).waitFor({state:'hidden',timeout:8000});return shot(label);};
    const seed=17;io.profile.documentSeed=seed;
    await io.context.addInitScript(n=>{let x=n;Math.random=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};},seed);
    const started=performance.now(),original=io.use;io.profile.inputs=[];io.use=async(a)=>{const l=typeof a==='string'?io.at(a):a;const control=await l.evaluate(el=>({anchor:el.dataset.guide??el.dataset.tower??el.dataset.hubEntry??null,title:el.getAttribute('aria-label')||el.textContent?.trim().slice(0,80)}));await original(a);io.profile.inputs.push({t:Math.round(performance.now()-started),...control});};
    try{assert(lanes[lane]);await lanes[lane](io);io.profile.pass=true;}catch(e){report.errors.push([name,'flow',String(e)]);console.error(name,e);await io.shot('failure').catch(()=>{});await io.stateAt('failure').catch(()=>{});await writeFile(join(path,name+'-failure.txt'),(await io.page.locator('body').innerText()).slice(-12000)).catch(()=>{});}finally{io.profile.elapsedMs=Math.round(performance.now()-started);await io.context.close();}
  }
  for(let i=0;i<jobs.length;i+=parallel)await Promise.all(jobs.slice(i,i+parallel).map(job));
  assert.deepEqual(report.errors,[]);report.complete=true;
}finally{await browser?.close();await srv.close();await writeFile(join(path,'run.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({path,complete:!!report.complete,profiles:report.profiles.length,errors:report.errors}));}
