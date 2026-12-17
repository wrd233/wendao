// No game save or personal filesystem is read. All Date/random overrides live in this one Node process.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
const file=(s)=>fileURLToPath(new URL(s,import.meta.url));
const built=await build({absWorkingDir:file('../../../'), entryPoints:[file('diagnosis-ports.ts')],bundle:true,
  platform:'node',target:'node24',format:'esm',write:false,logLevel:'silent',plugins:[{
    name:'temporary-root-reward-seam',
    setup(b) { b.onLoad({filter:/[/\\]store[/\\]worldStore\.ts$/},async args=>{
      const source=await readFile(args.path,'utf8'), seam='const next = recordMasterVictory(state, masterId, signed);';
      assert.equal(source.split(seam).length,2,'one actual native arena settlement');
      return {contents:source.replace(seam,'const next = globalThis.__v822Reward ? globalThis.__v822Reward(state,masterId,signed) : recordMasterVictory(state,masterId,signed);'),loader:'ts'};
    });}
  }]});
const t=1777000000000; Date.now=()=>t; Math.random=()=>.5;
const transientStorage=new Map(); // isolated adapter for the original V21 save writer in the headless sword-deck path
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>transientStorage.get(k)??null,setItem:(k,v)=>transientStorage.set(k,String(v)),removeItem:k=>transientStorage.delete(k)}});
const e=await import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].contents).toString('base64'));
const get=e.store.getState, set=e.store.setState;
const realm=(r,patch={})=>({...e.createInitialState(t),realmIndex:r,unlockedSystems:e.REALMS[r].unlocksSystems.slice(),
  soundEnabled:false,screenShakeEnabled:false,...patch});
const doc=(s)=>JSON.parse(e.serializeSave(s,t));
const restore=(s)=>{const r=e.parseSave(e.serializeSave(s,t),t);assert(r,'V21 round trip');return r};
const tests=[];
function scenario(id,detour) {
  Math.random=e.seededRandom(8131);
  const actions=[];const step=(label,fn)=>{const outcome=fn();assert.notEqual(outcome,false,label);actions.push(label)};
  const init=(s)=>{set({...s,saveStatus:'ready',saveEpoch:61});assert.equal(e.readDaoFrontier(get(),id).tier,0);};
  const fight=(form,floor=1)=>{const s=get();assert(e.swordForms(s)[form==='sword'?'flying_sword':'heavy_melee'].learned,'player form gate');const setup=s.beginInk({form,stance:'A',auto:true},floor);assert(setup);
    assert(get().launchInk(setup));const r=e.runInkDuel(setup);assert(r.won,'clean floor one');assert(get().settleInk(setup,r));simSeconds+=r.ticks/e.ARENA_HZ;};
  let simSeconds=0;
  switch(id) {
  case 'gear_soul': {
    const s=realm(2,{spiritStones:1300,relicEssence:80,relicSpiritExp:{relic_wooden_sword:100}});
    init(s);
    assert(!e.swordForms(get()).heavy_melee.learned,'fresh heavy must be locked');
    for(let floor=1;floor<=5;floor++)step('tower:sword:'+floor,()=>fight('sword',floor));
    assert(get().ownedRelics.includes('relic_iron_cleaver'));assert(e.swordForms(get()).heavy_melee.learned);
    if(detour)step('repeat:sword:1',()=>fight('sword'));
    step('tower:blade:1',()=>fight('blade'));
    step('bind:owned-wood',()=>get().setNatalWeapon('relic_wooden_sword'));
    step('forge:tier1:pay',()=>get().upgradeNatalWeapon('relic_wooden_sword'));break;
  }
  case 'meridian_innate': {
    const s=realm(1,{qi:11000});init(s);
    if(detour){step('try:small-cycle-without-parents',()=>{get().unlockMeridian('small_cycle');assert(!get().unlockedMeridians.includes('small_cycle'))});}
    for(const n of e.MERIDIAN_NODES.filter(n=>!['dantian','mingmen'].includes(n.id)))
      step('open:'+n.id,()=>{get().unlockMeridian(n.id);assert(get().unlockedMeridians.includes(n.id),n.id)});break;
  }
  case 'alchemy_sage': {
    const s=realm(4,{herbs:{green_spirit_grass:2},spirit:150});init(s);
    step('fierce:craft',()=>{get().setFireMode('fierce');get().craftPillNow();assert(get().alchemy.batch)});
    if(detour)step('suppress:too-early',()=>{get().suppressFurnaceWithSpirit();assert(get().alchemy.batch)});
    for(let i=0;i<200 && get().alchemy.batch && !e.canSuppress(get().alchemy.batch,get().spirit);i++){get().tick(.04);simSeconds+=.04;}
    step('suppress:gold-window',()=>{get().suppressFurnaceWithSpirit();assert.equal(get().daoEvidence.manualBrews,1)});break;
  }
  case 'market_tycoon': {
    const s=realm(3,{spiritStones:1_000_000,discoveredCodex:[...e.CODEX_SYNERGIES[0].requiredCodexIds]});init(s);
    // Real merchandise generation under a fixed draw tape; a qualifying item lives in the oddity slot.
    const rng=Math.random;Math.random=()=>0;try{step('reroll:open-oddity',()=>get().rerollBazaar('stones'));}finally{Math.random=rng}
    assert(get().bazaar.oddity);
    if(detour)step('ordinary:locked-not-proof',()=>{assert(get().toggleLockBazaarSlot(0));assert(get().buyBazaarSlot(0));assert(!get().daoEvidence.lockedPurchase)});
    step('lock:oddity',()=>get().toggleLockBazaarSlot(6));
    step('buy:locked-oddity',()=>get().buyBazaarSlot(6));break;
  }
  case 'cave_world': {
    const s=realm(2,{spiritStones:3000,caveGrid:e.createEmptyCaveGrid()});init(s);
    if(detour)step('temple-outside-grid:refused',()=>{assert.equal(get().placeCaveBuilding(-1,1,'spirit_spring'),false)});
    // Two plots share a water and a fire neighbour. Four distinct cells, two real patterns.
    for(const [row,col,building] of [[1,1,'spirit_spring'],[0,1,'herb_plot'],[1,2,'herb_plot'],[0,2,'pill_furnace_node']])
      step('build:'+row+':'+col+':'+building,()=>get().placeCaveBuilding(row,col,building));break;
  }
  case 'talent_sovereign': {
    const s=realm(5,{talentPoints:25,talentPointsEarned:25});init(s);
    if(detour) step('point:independent-path-foundation',()=>{assert(get().unlockTalent('path_breath'));assert(get().unlockTalent('path_foundation'))});
    if(!get().unlockedTalents.includes('path_breath'))step('point:path_breath',()=>get().unlockTalent('path_breath'));
    // Prefer the earliest available palace fork over unrelated nodes. Trial consumes real points only.
    const order=['sword_pair','sword_warmth','sword_break',...e.TALENT_NODES.filter(x=>x.exclusiveGroup==='sword').map(x=>x.id),
      ...e.TALENT_NODES.filter(x=>x.branch==='sword').map(x=>x.id)];
    for(let i=0;i<12&&!e.daoTierStatus(get(),id).ready;i++){
      const pick=order.find(key=>get().unlockTalent(key));assert(pick,'no legal sword-palace rank');actions.push('point:'+pick);
    }break;
  }
  case 'sect_court': {
    const s=realm(5,{bestTowerWave:5,imprintedSweepWave:5});init(s);
    if(detour)step('switch-back-to-idle',()=>{get().assignCloneJob(0,'travel');get().assignCloneJob(0,'idle')});
    step('assign:travel',()=>get().assignCloneJob(0,'travel'));step('assign:tower',()=>get().assignCloneJob(1,'tower'));
    simSeconds=720;step('wait:720s',()=>{const r=e.calculateOfflineProgress(get(),720,e.seededRandom(577));set(r.nextState)});
    step('reply:escort',()=>{const n=get().clones.notices.find(x=>x.eventId==='robber_pass');assert(n,'robber letter');get().settleJourney(n.serial,{choice:'escort'});});
    break;
  }}
  assert(e.readDaoFrontier(get(),id).canAdvance,'tier is legal '+id+' '+JSON.stringify(e.daoTierStatus(get(),id)));
  step('advance:'+id,()=>get().advanceDaoTier(id));
  const restored=restore(get());assert.equal(restored.daoTiers[id],1);
  assert(!e.readDaoFrontier(restored,id).canAdvance||e.daoTierStatus(restored,id).ready);
  return {id,variant:detour?'detour':'direct',origin:'controlled-entry-before-first-proof',actions,simSeconds:+simSeconds.toFixed(2),
    realm:restored.realmIndex,tier:restored.daoTiers[id],identity:restored.natalWeaponId,stones:restored.spiritStones,
    next:e.readDaoFrontier(restored,id).route?.reason,nextClosed:e.readDaoFrontier(restored,id).proofs.filter(x=>!x.met).map(x=>x.action)};
}
for(const id of e.DAO_IDS)for(const detour of [false,true]){tests.push(scenario(id,detour))}

// Replay the same controller, not a fabricated win callback. Save/resume is between strikes.
function pilot(duel) {
  assert(duel,'duel available');
  let ticks=0;
  for(;ticks<60*240&&!duel.getHud().result;ticks++){
    const a=ticks/117;
    duel.setPointerTarget({x:470+250*Math.cos(a),y:260+150*Math.sin(a)});
    if(ticks%48===0){duel.castUltimate();duel.triggerDash()} if(ticks%63===0)duel.castStyleSkill();
    if(ticks%68===0)duel.triggerParry();duel.step();
  }
  const h=duel.getHud();return {result:h.result,ticks,hp:Math.round(h.playerHp),enemyHp:Math.round(h.opponentHp)};
}
function lastGate(){
  const r=e.REALMS[10], s=realm(10,{realmSubStage:2,qi:r.qiCap,spirit:r.breakthroughReq.spiritMin,
    spiritStones:r.breakthroughReq.spiritStones,towerManualFirstClears:[100],bestTowerWave:100,towerPeakWave:100,
    towerRewardWave:100,lifeManualTowerWave:100,imprintedSweepWave:100,
    daoEvidence:{verifiedLaws:['inverted_elements','double_pupil']},learnedLaws:['inverted_elements','double_pupil'],
    equippedLaws:['inverted_elements','double_pupil'],pocketCores:[{id:2,generation:2,qiPerSec:800,spiritPerSec:40,relicExpPerSec:.5}]});
  s.caveGrid[2][2]={row:2,col:2,buildingId:'pocket_core',pocketCoreId:2}; return s;
}
function endpoint() {
  const base=lastGate();set({...base,saveEpoch:82,saveStatus:'ready'});
  const before=e.readLifeBoundary(get());assert.equal(before.ascend,'mirror');assert.deepEqual(before.permittedSeals,[]);
  // This is the final old mixed gate, NOT any-one-of-three, even for an established specialist.
  // One variable: attendance policy (passive vs use already earned and openly available receipts).
  // Both start with the exact same pocket core/verified law and cover the same calendar span.
  const misplaced={...base,caveGrid:e.createEmptyCaveGrid(),equippedLaws:['inverted_elements']};
  set(misplaced);const spareCore=e.planOwnedFinalProof(get());assert.equal(spareCore.kind,'install-earned-core');
  const fullGrid=base.caveGrid.map(row=>row.map(c=>({...c,pocketCoreId:undefined,buildingId:'spirit_spring'})));
  assert.equal(e.planOwnedFinalProof({...misplaced,caveGrid:fullGrid,equippedLaws:base.equippedLaws}),null);
  const noSpend={essence:get().daoEssence,stones:get().spiritStones,laws:[...get().learnedLaws]};
  assert(get().installPocket(spareCore.id,spareCore.row,spareCore.col));
  const spareLaw=e.planOwnedFinalProof(get());assert.equal(spareLaw.kind,'equip-earned-law');
  assert(get().changeLaw(spareLaw.id));assert.deepEqual(noSpend,{essence:get().daoEssence,stones:get().spiritStones,laws:[...get().learnedLaws]});
  assert.equal(e.readLifeBoundary(get()).ascend,'mirror');
  const passive={...misplaced,...e.calculateOfflineProgress(misplaced,600,e.seededRandom(118)).nextState};
  assert.equal(e.readLifeBoundary(passive).ascend,'unavailable');
  const recoveryCandidate={actions:[spareCore,spareLaw],idle600:e.readLifeBoundary(passive).ascend,
    candidate:e.readLifeBoundary(get()).ascend,blockedIfGridFull:true,resourcesSpent:0};
  // Continue the longer trajectory from the fixed prepared snapshot; the candidates above are separate.
  set(base);
  const missing={};for(const [k,patch] of Object.entries({tower:{bestTowerWave:99},core:{pocketCores:[]},
    law:{equippedLaws:[]},spirit:{spirit:base.spirit-1},stones:{spiritStones:base.spiritStones-1}})){
    const b=e.readLifeBoundary({...base,...patch});assert.equal(b.ascend,'unavailable',k);
    missing[k]=b.gates?.requirement?.id ?? b.gates?.reason;
  }
  assert(!get().beginAscension());
  const mirror=pilot(get().createCultivationDuel('mirror'));
  const postMirror=get().ascensionMirrorCleared;
  assert.equal(postMirror,mirror.result==='victory');
  if(!postMirror) set({...base,ascensionMirrorCleared:true}); // separate legal late-life handoff; never call it a mirror win.
  assert(get().beginAscension());
  const trial0=get().ascensionTrial, noGuard=[];let idle=trial0;
  while(idle.hp>0&&noGuard.length<9){const x=e.advanceAscension(idle,idle.strikeTimeLeft);idle=x.trial;noGuard.push({hp:idle.hp,result:x.outcome});}
  assert.equal(idle.hp,0);assert.equal(e.completeAscension(get(),idle,e.createInitialState(t)),null);
  const strikes=[];
  for(let n=0;n<9;n++){
    const trial=get().ascensionTrial;
    assert(trial);
    // Real world tick has a 1s frame cap; do not discard a long wait in one call.
    while(get().ascensionTrial.strikeTimeLeft>.400001) get().tick(Math.min(.25,get().ascensionTrial.strikeTimeLeft-.4));
    get().defendAscension(n===0?'law':'spirit');
    assert(get().ascensionTrial.guard);
    const guarded=get().ascensionTrial;
    if(n===0){const s=restore(get());assert.deepEqual(s.ascensionTrial,guarded);set(s);}
    const dt=get().ascensionTrial.strikeTimeLeft;
    get().tick(dt);if(get().ascensionTrial?.guard===guarded.guard)get().tick(.000001);
    strikes.push({n:n+1,guard:guarded.guard,hp:get().ascensionTrial?.hp??null,region:e.readLifeBoundary(get()).region});
  }
  const pending=e.readLifeBoundary(get());assert(!get().beginMortalEpoch());
  const upper=restore(get());assert.equal(upper.realmIndex,11);assert.equal(upper.ascensionCount,1);set(upper);
  const afterReloadMayReturn=e.readLifeBoundary(get()).mayReturnToMortals;
  get().dismissAscensionResult();
  const open=e.readLifeBoundary(get());assert(open.mayReturnToMortals);
  const setup=get().beginInk({form:'sword',stance:'A',auto:true},101);
  assert(setup,'upper 101 open');assert(get().launchInk(setup));
  const fight=e.runInkDuel(setup);assert(get().settleInk(setup,fight));const seen=get().towerInk.seen.includes(101);
  const src=get().immortalSource;
  assert(get().beginMortalEpoch());const mortal=restore(get());assert.equal(mortal.ascensionCount,1);
  assert.equal(mortal.immortalSource,src);assert.equal(mortal.reincarnationCount,upper.reincarnationCount+1);
  return {origin:'constructed-mahayana-final-gate-not-a-first-life-duration',gates:missing,
    mirror,recoveryCandidate,postMirrorCheckpointUsed:!postMirror,noGuard,strikes,pendingResultReturnable:pending.mayReturnToMortals,afterReloadMayReturn,
    firstUpper:{realm:open.realm,epoch:open.epoch,firstRank:upper.immortalRank,sourceImmediately:upper.immortalSource,
      floor:setup.floor,reason:fight.reason,seconds:+(fight.ticks/e.ARENA_HZ).toFixed(2),seen},
    restart:{realm:mortal.realmIndex,life:mortal.reincarnationCount+1,epoch:mortal.ascensionCount,
      source:src,choices:mortal.pendingDestinyChoices.length,firstTower:mortal.bestTowerWave}};
}
const end=endpoint();

function factorial(policy,schedule,seed=17){
  Math.random=e.seededRandom(8131);const id='sect_court',s=realm(5,{bestTowerWave:5,imprintedSweepWave:5});
  set({...s,saveEpoch:97,saveStatus:'ready'});
  const jobs=[],rseed=e.seededRandom(7109);let elapsed=0,reward;
  const offer=()=>{const a=e.planFirstSectService(get(),schedule);if(!a) return false;
    get().assignCloneJob(a.slot,a.job);assert.equal(get().clones.slots[a.slot].job,a.job);jobs.push([elapsed,a.slot,a.job]);return true;};
  while(offer()){ /* accept only suggested vacant seats */ }
  globalThis.__v822Reward=(st,masterId,pacts)=>{
    assert(!reward,'one real victory, one settlement');const v=e.settleBattleReward(st,{masterId,pacts},policy,seed);
    reward={masterId,extra:v.extra,drawCount:v.draws.length,granted:v.grant?.itemId??null};
    return v.patch;
  };
  let combat;try{combat=pilot(get().createMasterDuel('lu_qingsong'));}finally{delete globalThis.__v822Reward;}
  assert.equal(combat.result,'victory');assert(reward);
  // In this counterfactual combat and clone clocks are independent. Fight duration is reported separately.
  while(!e.readDaoFrontier(get(),id).canAdvance&&elapsed<1200){
    const r=e.calculateOfflineProgress(get(),30,rseed);elapsed+=30;set(r.nextState);
    const n=get().clones.notices.find(x=>x.eventId==='robber_pass');
    if(n&&!get().daoEvidence.journeyChoice)get().settleJourney(n.serial,{choice:'escort'});
    while(offer()){}
  }
  assert(get().advanceDaoTier(id));const after=restore(get());assert.equal(after.daoTiers[id],1);
  return {policy,schedule,seed,jobs,cloneSeconds:elapsed,combat,receipt:reward,masters:after.lifeDefeatedMasters,
    tier:after.daoTiers[id],pending:!!after.pendingCuratedPick,queued:after.queuedCuratedPicks.length,
    essence:after.relicEssence,stones:after.spiritStones,owned:after.ownedRelics};
}
function protectOrders(){
  const base=realm(5,{bestTowerWave:5,imprintedSweepWave:5});set(base);
  get().assignCloneJob(0,'travel');get().assignCloneJob(1,'tower');
  const progress=e.calculateOfflineProgress(get(),710,e.seededRandom(12));set(progress.nextState);
  const snap=restore(get());assert.equal(e.planFirstSectService(snap,'spare-seat'),null);
  const delta=seconds=>set(e.calculateOfflineProgress(get(),seconds,e.seededRandom(7)).nextState);
  delta(10);const retain=get().clones.notices.length;
  set(snap);get().assignCloneJob(0,'tower');get().assignCloneJob(0,'travel');delta(10);
  const churn=get().clones.notices.length;
  assert.equal(retain,1);assert.equal(churn,0);return {elapsedBefore:710,observedNext:10,keepOriginalLetter:retain,reassignSameSeatLetter:churn};
}
const factor=[];for(const p of ['existing','direct','encounter'])for(const schedule of ['sequential','spare-seat'])factor.push(factorial(p,schedule));
const protect=protectOrders();
function progressionCoverage(){
  return e.DAO_IDS.map(id=>{
    const max=e.DAO_LADDER[id].maxTier,checks=[];
    for(let target=1;target<=max;target++){
      const min=e.DAO_MIN_REALMS[id][target-1], nominal=e.DAO_LADDER[id].tiers[target-1][1];
      const r=realm(min,{daoTiers:{[id]:target-1}});
      const low=realm(Math.max(0,min-1),{daoTiers:r.daoTiers});
      const d=e.daoTierDetail(r,id,target); assert(d.realmMet);assert(!e.daoTierDetail(low,id,target).realmMet);
      const rr=realm(Math.max(min,nominal),{reincarnationCount:1,everDaoTiers:{[id]:max},daoTiers:r.daoTiers});
      const next=e.readDaoFrontier(rr,id),familiar=next.proofSource==='familiar';
      const ownExempt=id==='sect_court'?target===1:target<=2;
      assert.equal(familiar,ownExempt);
      if(familiar){set(rr);assert(get().advanceDaoTier(id));assert.equal(restore(get()).daoTiers[id],target);}
      checks.push({target,min,nominal,atMinExam:d.needsExam,checklist:d.checklist.map(p=>p.action),knownLifeWaived:familiar});
    }
    return {id,checks};
  });
}
const tiers=progressionCoverage();
function late(id,detour=false){
  Math.random=e.seededRandom(908);let stage,act;const steps=[];
  const start=(r,t,p)=>{stage=t;set({...realm(r),...p,daoTiers:{[id]:t-1}})};
  const run=(label,f)=>{assert.notEqual(f(),false,label);steps.push(label)};
  switch(id){
    case 'alchemy_sage':{
      const h=e.HIDDEN_PILLS, pair=Object.keys(h[4].ingredients);
      start(6,4,{learnedRecipes:h.slice(0,4).map(p=>p.id),daoEvidence:{potionTrials:1},herbs:Object.fromEntries(pair.map(k=>[k,10])),spirit:4000});
      act=()=>{run('fierce',()=>get().setFireMode('fierce'));run('try-fifth-real-hidden-recipe',()=>{get().experimentPill(...pair);assert(get().alchemy.batch)});
        for(let i=0;i<2000&&get().alchemy.batch&&!e.canSuppress(get().alchemy.batch,get().spirit);i++)get().tick(.025);
        run('manual-window',()=>{get().suppressFurnaceWithSpirit();assert(get().learnedRecipes.includes(h[4].id));});};break;}
    case 'market_tycoon':{
      const relics=['bronze_mirror','traveler_ink','merchant_weights','sword_rubbing','hero_tassel'];
      start(6,4,{ownedCurios:relics,equippedCurios:relics.slice(0,-1),claimedCodexMilestones:[20,40,60],
        discoveredCodex:e.CODEX_ENTRIES.slice(0,80).map(x=>x.id),daoClues:['clones','alchemy','combat'].map(source=>({dao:id,source,verified:true,purchased:true}))});
      act=()=>run('display-fifth-owned-curio',()=>get().displayCurio('hero_tassel',true));break;}
    case 'cave_world':{
      const grid=e.createEmptyCaveGrid();for(const [r,c,b] of [[0,0,'spirit_spring'],[0,1,'herb_plot'],[0,2,'pill_furnace_node'],[1,3,'sword_pool'],[2,3,'spirit_spring'],[2,2,'herb_plot'],[2,1,'pill_furnace_node'],[2,0,'meditation_mat'],[1,0,'sword_pool']])grid[r][c].buildingId=b;
      start(8,3,{caveGrid:grid,pocketCores:[{id:1,generation:1,qiPerSec:120,spiritPerSec:9,relicExpPerSec:.1}],daoEvidence:{sealedCore:1}});
      act=()=>run('install-earned-core-at-loop-gap',()=>get().installPocket(1,0,3));break;}
    case 'meridian_innate':{
      start(6,4,{unlockedMeridians:e.ALL_MERIDIANS.map(x=>x.id),meridianOverclockLevel:11,bodyTemperExp:210000,qi:1_000_000,spirit:5000,
        daoClues:['alchemy','cave','combat'].map(source=>({dao:id,source,verified:true}))});
      act=()=>run('purchase-last-overclock-with-existing-reserve',()=>get().overclockMeridian());break;}
    case 'talent_sovereign':{
      const grid=e.createEmptyCaveGrid();
      grid[0][0].buildingId='spirit_spring';grid[0][1].buildingId='pill_furnace_node';
      start(9,3,{learnedLaws:['inverted_elements'],equippedLaws:['inverted_elements'],caveGrid:grid,daoEvidence:{}});
      act=()=>run('actual-inverted-elements-water-fire-600s',()=>set(e.calculateOfflineProgress(get(),600,e.seededRandom(733)).nextState));break;}
    case 'gear_soul':{
      const s=realm(8),natal='relic_wooden_sword';
      start(8,5,{natalWeaponId:natal,equippedRelics:[natal],equippedBySlot:{...s.equippedBySlot,weapon:natal},
        ownedRelics:[natal],relicStars:{[natal]:5},relicLockedAffix:{[natal]:0},
        awakenedSingularities:['gear_soul'],tamedSwordSpirits:['blood'],boundSwordSpirits:{[natal]:'blood'}});
      act=()=>{
        const epoch=get().saveEpoch; assert.equal(e.saveSession.write(e.serializeSave(get(),t)),'ready');
        const profile=e.emptyProfile();
        let game=e.startJourney(get(),profile,{mode:'tomb',index:6,from:0,seed:4206,form:'flying_sword',secondary:'heavy_melee'});assert(game?.formal);
        for(const [level,index] of [0,0,0,1,1,0].entries()){
          game=e.advanceCard(game,{type:'lane',index},get());assert(game);
          if(game.run?.phase==='camp'){game=e.advanceCard(game,{type:'camp',index:1},get());assert(game);}
          let won=false;
          for(let i=0;i<200;i++){
            const prior=game,battle=e.currentBattle(prior);game=e.advanceCard(prior,e.decide(battle,'read'),get());assert(game);
            const next=e.currentBattle(game);if(next.result==='playing')continue;
            assert.equal(next.result,'won','formal tomb floor '+(level+1));const ticket=e.settlement(prior,game);
            assert.deepEqual(ticket,{kind:'tomb',level,gap:0});assert(e.sealVictory(epoch,ticket,next));
            assert(!e.sealVictory(epoch,ticket,next));assert.equal(get().swordTrials.tombCleared,level+1);
            steps.push('real-sword-deck-win:'+(level+1)+':'+(i+1)+'-actions');won=true;break;
          }assert(won);
          if(level<5){game=e.advanceCard(game,{type:'reward',index:-1},get());assert(game);assert(e.takeBoon(epoch,e.swordTombBoonChoices(get())[0]));}
        }
      };break;}
    case 'sect_court':{
      const s=realm(7);
      const jobs=['guard','mine','garden','expedition','mine','guard'];
      start(7,4,{chiefDiscipleId:1,sect:{...s.sect,name:'青岚',serial:6,disciples:jobs.map((job,i)=>({id:i+1,name:'青岚'+i,
        rank:6,root:i<2?'water':'earth',trait:'steady_hand',job,progressSec:0})),controlledVeins:e.SPIRIT_VEINS.slice(0,4).map(x=>x.id)}});
      act=()=>{run('open-tournament-no-stake',()=>get().startSectMeet('regular',null));
        for(let k=0;k<60 && get().sectTournament.status==='active';k++){
          const meet=get().sectTournament,op=e.sectBoutOpponent(meet);
          const response=Object.keys(e.SECT_TACTICS).find(key=>e.SECT_TACTICS[key].beats===op.tactic);
          const ids=meet.results.length===1?[1,2,3]:[1];run('counter:'+meet.round+':'+response,()=>get().playSectExchange(ids,response,'counter'));
        } assert(get().daoEvidence.sectTournamentWon);};
      break;}
  }
  const before=e.readDaoFrontier(get(),id);
  const missing=before.proofs.filter(x=>!x.met).map(x=>({do:x.action,have:x.current,need:x.required}));
  assert(missing.length>0,'positive handoff must perform the missing work');
  if(detour) {
    const forbidden=()=>{assert(!get().advanceDaoTier(id),'an incomplete detour advanced a Dao rank')};
    run('try-before-earned',forbidden);
    switch(id){
    case 'gear_soul':
      run('deep-tomb-still-locked',()=>{assert.equal(e.startJourney(get(),e.emptyProfile(),{mode:'tomb',index:15,from:0,seed:4206,form:'flying_sword',secondary:'heavy_melee'}),undefined)});break;
    case 'market_tycoon':
      run('show-again-already-on-rack',()=>{assert(!get().displayCurio('bronze_mirror',true))});break;
    case 'meridian_innate':
      run('change-flow-without-leveling',()=>get().setMeridianFlowFocus('sword'));break;
    case 'cave_world':
      run('unused-slot',()=>get().installPocket(1,4,4));forbidden();run('lift-not-destroy-core',()=>get().stowPocket(4,4));break;
    case 'talent_sovereign':
      run('temporarily-unweave',()=>get().changeLaw('inverted_elements'));run('without-weaving-600s',()=>set(e.calculateOfflineProgress(get(),600,e.seededRandom(733)).nextState));
      forbidden();run('weave-back',()=>get().changeLaw('inverted_elements'));break;
    case 'sect_court':
      run('enter-and-forfeit-no-stake',()=>{assert(get().startSectMeet('regular',null));assert(get().forfeitSectMeet())});break;
    case 'alchemy_sage':
      run('try-unowned-materials',()=>{const absent=Object.keys(e.HERB_MAP).filter(k=>!get().herbs[k]);get().experimentPill(absent[0],absent[1]);assert(!get().alchemy.batch)});break;
    }
    forbidden();
  }
  act();assert(e.readDaoFrontier(get(),id).canAdvance,JSON.stringify([id,missing,e.readDaoFrontier(get(),id).proofs]));
  run('commit-tier',()=>get().advanceDaoTier(id));const r=restore(get());assert.equal(r.daoTiers[id],stage);
  return {id,variant:detour?'detour':'direct',origin:'constructed-domain-entry-with-declared-prior-receipts',stage,missing,steps,
    next:e.readDaoFrontier(r,id).targetTier,nextProofs:e.readDaoFrontier(r,id).proofs.map(x=>x.action)};
}
const high=e.DAO_IDS.flatMap(id=>[late(id),late(id,true)]);

function recoveryTrace(){
  Math.random=e.seededRandom(1033);
  // Original opening state, no inventory injection. Carry the outcome forward; a no-input pilot is not a novice model.
  set({...e.createInitialState(t),saveStatus:'ready',saveEpoch:131});
  const start=get().realmIndex, intent={kind:'dao',id:'gear_soul'};
  const none=e.diagnoseJourneyBlock(get(),{subject:'tower-defeat',target:intent});assert.equal(none.kind,'unknown');assert.equal(none.retry,null);
  const path=[];let witness;
  for(let i=1;i<=100&&!witness;i++){
    const setup=get().beginInk({form:'sword',stance:'A',auto:false},i);assert(setup);
    assert(get().launchInk(setup));const fight=e.runInkDuel(setup);
    assert(!get().settleInk(setup,{...fight,hp:fight.hp+1}),'forged report was accepted');
    assert.equal(e.witnessTowerDefeat(get(),131,setup,fight,false),null);
    const ok=get().settleInk(setup,fight);assert(ok);
    path.push([i,fight.reason,fight.ticks]);witness=e.witnessTowerDefeat(get(),131,setup,fight,ok);
  }
  assert(witness);const snapshot=doc(get());const advice=e.diagnoseJourneyBlock(get(),{target:intent,session:131,battle:witness});
  assert(advice.retry);assert.deepEqual(advice.resume.target,intent);assert.equal(advice.certainCause,null);
  for(const q of [{session:132},{host:{canStartBattle:false}}])
    assert.equal(e.diagnoseJourneyBlock(get(),{target:intent,session:131,battle:witness,...q}).retry,null);
  assert.deepEqual(snapshot,doc(get()));
  const retry=get().beginInk({form:'sword',stance:'A',auto:true},advice.retry.floor);assert(retry);
  assert(get().launchInk(retry));
  assert.equal(e.diagnoseJourneyBlock(get(),{target:intent,session:131,battle:witness}).retry,null);
  const result=e.runInkDuel(retry);assert(get().settleInk(retry,result));
  const trigger={session:131,userChangedGoal:false,reason:'settled-retry'};
  assert(e.resumeJourneyIntent(get(),advice.resume,trigger));
  assert.equal(e.resumeJourneyIntent({...get(),tracking:'off'},advice.resume,trigger),null);
  assert.equal(e.resumeJourneyIntent(get(),advice.resume,{...trigger,userChangedGoal:true}),null);
  assert.equal(e.resumeJourneyIntent(get(),advice.resume,{...trigger,session:132}),null);
  return {openingRealm:start,manualNoInput:path,observed:advice.observed,cause:advice.certainCause,
    advice:advice.retry,savedTracking:advice.resume,repeatUsingOwnedAuto:{reason:result.reason,ticks:result.ticks},
    queryMutation:false,invalidated:['unknown-after-load','rejected-report','save-epoch','host-blocks-battle','next-bout']};
}
const recovery=recoveryTrace();

// A rank by itself is not the seal: compare the seven ranks against physical evidence at the very same gate.
function alternativeSeals(){
  const base=realm(4,{realmSubStage:2,caveGrid:e.createEmptyCaveGrid()});
  const fact=s=>{const r=e.readLifeBoundary(s);return {seal:r.provenSeal,legacy:r.legacySatisfied,
    remainingCommon:r.common.filter(g=>!g.met).map(g=>g.id),progress:r.permittedSeals.map(({id,progress})=>[id,progress])}};
  const none=fact(base);assert.equal(none.seal,null);
  const ranks=e.DAO_IDS.map(id=>{const x=fact({...base,daoTiers:{[id]:e.DAO_LADDER[id].maxTier}});assert.equal(x.seal,null);
    return {id,grantsMortalSeal:false};});
  const sword=fact({...base,bestTowerWave:Math.max(30,e.REALMS[4].breakthroughReq.minTowerWave??0)});
  // Reuse the actual earlier controlled first proof, not a fabricated manualBrews=1.
  scenario('alchemy_sage',false);const dan=fact({...get(),realmSubStage:2});
  // The lab grid does not assert it can be built on the way up from zero: actual evaluated output is the gate.
  const grid=e.createEmptyCaveGrid();for(let r=0;r<5;r++)for(let c=0;c<5;c++)
    grid[r][c]={row:r,col:c,buildingId:(r+c)%2?'herb_plot':'spirit_spring',level:8};
  const cave=fact({...base,caveGrid:grid});
  for(const row of [sword,dan,cave]){assert(row.seal);assert(row.remainingCommon.length);}
  assert([sword,dan,cave].some(row=>row.legacy===false));
  return {atRealm:4,rankOnly:ranks,bare:none,sword:{origin:'constructed-prior-tower-receipt',...sword},
    alchemy:{origin:'real-hand-brew',...dan},cave:{origin:'constructed-proven-output-layout',...cave}};
}
const alternatives=alternativeSeals();
const full={schema:2,tests,tiers,high,end,factor,protect,recovery,alternatives};
const expectedPath=file('diagnosis-results.json');
if(process.argv.includes('--emit')) console.log(JSON.stringify(full,null,2));
else {
  const expected=JSON.parse(await readFile(expectedPath,'utf8'));
  if(process.argv.includes('--negative')) expected.protect.keepOriginalLetter+=1;
  assert.equal(full.protect.keepOriginalLetter,expected.protect.keepOriginalLetter,'protect.keepOriginalLetter');
  assert.deepEqual(full,expected,'diagnosis-results.json');
  console.log(JSON.stringify({directDetour:tests.length,lateHandoffs:high.length,
    gateBoundaries:tiers.reduce((n,d)=>n+d.checks.length,0),factorial:factor.length,
    firstTrueFailure:recovery.advice.floor,finalSource:end.restart.source,verified:true}));
}
