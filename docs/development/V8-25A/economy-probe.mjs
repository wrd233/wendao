// Headless native probe. Expose the existing private spoils function to this in-memory audit
// only: no B source changes, no reimplementation of the RNG/drop table, no grant to a player.
import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const t=1790000000000, plan={form:'sword',stance:'A',auto:true};
export async function loadNative(dir,candidate) {
  const files={
    './src/store/worldStore':'useWorldStore as store',
    './src/store/saveSession':'saveSession',
    './src/store/towerActions':'_auditSpoils as spoils',
    './src/store/firstJourney/arena':'startArenaEncounter',
    './src/store/natalCraft':'previewOriginalAction23,commitOriginalAction23',
    './src/engine/towerFusion':'makeHordeSetup, towerRegion',
    './src/engine/towerInk':'runInkDuel, ARENA_HZ',
    './src/engine/battleRewards/tower':'targetTowerGathering',
    './src/engine/modifierEngine':'computeDerivedStats',
    './src/engine/saveEngine':'createInitialState,serializeSave,parseSave,resumeCultivation',
    './src/engine/curatedPickEngine':'queueCuratedPick',
    './src/engine/lootReceipt':'readTowerSettlement',
    './src/engine/natalCraft/lifetime/core':'readLifetime',
    './src/engine/offlineEngine':'calculateOfflineProgress',
    './src/engine/towerSuppression':'suppressionYield',
    './src/engine/arenaRules':'arenaVictoryTerms',
    './src/data/relicsAndTechniques':'RELICS', './src/engine/cloneEngine':'advanceClones',
    './src/data/realms':'REALMS','./src/data/herbs':'HERB_MAP','./src/audio/inkSynth':'inkSynth',
    './src/engine/natalCraft/growth':'applyGrowth','./src/utils/random':'seededRandom',
    ...(candidate?{'./src/engine/battleRewards/sources25':'readMaterialRoutes25,inspectEncounter25'}:{})
  };
  const output=await build({stdin:{resolveDir:resolve(dir),contents:Object.entries(files).map(([p,ex])=>'export {'+ex+'} from '+JSON.stringify(p)+';').join('\n')},
    bundle:true,write:false,platform:'node',format:'esm',target:'node24',
    define:{'import.meta.env.DEV':'false','import.meta.env.PROD':'true','process.env.NODE_ENV':'"production"'},
    plugins:[{name:'read-only-native-loot',setup(b){b.onLoad({filter:/\/src\/store\/towerActions\.ts$/},a=>({
      contents:readFileSync(a.path,'utf8')+'\nexport {spoils as _auditSpoils};',loader:'ts'}));}}]});
  return import('data:text/javascript;base64,'+Buffer.from(output.outputFiles[0].contents).toString('base64'));
}
export function poolProbe(m,sites,life) {
  return sites.map(({target,frames})=>{
    const trail=[],raw=[],credited=[];
    for(const f of frames){
      const drops=m.spoils({...f.state,reincarnationCount:life},f.setup,f.rate);
      const payout=m.targetTowerGathering(f.setup.floor,drops.herbs,drops.spiritStones>0?f.state.herbs:undefined);
      trail.push(payout[target]??0);
      if(!raw.length){raw.push(drops.herbs);credited.push(payout);}
    }
    return {field:frames[0].setup.floor,raw:raw[0],paid:credited[0],trail};
  });
}
export function poolFrames(m) {
  const raw=m.createInitialState(t,m.seededRandom(17));
  return [[6,'crimson_ginseng'],[26,'scorpion_grass']].map(([f,target])=>({target,frames:Array.from({length:8},(_,i)=>{
    const floor=f+i, state={...raw,bestTowerWave:floor-1,realmIndex:4,unlockedSystems:m.REALMS[4].unlocksSystems};
    const stats=m.computeDerivedStats(state);return {state,setup:m.makeHordeSetup(state,plan,floor,stats),rate:stats.dropRateMultiplier};
  })}));
}
export function nativeActions(m,candidate) {
  const results=[],memory=new Map();
  globalThis.window={matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})};
  globalThis.localStorage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
  m.inkSynth.enabled=false;Date.now=()=>t;
  let epoch=10;
  const state=m.store.getState, reset=(s)=>{memory.clear();m.saveSession.load();m.store.setState({...s,saveEpoch:++epoch,saveStatus:'ready',soundEnabled:false});};
  const create=(seed)=>{Math.random=m.seededRandom(seed);return m.createInitialState(t,m.seededRandom(seed));};
  const measure=()=>{const s=state();return {best:s.bestTowerWave,bouts:s.towerInk.bouts,stones:s.spiritStones,herbs:{...s.herbs},essence:s.relicEssence,
    box:s.pendingCuratedPick?.optionIds??null,queued:s.queuedCuratedPicks,objects:m.readLifetime(s).items.map(o=>({id:o.id,species:o.species,source:o.source}))};};
  const fight=(floor,auto=true)=>{
    const tok=state().beginInk({...plan,auto},floor);assert(tok&&state().launchInk(tok),'store.offer');
    const before=state(),result=m.runInkDuel(tok);const ok=state().settleInk(tok,result);
    assert.equal(ok,true,'store.accept');assert.equal(state().settleInk(tok,result),false,'store.replay');
    const accepted=m.readTowerSettlement(before,state(),{floor,won:result.won});assert(accepted,'store.receipt');
    state().leaveInk(tok);return {won:result.won,ticks:result.ticks,hz:m.ARENA_HZ,enemy:tok.enemy.name,
      receipts:accepted.receipt.amounts.filter(x=>x.delta!==0),objects:accepted.receipt.newRelicIds};
  };
  for(const seed of [17,42,73]){
    reset(create(seed));
    const early=[];for(let f=1;f<=5;f++){const result=fight(f);assert(result.won);early.push(result);}
    const five=measure(),again=fight(5),after=measure();
    assert.deepEqual(after.herbs,five.herbs,'fifth.repeat.herbs');assert.deepEqual(after.objects,five.objects);
    // The fixture is the production new file: no UI extra tick, old pool or new free material through layer five.
    const front=state().bestTowerWave;const source=candidate?m.readMaterialRoutes25(state(),'crimson_ginseng').frontier.find(x=>x.floor===6):null;
    const sixth=fight(6);results.push({case:'fresh-through-six',seed,front,five,again,tower:early,sixth,source,afterSix:measure()});
  }
  for(const [floor,target] of [[6,'crimson_ginseng'],[26,'scorpion_grass']]){
    for(const seed of [17,42,73]){
      const raw=create(seed),s={...raw,bestTowerWave:floor-1,towerPeakWave:floor-1,realmIndex:8,unlockedSystems:m.REALMS[8].unlocksSystems,
        bodyTemperExp:2000000,reincarnationCount:seed,herbs:{}};
      reset({...s,...m.queueCuratedPick(s,'sword',m.seededRandom(4))});
      const initial=measure(),skipped=state().beginInk(plan,floor);assert(skipped);assert(state().launchInk(skipped));
      state().leaveInk(skipped);assert(!state().settleInk(skipped,m.runInkDuel(skipped)));assert.deepEqual(measure().herbs,initial.herbs);
      assert.equal(state().beginInk(plan,floor+1),null,'cannot-skip-frontier');
      const earned=fight(floor);assert(earned.won);const paid=measure();
      const rawSave=m.serializeSave(state(),t),reload=m.parseSave(rawSave,t);assert(reload);reset(reload);
      const old=measure();const repeats=[];
      for(let i=0;i<3;i++)repeats.push(fight(floor));
      const end=measure();assert.deepEqual(end.herbs,old.herbs);assert.equal(end.stones,old.stones);
      assert.equal(end.essence,old.essence);assert.deepEqual(end.box,initial.box);assert.deepEqual(end.objects,old.objects);
      results.push({case:'controlled-field-and-replay',seed,floor,target,initial,earned,paid,old,end,repeats});
      // Let a real unattended interval cross the held door instead. No retroactive sample on revisiting it.
      // For f6 use long enough to expose the genuine 10th patrol only if this save actually reaches it.
      const away=m.resumeCultivation(s,t+8*3600e3);assert(away.bestTowerWave>=floor,'away-crosses-'+floor);
      reset(away);const rb=measure(),back=fight(floor);assert(back.won);const ra=measure();assert.deepEqual(rb.herbs,ra.herbs);
      const routes=candidate?m.readMaterialRoutes25(state(),target):null;
      const route=routes?.frontier.find(x=>x.floor===floor);if(routes)assert.deepEqual(route.ifWonNow,{min:0,max:0});
      const patrol=routes?.patrol[0];
      if(patrol){const start=state();assert(start.setSuppression(patrol.floor));const prior=measure();
        // Real state may have competing uses. Measure directed contribution against the identical no-patrol fork.
        const fork=state(),withPatrol=m.resumeCultivation({...fork,lastSavedAt:t},t+300e3);
        const without=m.resumeCultivation({...fork,lastSavedAt:t,towerInk:{...fork.towerInk,suppression:null,suppressionSeconds:0}},t+300e3);
        results.push({case:'patrol-paired',seed,floor,target,source:patrol.floor,from:prior.herbs[target]??0,
          with:withPatrol.herbs[target]??0,without:without.herbs[target]??0,clock:300});
      }
      results.push({case:'real-away-skip',seed,floor,target,awayFrontier:rb.best,back,herbsBefore:rb.herbs,herbsAfter:ra.herbs,route,patrol:patrol??null});
    }
  }
  {
  // A natural five-floor opening supplies both the blueprint and all the stones. Stage
  // realm 2 + ONE reserve herb only: isolate whether the new site can finish a real bill.
  reset(create(17));for(let f=1;f<=5;f++)assert(fight(f).won);
  const fromFive=state(), id='crimson_ginseng';
  reset({...fromFive,realmIndex:2,unlockedSystems:m.REALMS[2].unlocksSystems,herbs:{...fromFive.herbs,[id]:1}});
  const cmd={type:'growth',action:{kind:'smith',species:'relic_iron_cleaver',method:'directed',target:'anvil',keep:'all'}};
  const pre=m.previewOriginalAction23(cmd);assert(!pre.ok&&pre.reason==='materials');
  const first=fight(6);assert(first.won);const before=measure(),q=m.previewOriginalAction23(cmd);
  assert.equal(q.ok,candidate,'earned-sample.opens-actual-bill');
  let bill=null,object=null;
  if(q.ok){const a=m.commitOriginalAction23(q.ticket,{deliberate:true});assert(a.ok&&a.receipt&&!a.duplicate);
    bill=a.receipt.cost;object=a.receipt.target;assert.equal(bill.stones,80);assert.deepEqual(bill.herbs,{crimson_ginseng:2});
    const once=measure();m.commitOriginalAction23(q.ticket,{deliberate:true});assert.deepEqual(measure(),once,'smith replay');
    assert.equal(once.stones,before.stones-80);assert.equal(once.herbs[id],before.herbs[id]-2);
  }
  results.push({case:'field-to-directed-smith',controlled:['realmIndex=2','red reserve=1'],seed:17,
    fromNaturalFive:{stones:fromFive.spiritStones,cleaver:fromFive.ownedRelics.includes('relic_iron_cleaver')},
    initially:pre.reason,site:first,afterSite:before,result:q.ok?'paid':q.reason,bill,object,after:measure()});
  }
  {
    // Isolate a loss at exactly a proposed field, using the untouched starter build:
    // only frontier progress is preloaded; no weak-enemy override and no invented result.
    const raw=create(42),s={...raw,bestTowerWave:25,towerPeakWave:25};
    reset({...s,...m.queueCuratedPick(s,'sword',m.seededRandom(1))});
    const opening=measure(),loss=fight(26,false);assert.equal(loss.won,false);
    const middle=measure(),again=fight(26,false);assert.equal(again.won,false);
    const end=measure();assert.equal(opening.best,end.best);assert.equal(opening.stones,end.stones);
    assert.deepEqual(opening.herbs,end.herbs);assert.deepEqual(opening.objects,end.objects);assert.deepEqual(opening.box,end.box);
    results.push({case:'lost-field',seed:42,floor:26,controlled:['frontier=25','untouched starter build'],opening,loss,middle,again,end});
  }
  // Real same-master win twice with the pre-existing original head still in the V21 file.
  const raw=create(17),s={...raw,realmIndex:4,unlockedSystems:m.REALMS[4].unlocksSystems,bestTowerWave:39};
  reset({...s,...m.queueCuratedPick(s,'sword',m.seededRandom(1))});
  for(let i=0;i<2;i++){
    const prior=measure(),h=m.startArenaEncounter('lu_qingsong',{receipts:true});assert(h);h.duel.setAssist(true);
    for(let j=0;j<36000&&!h.duel.getHud().result;j++)h.duel.step();
    const res=h.read();assert.equal(res.state,'credited');assert.deepEqual(prior.box,measure().box);
    results.push({case:'arena-retained-choice',iteration:i,newBoxes:res.receipt.newBoxes,detail:res.receipt.detail.extra,
      stones:state().spiritStones-prior.stones,essence:state().relicEssence-prior.essence,box:measure().box});h.close();
    const save=m.parseSave(m.serializeSave(state(),t),t);assert(save);reset(save);
  }
  // Exact boundary of ordinary imprint pity; a saturated shelf receives remnants, not a second original.
  // A single regular run starting at the last sub-guarantee mark; no boss or farm can add a duplicate here.
  for(const owned of [false,true]){
    const raw=create(42),s={...raw,realmIndex:4,unlockedSystems:m.REALMS[4].unlocksSystems,
      bestTowerWave:10,towerPeakWave:10,towerRewardWave:10,imprintedSweepWave:10,
      towerAuto:{...raw.towerAuto,enabled:false},sweepSerial:118,sweepRelicPity:118*5/6};
    if(owned)s.ownedRelics=[...new Set([...s.ownedRelics,...m.RELICS.filter(x=>x.sweepMinWave&&x.sweepMinWave<=10&&!x.upperRealm).map(x=>x.id)])];
    let live=s;
    const sweep=[];for(let i=0;i<2;i++){
      const output=m.calculateOfflineProgress(live,240,m.seededRandom(42));const next={...live,...output.nextState};
      sweep.push({serial:next.sweepSerial,pity:next.sweepRelicPity,remnants:output.summary.sweepRelicRemnants,
       drops:output.summary.relicDrops,forgeStones:next.reforgeStones-live.reforgeStones,essence:next.relicEssence-live.relicEssence});live=next;
    }
    assert.deepEqual(sweep.map(x=>x.serial),[119,120]);assert.equal(sweep[0].drops.length+sweep[0].remnants,0);
    assert.equal(sweep[1].drops.length,owned?0:1);assert.equal(sweep[1].remnants,owned?1:0);
    results.push({case:'native-sweep-pity',owned,imprint:10,secondsPerSweep:240,sweep});
  }
  // No imaginary encounter: dispatch an actual traveler; only a real notice can be chosen and paid.
  const initial=create(42),travel={...initial,realmIndex:5,unlockedSystems:m.REALMS[5].unlocksSystems,spiritStones:1000,bestTowerWave:0};
  reset(travel);state().assignCloneJob(0,'travel');
  let letter;
  for(let i=0;i<12&&!letter;i++){
    const live=state(),trip=m.advanceClones(live,720,1,m.seededRandom(42+i));
    m.store.setState(trip.nextState);letter=state().clones.notices.find(n=>n.eventId==='robber_pass');
  }
  assert(letter,'actual robber_pass notice');const before=measure(),decision={choice:'bargain'};
  const view=candidate?m.readMaterialRoutes25(state(),'snowbell').letters.find(n=>n.serial===letter.serial&&n.decision.choice==='bargain'):null;
  state().settleJourney(letter.serial,decision);const paid=measure();state().settleJourney(letter.serial,decision);
  const end=measure();assert.equal(paid.stones-before.stones,-260);assert.equal((paid.herbs.snowbell??0)-(before.herbs.snowbell??0),3);
  assert.deepEqual(end,paid);if(candidate)assert.equal(view.count,3);
  results.push({case:'earned-notice',notice:letter,decision,view,stoneDelta:paid.stones-before.stones,
    snowbellDelta:(paid.herbs.snowbell??0)-(before.herbs.snowbell??0),replayed:false});
  return results;
}
