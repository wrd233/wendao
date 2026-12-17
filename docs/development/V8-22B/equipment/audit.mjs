// node .../audit.mjs <fresh-or-existing-output-directory> ; SHA sums generated for the given run.
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {engine} from './runtime.mjs';
import {arenaPair} from './duel-observer.mjs';
import {equipmentPair,kit,testTower} from './rematch.mjs';
const out=process.argv[2];if(!out)throw Error('supply an external evidence directory');
await mkdir(out,{recursive:true});const hashes=[];
async function put(name,json){const buf=JSON.stringify(json,null,2)+'\n';await writeFile(join(out,name),buf);
  hashes.push(createHash('sha256').update(buf).digest('hex')+'  '+name);}
const e=await engine(),savedTime=Date.now,savedRandom=Math.random;
Date.now=()=>e.fixtureTime;Math.random=e.seededRandom(811);
try{
  const trial=e.runOldGearJourney(),trialAgain=e.runOldGearJourney();assert.deepEqual(trial,trialAgain,'fixture must roundtrip/replay');
  await put('old-gear-session.json',trial);
  const firstBlade=trial.transitions.find(v=>v.event==='confirm'&&v.id===e.blade);assert(firstBlade);
  const setback=e.runBladeSetback(firstBlade.after);
  assert.equal(setback.defeat.bout.floor,40);assert.equal(setback.approach.length,34);
  assert.equal(setback.defeat.bout.won,false);assert.equal(setback.defeat.bout.depth,39);
  assert.equal(setback.retry.bout.won,false);assert.equal(setback.retry.bout.id,e.wood);
  for(const bout of [setback.defeat.bout,setback.retry.bout]){
    assert.equal(bout.receipt.frontier.before,bout.receipt.frontier.after);assert.deepEqual(bout.receipt.amounts,[]);
    assert.deepEqual(bout.receipt.equipment,[]);assert.deepEqual(bout.newRelics,[]);
  }
  await put('blade-setback-and-return.json',setback);
  const gold=e.parseSave(e.browserInputs().gold,e.fixtureTime);assert(gold&&gold.ownedRelics.length===26);
  await put('gold-v21.json',JSON.parse(e.serializeSave(gold,e.fixtureTime)));
  const ids=[e.wood,e.silk,e.blade,'relic_roaring_sword'];
  const tower=[];
  for(const floor of [35,40]) for(const [form,stance,auto] of [['sword','A',true],['thunder','B',false],['gu','A',false]])
    for(const id of ids) {
      const request={floor,plan:{form,stance,auto},tape:[]},r=testTower(e,kit(e,gold,id),request);
      assert(r.learnedForm.learned&&r.openedFloor);
      assert.equal(r.result.won===true,r.result.reason==='won');
      tower.push({id,request,...r});
    }
  const pick=(floor,form,stance,auto,id)=>tower.find(v=>v.request.floor===floor&&v.request.plan.form===form&&v.request.plan.stance===stance&&v.request.plan.auto===auto&&v.id===id);
  const superior=pick(40,'thunder','B',false,e.silk),bad=pick(40,'thunder','B',false,e.blade);
  assert(superior.result.won&&!bad.result.won&&superior.openingAttack<bad.openingAttack);
  const woodOn=pick(40,'sword','A',true,e.wood),mythic=pick(40,'sword','A',true,'relic_roaring_sword');
  assert(woodOn.result.won&&mythic.result.won&&woodOn.result.ticks<mythic.result.ticks);
  await put('fixed-tower.json',tower);
  const controls=[],x=kit(e,gold,e.silk);const floor=40;
  for(const [id,request] of Object.entries({
    opening:{floor,plan:{form:'sword',stance:'A',auto:true},tape:[]},
    assistOnly:{floor,plan:{form:'sword',stance:'A',auto:false},tape:[]},
    formOnly:{floor,plan:{form:'thunder',stance:'A',auto:true},tape:[]},
    stanceOnly:{floor,plan:{form:'sword',stance:'B',auto:true},tape:[]},
    QAt20:{floor,plan:{form:'sword',stance:'A',auto:false},tape:[{tick:20,input:{type:'q'}}]},
    QAt80:{floor,plan:{form:'sword',stance:'A',auto:false},tape:[{tick:80,input:{type:'q'}}]},
  }))controls.push({id,request,...testTower(e,x,request)});
  await put('single-factor-controls.json',controls);
  const arena=[];
  // Independent endpoints, identical public RNG seed for each kit, same opposition/status/commands.
  for(const master of ['lu_qingsong','tang_luoyi'])for(const seed of [7,17,97,223])for(const id of ids){
    const q={master,seed,assist:true,input:[]};
    const r=arenaPair(e,kit(e,gold,id),q);arena.push({id,q,...r});assert(r.observerParity);
  }
  await put('fixed-arena.json',arena);
  // Audit every item at its native slot, plus every learned form A/B with the same enemy.
  // Explicit constructed max-access roster: it tests mechanisms and slots, not time to acquire them.
  const veteran={...gold,...e.collectRelics(gold,e.RELICS.map(r=>r.id)),realmIndex:6,daoTiers:{gear_soul:4},ascensionCount:1};
  const allKit=e.RELICS.map(r=>{const state=kit(e,veteran,r.id,r.slot);
    const v=testTower(e,state,{floor:40,plan:e.plan,tape:[]});
    return {id:r.id,native:r.slot,rarity:r.rarity,actualWorn:state.equippedBySlot[r.slot],ticks:v.result.ticks,
      won:v.result.won,attack:v.openingAttack,p:!!v.liveEngineParity,fingerprint:v.logSHA256,damage:v.metrics.damageByKind};});
  assert.equal(new Set(allKit.map(x=>x.id)).size,49);assert(allKit.every(x=>x.id===x.actualWorn && x.p));
  const forms=[];
  for(const form of Object.keys(e.inkForms))for(const stance of ['A','B'])for(const auto of [true,false]){
    const request={floor:40,plan:{form,stance,auto},tape:[]};
    const v=testTower(e,veteran,request);
    assert(v.learnedForm[stance==='A'?'learned':'second']);
    forms.push({request,...v});
  }
  await put('all-relics-and-forms.json',{source:'constructed-maximum-access-veteran',allKit,forms});
  const allocated=e.sandboxBase();Object.assign(allocated,e.collectRelics(allocated,[e.silk,e.blade,'relic_cloud_sword','relic_qingming_robe']),
    {realmIndex:6,daoTiers:{gear_soul:4},spiritStones:8000,relicEssence:80,spirit:1500,bestTowerWave:39,
      relicSpiritExp:{[e.wood]:100,[e.silk]:225},heartDemon:0});
  allocated.caveGrid[1][0].buildingId='sword_pool';
  const ctx={floor:40,plan:e.plan,arena:{masterId:'lu_qingsong'}};
  const cap={stones:6800,spirit:260,essence:80,hearts:0,seconds:1800,choices:1};
  const cloud='relic_cloud_sword', choice='relic:'+cloud;
  // This share of the budget is an actual equivalent roll, not free simulated copies. The other two options are lost.
  const headFor=(s,stars)=>{
    const z={...s,relicStars:{...s.relicStars,[cloud]:stars}};
    for(let seed=1;seed<=5000;seed++){const q=e.queueCuratedPick(z,'sword',e.seededRandom(seed));
      if(q.pendingCuratedPick?.optionIds.includes(choice))return {w:{...z,...q},seed};}
    throw Error('fixture cannot roll specified head');
  };
  const bases=[headFor(allocated,4),headFor(allocated,5)];
  const budgets=[];
  for(const {w:b,seed:headSeed} of bases){
    await put('budget-start-stars-'+b.relicStars[cloud]+'.json',JSON.parse(e.serializeSave(b,e.fixtureTime)));
    const alternatives={
      hold:[{kind:'hold'}],
      bind:[{kind:'bind',id:e.wood}],
      forge:[{kind:'bind',id:e.wood},{kind:'forge',id:e.wood}],
      wear:[{kind:'wear',id:e.silk}],
      warmOriginal:[{kind:'retreat',seconds:1200}],
      warmThenWear:[{kind:'retreat',seconds:1200},{kind:'wear',id:e.silk}],
      useTwoSet:[{kind:'wear',id:cloud},{kind:'wear',id:'relic_qingming_robe'}],
      useOneBox:[{kind:'claim',optionId:choice}],
      etch:[{kind:'etch',tier:'silver',id:e.wood,payment:'stones',guards:Array(9).fill('spirit')}],
      forgeThenEtch:[{kind:'bind',id:e.wood},{kind:'forge',id:e.wood},{kind:'etch',tier:'silver',id:e.wood,payment:'stones',guards:Array(9).fill('spirit')}],
    };
    for(const [label,steps] of Object.entries(alternatives)){
      const iso=(s,t,rng)=>e.calculateOfflineProgress(s,t,rng,true).nextState;
      const p=e.projectEquipmentBudget(b,steps,cap,e.wood,ctx,487146,iso);
      const brief={label,lockedCloudStars:b.relicStars[cloud],headSeed,currentHead:b.pendingCuratedPick.optionIds,seed:487146,cap,steps,
        status:p.status,spent:p.spent,ledger:p.ledger};
      if(p.status==='simulated'){
        const ow=p.opening;assert(ow);
        const duel=testTower(e,p.state,{floor:40,plan:e.plan,tape:[]});
        budgets.push({...brief,ownWood:e.observeEquipment(p.state,e.wood),ownCloud:e.observeEquipment(p.state,cloud),
          loans:ow.loans,sets:ow.sets,natal:ow.natal,mechanisms:ow.mechanisms,towerAttack:ow.tower.player.attack,
          arenaSwing:ow.arena?.stats.swordDamage,realFight:{won:duel.result.won,ticks:duel.result.ticks,hits:duel.metrics.hits}});
      } else budgets.push({...brief,reason:p.reason,at:p.at,insufficient:p.insufficient??[]});
    }
  }
  assert(budgets.filter(x=>x.label==='forgeThenEtch').every(x=>x.status==='blocked'&&x.insufficient.includes('stones')));
  assert(budgets.find(x=>x.label==='useOneBox'&&x.lockedCloudStars===4).ledger[0].note==='duplicate-star');
  assert(budgets.find(x=>x.label==='useOneBox'&&x.lockedCloudStars===5).ledger[0].note==='duplicate-refine');
  await put('fixed-budget.json',budgets);
  // Ownership vs wearing vs inactive. Hold all game inputs constant; a donor can become stronger without
  // making the equipped owner stronger in an arena. Never read a wartime loan as a change of the physical old sword.
  const components=[];
  for(const wearId of [e.wood,e.silk])for(const exp of [100,225]){
    const s=kit(e,{...allocated,relicSpiritExp:{[e.wood]:100,[e.silk]:exp}},wearId);
    const p=e.previewLoadout(s,{kind:'owned',id:wearId},ctx);
    const d=arenaPair(e,s,{master:'mo_xuanji',seed:17,assist:true});
    const t=testTower(e,s,{floor:40,plan:e.plan,tape:[]});
    components.push({wearId,exp,ownedStar:s.relicStars[wearId],ownedExperience:s.relicSpiritExp[wearId],
      loans:p.before.loans,towerAttack:t.openingAttack,towerTicks:t.result.ticks,towerHits:t.metrics.hits,
      arenaSwing:p.before.arena.stats.swordDamage,arenaHash:d.summary.traceSha256});
  }
  // The strong cloud in the budget fixture might mask donors; no dark equality assumptions.
  assert(components[0].arenaHash===components[1].arenaHash&&components[0].towerAttack<components[1].towerAttack);
  await put('source-ablation.json',components);
  const trios=[];
  for(const kind of ['original-foundation','original-gold']){
    const s=e.parseSave(e.browserInputs()[kind],e.fixtureTime),p=e.previewCuratedPick(s);
    for(const opt of p.options){
      const claimed={...s,...e.resolveCuratedPick(s,opt.optionId,e.seededRandom(6))};
      const native=e.RELIC_MAP[opt.targetId].slot;const wear=!!e.equipRelicSlot(claimed,native,opt.targetId);
      assert.equal(wear,opt.availabilityIfClaimed.canEquipNow);
      trios.push({kind,head:p.headOptionIds,entity:opt.targetId,name:e.RELIC_MAP[opt.targetId].name,
        rarity:opt.rarity,native,ownedBefore:opt.stockBefore,ownedAfter:claimed.ownedRelics.includes(opt.targetId),
        claimsLeft:!!claimed.pendingCuratedPick,wearableAfter:wear,confirmedWorn:claimed.equippedBySlot[native]===opt.targetId});
    }
  }
  assert.equal(trios.filter(x=>x.kind==='original-foundation'&&x.wearableAfter).length,0);
  assert.equal(trios.filter(x=>x.kind==='original-gold'&&x.wearableAfter).length,2);
  await put('offered-trio.json',trios);
  // Existing trigger reproduction. Start and pay a REAL actual refining trial rather than granting an inscription.
  const owner=kit(e,gold,e.wood);Object.assign(owner,{realmIndex:6,spiritStones:8000,spirit:1400});
  const ritual=e.projectEquipmentBudget(owner,[{kind:'etch',id:e.wood,tier:'silver',payment:'stones',guards:Array(9).fill('spirit')}],cap,e.wood,ctx,487146);
  assert(ritual.state.relicInscriptions[e.wood].id==='storm_etch');
  const variants=[];
  for(const v of ['as-shipped','omit-trigger-only','proposed-one-bolt-per-second']){
    const o={master:'mo_xuanji',assist:true,input:[],seed:17,etchVariant:v};variants.push({variant:v,...arenaPair(e,ritual.state,o)});
  }
  assert.equal(variants[0].summary.traceSha256,variants[1].summary.traceSha256);
  assert.notEqual(variants[0].summary.traceSha256,variants[2].summary.traceSha256);
  assert(variants[2].summary.experimentalEtchBolts>0);
  await put('compatibility-candidate.json',{source:'actual-eligible-silver-refining',ritual:ritual.ledger,variants,scope:'only this arena trigger, not inscription overall'});
  const inventory=e.readEquipmentInventory(allocated,ctx);
  assert.equal(inventory.roster.length,49);assert.equal(inventory.techniques.length,18);
  await put('inventory.json',inventory);
  const single=equipmentPair(e,gold,{mode:'tower',left:e.blade,right:e.silk,slot:'weapon',floor:40,plan:{form:'thunder',stance:'B',auto:false},tape:[]});
  assert(!single.left.result.won&&single.right.result.won);
  await put('summary.json',{tower:24,additionalNativeRelicBattles:allKit.length,additionalFormStanceAssistBattles:forms.length,arena:arena.length,arenaDuelRunsIncludingUntouchedControls:arena.length*2,
    controls:controls.length,budgetRoutes:budgets.length,gearJourneyVerifiedBouts:trial.steps.filter(s=>s.event==='verified-bout').length,
    separateSetbackVerifiedBouts:setback.approach.length+2,actualSameActorSetback:[setback.defeat.bout.ticks,setback.retry.bout.ticks],
    entities:inventory.roster.length,techniques:inventory.techniques.length,sets:inventory.sets.length,slots:inventory.slots.length,
    decisiveContrast:[bad.result.ticks,superior.result.ticks],lowerRarityFaster:[woodOn.result.ticks,mythic.result.ticks],
    suggestedInscription:[variants[0].summary.observedTicks,variants[2].summary.observedTicks],
    claims:'counterexamples, not human win-rate estimates'});
  await writeFile(join(out,'SHA256SUMS'),hashes.join('\n')+'\n');
  console.log(hashes.join('\n'));
} finally {Date.now=savedTime;Math.random=savedRandom;}
