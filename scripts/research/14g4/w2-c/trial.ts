// The rehearsal and transferable slot here are research adapters. Nothing calls a save, reward or store.
import assert from 'node:assert/strict';
import { STAR_GUARDIAN_MAP, MAX_GUARDIAN_RANK, MAX_NATAL_GU_LEVEL, MAX_APERTURE_COUNT, MAX_ENGRAVE_LEVEL, GUARDIAN_RANKS,
 APERTURE_CRAFT_COST, SHARD_EXCHANGE_COST, engraveStepCost, natalGuStepCost, type GuardianId } from '../../../../src/data/starGuardians';
import { buildStarBattleSquad, readStarGuardians, grantGuardianCopy, promoteGuardianRank, craftGuardianAperture, engraveGuardian, upgradeGuardianGu,
 effectiveGuardianProgression, setActiveGuardians, copiesNeededToMax, exchangeGuardianWithShards, starPoolUnlocked, carryStarGuardiansAcrossLife } from '../../../../src/engine/starGuardians/engine';
import { makeHordeSetup } from '../../../../src/engine/towerFusion';
import { runInkDuel } from '../../../../src/engine/towerInk/index';
import type { GameState } from '../../../../src/types/game';
import { costs, fixture, TARGET, PARTNER, round } from '../w1-a/lib';

function patch(state:GameState,next:Partial<GameState>|null){assert(next);Object.assign(state,next);}
function level(state:GameState,id:GuardianId,goal:number){
 let g=readStarGuardians(state);const c=costs(id,goal);
 for(let i=0;i<c.bodies;i++)g=grantGuardianCopy(g,id).sg;
 const f=STAR_GUARDIAN_MAP[id].faction;assert(f!=='venerable');
 state.starGuardians={...g,materials:{...g.materials,traces:{...g.materials.traces,[f]:c.traces}}};
 for(let i=g.owned[id]!.rank;i<goal;i++)patch(state,promoteGuardianRank(state,id));
 assert.equal(state.starGuardians.owned[id]!.rank,goal);
}
function fill(s:GameState,id:GuardianId){
 const mats={guMortal:0,guImmortal:0,guVenerable:0,sandCyan:0,sandViolet:0,apertureMat:MAX_APERTURE_COUNT*APERTURE_CRAFT_COST};
 for(let i=0;i<MAX_NATAL_GU_LEVEL;i++){const c=natalGuStepCost(i)!;mats[c.tier==='mortal'?'guMortal':c.tier==='immortal'?'guImmortal':'guVenerable']+=c.amount;}
 for(let i=0;i<MAX_ENGRAVE_LEVEL;i++){const c=engraveStepCost(i)!;mats[c.tier==='cyan'?'sandCyan':'sandViolet']+=c.amount;}
 const g=readStarGuardians(s);s.starGuardians={...g,materials:{...g.materials,...mats}};
 patch(s,upgradeGuardianGu(s,id,MAX_NATAL_GU_LEVEL));for(let i=0;i<MAX_APERTURE_COUNT;i++)patch(s,craftGuardianAperture(s,id));
 patch(s,engraveGuardian(s,id,MAX_ENGRAVE_LEVEL));for(const k of Object.keys(mats)as(keyof typeof mats)[])assert.equal(s.starGuardians!.materials[k],0);
 return mats;
}
function projection(s:GameState,donor:GuardianId,recipient:GuardianId,mode:'A-rehearsal'|'B-one-slot'):GameState|null {
 const g=readStarGuardians(s),from=g.owned[donor],to=g.owned[recipient];
 if(!from||!to||recipient===donor||STAR_GUARDIAN_MAP[donor].rarity!==STAR_GUARDIAN_MAP[recipient].rarity||(g.activeSquad.includes(donor)||g.merchantGuestId===donor)||
  g.activeSquad.filter(x=>x===recipient).length!==1)return null;
 // Clone for buildStarBattleSquad only; these fields are NEVER returned as a persistent ownership patch.
 // A can borrow rank + investment only in the no-reward replay. B can borrow investment in real battles but never true rank.
 const rank=mode==='A-rehearsal'?Math.max(to.rank,from.rank):to.rank;
 const ep={...to,rank,natalGuLevel:rank>=4?Math.max(to.natalGuLevel,from.natalGuLevel):0,
  apertureCount:rank>=6?Math.max(to.apertureCount,from.apertureCount):0,engraveLevel:rank>=7?Math.max(to.engraveLevel,from.engraveLevel):0};
 return {...s,starGuardians:{...g,owned:{...g.owned,[recipient]:ep}}};
}
function actualMember(s:GameState){const g=buildStarBattleSquad(s,{hp:1000,attack:100}).members[0];assert(g);return {id:g.id,effectiveRank:g.effectiveRank,projectedRank:g.trueRank,gu:g.guLevel,aperture:g.apertureCount,engrave:g.engraveLevel,attack:round(g.attack),hp:g.maxHp,shield:g.maxShield};}
function exchangeBound(s:GameState,id:GuardianId){
 const x=readStarGuardians(s).owned[id];if(x&&copiesNeededToMax(x)===0)return null;
 return exchangeGuardianWithShards(s,id);
}
export function trialStudy(){
 const trained=fixture();trained.realmIndex=9;trained.bestTowerWave=480;level(trained,TARGET,MAX_GUARDIAN_RANK);
 const sunk=fill(trained,TARGET);
 // Real old shard exchange buys a venerable even while that pool is gated. Existing common bridge retained, not a conversion to stargazing tickets.
 const early=fixture(),eg=readStarGuardians(early);early.starGuardians={...eg,materials:{...eg.materials,starShards:SHARD_EXCHANGE_COST.venerable}};
 assert(!starPoolUnlocked(early,'venerable'));const exh=exchangeBound(early,'xing_su');assert(exh?.nextState.starGuardians?.owned.xing_su);
 assert.equal(exh.nextState.starGuardians.materials.starJade,0);
 const full=readStarGuardians(trained);const bad={...trained,starGuardians:{...full,materials:{...full.materials,starShards:SHARD_EXCHANGE_COST.elite}}};
 assert(exchangeGuardianWithShards(bad,TARGET));assert.equal(exchangeBound(bad,TARGET),null);
 const rows=[];
 for(const [realm,stage,recipientRank] of [[3,165,0],[5,225,4],[9,480,7]] as const){
  const s={...trained,realmIndex:realm,bestTowerWave:stage,towerPeakWave:stage,daoTiers:{},daoMastery:undefined};
  level(s,PARTNER,recipientRank);patch(s,setActiveGuardians(s,[PARTNER]));
  const before=JSON.stringify(s), a=projection(s,TARGET,PARTNER,'A-rehearsal'),b=projection(s,TARGET,PARTNER,'B-one-slot');assert(a&&b);
  const old=actualMember(s),trial=actualMember(a),seat=actualMember(b);
  assert.equal(seat.projectedRank,recipientRank);assert.equal(s.starGuardians!.owned[PARTNER]!.rank,recipientRank);
  assert.equal(trial.effectiveRank,effectiveGuardianProgression(s,trained.starGuardians!.owned[TARGET]!).rank);
  assert.equal(projection(s,TARGET,TARGET,'B-one-slot'),null);
  assert.equal(projection({...s,starGuardians:{...s.starGuardians!,merchantGuestId:TARGET}},TARGET,PARTNER,'B-one-slot'),null);
  assert.equal(projection({...s,starGuardians:{...s.starGuardians!,activeSquad:[PARTNER,PARTNER]}},TARGET,PARTNER,'B-one-slot'),null);
  assert.equal(projection({...s,starGuardians:{...s.starGuardians!,activeSquad:[PARTNER,TARGET]}},TARGET,PARTNER,'B-one-slot'),null);
  const alien={...s,starGuardians:grantGuardianCopy(readStarGuardians(s),'xing_su').sg};
  assert.equal(projection({...alien,starGuardians:{...alien.starGuardians,activeSquad:['xing_su']}},TARGET,'xing_su','B-one-slot'),null);
  const plan={form:'sword',stance:'A',auto:true}as const;
  const base=makeHordeSetup(s,plan,stage), results:Record<string,unknown>={};
  // Keep both player & enemies byte-identical; borrow only the actual engine squad. Even the normal loss is reported.
  for(const [tag,model]of [['native',s],['A-rehearsal',a],['B-one-slot',b]]as const){
   const setup={...base,starSquad:makeHordeSetup(model,plan,stage).starSquad};
   const first=runInkDuel(setup);assert.deepEqual(runInkDuel(setup),first);
   results[tag]={won:first.won,ticks:first.ticks,hp:first.hp,enemyHp:first.enemyHp,breaks:first.breaks,interrupts:first.interrupts,reason:first.reason};
  }
  assert.equal(JSON.stringify(s),before);
  const nextLife=carryStarGuardiansAcrossLife(s);assert.equal(nextLife.owned[PARTNER]!.rank,recipientRank);
  rows.push({realm,stage,recipientTrueRank:recipientRank,native:old,trialA:trial,transferB:seat,replay:results,
    donorAndRecipientRejected:true,crossRarityRejected:true,unmodifiedGameState:true,unchangedCarry:true});
 }
 return {sunk,rows,rewardMutation:false,profile:'Synthetic exact materials purchased; no reward authority, realistic budgets not implied.',crossPool:{ordinaryShardsToVenerable:true,poolGatedButExchangeOpenInBaseline:true,ticketCreated:false,fullExchangeRejectedByCandidate:true},
 costs: {donorRealBodies:costs(TARGET,MAX_GUARDIAN_RANK),perRehearsalStones:0,perSlotSwapStones:0,rankPrerequisites:GUARDIAN_RANKS.map(r=>r.rank)}};
}
