// Controlled economy audit; no writes, no browser, no mock implementation of a payout.

import { seededRandom } from '../../../src/utils/random';
import { createInitialState } from '../../../src/engine/saveEngine';
import { CAVE_BUILDINGS } from '../../../src/data/buildings';
import { CAVE_FORMATIONS, LEYLINE_OUTPUT_MULTIPLIER } from '../../../src/data/formations';
import { createEmptyCaveGrid, caveRules, evaluateCaveGrid, evaluateGameCave, evaluatePracticeArrayBonus, generationOrder, elementGenerationBonus, caveBuildCost } from '../../../src/engine/caveGrid';
import { CAVE_EXPANSION, expandCave } from '../../../src/engine/caveFootprint';
import { getEffectiveCapsWithDao } from '../../../src/engine/realmCapEngine';
import { REALM_CAP_TABLE } from '../../../src/data/playerLoopContract';
import { grandIdleEssencePerMin, grandIdleStonesPerMin } from '../../../src/data/grandTower';
import { RETREAT_INTENTS } from '../../../src/data/balance';
import { REALMS } from '../../../src/data/realms';
import { computeDerivedStats } from '../../../src/engine/modifierEngine';
import { cultivationRate } from '../../../src/engine/progressionEngine';
import { HERB_MAP } from '../../../src/data/herbs';
import { PILL_MAP } from '../../../src/data/pills';
import { SPIRIT_FIRES, BATTLE_PILLS, type SpiritFireId } from '../../../src/data/alchemyDepth';
import { advanceGarden, rollFarmMutations, agedHerbYield, GARDEN_YEAR_SEC, herbSeedPrice } from '../../../src/engine/farmEngine';
import { canSuppress, inFurnaceWindow, SUPPRESSION_THRESHOLD, suppressionCost, advanceFurnace, warmSeconds, herbBill, alchemyPlan, startAlchemyBatch, suppressedAlchemyResult, fireSpiritRefund, alchemyPrivileges, evaluatePillConsume, resolveAlchemyBatch, canAutoWarm } from '../../../src/engine/alchemyEngine';
import { calculateOfflineProgress } from '../../../src/engine/offlineEngine';
import { equipBattlePill, prepareBattleMedicine, battleCritical } from '../../../src/engine/battleMedicine';
import { combinePills } from '../../../src/engine/sinkEngine';
import { firstMap, recordBest } from '../../../src/engine/caveDao/campaignRecord';
import { buildCaveDaoSyncPayload } from '../../../src/engine/caveDao/worldBridge';
import { issue, stepDefense, createDefense, verifiedDefense, TICKS, type TowerKind } from '../../../src/engine/caveDao/defense';
import { daoMasteryScale } from '../../../src/data/daoAttachment';
import { sectElderSpeed } from '../../../src/engine/sectLegacyEngine';
import type { GameState } from '../../../src/types/game';

function assert(condition: unknown, message='W1-C invariant failed'): asserts condition {
  if(!condition) throw new Error(message);
}

const SEED=0x14cafe05, TIME=1_800_000_000_000, N=10000;
const round=(n:number)=>Math.round(n*10000)/10000;
const avg=(v:number[])=>v.reduce((s,x)=>s+x,0)/v.length;
const quant=(v:number[],lossIsHigh=false)=>{
  const a=[...v].sort((x,y)=>x-y), mean=avg(a), count=Math.ceil(a.length*.01);
  const q=(p:number)=>a[Math.ceil(a.length*p/100)-1];
  return {n:a.length,min:round(a[0]),p01:round(q(1)),p10:round(q(10)),p25:round(q(25)),p50:round(q(50)),p75:round(q(75)),p90:round(q(90)),p99:round(q(99)),max:round(a[a.length-1]),mean:round(mean),variance:round(avg(a.map(x=>(x-mean)**2))),worst1Mean:round(avg(lossIsHigh?a.slice(-count):a.slice(0,count)))};
};
const template=createInitialState(TIME,seededRandom(SEED));
function world(r:number,size:number,tier=0):GameState{
  const s:GameState={...template, realmIndex:r, unlockedSystems:[...REALMS[r].unlocksSystems], grandTowerScale:600,
    caveGrid:createEmptyCaveGrid(size), daoTiers:{cave_world:tier,alchemy_sage:2}, daoMastery:{exp:{},naturalTier:{}},
    towerAuto:{...template.towerAuto,enabled:false}, alchemy:{...template.alchemy,autoCraft:false}, spirit:100,qi:0};
  return s;
}
const bases=generationOrder().map(e=>CAVE_BUILDINGS.find(b=>b.element===e&&b.category==='base')!);
assert(bases.length===5&&bases.every(b=>!!b&&!b.secondaryElement&&!b.aura&&!b.footprint));
const pack=[...bases,...bases], price=pack.reduce((acc,b)=>acc+caveBuildCost(template,b.id),0);
const coords=(n:number)=>Array.from({length:n*n},(_,i)=>i);
function lay(s:GameState,placement:number[]){
  const n=s.caveGrid.length,g=createEmptyCaveGrid(n); placement.forEach((p,i)=>g[Math.floor(p/n)][p%n].buildingId=pack[i].id);
  return g;
}
function optimal(n:number,r:number,tier:number){
  const s=world(r,n,tier),rules=caveRules(s), effective=getEffectiveCapsWithDao(s);
  const raw=(cells:number[])=>{
    const grid=lay(s,cells),base=evaluateCaveGrid(grid,rules);
    return {yield:base.totalQiPerSec*evaluatePracticeArrayBonus(s,base),grid,base};
  };
  const density=coords(n), neighbors=density.map(p=>[p-n,...(p%n?[p-1]:[]),...(p%n<n-1?[p+1]:[]),p+n].filter(i=>i>=0&&i<n*n));
  const path:number[]=[],used=new Set<number>(),seen=new Set<string>();let best=-1,at:number[]=[];
  // One spring of a closed water→wood→fire→earth→metal×2 loop must anchor a 10-site self-avoiding polygon.
  function visit(p:number){
    path.push(p);used.add(p);
    if(path.length===10){
      if(neighbors[p].includes(path[0])){
        const k=path.slice(0,5).map((v,i)=>[v,path[i+5]].sort((a,b)=>a-b).join(',')).join('/');
        if(!seen.has(k)){seen.add(k);const q=raw(path).yield;if(q>best){best=q;at=[...path];}}
      }
    }else for(const i of neighbors[p])if(!used.has(i))visit(i);
    path.pop();used.delete(p);
  }
  density.forEach(visit);
  // Non-cycle upper bound: each building has <=2 predecessors, no bonuses from cores/wonders,
  // at most all 3 ground eyes, at most 20 directed links and 5 distinct non-cycle patterns.
  const G=1+2*elementGenerationBonus(rules.boosted), e=rules.caveLeylines!.length;
  const looseRaw=G*(pack.reduce((a,b)=>a+b.baseQiPerSec,0)+e*Math.max(...pack.map(b=>b.baseQiPerSec))*(LEYLINE_OUTPUT_MULTIPLIER-1));
  const maxNonCycle=looseRaw*Math.min(effective.formationPracticeCap,1+20*.16+(Object.keys(CAVE_FORMATIONS).length-2)*.30);
  assert(best>maxNonCycle,'Non-cycle bound no longer certifies maximum: revisit assumptions before publishing.');
  const random=seededRandom(SEED+n), sample:{q:number;spots:number[]}[]=[];
  for(let trial=0;trial<3000;trial++){
    const spots=[...density];for(let i=0;i<10;i++){const j=i+Math.floor(random()*(spots.length-i));[spots[i],spots[j]]=[spots[j],spots[i]];}
    const columns=spots.slice(0,10);sample.push({q:raw(columns).yield,spots:columns});
  }
  sample.sort((a,b)=>a.q-b.q);
  const inspect=(p:number[])=>{
    const g=lay(s,p),state={...s,caveGrid:g},base=evaluateCaveGrid(g,rules),cave=evaluateGameCave(state),stats=computeDerivedStats(state,cave);
    return {positions:p,board:g.map(row=>row.map(c=>c.buildingId?bases.findIndex(b=>b.id===c.buildingId)+1:0).join('')),
      formations:base.formations.map(x=>x.id),generatingEdges:base.relations.filter(x=>x.kind==='generate').length,
      rawQiSec:round(base.totalQiPerSec),practiceMult:round(evaluatePracticeArrayBonus(state,base)),caveQiSec:round(cave.totalQiPerSec),
      derivedCultivationQiSec:round(cultivationRate(state,stats.qiPerSec)),spiritSec:round(stats.spiritPerSec),derivedSwordDamage:round(stats.swordDamage)};
  };
  return {size:n,realm:r,tier,buildingStones:price,formationPracticeCap:effective.formationPracticeCap,terrain:s.caveLeylines,
    certified:{uniqueClosedAssignments:seen.size,upperBoundForAllNonCycleQiSec:round(maxNonCycle)},randomGrossQiSec:quant(sample.map(x=>x.q)),ordinary:inspect(sample[1499].spots),optimum:inspect(at)};
}

function capGates(){
  const result=REALM_CAP_TABLE.map(row=>{
    const s=world(row.realmIndex,5);
    // Same already-owned fixed layout must not be interpreted as a legal unlock in Qi Refining.
    s.caveGrid=lay(s,[0,1,2,3,4,9,8,7,6,5]);
    const raw=evaluateCaveGrid(s.caveGrid,caveRules(s));
    return {r:row.realmIndex,base:row.formationPracticeCap,t0:round(evaluatePracticeArrayBonus(s,raw)),
      t2Cap:round(getEffectiveCapsWithDao({...s,daoTiers:{cave_world:2}}).formationPracticeCap),
      t7Cap:round(getEffectiveCapsWithDao({...s,daoTiers:{cave_world:7}}).formationPracticeCap),t7OnBoard:round(evaluatePracticeArrayBonus({...s,daoTiers:{cave_world:7}},raw))};
  });
  const gate=[[2,1],[2,2],[2,4],[5,0],[5,2]].map(([r,t])=>{
    const state={...world(r,5,t),qi:CAVE_EXPANSION.qi,spiritStones:CAVE_EXPANSION.stones};
    const x=expandCave(state);
    return {r,t,table:getEffectiveCapsWithDao(state).caveGridCap,expandTo:x?.caveGrid?.length??null,
      costQi:x?state.qi-x.qi:0,costStones:x?state.spiritStones-x.spiritStones:0,
      oneStoneShort:!!expandCave({...state,spiritStones:state.spiritStones-1})};
  });
  return {perRealm:result,expansion:gate};
}

function farm(){
  const s=world(4,5,0),grid=createEmptyCaveGrid(5);
  const noEye=(r:number,c:number)=>!s.caveLeylines.some(x=>x.row===r&&x.col===c);
  let p=coords(5).find(i=>i%5<4&&noEye(Math.floor(i/5),i%5)&&noEye(Math.floor(i/5),i%5+1))!;
  const r=Math.floor(p/5),c=p%5;
  grid[r][c+1].buildingId='spirit_spring';
  const plans=['green_spirit_grass','corrosive_vine','crimson_ginseng','snowbell','thunder_fungus','ancient_star_lotus','moon_spirit_rice'];
  const rates=plans.map((id,i)=>{
    const h=HERB_MAP[id],plant={herbId:id,plantedAt:TIME,progressSec:0};
    grid[r][c]={row:r,col:c,buildingId:'herb_plot',farm:plant};
    const state={...s,caveGrid:grid}, cave=evaluateGameCave(state),stats=computeDerivedStats(state,cave);
    const slot=cave.cells[r][c],speed=stats.tower.offlineRate*stats.herbGrowthSpeed*sectElderSpeed(state)*slot.efficiencyMult;
    const year=advanceGarden(plant,h,24*3600,speed,true).harvests,seedCost=herbSeedPrice(h,state), rng=seededRandom(SEED+64+i);
    const day=Array.from({length:N},()=>rollFarmMutations(state,h,year,slot.generatesBonusCount,stats.farmMutationBonus,rng).reduce((z,x)=>z+x.count,0));
    return {id,plot:r+':'+c,seedCost,secondsPerCrop:round(h.growthSec/speed),nominalUnitsHour:round(3600*speed/h.growthSec),
      maturePerDay:year,mutationsPerDay:quant(day),dryDayRate:round(day.filter(x=>x===0).length/N),actualMutationId:h.mutatesIntoId??null,hasMutationPity:false};
  });
  grid[r][c]={row:r,col:c,buildingId:'herb_plot',farm:{herbId:'green_spirit_grass',plantedAt:TIME,progressSec:0}};
  const paired=(auto:boolean)=>{
    const start={...s,caveGrid:grid,alchemy:{...s.alchemy,autoCraft:auto,fireMode:'gentle' as const,selectedRecipeId:'qi_gathering_pill'}};
    const {nextState:o,summary:u}=calculateOfflineProgress(start,3600,seededRandom(SEED+86),true);
    const after={...start,...o};
    return {auto,grossGreen:u.herbsHarvested.green_spirit_grass??0,mutations:u.mutatedHerbs,endingGreen:after.herbs.green_spirit_grass??0,
      pillsMade:u.pillsCrafted,kilnHerbsUsed:u.garden?.used??null,inKiln:!!after.alchemy.batch,practiceXp:after.daoMastery?.exp.cave_world??0};
  };
  return {rates,pairedHour:[paired(false),paired(true)],kept:{hundredYearsHours:round(100*GARDEN_YEAR_SEC/3600),
    thousandYearsHours:round(1000*GARDEN_YEAR_SEC/3600),thousandYearYield:agedHerbYield({herbId:'green_spirit_grass',plantedAt:0,progressSec:HERB_MAP.green_spirit_grass.growthSec,keptSec:1000*GARDEN_YEAR_SEC})}};
}

function alchemy(){
  const s=world(4,5),cave=evaluateGameCave(s),p=PILL_MAP.qi_gathering_pill;
  const stats=computeDerivedStats(s,cave),perks=alchemyPrivileges(s);
  const common={enabled:true,autoGuard:false,seconds:3600,spiritRate:0,spiritReference:100,quality:0,cave,speed:1,privileges:perks};
  const controlledStart=()=>({...s,herbs:{green_spirit_grass:200,crimson_ginseng:200},spirit:100});
  const bulk=(seconds:number,rate:number,guard=true)=>{
    const start=controlledStart();
    const k=advanceFurnace({...start,alchemy:{...start.alchemy,autoCraft:true}}, {...common,seconds,autoWarmRate:rate,autoGuard:guard},seededRandom(SEED+100));
    return {seconds,rate,guard,finished:k.produced.length,plain:k.state.pills[p.id]??0,subdued:k.produced.filter(z=>z.suppression).length,
      herbDebit:k.usedHerbs,pending:k.state.alchemy.batch?.elapsedSec??null,netSpirit:round(k.state.spirit-start.spirit)};
  };
  const thresholdCases=[1,1.05,1.5,2].map(speed=>({speed,warmSec:round(warmSeconds(speed))}));
  const windows=(['gentle','fierce','demonic'] as const).map(fire=>{
    const batch=alchemyPlan(p,fire,0,cave),points:number[]=[];
    for(let ms=0;ms<Math.round(batch.durationSec*1000);ms+=1){
      if(inFurnaceWindow({...batch,elapsedSec:ms/1000}))points.push(ms);
    }
    const spans:number[][]=[];for(const ms of points){const last=spans.at(-1);if(last&&ms===last[1]+1)last[1]=ms;else spans.push([ms,ms]);}
    return {fire,durationSec:batch.durationSec,baselineFailChance:round(batch.failChance),heatThreshold:SUPPRESSION_THRESHOLD,
      legalWindowsMs:spans,accessibleWithCost:points.length>0,share:round(points.length/(batch.durationSec*1000))};
  });
  const chosen='fierce' as const;
  const setup=(id:string,fire?:SpiritFireId)=>{
    const recipe=PILL_MAP[id],start=controlledStart(),stock={...start.herbs,...Object.fromEntries(Object.keys(recipe.ingredients).map(k=>[k,100]))};
    const b=startAlchemyBatch(recipe,chosen,stock,0,cave,1,false,fire,1)!;
    return {...start,herbs:b.herbs,alchemy:{...s.alchemy,selectedRecipeId:id,autoCraft:false,batch:b.batch}};
  };
  const allFires:[string,SpiritFireId|undefined][]=[['none',undefined],...Object.keys(SPIRIT_FIRES).map(k=>[k,k] as [string,SpiritFireId])];
  const fireAudit=allFires.map(([name,fire])=>{
    const init=setup(p.id,fire),batch=init.alchemy.batch!;
    const rng=seededRandom(SEED+212); // same stream per arm; branch-dependent draws, not pathwise paired percentiles
    const outcomes=Array.from({length:N},()=>resolveAlchemyBatch(batch,rng,0,cave));
    const good=outcomes.map(x=>PILL_MAP[x.pillId].isWaste?0:x.count);
    const counts=Object.fromEntries([...new Set(outcomes.map(x=>x.pillId))].map(id=>[id,outcomes.filter(x=>x.pillId===id).length]));
    const guard=advanceFurnace(init,{...common,seconds:batch.durationSec,autoGuard:true,spiritFire:fire},seededRandom(SEED+33));
    const gold=windows.find(w=>w.fire===chosen)!.legalWindowsMs[0][0]/1000;
    const timed={...batch,elapsedSec:gold};
    assert(canSuppress(timed,100)&&!canSuppress(timed,suppressionCost(timed)-1)&&!inFurnaceWindow({...timed,elapsedSec:gold-.001}));
    const a=suppressedAlchemyResult(timed,0,0,seededRandom(SEED+33),1,1,true);
    return {name,unpressedUnits:quant(good),resultsByBatch:counts,wasteRate:round((N-good.filter(Boolean).length)/N),
      pity:'none',refundOnManual:fireSpiritRefund(timed,a),cost:suppressionCost(batch),manualPill:a.pillId,manualCount:a.count,
      netManualSpirit:fireSpiritRefund(timed,a)-suppressionCost(batch),cloneUsed:guard.produced[0].suppression,
      clonePill:guard.produced[0].pillId,netCloneSpirit:guard.state.spirit-init.spirit,
      normalBill:herbBill(p,init.herbs,false,fire,1).map(x=>[x.id,x.cost]),
      battleBillAfter12:herbBill(PILL_MAP.battle_fury,init.herbs,false,fire,alchemyPrivileges({...s,alchemyBrewCount:12}).deepMaterials).map(x=>[x.id,x.cost])};
  });
  const deficit=setup(p.id);
  const miss=advanceFurnace({...deficit,spirit:suppressionCost(deficit.alchemy.batch!)-1},
    {...common,seconds:deficit.alchemy.batch!.durationSec,autoGuard:true},seededRandom(SEED+33));
  assert(miss.produced.length===1&&!miss.produced[0].suppression);
  const precision=[p.id,p.id+'_fine',p.id+'_celestial'].map(id=>{
    const q=evaluatePillConsume({...s,daoTiers:{alchemy_sage:2}},id,1,{ignoreInventory:true});
    return {id,actualQi:q?round(q.totalQi):null,baseQi:q?round(q.baseQiTotal):null,scaledBonus:q?round(q.scaledBonus):null,allowance:q?round(q.remainingAllowance):null,
      spirit:q?.totalSpirit??null,tox:q?.toxicityDelta??null};
  });
  const battle=Object.keys(BATTLE_PILLS).map(id=>{
    const s1={...s,pills:{[id]:2}},slots=equipBattlePill(s1,0,id);assert(slots);
    const m=prepareBattleMedicine({...s1,battlePillSlots:slots},seededRandom(SEED));
    const recipe=PILL_MAP[id],after12=alchemyPrivileges({...s,alchemyBrewCount:12}).deepMaterials;
    return {id,ingredientBill:herbBill(recipe,{},false,undefined,1).map(x=>[x.id,x.cost]),
      after12:herbBill(recipe,{},false,undefined,after12).map(x=>[x.id,x.cost]),spiritPerGuard:recipe.spiritCostToSuppress,
      spentWhenPaid:m.spent.length,effect:m.effects,critExample:id==='battle_fury'?{givenCrit:.2,givenMult:1.5,baseline:battleCritical(.2,1.5),treated:battleCritical(.2,1.5,m.effects.fury)}:null};
  });
  const stocked={...s,pills:{battle_fury:2}};
  const left=equipBattlePill(stocked,0,'battle_fury');assert(left);
  const right=equipBattlePill({...stocked,battlePillSlots:left},1,'battle_fury');assert(right);
  const both={...stocked,battlePillSlots:right};
  const dbl=prepareBattleMedicine(both,seededRandom(SEED)),one=prepareBattleMedicine({...both,battlePillSlots:['battle_fury',null]},seededRandom(SEED));
  assert(dbl.spent.length===2 && JSON.stringify(dbl.effects)===JSON.stringify(one.effects));
  const learned=combinePills({...s,spirit:100,pills:{qi_gathering_pill:30}},p.id,'battle_wind');
  assert(learned&&learned.pills.qi_gathering_pill===20&&learned.spirit===85);
  return {controlledConditions:{spiritRate:0,reference:100,quality:0,controlledSpeed:1,derivedControlSpeed:stats.furnaceSpeed},
    warmSpeedCurve:thresholdCases,warmRuns:[bulk(3600,1),bulk(3600,1,false),bulk(105,1),bulk(3600,RETREAT_INTENTS.alchemy.furnace)],windows,
    fireAudit,poorGuard:{initial:deficit.alchemy.batch&&suppressionCost(deficit.alchemy.batch)-1,
      suppressed:miss.produced[0].suppression,out:miss.produced[0].pillId},ordinaryConsume:precision,battle,
    duplicateSlot:{oneSpent:one.spent.length,twoSpent:dbl.spent.length,sameEffects:true},
    condenser:{stockBefore:30,stockAfter:learned.pills.qi_gathering_pill,spiritCost:15,battleWind:learned.pills.battle_wind},
    warmEligibility:{plain:canAutoWarm({...s.alchemy,selectedRecipeId:p.id,fireMode:'gentle'}),battleNotMastered:canAutoWarm({...s.alchemy,selectedRecipeId:'battle_fury',fireMode:'gentle'}),
      masteredFireNotCarried:canAutoWarm({...s.alchemy,entrusted:true,selectedRecipeId:'battle_fury',mastered:{battle_fury:'fierce'}},'lotus')}};
}

function td(){
  const g=createDefense({stage:1,seed:SEED});
  const act=(pairs:readonly (readonly [TowerKind,number])[])=>pairs.forEach(([kind,pad])=>issue(g,{type:'build',kind,pad}));
  act([['camp',4],['sword',1],['sword',3],['rune',5],['cannon',7]]);
  for(let t=0;t<60&&g.status==='playing';t++){stepDefense(g,360);act([['sword',0],['cannon',2],['rune',6],['camp',8]]);
    for(const tower of [...g.towers])issue(g,{type:'upgrade',pad:tower.pad});}
  const v=verifiedDefense(g);assert(v && v.status==='won');
  const record=firstMap();recordBest(record,1,v.stars);
  const first=buildCaveDaoSyncPayload(record);
  const summaries=[];
  const full=firstMap();
  // Conditional upper envelope of legal first clears; only stage 1 above was actually fought.
  for(let i=1;i<=25;i++){recordBest(full,i,3);if(i%5===0){
    const a=buildCaveDaoSyncPayload(full),m=a.milestoneRewards!.at(-1)!;summaries.push({stage:i,id:m.id,essence:m.relicEssence,stones:m.spiritStones,blueprint:m.blueprintId??null,stars:a.stars});
  }}
  full.heroic.fill(true);full.iron.fill(true);recordBest(full,5,0,50);const all=buildCaveDaoSyncPayload(full);
  const rewards=all.milestoneRewards!,firstOnly=new Set(rewards.map(x=>x.id));
  assert(rewards.length===firstOnly.size);
  const projection=daoMasteryScale({...world(4,5),daoEvidence:{caveTdStars:all.stars,caveTdBestEndless:all.bestEndlessWave,caveTdHeroicClears:all.heroicClears,caveTdIronClears:all.ironClears}},'cave_world');
  const before=JSON.stringify(all);recordBest(full,5,3);assert(JSON.stringify(buildCaveDaoSyncPayload(full))===before);
  return {verifiedFight:{seed:SEED,stage:1,stars:v.stars,gateHp:v.hearts,
    logicSec:v.tick/TICKS,stageOneBridge:first.milestoneRewards!,starOnlyPracticeMultiplier:daoMasteryScale({...world(2,5),daoEvidence:{caveTdStars:first.stars}},'cave_world')},
    firstChapterOpportunity:[64,65,100,150,200,600].map(stage=>{
      const w=world(4,5),e=grandIdleEssencePerMin(w,stage),st=grandIdleStonesPerMin(stage);
      return {stage,essencePerHour:round(e*60),stonePerHour:round(st*60),hoursFor40Essence:e?round(40/(e*60)):null,
        hoursFor55Stone:st?round(55/(st*60)):null};
    }),chapterBills:summaries,firstAllNormalEssence:summaries.reduce((sum,x)=>sum+(x.essence??0),0),allMilestones:{count:rewards.length,essence:rewards.reduce((sum,x)=>sum+(x.relicEssence??0),0),
      stones:rewards.reduce((sum,x)=>sum+(x.spiritStones??0),0),blueprintIds:rewards.flatMap(x=>x.blueprintId?[x.blueprintId]:[]),attachmentScale:projection,
      noNewIdAfterRepeat:!buildCaveDaoSyncPayload(full).milestoneRewards!.some(x=>!firstOnly.has(x.id)),maxEndless:all.bestEndlessWave}};
}

function bottleControl(){
  // Same already-paid batch; no further input, no clone, no second batch, same fixed success roll.
  // This is a negative-control integration probe, not an estimate of rarity.
  return [0,1,5].map(stars=>{
    const s=world(5,5),id='qi_gathering_pill',stock={green_spirit_grass:2};
    const base=stars?{...s,reincarnationCount:5,reincarnationArtifacts:{owned:{heaven_palm_bottle:stars},pendingChoices:[]}}:s;
    const cave=evaluateGameCave(base),start=startAlchemyBatch(PILL_MAP[id],'gentle',stock,0,cave)!;
    const paid={...base,herbs:start.herbs,alchemy:{...base.alchemy,autoCraft:false,batch:{...start.batch,elapsedSec:start.batch.durationSec-1}}};
    const direct=advanceFurnace(paid,{enabled:true,autoGuard:false,seconds:1,spiritRate:0,spiritReference:100,quality:0,cave},()=>.999);
    const prod=calculateOfflineProgress(paid,1,()=>.999,true);
    assert(direct.produced.length===1);
    return {stars,sourceBill:stock,remainingGrass:paid.herbs.green_spirit_grass,
      directFullInventory:direct.state.pills,productionReceipt:prod.summary.pillsCrafted,endInventory:prod.nextState.pills};
  });
}

const data={schema:'14G4-W1-C-1',seed:SEED,rng:'src/utils/random.ts seededRandom (32-bit LCG)',layout:{buildings:bases.map(b=>b.id),
  samples:[optimal(5,4,0),optimal(6,5,2),optimal(5,5,2)]},caps:capGates(),farm:farm(),alchemy:alchemy(),towerDefense:td(),bottle:bottleControl()};
console.log(JSON.stringify(data,null,2));
