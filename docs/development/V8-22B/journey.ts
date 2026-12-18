// Offline joined exhibit. These lab snapshots intentionally are not production saves.
import assert from 'node:assert/strict';
import { runOldGearJourney, runBladeSetback, fixtureTime, plan, wood, blade, silk } from './equipment/old-journey';
import { choose, createNineStormRun, chooseNine, giftAcrossLives, ok, practiceSilk } from './identity/rites';
import { openV21Laboratory, registerV21Object, participantForBattle, readCraftFacts, readPersonMethods,
  serializeIdentity, restoreIdentity, previewChange, confirmChange, observeCarryProjection, observeRedemption } from '../../../src/engine/natalCraft/identity';
import { activeShape, confirmShape, openWorkshop, quoteShape, replayBoundTower } from '../../../src/engine/natalCraft/combat/workshop';
import { replayTower, checkpoint, startReplay, stepReplay, restoreReplay, finishReplay } from '../../../src/engine/natalCraft/combat/replay';
import { readItemUse, readAllItemUses } from '../../../src/engine/itemProvenance';
import { inspectSettlement } from '../../../src/engine/natalCraft/receipts';
import { observeEquipment } from '../../../src/engine/equipmentJourney';
import { createInitialState, parseSave, serializeSave } from '../../../src/engine/saveEngine';
import { grantTreasure } from '../../../src/engine/gachaEngine';
import { canReincarnate, resetMortalLife } from '../../../src/engine/prestigeEngine';
import { seededRandom } from '../../../src/utils/random';
import type { Shape } from '../../../src/engine/natalCraft/combat/shaping';
import type { GameState } from '../../../src/types/game';

const HERO='shen-yan-fixture';
const ANCHOR='v822b-joined-journey-fixture-v1';
const OBJECT='bamboo-original-houchao';
const OTHER='bamboo-following-life-different-object';
const SILK='silk-floor-4-award';
const CLEAVER='blade-floor-5-award';
const needed=<T>(t:T)=>{assert(t!==null&&t!==undefined);return t;};
const snapshot=(s:GameState)=>JSON.parse(serializeSave(s,fixtureTime));
const reload=(s:GameState)=>needed(parseSave(serializeSave(s,fixtureTime),fixtureTime));

export function runJoinedJourney() {
  if(typeof window!=='undefined')throw Error('Use isolated Node, never the product Store.');
  const time=Date.now, random=Math.random;
  Date.now=()=>fixtureTime; Math.random=seededRandom(2218);
  try{return joined();}finally{Date.now=time;Math.random=random;}
}
function joined(){
  const native=runOldGearJourney();
  const start=native.before;
  const carry=String(native.after.equippedBySlot.weapon);
  assert.equal(carry,wood);
  assert.equal(native.after.natalWeaponId,wood);
  const afterBlade=needed(native.transitions.find(v=>v.event==='confirm'&&v.id===blade)).after;
  const setback=runBladeSetback(afterBlade);
  assert(setback.defeat.bout.verified && !setback.defeat.bout.won && !setback.retry.bout.won);
  assert.equal(setback.defeat.bout.floor,setback.retry.bout.floor);
  assert.equal(setback.returnToBamboo.after.equippedBySlot.weapon,wood);
  // Explicit candidate allocation granted only by the exercise, not by the app.
  const factState={...native.after,spiritStones:Math.max(native.after.spiritStones,40),relicEssence:Math.max(native.after.relicEssence,15)};
  let ledger=openV21Laboratory(factState,ANCHOR,HERO,'archive',{stones:40,essence:15});
  ledger=ok(registerV21Object(ledger,null,start,{objectId:OBJECT,speciesId:wood,receipt:'initial-fixture-observed-wood',name:'候潮',from:'observed-now'}));
  const awards=[];
  for(const [kind,obj] of [[silk,SILK],[blade,CLEAVER]] as const){
    const {before,after,floor}=needed(native.acquisitions.find(a=>a.newRelicIds.includes(kind)));
    ledger=ok(registerV21Object(ledger,before,after,{objectId:obj,speciesId:kind,receipt:'exact-tower-edge:'+floor,from:'acquisition'}));
    awards.push({floor,kind,object:obj,receipt:inspectSettlement(before,after,{kind:'tower',floor,won:true})});
  }
  ledger=choose(ledger,'confirmed-native-v21-natal-binding',{kind:'bind',object:OBJECT});
  const duringBlade=needed(native.transitions.find(t=>t.event==='confirm'&&t.id===blade));
  assert(participantForBattle(ledger,duringBlade.before,OBJECT,HERO));
  assert(!participantForBattle(ledger,duringBlade.after,OBJECT,HERO));
  assert(participantForBattle(ledger,duringBlade.after,CLEAVER,HERO));
  assert.equal(needed(readCraftFacts(ledger,OBJECT)).name,'候潮');
  const practiced=practiceSilk(ledger,factState,SILK);
  assert(readPersonMethods(practiced.ledger,HERO).includes('silk-tether'));
  const path=createNineStormRun(practiced.game,practiced.ledger,OBJECT);
  const first=path.ids.at(4)!;
  // Deferring does not consume or modify a trajectory until explicitly confirmed.
  const deferred=choose(path.ledger,'revisit-later:'+first,{kind:'defer',object:OBJECT,rite:first});
  const rewind=needed(restoreIdentity(serializeIdentity(deferred),ANCHOR));
  const take=previewChange(rewind,HERO,'then-take-one:'+first,{kind:'take',object:OBJECT,rite:first});
  assert(take.allowed);assert.equal(take.essence,1);
  const rollback=confirmChange(rewind,take,{scope:ANCHOR,who:HERO,deliberate:true},()=>false);
  assert(!rollback.ok); assert.equal(rollback.ledger,rewind);
  const one=ok(confirmChange(rewind,take,{scope:ANCHOR,who:HERO,deliberate:true}));
  const zero=chooseNine(path.ledger,0), nine=chooseNine(path.ledger,511);
  for(const [l,n] of [[zero,0],[one,1],[nine,9]] as const){
    const f=needed(readCraftFacts(l,OBJECT));assert.equal(f.scars.length,9);assert.equal(f.thunderSources.length,n);
  }
  // Held enemy and attack timing stay fixed. Materials are explicit lab allocations
  // and are not credited to the real pre-rite V21 receipt.
  const selected=needed(native.transitions.find(v=>v.event==='verified-bout'&&v.floor===5&&v.id===wood));
  assert.equal(selected.floor,5);
  // Restore the old enemy and weapon, then lock an explicit lower-realm trial to avoid
  // instant kills. The connection to the grown blade is the separately verified ledger.
  const testState=reload({...selected.before,realmIndex:1,qi:2700,herbs:{...selected.before.herbs,green_spirit_grass:6,corrosive_vine:2}});
  const request={floor:5,plan:{...plan,auto:false},tape:[{tick:1,input:{type:'hold',hold:true} as const}]};
  const control=replayTower(testState,request);
  const workshop=openWorkshop(testState,one);
  const pattern:Shape={payload:'thunder',trigger:'return',aim:'origin',branches:1,tether:true,hold:0};
  const quote=quoteShape(testState,one,workshop,HERO,OBJECT,pattern,'reclaim-at-reversal');
  assert.deepEqual(quote.issues,[]);assert(quote.gain);
  const trial=replayTower(testState,{...request,build:quote.gain});
  assert(trial.trace.length>0,JSON.stringify({ticks:trial.result.ticks,witness:trial.log.slice(0,5)}));
  assert.equal(workshop.log.length,0);
  const finish=confirmShape(testState,one,workshop,quote,{scope:ANCHOR,who:HERO,deliberate:true});
  assert(finish.ok);
  const confirmAgain=confirmShape(testState,one,finish.workshop,quote,{scope:ANCHOR,who:HERO,deliberate:true});
  assert(confirmAgain.ok&&confirmAgain.duplicate);
  const verified=replayBoundTower(testState,one,finish.workshop,HERO,OBJECT,request);
  assert.deepEqual(verified.result,trial.result);assert.deepEqual(verified.trace,trial.trace);
  const requestOne={...request,build:quote.gain};
  const mid=checkpoint(stepReplay(startReplay(testState,requestOne),24));
  const resume=restoreReplay(testState,requestOne,JSON.parse(JSON.stringify(mid)));
  const progressed=finishReplay(stepReplay(resume,14_400));
  assert.deepEqual(progressed.trace,verified.trace);
  const goZero=openWorkshop(testState,zero);
  const woodPlan:Shape={payload:'native',trigger:'ward',aim:'threat',branches:1,tether:false,hold:0};
  const woodQuote=quoteShape(testState,zero,goZero,HERO,OBJECT,woodPlan,'same-form-with-no-thunder');
  assert(woodQuote.gain);
  const withoutThunder=replayTower(testState,{...request,build:woodQuote.gain});
  const allQuote=quoteShape(testState,nine,openWorkshop(testState,nine),HERO,OBJECT,pattern,'take-each-rite');
  assert(allQuote.gain);
  const allThunder=replayTower(testState,{...request,build:allQuote.gain});
  // Same case and carrier, explicitly without changing tower input, fixed state.
  const sets=[control,withoutThunder,verified,allThunder];
  assert(sets.every(r=>r.contract.floor===5&&r.contract.enemy===control.contract.enemy&&r.contract.mapSeed===control.contract.mapSeed));
  // Leave the original with another holder only after explicit prior loss notice.
  const release=choose(one,'explicit-release-before-gift',{kind:'unbind',object:OBJECT});
  const gift=previewChange(release,HERO,'leave-to-disciple',{kind:'gift',object:OBJECT,to:'pupil-41'});
  assert(gift.allowed&&gift.loses.includes('ownership:'+OBJECT));
  const left=ok(confirmChange(release,gift,{scope:ANCHOR,who:HERO,deliberate:true}));
  assert.equal(needed(readCraftFacts(left,OBJECT)).owner,'pupil-41');
  assert(!activeShape(testState,left,finish.workshop,HERO,OBJECT));
  assert.deepEqual(readPersonMethods(left,'pupil-41'),[]);
  const leftNext=choose(left,'next-life-leave-behind',{kind:'life',carry:[]});
  const clean=createInitialState(fixtureTime,seededRandom(11));
  const base={...path.game,inheritedRelicIds:[],pendingDestinyChoices:[],realmCelebration:null};
  assert(canReincarnate(base));
  const next=resetMortalLife(base,clean,null,0);
  // The engine distinguishes its repopulated training replica from a real
  // later grant. Physical UID is attributed by the isolated witness, not V21.
  assert(next.starterReplicaIds.includes(wood));
  const actual=grantTreasure(next,{kind:'relic',itemId:wood,rarity:'rare'});
  const nextGiven=reload({...next,...actual.nextState});
  assert(!nextGiven.starterReplicaIds.includes(wood));
  const reencounter=ok(registerV21Object(leftNext,null,nextGiven,{objectId:OTHER,speciesId:wood,
    from:'observed-now',receipt:'lab-redemption-replica-to-body:new-ownership'}));
  assert.equal(needed(readCraftFacts(reencounter,OTHER)).scars.length,0);
  assert.equal(needed(readCraftFacts(reencounter,OBJECT)).scars.length,9);
  // Independent, named keep branch: after inherited shadow becomes a body,
  // the native evidence joins to the same sidecar original, not the new object.
  const retainReal={...base,inheritedRelicIds:[wood]};
  const carryNext=resetMortalLife(retainReal,clean,null,0);
  const carryLedger=choose(one,'next-life-carry',{kind:'life',carry:[OBJECT]});
  const shadow=ok(observeCarryProjection(carryLedger,retainReal,carryNext,OBJECT,'proven-carry:'+carryNext.reincarnationCount));
  assert.equal(needed(readCraftFacts(shadow,OBJECT)).phase,'projection');
  assert(!activeShape(carryNext,shadow,finish.workshop,HERO,OBJECT));
  const restoredGift=grantTreasure(carryNext,{kind:'relic',itemId:wood,rarity:'rare'});
  const restored=reload({...carryNext,...restoredGift.nextState});
  const resumed=ok(observeRedemption(shadow,carryNext,restored,OBJECT,'carry-restored:'+restored.reincarnationCount));
  assert(activeShape(restored,resumed,finish.workshop,HERO,OBJECT));
  const trueGift=giftAcrossLives(one,path.game,OBJECT);
  assert.equal(trueGift.proof.oldHolder?.objectId,OBJECT);
  assert.equal(trueGift.proof.oldHolder?.scars.length,9);
  assert.equal(trueGift.proof.oldHolder?.thunderSources.length,1);
  assert.equal(trueGift.proof.otherOriginal?.scars.length,0);
  assert.equal(trueGift.receipt.uid,trueGift.proof.afterVisit?.uid);
  const persisted=serializeIdentity(reencounter);
  assert.deepEqual(restoreIdentity(persisted,ANCHOR),reencounter);
  const brief=(r:typeof control)=>({result:r.result,metrics:r.metrics,contract:r.contract,first:r.trace.find(x=>x.phase==='hit')??null});
  return {
    scope:ANCHOR, label:'constructed early worlds + real V21 callbacks + separate experiments, not a natural first run',
    native:{first:snapshot(start),afterEquipment:snapshot(native.after),awards,steps:native.steps,verifiedSetback:setback},
    nineCultivation:path.actions, choice:{zero:readCraftFacts(zero,OBJECT),one:readCraftFacts(one,OBJECT),nine:readCraftFacts(nine,OBJECT),
      quoted:[take.stones,take.essence],rollbackRefused:true,retainedMethods:readPersonMethods(reencounter,HERO)},
    replay:{locked:request,ordinary:brief(control),noThunder:brief(withoutThunder),oneThunder:brief(verified),
      nineThunder:brief(allThunder),workshopDebited:finish.workshop.spent,keyframes:verified.trace,
      tracks:{ordinary:control.trace,noThunder:withoutThunder.trace,oneThunder:verified.trace,nineThunder:allThunder.trace},
      nativeLogs:{ordinary:control.log,noThunder:withoutThunder.log,oneThunder:verified.log,nineThunder:allThunder.log},
      checkpoint:mid},
    nextLife:{nativeInput:snapshot(base),noCarry:snapshot(next),afterTrueGrant:snapshot(nextGiven),
      packedShadow:snapshot(carryNext),restored:snapshot(restored),giftLoss:gift.loses,newName:readCraftFacts(reencounter,OTHER),
      originalWithPupil:readCraftFacts(reencounter,OBJECT),carriedBody:readCraftFacts(resumed,OBJECT),identity:persisted,
      actualPupilGift:{proof:trueGift.proof,pupil:trueGift.pupil,limitation:'V21 written keepsake UID; physical identity is in the lab sidecar',
        before:JSON.parse(trueGift.v21Before),after:JSON.parse(trueGift.v21AfterGift),afterVisit:JSON.parse(trueGift.v21AfterVisit)}},
    queries:{
      sameTypeNewNativeReport:readItemUse(nextGiven,{kind:'relic',id:wood}),
      heldCleaver:readItemUse(native.after,{kind:'relic',id:blade})
    }
  };
}
export function inspectV21(raw:string){
  if(raw.length>24_000_000)throw Error('Input exceeds the fixture size limit.');
  const contents=raw.trim();
  const json=contents.startsWith('{')?contents:Buffer.from(contents,'base64').toString('utf8');
  const input=JSON.parse(json);
  if(input.schemaVersion!==21||!Number.isFinite(input.lastSavedAt))throw Error('Only V21 is accepted by this inspector.');
  const state=parseSave(json,input.lastSavedAt);
  if(!state||state.schemaVersion!==21)throw Error('Not a supported valid V21 fixture.');
  return {schema:21,label:'read-only, no assumptions about authority or source',observedAt:input.lastSavedAt,
    equipment:state.ownedRelics.map(id=>observeEquipment(state,id)),
    items:readAllItemUses(state,{now:input.lastSavedAt})};
}
