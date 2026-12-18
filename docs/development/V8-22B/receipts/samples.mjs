// Each stream starts from a declared synthetic state. Compare original Store action or named original pure patch.
// A repeated stale box, same counts, debug seeds and controlled realm/floor are not claimed as a natural playthrough.
import assert from 'node:assert/strict';
export async function examples(g){
  const T=1790000000000, memory=new Map(),storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:storage});
  Object.defineProperty(globalThis,'window',{configurable:true,value:{localStorage:storage}});
  Date.now=()=>T;const draws=[];let calls=0,gen=g.seededRandom(177);
  Math.random=()=>{calls++;const v=gen();draws.push(v);return v};
  const base=(n=4)=>({...g.createInitialState(T,g.seededRandom(17)),realmIndex:n,unlockedSystems:[...g.REALMS[n].unlocksSystems],soundEnabled:false});
  const get=g.store.getState;
  function reset(s){memory.clear();g.saveSession.load();g.store.setState({...s,saveEpoch:71,saveStatus:'ready'});}
  const issue=(s,seed=142922)=>({...s,...g.queueCuratedPick(s,'sword',g.seededRandom(seed))});
  const streams=[],checks={cases:{},checkedOptionIds:[],seededRollsExamined:0};
  function take(scope){
    const list=[];streams.push(list);
    return (id,before,after,witness)=>{
      const r=g.inspectSettlement(before,after,witness);
      assert.notEqual(r.phase,'invalid',id+': '+JSON.stringify(r.issues));
      list.push({id,scope,seq:list.length+1,before,after,witness});return r;
    };
  }
  let add=take('tower-leg-and-exit'),plan={form:'sword',stance:'A',auto:true};
  reset(base());
  for(const [i,floor] of [1,2,3,4,5,4].entries()){
    const setup=get().beginInk(plan,floor);assert.ok(setup);
    const before=get();assert.equal(before.launchInk(setup),true);const now=get();add('launch-'+i,before,now,{kind:'launch'});
    const result=g.runInkDuel(setup);assert.equal(result.won,true);assert.equal(now.settleInk(setup,result),true);
    add('settle-'+i,now,get(),{kind:'tower',floor,won:true});assert.equal(get().settleInk(setup,result),false);
  }
  {
    const setup=get().beginInk(plan,3),prev=get();assert.ok(prev.launchInk(setup));const now=get();add('last-launch',prev,now,{kind:'launch'});
    now.leaveInk(setup);assert.equal(get().settleInk(setup,g.runInkDuel(setup)),false);add('abandoned',now,get(),{kind:'exit'});
  }
  add=take('boss-before-clear');reset({...base(),bestTowerWave:9,towerPeakWave:9});
  for(let i=0;i<2;i++){const b=get();b.recordTowerBossDefeat(10,true);const r=add('native-boss-callback-'+i,b,get(),{kind:'boss',floor:10,manual:true});
    assert.equal(get().bestTowerWave,9);if(i===0)assert.equal(r.detail.milestone.through,10);else assert.equal(r.items.length,0);}
  add=take('failure-and-blocked-background');{
    const s=base(0);reset({...s,unlockedSystems:[...s.unlockedSystems,'combat'],bestTowerWave:4,towerPeakWave:4,towerAuto:{...s.towerAuto,enabled:true}});
    const setup=get().beginInk({...plan,auto:false},5),prev=get();assert.ok(prev.launchInk(setup));const b=get();
    add('last-launch',prev,b,{kind:'launch'});const result=g.runInkDuel(setup);assert.equal(result.won,false);assert.ok(b.settleInk(setup,result));
    const lost=get();add('verified-loss',b,lost,{kind:'tower',floor:5,won:false});const auto=g.advanceTowerAuto(lost,120,g.computeDerivedStats(lost));
    const now={...lost,...auto};const receipt=add('advanceTowerAuto',lost,now,{kind:'auto'});
    assert.equal(now.bestTowerWave,4);assert.equal(receipt.detail.auto.requested??receipt.detail.auto.blocked,5);
  }
  add=take('actual-offline-item-component');{
    const z=base(),s={...z,bestTowerWave:10,towerPeakWave:10,imprintedSweepWave:10,sweepRelicPity:100,towerAuto:{...z.towerAuto,enabled:false}};
    const result=g.calculateOfflineProgress(s,600,()=>.04),now={...s,...result.nextState};
    const receipt=add('calculateOfflineProgress',s,now,{kind:'offline',summary:result.summary});
    assert.equal(receipt.detail.offline.sweep.runs,2);
  }
  add=take('arena-rematch-pact-and-rebirth');reset(issue(base(5)));
  for(const [i,pacts] of [[],[],['one_sword'],['one_sword']].entries()){
    const b=get();const actual=b.recordMasterVictory('lu_qingsong',pacts);const a=get();
    const r=add('lu-'+i,b,a,{kind:'arena',masterId:'lu_qingsong',pacts});
    assert.equal(r.detail.arena.credited.prestige,i===0?12:0);assert.equal(actual,i!==1);
    if(i===0)assert.equal(r.detail.reconciliation.codex.length>0,true);
  }
  {
    const b=get();assert.ok(b.performReincarnation());const a=get(),r=add('enter-new-life',b,a,{kind:'rebirth'});
    assert.equal(r.boxes.after.total,2);assert.equal(r.boxes.consumed,0);assert.equal(r.boxes.headOrigin,'prior-stock');
  }
  add=take('chapter-complete');{
    const q=g.STORY_CHAPTERS[0],s={...base(),timeDew:117,mainQuest:Object.fromEntries(q.goals.map(id=>[id,'claimed']))},
      request={kind:'chapter',id:'awakening',choice:'mercy'};reset(s);
    for(let i=0;i<2;i++){const b=get();const result=await b.settleQuestReward(request);
      const r=add('mercy-'+i,b,get(),{kind:'chapter',request});assert.equal(result.ok,i===0);assert.equal(r.phase,i===0?'checked':'no-award');}
    const packed=take('chapter-refused-because-space');reset({...s,timeDew:119});const b=get(),result=await b.settleQuestReward(request);
    assert.equal(result.reason,'capacity');packed('not-paid',b,get(),{kind:'chapter',request});
  }
  add=take('ten-real-rolls');{
    reset({...base(8),immortalSeekTokens:10});const b=get();gen=()=>0;
    const start=calls,items=b.drawTreasurePool(10,'token');assert.equal(items.length,10);
    const r=add('pull-ten',b,get(),{kind:'draw',currency:'token',items,rngTape:draws.slice(start)});
    assert.equal(r.detail.draw.issuedOrder.length,10);gen=g.seededRandom(877);
  }
  add=take('choice-alias');{
    const a=issue(base()),b=issue(a),c=issue(b),id=a.pendingCuratedPick.optionIds[0];
    add('queue-extra-one',a,b,{kind:'enqueue'});add('queue-extra-two',b,c,{kind:'enqueue'});
    const d={...c,...g.resolveCuratedPick(c,id,g.seededRandom(142922))};const spend=add('replace-head',c,d,{kind:'choice',optionId:id});
    assert.deepEqual(spend.boxes.before.head,spend.boxes.after.head);
    const compressed=take('same-length-unwitnessed');const unknown=compressed('same-three',b,d,{kind:'unknown'});
    assert.equal(unknown.boxes.net,0);assert.equal(unknown.boxes.headOrigin,'unknown');
  }
  // Obtain EVERY real selectable ID through the original weighted pool. Do not invent three free IDs.
  const old=base(8),s={...old,ascensionCount:1};
  const seen=new Map(), ids=Object.keys(g.CURATED_OPTION_MAP);
  for(let seed=1;seed<=20000 && seen.size<ids.length;seed++){
    const r=issue(s,Math.imul(seed,7919));checks.seededRollsExamined++;
    for(const id of r.pendingCuratedPick.optionIds)if(!seen.has(id))seen.set(id,{s:r,seed});
  }
  assert.equal(seen.size,ids.length,'all real options reachable in the finite deterministic search');
  for(const [id,{s:head,seed}] of seen){
    const o=g.CURATED_OPTION_MAP[id],pending=issue(head);
    // Reuse the shared source states WITHOUT writing back to a player.
    reset(pending);const b=get(),initial=calls;
    const forecast=g.previewCuratedPick(b).options.find(x=>x.optionId===id);assert.equal(calls,initial);
    assert.ok(b.resolveCuratedPick(id));const a=get();assert.equal(calls-initial,3);
    const second=calls,rngTape=draws.slice(initial,second),r=g.inspectSettlement(b,a,{kind:'choice',optionId:id,rngTape});assert.equal(calls,second);assert.equal(r.phase,'checked',id);
    assert.equal(r.detail.choice.stockAfter,forecast.stockAfter);checks.checkedOptionIds.push({id,kind:o.kind,entity:o.targetId,seed,
      before:forecast.stockBefore,after:forecast.stockAfter,previewRngCalls:0,nextBoxRngCalls:3});
    // Keep one full pair for each distinct kind in the portable trace; all options still execute and report above.
    if(!checks.cases[o.kind]){checks.cases[o.kind]=id;take('offered-'+o.kind)('claim-'+id,b,a,{kind:'choice',optionId:id,rngTape});}
  }
  // Highest possible duplicate + already learned codex are actual grant branches, not new holdings.
  const c=seen.get('relic:relic_jiuxiao_armor'),arm='relic_jiuxiao_armor';
  reset({...c.s,...g.collectRelics(c.s,[arm]),relicStars:{...c.s.relicStars,[arm]:5},relicRefineLevels:{...c.s.relicRefineLevels,[arm]:10}});
  let b=get();assert.ok(b.resolveCuratedPick('relic:'+arm));let a=get();
  const cap=take('cap-and-convert')('convert-capped-armor',b,a,{kind:'choice',optionId:'relic:'+arm});
  assert.equal(cap.detail.choice.grant.shardsGained,3);assert.equal(cap.detail.choice.resources.relicEssence,36);
  const codex=checks.cases.codex,seeded=seen.get(codex).s, entity=g.CURATED_OPTION_MAP[codex].targetId;
  reset({...seeded,discoveredCodex:[...seeded.discoveredCodex,entity]});b=get();assert.ok(b.resolveCuratedPick(codex));a=get();
  const dup=take('codex-already-seen')('known-entry-overflow',b,a,{kind:'choice',optionId:codex});
  assert.equal(dup.detail.choice.resources.heavenShards,3);assert.equal(dup.detail.choice.stockAfter,1);
  return {streams,checks};
}
