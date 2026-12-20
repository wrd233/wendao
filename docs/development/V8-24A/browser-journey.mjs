// Product journeys, no routing by setState, no scripted payouts. All snapshots come from the V21 written by the game.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,join,relative,isAbsolute} from 'node:path';
import {mkdtemp,mkdir,readFile,writeFile,readdir,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {preview} from 'vite';
import {sha,setup,compileInputs,mainKey} from '../V8-21B/browser-shared.mjs';
const [phase,distInput,...selection]=process.argv.slice(2);
assert(['baseline','round1','round2'].includes(phase)&&distInput,'node browser-journey.mjs baseline|round1|round2 DIST [tower|memory|old|return|rollback|power|opening|mixed]');
const dist=resolve(distInput), parent=resolve(process.env.V8_EVIDENCE??tmpdir()), rel=relative(process.cwd(),parent);
assert(isAbsolute(rel)||rel.startsWith('..'),'evidence must be outside repository');
await mkdir(parent,{recursive:true});
// A supervisor may stop starting new Chromium processes between isolated case batches.
await stat(join(parent,'STOP')).then(()=>{throw Error('Browser batch stopped by operator');},e=>{if(e.code!=='ENOENT')throw e;});
const dir=await mkdtemp(join(parent,phase+'-journey-'));
const entries=await readdir(dist,{recursive:true}),tree=[];
for(const e of entries.sort())if((await stat(join(dist,e))).isFile())tree.push(e+'\0'+sha(await readFile(join(dist,e))));
const vectors=await compileInputs(dir),when=vectors.fixtureTime;
const req=createRequire(import.meta.url),report={phase,production:true,tree:sha(tree.join('\n')+'\n'),when,profiles:[],errors:[],warnings:[]};
const server=await preview({configFile:false,publicDir:false,build:{outDir:dist},preview:{host:'127.0.0.1',port:0,strictPort:true,open:false}});
const port=server.httpServer.address().port;assert(port<4100||port>4108);const origin='http://127.0.0.1:'+port;
const modes=['rich','eco','still'],seeds=[17,42,73];
const projection=s=>({realm:s.realmIndex,meditation:s.mainQuest.meditate??null,best:s.bestTowerWave,paid:s.towerRewardWave,manual:s.lifeManualTowerWave,gear:s.equippedBySlot.weapon,owned:s.ownedRelics,stars:s.relicStars,originals:s.relicLifetime?.items?.map(({id,species,source})=>({id,species,source}))??[],stones:s.spiritStones,essence:s.relicEssence,tokens:s.immortalSeekTokens,crystals:s.refineCrystals??null,queue:s.queuedCuratedPicks?.length??0,head:s.pendingCuratedPick?.optionIds??null,pills:s.pills,herbs:s.herbs});
const paid=s=>[s.stones,s.essence,s.tokens,s.crystals,s.pills,s.herbs,s.originals,s.head,s.queue,s.stars,s.owned,s.paid];
async function snap(io,tag){const s=await io.stateAt(tag),p=projection(s);io.step(tag,{...p,rawSha256:sha(JSON.stringify(s))});return p;}
async function inHub(io){await io.at('.hub-mountain').waitFor();await io.page.waitForFunction(k=>!!localStorage.getItem(k),mainKey);}
async function closeIntro(io){const enter=io.at('.scene-intro-enter');if(await enter.waitFor({timeout:850}).then(()=>true,()=>false))await io.use(enter);}
async function navigate(io,scene){const direct=io.at('[data-hub-entry="'+scene+'"],[data-hub-entry="dock-'+scene+'"]').filter({visible:true}).first();
  if(await direct.isVisible())await io.use(direct);else{await io.use(io.at('[data-hub-entry="gates"]').filter({visible:true}).first());await io.use(io.at('[data-route="'+scene+'"]').filter({visible:true}).first());}
  await closeIntro(io);
}
async function settle(io){const t=io.at('[data-outcome]');await t.waitFor({timeout:180000});return {result:await t.getAttribute('data-outcome'),hp:Number(await t.getAttribute('data-remaining-hp')),enemyHp:Number(await t.getAttribute('data-remaining-enemy-hp')),ticks:Number(await t.getAttribute('data-ticks')),floor:await io.at('[data-tower-floor]').first().getAttribute('data-tower-floor')};}
async function enterNext(io,fn){await fn();await io.at('[data-outcome]').waitFor({state:'detached'});return settle(io);}
async function power(io,mode){await io.use('[aria-label="存档与设置"]');await io.use('[data-save-tab=power]');await io.use('[data-power='+mode+']');await io.at('html[data-ink-power='+mode+']').waitFor({state:'attached'});await io.use(io.at('dialog[data-sheet="shell:save"]').getByRole('button',{name:'关闭弹窗'}));io.profile.power=mode;}
async function tower(io,seed){
  await io.page.goto(origin);await inHub(io);
  const fresh=await snap(io,'initial');assert.equal(fresh.best,0);assert.deepEqual(fresh.owned,['relic_wooden_sword']);assert.equal(fresh.meditation,null);
  await power(io,modes[seeds.indexOf(seed)]);await io.shot('silent-hub');
  await navigate(io,'combat');await io.use('[data-tower=options]');const auto=io.at('[data-tower=auto]');
  if(await auto.getAttribute('aria-pressed')==='true')await io.use(auto);
  await io.use('[data-guide=tower-enter]');const first=await settle(io);io.step('unassisted-empty-input',first);await io.shot('first-fight');
  assert.equal(first.result,'loss','document a genuine unsuccessful attack');assert.equal(Number(first.floor),5);const lost=await snap(io,'failed');
  assert.equal(lost.best,4);assert.equal(lost.gear,fresh.gear);
  await io.use('[data-tower=prepare]');const kit=io.at('dialog[data-sheet="combat:prepare"]');const plan=kit.locator('[data-tower=auto]');
  assert.equal(await plan.getAttribute('aria-pressed'),'false');await io.use(plan);await io.shot('free-plan');
  const noCost=await snap(io,'prepared');assert.deepEqual(paid(noCost),paid(lost),'preparation must not spend or give');
  const second=await enterNext(io,()=>io.use(kit.locator('[data-tower=ready]')));io.step('recovery-same-floor',second);assert.equal(Number(second.floor),5);assert.equal(second.result,'win');
  const won=await snap(io,'first-paid-win');assert.equal(won.best,5);assert.equal(won.gear,fresh.gear);
  const drops=io.at('[data-try-relic]'),ids=await drops.evaluateAll(a=>a.map(b=>b.dataset.tryRelic));assert.equal(ids.length,2,'two distinct goods actually arrived');assert.equal(new Set(ids).size,2);assert(ids.every(x=>won.owned.includes(x)));
  await io.shot('two-drops');const item=ids.find(x=>x.includes('silk_sword'))??ids[0];await io.use('[data-try-relic="'+item+'"]');const trial=io.at('dialog[aria-label="同层试装"]');await trial.waitFor();assert.equal(await trial.locator('[data-preview]').getAttribute('data-preview'),item);await io.shot('same-floor-preview');
  const touch=io.profile.input==='touch',choice=touch?'equip':'keep';await io.use(trial.locator('[data-trial='+choice+']'));const dec=await snap(io,choice);
  assert.equal(dec.gear,touch?item:fresh.gear);assert.deepEqual(paid(dec),paid(won));
  const third=await enterNext(io,()=>io.use(trial.locator('[data-trial=retry]')));io.step('decided-rematch',third);
  const repeated=await snap(io,'rematch');assert.equal(Number(third.floor),5);assert.deepEqual(paid(repeated),paid(dec),'replaying a settled floor must not pay another item');await io.shot('same-floor-rematch');
  await io.page.reload();await inHub(io);const loaded=await snap(io,'reloaded');assert.equal(loaded.gear,dec.gear);assert.deepEqual([loaded.stars,loaded.originals,loaded.owned],[repeated.stars,repeated.originals,repeated.owned]);
  io.step('observed',{seed,firstPaid:ids,selected:item,decision:choice,first,second,third});
}
// The sword was collected during floors 1–4, even if the boss defeats the beginner.
// Exercise *that* earned sword before the first boss win; never manufacture a loadout.
async function memory(io){
  await io.page.goto(origin);await inHub(io);await snap(io,'blank');
  await navigate(io,'combat');await io.use('[data-tower=options]');const auto=io.at('[data-tower=auto]');if(await auto.getAttribute('aria-pressed')==='true')await io.use(auto);
  await io.use('[data-guide=tower-enter]');const a=await settle(io);assert.equal(a.result,'loss');const before=await snap(io,'initial-loss');
  const item='relic_silk_sword',trial=io.at('dialog[aria-label="同层试装"]');
  assert(before.owned.includes(item));await io.use('[data-try-relic="'+item+'"]');await io.shot('before-silk-action');await io.use(trial.locator('[data-trial=equip]'));
  const changed=await snap(io,'silk-selected');assert.equal(changed.gear,item);assert.deepEqual(paid(before),paid(changed));
  const ab=await enterNext(io,()=>io.use(trial.locator('[data-trial=retry]')));await io.shot('silk-no-input');
  const silk=await snap(io,'after-silk');io.step('counterfactual',{woodNoInput:a,silkNoInput:ab,changed:'weapon only, zero spend; independent fight; assistance still off'});
  if(ab.result==='loss'){
    await io.use('[data-tower=prepare]');const kit=io.at('dialog[data-sheet="combat:prepare"]');const au=kit.locator('[data-tower=auto]');assert.equal(await au.getAttribute('aria-pressed'),'false');await io.use(au);
    const won=await enterNext(io,()=>io.use(kit.locator('[data-tower=ready]')));assert.equal(won.result,'win');await snap(io,'no-spend-silk-recovered');
  }
  await io.shot('departing');const departing=await snap(io,'departing');assert.equal(departing.best,5);
  await io.page.goto('about:blank');await io.page.clock.setFixedTime(when+28800000);await io.page.goto(origin);const d=io.at('dialog[data-sheet="shell:offline"]'),q=io.at('.quiet-return');await q.or(d).first().waitFor();if(await q.isVisible())await io.use(q);await d.waitFor();
  const primary=d.locator('button.return-main');assert.equal(await primary.count(),1);const dest=(await primary.innerText()).trim();await io.shot('eight-hours-later');
  const opened=await snap(io,'resumed');assert.equal(opened.gear,item);assert(departing.originals.every(x=>opened.originals.some(y=>y.id===x.id)));
  await io.use(primary);await d.waitFor({state:'detached'});await io.shot('after-return-action');await io.page.reload();await inHub(io);assert(!await q.isVisible()&&!await d.isVisible());
  const verified=await snap(io,'refreshed');assert.deepEqual([verified.gear,verified.originals,verified.pills],[opened.gear,opened.originals,opened.pills]);io.step('resumed-once',{action:dest,elapsedSec:28800,preReturnFloor:departing.best,afterReturnFloor:opened.best,savedBefore:silk.gear,limit:'The visible next action is a present-state suggestion, not reconstruction of unsaved visit telemetry.'});
}
const older=JSON.stringify({...JSON.parse(vectors.fixtures['original-foundation']),mainQuest:{first_meridian:'claimed',tower_two:'claimed',small_cycle:'claimed',foundation:'claimed'},unlockedMeridians:['dantian','qi_1','qi_2','sword_1','spirit_1','small_cycle'],bestTowerWave:5,towerRewardWave:5,towerPeakWave:5,imprintedSweepWave:5,pendingCuratedPick:null,queuedCuratedPicks:[],lastSavedAt:when});
await writeFile(join(dir,'old-no-personal-meditation.v21.json'),older);
async function old(io){
  await io.importSave(older);const before=await snap(io,'old-import');assert.equal(before.meditation,null);assert.equal(before.realm,2);
  const story=io.page.getByRole('button',{name:/^仙途录/}).filter({visible:true}).first();await io.use(story);const d=io.at('dialog[data-sheet="shell:story"]');await d.waitFor();await io.use(d.getByRole('button',{name:/^主线(\s|$)/}));await io.shot('four-of-five');
  assert.match(await d.innerText(),/4\s*\/\s*5/);const claim=io.profile.input==='touch';const dest=d.getByRole('button',{name:/亲手吐纳|前往.*吐纳|前往.*丹田/}).first();
  if(claim){await io.use(d.locator('summary').filter({hasText:'旧档补领'}));await io.use(d.getByRole('button',{name:/确认补领/}));}
  else {await io.use(d.locator('summary').filter({hasText:'本章行迹'}));if(await dest.isVisible())await io.use(dest);else await io.use(d.getByRole('button',{name:'关闭弹窗'}));const act=io.at('button[data-guide=dantian]').filter({visible:true}).first();await io.use(act);}
  await io.page.waitForFunction(([k,status])=>JSON.parse(localStorage.getItem(k)).mainQuest.meditate===status,[mainKey,claim?'archived':'claimed']);
  const after=await snap(io,claim?'compensated':'hand-meditated');assert.equal(after.stones-before.stones,8);
  await io.page.reload();await inHub(io);await io.use(story);await d.waitFor();await io.use(d.getByRole('button',{name:/^主线(\s|$)/}));await io.shot('after-refresh');assert.match(await d.innerText(),/5\s*\/\s*5/);
  assert.equal(await d.locator('summary').filter({hasText:'旧档补领'}).count(),0);const read=await snap(io,'claimed-once');assert.equal(read.stones,after.stones);if(claim){await io.use(d.getByRole('button',{name:'关闭弹窗'}));await io.use(io.at('button[data-guide=dantian]').filter({visible:true}).first());const personal=await snap(io,'breathed-after-compensation');assert.equal(personal.stones,after.stones,'compensated player must not receive a second eight');}io.step('old-evidence',{synthetic:true,route:claim?'native-compensation':'native-personal-meditation',status:after.meditation,delta:8});
}
async function returning(io){await io.importSave(vectors.fixtures.gold);const before=await snap(io,'leaving');
  await io.page.goto('about:blank');await io.page.clock.setFixedTime(when+28800000);await io.page.goto(origin);
  const d=io.at('dialog[data-sheet="shell:offline"]'),q=io.at('.quiet-return');await q.or(d).first().waitFor();if(await q.isVisible())await io.use(q);await d.waitFor();await io.shot('return-expanded');
  const a=d.locator('button.return-main');assert.equal(await a.count(),1);const dest=await a.innerText(),during=await snap(io,'settled');const more=d.locator('button[aria-controls=return-ledger-rows]');if(await more.isVisible())await io.use(more);await io.shot('return-materials');await io.use(a);await d.waitFor({state:'detached'});await io.shot('actual-destination');
  await io.page.reload();await inHub(io);assert(!await q.isVisible()&&!await d.isVisible());const after=await snap(io,'second-open');assert.deepEqual([after.originals,after.owned,after.pills,after.essence],[during.originals,during.owned,during.pills,during.essence]);io.step('reported',{elapsed:28800,action:dest,initial:before.paid,after:during.paid});
}
// A genuine pagehide invokes the production autosave. Reopen with the same wall time as
// the already settled receipt: an older timestamp must not make the last hour payable.
async function rollback(io){
  await io.importSave(vectors.fixtures.gold);
  const gold=await io.main(),end=when+28800000;
  await io.page.goto('about:blank');await io.page.clock.setFixedTime(end);await io.page.goto(origin);await inHub(io);
  const d=io.at('dialog[data-sheet="shell:offline"]'),q=io.at('.quiet-return');await d.or(q).first().waitFor();
  if(await q.isVisible())await io.use(q);await d.waitFor();await io.shot('eight-hours-settled');await io.use(d.getByRole('button',{name:'关闭弹窗'}));await d.waitFor({state:'detached'});
  const credited=await io.stateAt('credited-before-rollback');
  await io.page.clock.setFixedTime(end-3600000);await io.page.goto('about:blank');
  const key=(await io.context.storageState()).origins.find(s=>s.origin===origin).localStorage.find(r=>r.name===mainKey);
  assert(key,'persisted high-water snapshot unavailable');const high=JSON.parse(key.value);
  await writeFile(join(dir,io.profile.label+'-actual-pagehide.v21.json'),key.value);
  await io.page.clock.setFixedTime(end);await io.page.goto(origin);await inHub(io);
  // A valid negative path is the actual offline summary, not an elapsed short timeout.
  const reopened=await io.stateAt('reopened-same-time');
  // V21 intentionally strips transient receipts: inspecting the stored field alone is NOT proof.
  const receipt=await q.or(d).first().waitFor({state:'visible',timeout:1400}).then(()=>true,()=>false);
  let visibleSummary=null,duplicateSeconds=0;
  if(receipt){if(await q.isVisible())await io.use(q);await d.waitFor();visibleSummary=(await d.innerText()).replace(/\s+/g,' ').slice(0,600);const hours=visibleSummary.match(/(\d+(?:\.\d+)?)\s*小时/);duplicateSeconds=hours?Number(hours[1])*3600:null;}
  await io.shot(receipt?'duplicate-return':'no-second-return');
  const result={goldAt:gold.lastSavedAt,end,creditedAt:credited.lastSavedAt,highWater:high.lastSavedAt,
    walletFirst:credited.spiritStones,walletAgain:reopened.spiritStones,towerFirst:credited.bestTowerWave,towerAgain:reopened.bestTowerWave,
    qBefore:credited.qi,qAgain:reopened.qi,pillsFirst:credited.pills,pillsAgain:reopened.pills,
    repeatedReceipt:receipt,duplicateSeconds,visibleSummary,persistedTransientReceipt:!!reopened.pendingOfflineSummary};
  io.step('clock-rollback-reopen',result);if(phase==='round2'){
    assert(high.lastSavedAt>=end,'return.autosave.highWater');assert.equal(receipt,false,'return.duplicate.afterClockRollback');
    assert(reopened.qi-credited.qi<Math.max(1000,(credited.qi-gold.qi)/1000),'return.secondPayout.exceedsLiveFrameAllowance');
    assert.deepEqual([reopened.pills,reopened.sweepSerial],[credited.pills,credited.sweepSerial],'return.duplicate.resultAfterClockRollback');
  }
}
// The cloud headless shell has no OS window minimize. Send the same visibility signal
// to a real running game, count its foreground and hidden on-screen base paints, then
// exercise a genuine native pagehide separately. Neither path writes a reward or edits a save.
async function powerProbe(io,slot){
  const mode=modes[seeds.indexOf(slot)];
  await io.context.addInitScript(()=>{
    const ctrl={hidden:false,frames:0,hiddenFrames:0,observed:[],native:[]};
    window.__journeyDraw=ctrl;
    const d=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(...args){
      if(this.canvas.isConnected&&this.canvas.matches('[data-ink="canvas"]')&&args.length===3&&args[1]===0&&args[2]===0){
        ctrl.frames++;if(document.hidden)ctrl.hiddenFrames++;
      }return d.apply(this,args);
    };
    window.addEventListener('visibilitychange',e=>{const r={trusted:e.isTrusted,hidden:document.hidden};ctrl.observed.push(r);if(e.isTrusted&&location.protocol==='http:'){ctrl.native.push(r);sessionStorage.setItem('v824:probe:native',JSON.stringify(ctrl.native));}});
  });
  let input='original blank character, generated by the product';
  if(process.env.V8_POWER_INPUT){
    const raw=await readFile(process.env.V8_POWER_INPUT,'utf8');assert.equal(sha(raw),'6b83c1540e1140cc7783803cf5c69fad7093414f62d96fa3d51be9bf52618eaf','power.input.expectedNaturalSeed17');
    await io.importSave(raw);input='reopened original seed17 V21 immediately after first boss defeat; raw SHA256 '+sha(raw);
  }else{await io.page.goto(origin);await inHub(io);}
  await power(io,mode);await navigate(io,'combat');await io.use('[data-tower=options]');const auto=io.at('[data-tower=auto]');
  if(await auto.getAttribute('aria-pressed')!=='true')await io.use(auto);
  await io.use('[data-guide=tower-enter]');await io.page.waitForFunction(()=>window.__journeyDraw.frames>=3);
  const before=await io.page.evaluate(()=>window.__journeyDraw.frames);
  await io.page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'hidden'});document.dispatchEvent(new Event('visibilitychange',{bubbles:true}));});
  const begin=await io.page.evaluate(()=>({at:performance.now(),n:window.__journeyDraw.frames}));await io.page.waitForTimeout(1050);const stop=await io.page.evaluate(()=>({at:performance.now(),n:window.__journeyDraw.frames,hidden:document.hidden}));
  assert(stop.hidden&&stop.n===begin.n,'hidden.paint.continued');
  await io.page.evaluate(()=>{Reflect.deleteProperty(document,'hidden');Reflect.deleteProperty(document,'visibilityState');document.dispatchEvent(new Event('visibilitychange',{bubbles:true}));});
  await io.page.waitForFunction(n=>window.__journeyDraw.frames>n,stop.n);
  const done=await settle(io);const state=await snap(io,'settled-in-profile');await io.shot('profile-boss');
  const hooks=await io.page.evaluate(()=>({...window.__journeyDraw,viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,mode:document.documentElement.dataset.inkPower}));
  // Browser-generated visibility events across actual navigation, distinct from controlled signal.
  const ctx=io.context;await io.page.goto('about:blank');await io.page.goto(origin);await inHub(io);
  const native=await io.page.evaluate(()=>JSON.parse(sessionStorage.getItem('v824:probe:native')||'[]'));assert(native.some(e=>e.trusted&&e.hidden),'native.navigation.hidden');
  io.step('power-proof',{mode,input,tape:'fixed seed17 and native auto only',result:done,payout:[state.owned,state.originals,state.stars,state.essence],scope:'visibility injection; real App listener and real Chromium canvas. Native navigation separately observed. Not an OS power reading.',
    hiddenMs:Math.round(stop.at-begin.at),drawsWhileHidden:stop.n-begin.n,positiveBefore:before,positiveAfter:hooks.frames-stop.n,events:hooks.observed,native,contextCount:(await ctx.pages()).length});
}
// Fixed wall-clock revisits, not 30 continuous minutes of passive foreground or thirty
// minutes of active play. The paired policies differ by real player input only.
async function opening(io){
  await io.page.goto(origin);await inHub(io);const quiet=io.profile.input==='touch',track=io.page.getByRole('button',{name:/^仙途录/}).filter({visible:true}).first(),story=io.at('dialog[data-sheet="shell:story"]');
  const samples=[];
  async function read(m,tag){
    const state=await io.stateAt('minute-'+m+'-'+tag),gate=io.at('.hub-mountain'),slip=io.at('[data-hub-entry=quest]').filter({visible:true});
    const silent=await gate.getAttribute('data-quiet')==='true',count=await slip.count();assert(count<=1);const label=count?(await slip.innerText()).trim():null;
    samples.push({m,tag,silent,count,label,earned:state.mainQuest.meditate??null,meridians:state.unlockedMeridians,realm:state.realmIndex,systems:state.unlockedSystems,qi:state.qi,stones:state.spiritStones});
    await io.shot('minute-'+m+'-'+tag);
    return state;
  }
  await read(0,'before');
  if(quiet){await io.use(track);await io.use(story.locator('summary').filter({hasText:'仙山追踪'}));await io.use(story.getByRole('button',{name:'自由修行',exact:true}));if(await story.isVisible())await io.use(story.getByRole('button',{name:'关闭弹窗'}));await io.at('.hub-mountain[data-quiet=true]').waitFor();await read(0,'player-chose-quiet');}
  else {await io.use(io.at('button[data-guide=dantian]').filter({visible:true}));await io.page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).mainQuest.meditate==='claimed',mainKey);await read(0,'after-real-breath');}
  for(const min of [3,10,20,30]){
    await io.page.goto('about:blank');await io.page.clock.setFixedTime(when+min*60000);await io.page.goto(origin);await inHub(io);
    const d=io.at('dialog[data-sheet="shell:offline"]'),letter=io.at('.quiet-return');
    if(await letter.isVisible())await io.use(letter);if(await d.isVisible())await io.use(d.getByRole('button',{name:'关闭弹窗'}));
    const state=await read(min,'reopened');
    if(quiet){assert.equal(state.mainQuest.meditate,undefined,'passive gain is not mastery');const r=samples.at(-1);assert(r.silent&&r.count===0,'quiet visit must not reopen teaching');}
    if(min===3&&!quiet){
      await navigate(io,'meridian');const n=io.at('[data-guide=meridian-qi_1]').filter({visible:true}).first();await n.waitFor();await io.use(n);
      const confirm=io.page.getByRole('button',{name:/冲开此穴|确认冲穴/}).filter({visible:true}).first();if(await confirm.isVisible())await io.use(confirm);
      await io.page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).unlockedMeridians.includes('qi_1'),mainKey);await io.shot('minute-three-node-opened');
    }
  }
  io.step('opening-snapshots',{mode:quiet?'personal-quiet-passive':'active-breath-node-revisit',wallClock:'0,3,10,20,30 minute fixed revisits; tabs closed between',samples});
}
// Win three before stopping the passing screen; the same real foreground store keeps
// ticking. Crossing four on the idle path is deliberately NOT recorded as a manual win.
async function mixed(io){
  await io.page.goto(origin);await inHub(io);const blank=await snap(io,'blank');
  await navigate(io,'combat');await io.use('[data-tower=options]');const auto=io.at('[data-tower=auto]');if(await auto.getAttribute('aria-pressed')!=='true')await io.use(auto);
  await io.use('[data-guide=tower-enter]');
  const stop=io.at('.vt-stage[data-tower-flow=passing][data-tower-floor="3"] .tf-stop');await stop.waitFor({timeout:120000});await io.use(stop);
  const atFour=io.at('.vt-gate[data-tower-floor="4"]');await atFour.waitFor();const stopped=await snap(io,'stopped-after-three');
  assert.equal(stopped.best,3,'actual first three wins; right to silk not yet paid');assert.deepEqual(stopped.owned,blank.owned);await io.shot('three-then-stop');
  // The gate remains at the player's chosen floor, even when the real tick moves the frontier.
  await io.page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).bestTowerWave>=4,mainKey,{timeout:65000});
  const bank=await snap(io,'naturally-crossed-four');assert.equal(bank.best,4);assert.deepEqual(bank.owned,blank.owned,'precondition: auto crossed four without granting the original');await io.shot('auto-four-no-item');
  await io.use(atFour.locator('[data-guide=tower-enter]'));const won=await settle(io);assert.equal(won.floor,'5');assert.equal(won.result,'win');
  const after=await snap(io,'first-manual-five');const drops=await io.at('[data-try-relic]').evaluateAll(a=>a.map(x=>x.dataset.tryRelic));await io.shot('actual-mixed-receipt');
  await io.use('[data-tower=rematch]');await io.at('.vt-gate[data-tower-floor="5"]').waitFor();await io.use('[data-guide=tower-enter]');const repeat=await settle(io);
  assert.equal(repeat.result,'win');const again=await snap(io,'repeat-manual-five');assert.deepEqual([again.owned,again.originals,again.stars],[after.owned,after.originals,after.stars]);await io.shot('repeat-no-extra');
  await io.page.reload();await inHub(io);const fresh=await snap(io,'reopened');assert.deepEqual(fresh.originals,after.originals);
  const silk=after.originals.find(x=>x.species==='relic_silk_sword');
  io.step('mixed-source',{product:true,fromBlank:true,stoppedAt:stopped.best,tickAdvancedTo:bank.best,noSilkAfterTick:!bank.owned.includes('relic_silk_sword'),firstResult:won,repeat,actualOffers:drops,rights:after.originals,restoredSource:silk?.source??null,repeatIds:fresh.originals.map(x=>x.id)});
  if(phase==='round2'){assert.deepEqual([...drops].sort(),['relic_iron_cleaver','relic_silk_sword']);assert.match(silk?.source??'',/missed-fourth/,'source.fifth.restoredMissedFourth');}
}
let browser;
try {
  browser=await req(process.env.PW_PATH??'playwright').chromium.launch({executablePath:process.env.CHROME||undefined,args:['--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-renderer-backgrounding']});report.chromium=browser.version();
  const names=selection.length?selection:['tower','memory','old','return','rollback','power','opening','mixed'],jobs=names.flatMap(n=>(n==='tower'||n==='power'?seeds:[17]).flatMap(seed=>[false,true].map(phone=>({n,seed,phone}))));
  const queue=[...jobs];const workers=Number(process.env.V8_JOBS??2);
  await Promise.all(Array.from({length:Math.max(1,Math.min(6,workers))},async()=>{while(queue.length){
    const {n,seed,phone}=queue.shift(),name=(phone?'phone':'desktop')+'-'+n+'-'+seed;const io=await setup(browser,origin,dir,name,phone,when,report.errors,report.warnings);io.profile.seed=n==='power'?17:seed;report.profiles.push(io.profile);
    await io.context.addInitScript(n=>{let x=n;Math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/2**32);},io.profile.seed);
    if(phase==='round2'){
      // Reports and trial cards enter with opacity; a mid-fade photograph conceals the actual interface.
      const photograph=io.shot;io.shot=async label=>{await io.at('.ink-enter,[data-outcome],dialog[open]').evaluateAll(nodes=>Promise.race([Promise.all(nodes.flatMap(n=>n.getAnimations().filter(a=>a.effect&&a.effect.getTiming().iterations===1&&a.playState==='running').map(a=>a.finished.catch(()=>{})))),new Promise(r=>setTimeout(r,550))]));return photograph(label);};
    }
    const start=performance.now(),use=io.use;io.profile.inputs=[];io.use=async a=>{const l=typeof a==='string'?io.at(a):a;const stat=await l.evaluate(el=>({label:el.getAttribute('aria-label')||el.textContent?.trim().slice(0,80),key:el.getAttribute('data-guide')||el.getAttribute('data-tower')||el.getAttribute('data-trial')}));await use(a);io.profile.inputs.push({ms:Math.round(performance.now()-start),...stat});};
    try {if(n==='tower')await tower(io,seed);else if(n==='memory')await memory(io);else if(n==='mixed')await mixed(io);else if(n==='opening')await opening(io);else if(n==='power')await powerProbe(io,seed);else if(n==='rollback')await rollback(io);else if(n==='old')await old(io);else if(n==='return')await returning(io);else throw Error('unknown scenario: '+n);io.profile.pass=true;}
    catch(e){report.errors.push([name,String(e)]);console.error(name,String(e));await io.shot('failure').catch(()=>{});await io.stateAt('failure').catch(()=>{});await io.page.locator('body').innerText({timeout:1000}).then(t=>writeFile(join(dir,name+'-failure.txt'),t.slice(-10000))).catch(()=>{});}
    finally {io.profile.elapsedMs=Math.round(performance.now()-start);await io.context.close();}
  }}));assert.deepEqual(report.errors,[]);if(names.includes('power')){const powerRows=report.profiles.flatMap(p=>p.steps.filter(x=>x.id==='power-proof'));assert.equal(powerRows.length,6);for(const row of powerRows){assert.deepEqual(row.result,powerRows[0].result,'same fixed tape should not depend on power or screen');assert.deepEqual(row.payout,powerRows[0].payout,'power must not affect payout');}}report.complete=true;
}finally{await browser?.close();await server.close();await writeFile(join(dir,'run.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({dir,complete:!!report.complete,errors:report.errors.length}));}
