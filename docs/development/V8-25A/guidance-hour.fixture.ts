// This test driver is bundled separately against the requested immutable base and the candidate.
// No DOM or UI assertion: elapsed times are simulation seconds; player choices follow a declared policy.
import assert from 'node:assert/strict';
import {createInitialState,SAVE_KEY,serializeSave,parseSave} from 'SRC/engine/saveEngine';
import {useGameStore as store} from 'SRC/store/useGameStore';
import {saveSession} from 'SRC/store/saveSession';
import {createJourneyGuide} from 'SRC/engine/journeyGuidance/guide';
import {applyGrowth} from 'SRC/engine/natalCraft/growth';
import {readLifetime} from 'SRC/engine/natalCraft/lifetime/core';
import {createOriginalApi23} from 'SRC/store/natalCraft';
import {readTowerSettlement} from 'SRC/engine/lootReceipt';
import {runInkDuel} from 'SRC/engine/towerInk';
import {makeHordeSetup,openInkFloor} from 'SRC/engine/towerFusion';
import {seededRandom} from 'SRC/utils/random';
import {affordableMeridians} from 'SRC/engine/meridianEngine';
import {nextAction} from 'SRC/engine/nextAction';
import {currentStep} from 'SRC/engine/questEngine';
import {previewFixedReward} from 'SRC/engine/chapterRewards';
import {inkSynth} from 'SRC/audio/inkSynth';
const T=1790000000000,H=3600000,get=store.getState,ram=new Map(),reference=[60,180,300,600,1200,1800,3600];
let now=T,epoch=0;Date.now=()=>now;inkSynth.enabled=false;
Object.defineProperty(globalThis,'window',{value:{matchMedia:()=>({matches:true})},configurable:true});
Object.defineProperty(globalThis,'localStorage',{value:{getItem:k=>ram.get(k)??null,setItem:(k,v)=>ram.set(k,v),removeItem:k=>ram.delete(k)},configurable:true});
const ids=['breath','meridian','tower','effective-drop','affordable-training','visible-loadout-change','first-loss','improvement','rematch','foundation','first-return'];
function run(seed,policy){
 ram.clear();now=T;Math.random=seededRandom(seed);saveSession.load();const s=createInitialState(T,seededRandom(seed));
 store.setState({...s,soundEnabled:false,saveEpoch:++epoch,saveStatus:'ready'});
 const g=createJourneyGuide(get),craft=createOriginalApi23(get,()=>false),send=g.bind(),events=[],snap=[],quiet=[],actions=[];
 const cross=Object.fromEntries(ids.map(k=>[k,{can:null,suggest:null,did:null}]));
 const clocks={noDecision:0,closed:0,stale:0,noResource:0,local:0,priorBreath:0},max={...clocks};
 let at=0,oldSecond=0,oldBlock={...clocks},floor=0,lost=false,comparison=null,oldWeapon=s.equippedBySlot.weapon,rematched=false,claimed=false;
 const active=policy!=='idle'&&policy!=='freedom';
 const own=()=>get().ownedRelics.find(k=>!get().equippedRelics.includes(k));
 const idOf=()=>readLifetime(get()).slots.weapon;
 const log=(event,details={})=>events.push({at,event,...details});
 const note=(id,k)=>{if(cross[id][k]===null)cross[id][k]=at};
 const outline=d=>d?{kind:d.target.kind,target:d.target.id??null,status:d.status,reason:d.reason,system:d.system,anchor:d.anchor,object:d.entityId}:null;
 function measure(tag){
  const state=get(),v=g.read(),d=v.primary,can=affordableMeridians(state);note('breath','can');if(can.length)note('meridian','can');
  if(openInkFloor(state,1))note('tower','can');
  if(!state.ownedRelics.includes('relic_silk_sword')&&[4,5].some(f=>openInkFloor(state,f)&&state.bestTowerWave<f))note('effective-drop','can');
  const orig=idOf(),growth=orig?applyGrowth(state,{kind:'enhance',objectId:orig}):null;
  if(growth?.ok)note('affordable-training','can');
  if(own())note('visible-loadout-change','can');
  if((lost||comparison)&&openInkFloor(state,5))note('rematch','can');
  if(lost&&(growth?.ok||can.some(n=>n.id==='sword_1')||own()))note('improvement','can');
  if(state.realmIndex===1&&nextAction(state,{source:'home',target:{kind:'cultivation'}}).primary?.reason==='major-pass')note('foundation','can');
  if(d){
   const k={'first-breath':'breath','open-node':'meridian','try-tower':'tower','retry-tower':'rematch','compare-gear':'visible-loadout-change',
     'decide-gear':'visible-loadout-change','major-pass':state.realmIndex===1?'foundation':null}[d.reason];if(k)note(k,'suggest');if(lost&&d.reason==='open-node'&&d.entityId==='sword_1')note('improvement','suggest');
  }
  const localOwner=v.localRequirement||(['battle','transition','confirmation','local-lesson'].includes(v.readiness)?v.readiness:null);
  const flags={noDecision:!d&&active&&!localOwner,local:!d&&active&&!!localOwner,
    priorBreath:!state.mainQuest.meditate&&state.towerInk.bouts>0&&state.unlockedMeridians.length>1&&d?.reason==='first-breath',closed:!d&&!active,stale:d?.status==='complete',noResource:d?.reason==='open-node'&&!can.some(n=>n.id===d.entityId)};
  const elapsed=at-oldSecond;for(const k of Object.keys(flags)){clocks[k]=oldBlock[k]?clocks[k]+elapsed:0;max[k]=Math.max(max[k],clocks[k]);}
  const p=outline(d);if(!quiet.length||JSON.stringify(quiet.at(-1).primary)!==JSON.stringify(p))
     quiet.push({at,primary:p});oldBlock=flags;oldSecond=at;
  const result={at,tag,primary:p,localOwner,realm:state.realmIndex,qi:Math.round(state.qi*1000)/1000,stones:state.spiritStones,essence:state.relicEssence,
   floor:state.bestTowerWave,manualFloor:state.lifeManualTowerWave,bouts:state.towerInk.bouts,owned:state.ownedRelics.slice(),worn:state.equippedBySlot.weapon,
   manualRecord:state.mainQuest.meditate??null,nextNode:can[0]?.id??null,unlocked:state.unlockedSystems.slice()};
  if(tag==='checkpoint')snap.push(result);
  return result;
 }
 const action=(name,fn)=>{const before=measure('before');const out=fn();const after=measure('after');
    actions.push({at,name,before,after});return out;};
 function battle(f,auto){
  const b=get().beginInk({form:'sword',stance:'A',auto},f);
  if(!b||!get().launchInk(b)){log('not-issued',{f,auto});return false;}
  const before=get(),r=runInkDuel(b);const bout=before.towerInk.bouts;
  assert.equal(send({type:'bout-start',bout,floor:f,mode:auto?'auto':'manual'}).status,'accepted');
  assert.equal(get().settleInk(b,r),true,'authorized settlement');
  const after=get(),leg=readTowerSettlement(before,after,{floor:f,won:r.won}).leg;
  assert.equal(send({type:'bout-end',leg}).status,'accepted');
  const delta={herbs:Object.fromEntries([...new Set([...Object.keys(before.herbs),...Object.keys(after.herbs)])].sort()
    .map(id=>[id,(after.herbs[id]??0)-(before.herbs[id]??0)]).filter(([,n])=>n!==0)),
    stones:after.spiritStones-before.spiritStones,newIds:leg.newRelicIds};
  log('bout',{floor:f,auto,won:r.won,ticks:r.ticks,bout,enemyHp:r.enemyHp,playerHp:r.hp,delta});
  note('tower','did');if(!r.won){note('first-loss','did');lost=true;}if(r.won){floor=Math.max(floor,f);if(leg.newRelicIds.length)note('effective-drop','did');}
  return r.won;
 }
 function equip(species){const book=readLifetime(get()),o=book.items.find(o=>o.species===species&&o.owner==='self'&&o.holder==='self'&&o.phase==='body');
  if(!o)return false;const q=craft.previewOriginalAction23({type:'life',action:{kind:'equip',id:o.id}});
  if(!q.ok)return false;return craft.commitOriginalAction23(q.ticket,{deliberate:true}).ok;
 }
 function breakOnce(){
  const old=get().realmIndex;get().attemptBreakthrough();if(get().realmCelebration)get().dismissRealmCelebration();
  if(get().realmIndex!==old){log('realm',{from:old,to:get().realmIndex});if(get().realmIndex===2)note('foundation','did');}
 }
 if(policy==='freedom')send({type:'dismiss'});
 for(at=0;at<=3600;at++){
  now=T+at*1000;
  if(at){
    const beforeRealm=get().realmIndex;
    if(active&&get().tribulation&&!get().tribulation.guard)
      get().guardTribulation(get().tribulation.strike>5&&get().tribulation.relicCharges?'relic':'spirit');
    get().tick(1);
    if(get().realmIndex===2&&beforeRealm<2){note('foundation','did');log('foundation-settled',{from:beforeRealm,to:2})}
    if(active&&get().tribulationResult)get().dismissTribulationResult();
    if(active&&get().realmCelebration)get().dismissRealmCelebration();
  }
  if(!at||at%10===0||reference.includes(at))measure(reference.includes(at)?'checkpoint':'poll');
  if(!active)continue;
  if(at===2&&policy!=='skipped-breath')action('first-breath',()=>{get().manualMeditate();note('breath','did')});
  if(at===5&&policy==='paid-tracking')g.track({kind:'goal',id:'meditate'});
  if(at===14&&policy==='paid-tracking')action('claim-pinned',()=>{claimed=get().claimMainQuest('meditate');assert(claimed)});
  if(at>=20&&at%10===0&&!get().unlockedMeridians.includes('qi_1')&&get().qi>=140)
     action('first-node',()=>{get().unlockMeridian('qi_1');assert(get().unlockedMeridians.includes('qi_1'));note('meridian','did')});
  if(at===45)send({type:'arrived',location:'combat',via:'guide'});
  if([50,80,110,140,180].includes(at)){
   const f=[50,80,110,140,180].indexOf(at)+1;
   action('fight-'+f,()=>battle(f,f!==5));
  }
  if(at===200&&lost)action('improve-without-replacing',()=>{
   // A player who wants to keep the weapon can use real combat meridians and paid growth.
   if(affordableMeridians(get()).some(n=>n.id==='sword_1'))get().unlockMeridian('sword_1');
   const original=idOf(),q=original&&craft.previewOriginalAction23({type:'growth',action:{kind:'enhance',objectId:original}});
   if(q?.ok&&craft.commitOriginalAction23(q.ticket,{deliberate:true}).ok){note('affordable-training','did');note('improvement','did')}
  });
  if(at===220&&lost)action('retry-selected-assist',()=>{battle(5,true);note('rematch','did')});
  if(at===240&&own())action('compare',()=>{
    const id=get().ownedRelics.find(k=>k==='relic_silk_sword')??own();comparison=id;
    const before=get(),a=makeHordeSetup(before,before.towerInk,5).player;
    assert.equal(send({type:'compare',id}).status,'accepted');
    let choice='kept';
    if(policy!=='keep'&&policy!=='paid-tracking'){assert(equip(id));choice='equipped';}
    assert.equal(send({type:'decision',id,choice}).status,'accepted');
    const now=get(),b=makeHordeSetup(now,now.towerInk,5).player;
    if(choice==='equipped'&&a.attack!==b.attack)note('visible-loadout-change','did');
    if(policy==='revert'){assert(equip(oldWeapon));assert.equal(send({type:'decision',id,choice:'reverted'}).status,'accepted');}
    log('comparison',{id,choice:policy==='revert'?'reverted':choice,beforeAttack:a.attack,afterAttack:b.attack,worn:get().equippedBySlot.weapon});
  });
  if(at===260&&comparison)action('same-floor-rematch',()=>{const before=[...get().ownedRelics];battle(5,true);assert.deepEqual(get().ownedRelics,before);rematched=true;note('rematch','did')});
  if(at===280)send({type:'arrived',location:'hub',via:'guide'});
  if(at>=285&&at%15===0&&get().realmIndex<2&&!get().tribulation){
    const s=get(),q=currentStep(s);
    if(q&&previewFixedReward(s,q.id).ok)action('claim:'+q.id,()=>assert(get().claimMainQuest(q.id)));
    const node=affordableMeridians(get()).find(n=>n.id!=='mingmen');
    if(node)action('cultivate:'+node.id,()=>get().unlockMeridian(node.id));
    // Reinvest a real native victory on an unpaid new floor; do not mint the missing stone budget.
    if(at%45===0&&get().spiritStones<270&&get().bestTowerWave<18){
      const f=get().bestTowerWave+1;
      if(openInkFloor(get(),f)){send({type:'arrived',location:'combat',via:'guide'});action('frontier:'+f,()=>battle(f,true));
        send({type:'arrived',location:'hub',via:'guide'});}
    }
  }
  if(at>=300&&at%30===0&&get().realmIndex<2){const d=nextAction(get(),{source:'home',target:{kind:'cultivation'}}).primary;
    if(d?.status==='ready'){if(get().realmIndex===1&&d.reason==='major-pass')note('foundation','can');action('voluntary-pass',breakOnce);}
    else if(policy!=='skipped-breath')for(let i=0;i<2;i++)get().manualMeditate();
  }
 }
 at=3600;measure('exit');const before=get(),prior=serializeSave(before,now);const written=saveSession.write(prior);assert.equal(written,'ready');assert(parseSave(prior,now));
 at+=8*3600; now+=8*H;
 const reopened=saveSession.load();assert.equal(reopened.saveStatus,'ready');store.setState({...reopened.state,saveStatus:'ready',saveEpoch:++epoch});
 const resumed=get(),summary=resumed.pendingOfflineSummary;assert(summary);
 const restarted=createJourneyGuide(get),returnRead=restarted.read({source:'offline'});
 note('first-return','can');note('first-return','did');if(returnRead.primary?.target.kind==='return')note('first-return','suggest');
 const beforeClose=get(),returnWallet=[beforeClose.spiritStones,beforeClose.relicEssence,beforeClose.qi];
 get().dismissOfflineSummary();const afterClose=get(),nextReturn=restarted.read({source:'offline'});
 assert.deepEqual([afterClose.spiritStones,afterClose.relicEssence,afterClose.qi],returnWallet,'closing summary must not re-pay');
 const firstReturn={at,localOwner:returnRead.localRequirement,afterDismiss:outline(nextReturn.primary),elapsedSec:summary.elapsedSec??null,realm:resumed.realmIndex,floor:resumed.bestTowerWave,stonesBefore:before.spiritStones,stonesAfter:resumed.spiritStones,
  opening:resumed.mainQuest.meditate??null,primary:outline(returnRead.primary),keyPresent:!!ram.get(SAVE_KEY)};
 assert(snap.length===7);return {seed,policy,scope:'fresh official state, original RNG+Store; scripted choices not human rates',schedules:reference,
   cross,snap,events,actions,transitions:quiet,maxInterval:max,floor,rematched,claimed,firstReturn};
}
const rows=[];for(const seed of [17,42,73])for(const policy of ['equip','keep','revert','paid-tracking','skipped-breath','idle','freedom'])rows.push(run(seed,policy));
console.log(JSON.stringify({version:1,clock:T,seeds:[17,42,73],rows}));
