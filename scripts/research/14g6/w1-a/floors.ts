import { strict as a } from 'node:assert';
import { DISCLOSURE_REGISTRY as reg, FIVE_DOMAIN_TABS, type DisclosureNodeId } from '../../../../src/data/fiveDomainsContract';
import { GRAND_DOMAINS, grandIdleEssencePerMin } from '../../../../src/data/grandTower';
import { MAIN_QUEST, GRAND_QUEST_STAGES, STORY_CHAPTERS } from '../../../../src/data/mainQuest';
import { MILESTONE_SCRIPTS } from '../../../../src/data/milestoneScripts';
import { STRONG_TUTORIALS, LIGHT_TUTORIALS, scriptFor } from '../../../../src/data/strongTutorials';
import { FUTURE_HORIZON_SYSTEMS } from '../../../../src/data/playerLoopContract';
import { REALMS } from '../../../../src/data/realms';
import { createGrandInitialState } from '../../../../src/engine/saveEngine';
import { evaluateDisclosureNode as status, evaluateAllDisclosures as all, evaluateDomainTabs as tabs } from '../../../../src/engine/disclosureEngine';
import { sectFoundingUnlocked, alchemyFireUnlocked, caveWondersUnlocked, regularMeridiansUnlocked } from '../../../../src/engine/progressionUnlocks';
import { inspectPocketSeal } from '../../../../src/engine/pocketCosmosEngine';
import { evaluateReincarnationGate } from '../../../../src/engine/reincarnationArtifactEngine';
import { nextGrandTowerMilestoneBeat } from '../../../../src/engine/milestoneDirector';
import { EARLY_CHAIN_STEP_IDS } from '../../../../src/engine/chainedOnboarding';
import { initializeTutorials, nextTutorial } from '../../../../src/engine/tutorialDirector';
import { readFutureHorizonStations } from '../../../../src/engine/futureHorizonEngine';
import { readHorizonMilestones } from '../../../../src/engine/horizonMilestones';
import type { GameState } from '../../../../src/types/game';

const epoch=Date.UTC(2026,0,5); const base=createGrandInitialState(epoch);
const s=(f:number,r:number):GameState=>({...base, realmIndex:r, bestTowerWave:f, towerPeakWave:f, unlockedSystems:[...REALMS[r].unlocksSystems]});
const op=(s:GameState,id:DisclosureNodeId)=>status(s,id).unlocked;
const w=(s:GameState)=>tabs(s).find(t=>t.spec.id==='world')!;
const worldOpen=(s:GameState)=>reg.filter(n=>n.domain==='world'&&op(s,n.id)).map(n=>n.id);
const stageOf=(f:number)=>f<10?0:GRAND_DOMAINS[Math.min(11,Math.floor(f/50))].realmIndex;
const countBy=<T, K extends keyof T>(rows:readonly T[],field:K)=>Object.fromEntries([...new Set(rows.map(o=>o[field]))].map(x=>[String(x),rows.filter(o=>o[field]===x).length]));
export function structural(){
 const registry=reg.map(n=>({id:n.id,name:n.name,system:n.system,domain:n.domain,tier:n.tier,teachingTier:n.teachingTier,unlockKind:n.unlockKind,
  unlockStage:n.unlockStage,unlockRealmIndex:n.unlockRealmIndex,teaserStage:n.teaserStage,teaserRealmIndex:n.teaserRealmIndex}));
 const opened=new Set();const teased=new Set();const byFloor=Array.from({length:601},(_,f)=>{
    const realm=stageOf(f),state=s(f,realm); const nodes=Object.values(all(state));
    const first=nodes.filter(n=>n.unlocked&&!opened.has(n.spec.id)).map(n=>n.spec.id), firstTeaser=nodes.filter(n=>n.state==='teaser'&&!teased.has(n.spec.id)).map(n=>n.spec.id);
    first.forEach(id=>opened.add(id));firstTeaser.forEach(id=>teased.add(id));
    const nominal=reg.filter(d=>d.unlockStage===f).map(d=>d.id);
    // Compact sparse rows are still a lossless curve over all 0..600 stages.
    return {floor:f,realm,nominal,first,firstTeaser};
 });
 const scope=byFloor.filter(r=>r.nominal.length||r.first.length||r.firstTeaser.length);
 const zeroWorld=Array.from({length:10},(_,i)=>i+50).filter(f=>w(s(f,2)).unlocked&&!worldOpen(s(f,2)).length);
 const g=s(200,4),gate=evaluateReincarnationGate(g);const boss=gate.spec.requiredWorldBossId;
 const proofs:GameState={...g,worldBoss:{...g.worldBoss!,tickets:0,lastTicketAt:epoch,crystals:0,lifeRebirthSeals:gate.spec.requiredRebirthSeals,records:{[boss]:{totalRaids:0,lifeSlain:true,everSlain:true,bestBarsBroken:0,claimedBarMilestones:[]}}}};
 const thresholds=MAIN_QUEST.map(q=>({id:q.id,system:q.system,volume:q.volume,realm:q.realm,...(q.id in GRAND_QUEST_STAGES?{grandStage:GRAND_QUEST_STAGES[q.id]}:{})}));
 const bare=(id:DisclosureNodeId,f:number,r:number,perm:(s:GameState)=>boolean,positive:Partial<GameState>)=>{
    const st=s(f,r); const pos={...st,...positive};return {id,floor:f,realm:r,nodeOpen:op(st,id),actionWithoutProof:perm(st),actionWithProof:perm(pos)};
 };
 const probes={
   world:{emptyFloors:zeroWorld,at60:worldOpen(s(60,2)),r1beforeFoundation:{tab:tabs(s(50,1)).filter(t=>t.unlocked).map(t=>t.spec.id),cave:status(s(50,1),'cave_formation').state}},
   forge:{stage:65,realms:[1,2].map(r=>({realm:r,open:op(s(65,r),'gear_forge_star'),baseIdleEssencePerMinute:grandIdleEssencePerMin(s(65,r),65)}))},
   choice:[13,14,15].map(f=>({floor:f,open:op(s(f,1),'gear_form_compare'),ready:!!scriptFor('gear_form_compare').ready?.(s(f,1)),milestone:readHorizonMilestones(s(f-1,1),1)[0].stage})),
   sideActions:[
      bare('alchemy_fire_and_pills',163,4,alchemyFireUnlocked,{daoTiers:{alchemy_sage:2}}),
      bare('cave_td_and_wonders',128,3,caveWondersUnlocked,{daoTiers:{cave_world:1}}),
      bare('meridian_regular_and_advisor',78,2,regularMeridiansUnlocked,{daoTiers:{meridian_innate:1}}),
      bare('sect_founding',350,6,sectFoundingUnlocked,{daoTiers:{sect_court:1}})],
   pocket:{nodeOpen:op(s(450,8),'pocket_cosmos_seal'),sealBlock:inspectPocketSeal(s(450,8)).reason},
   rebirth:{floor:g.bestTowerWave,realm:g.realmIndex,withoutExtraSeals:op(g,'rebirth_gate_first'),met:gate.metCount,missing:gate.seals.filter(d=>!d.met).map(d=>d.id),withExtraSeals:op(proofs,'rebirth_gate_first')},
   oldRights:{freshMarketAt50:status(s(50,2),'market_bazaar').state,visitedMarketAt50:status({...s(50,2),sceneIntrosSeen:['market']},'market_bazaar').reason},
   guideSingle:{nextNew:nextTutorial({...base,...initializeTutorials(base)}),nextOnOldLoad:nextTutorial({...s(100,3),...initializeTutorials(s(100,3))})}
 };
 a.equal(reg.length,43);a.equal(new Set(reg.map(n=>n.id)).size,43);a.equal(scope.flatMap(r=>r.nominal).length,42); // remaining r11 has nominal stage 601
 a.equal(zeroWorld.length,10);a.equal(probes.world.at60[0],'sword_deck_practice');a(probes.sideActions.every(p=>p.nodeOpen&&!p.actionWithoutProof&&p.actionWithProof));
 a.equal(probes.rebirth.withoutExtraSeals,false);a.equal(probes.rebirth.withExtraSeals,true);a.deepEqual(probes.rebirth.missing,['world_boss','rebirth_seals']);
 a.equal(probes.forge.realms[0].baseIdleEssencePerMinute,0);a(probes.forge.realms[1].baseIdleEssencePerMinute>0);
 a.equal(probes.pocket.sealBlock,'cycle');a.equal(probes.oldRights.visitedMarketAt50,'legacy');
 a.equal(probes.guideSingle.nextOnOldLoad,null);a.equal(probes.guideSingle.nextNew,'core_tower_cultivation');
 a.deepEqual(reg.filter(i=>i.teachingTier==='T1').map(i=>i.id).sort(),STRONG_TUTORIALS.map(i=>i.id).sort());
 return {registry,counts:{nodes:reg.length,tiers:countBy(reg,'tier'),teaching:countBy(reg,'teachingTier'),unlock:countBy(reg,'unlockKind'),uniqueSystems:new Set(reg.map(n=>n.system)).size,
     domains:FIVE_DOMAIN_TABS.length,mainQuests:MAIN_QUEST.length,volumes:new Set(MAIN_QUEST.map(i=>i.volume)).size,storyChapters:STORY_CHAPTERS.length,
     t1:STRONG_TUTORIALS.length,guideSteps:STRONG_TUTORIALS.reduce((a,b)=>a+b.steps.length,0),lightTemplates:Object.keys(LIGHT_TUTORIALS).length,
     chainedSteps:EARLY_CHAIN_STEP_IDS.length,futureTemplates:FUTURE_HORIZON_SYSTEMS.length,milestoneScripts:Object.keys(MILESTONE_SCRIPTS).length},
   byFloor:scope,byFloorRule:'Sparse 0..600 inclusive; omitted floor has empty lists. nominal=table stage; first=prior-state delta in paired realm/floor fixture; firstTeaser=first observed teaser, excluding direct unlock. 601 separately retained in registry. Fixture realm 0 for floor<10, then GRAND_DOMAINS[min(11,floor/50 floor)].realmIndex. No optional side action, boss seal or sect name.',
   structuralExceptions:reg.filter(d=>!opened.has(d.id)).map(d=>d.id),probes,mainQuests:thresholds,
   future:FUTURE_HORIZON_SYSTEMS.map(s=>({id:s.id,system:s.system,stage:s.unlockStage,realm:s.unlockRealmIndex})),
   earlyBeats:Array.from({length:600},(_,i)=>i+1).flatMap(f=>{const beat=nextGrandTowerMilestoneBeat(s(f,stageOf(f)),f);return beat?[{floor:f,beat:beat.beatId}]:[]}),
   previsibleStations:readFutureHorizonStations(base).map(x=>x.id)};
}
