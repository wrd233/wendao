// Node-only acceptance fixture. Never run on a user's game singleton or in a browser with real storage.
import { createInitialState, parseSave, serializeSave } from '../../../../src/engine/saveEngine';
import { readTowerSettlement } from '../../../../src/engine/lootReceipt';
import { runInkDuel } from '../../../../src/engine/towerInk';
import { compareEquipmentJourney, checkReopenedEquipment, observeEquipment, openEquipmentTrial } from '../../../../src/engine/equipmentJourney';
import { useGameStore } from '../../../../src/store/useGameStore';
import { seededRandom } from '../../../../src/utils/random';
import type { GameState } from '../../../../src/types/game';

export const fixtureTime = 1_798_471_800_000;
export const wood='relic_wooden_sword', blade='relic_iron_cleaver', silk='relic_silk_sword';
export const plan={form:'sword',stance:'A',auto:true} as const;
export const sandboxBase=()=> {
  const s=createInitialState(fixtureTime,seededRandom(28));
  // Constructed unlocked early-world fixture. Prior realm cultivation isn't claimed as observed play.
  return {...s,realmIndex:4,unlockedSystems:[...new Set([...s.unlockedSystems,'combat' as const])]};
};
const guard=(ok:unknown,why:string)=>{if(!ok) throw Error(why);};
const copy=(s:GameState)=>{
  const parsed=parseSave(serializeSave(s,fixtureTime),fixtureTime);
  if(!parsed)throw Error('V21 roundtrip');
  return parsed;
};

/** Isolated ORIGIN for the cross-life exhibit. Real game grant, actual issued battle and saved slot observations. */
export function runOldGearJourney(){
  if (typeof window!=='undefined' || typeof localStorage!=='undefined' && !('__v822bTestOnly' in localStorage))
    throw Error('ephemeral Node Store only');
  const time=Date.now,random=Math.random; Date.now=()=>fixtureTime; Math.random=seededRandom(47);
  try {return runAtFixtureTime();} finally {Math.random=random; Date.now=time;}
}
function runAtFixtureTime(){
  const orig=useGameStore.getState(), before=sandboxBase(), live=useGameStore.getState;
  let raw=serializeSave(before,fixtureTime);
  // saveNow writes only the fixture string; serialize/parse are real. No test storage goes to disk implicitly.
  const saveNow=()=>{raw=serializeSave(live(),fixtureTime);};
  useGameStore.setState({...before,saveEpoch:37229,saveStatus:'ready',saveNow});
  const steps:{event:string; floor?:number; id?:string; facts:unknown}[]=[];
  const transitions:{event:string;id:string|null;floor?:number;before:GameState;after:GameState}[]=[];
  const acquisitions:{floor:number; before:GameState; after:GameState; newRelicIds:string[]}[]=[];
  const attempts:Record<string,{tried:boolean}>={};
  const snap=(id:string)=>observeEquipment(live(),id);
  const tryItem=(id:string,choice:'cancel'|'keep'|'confirm')=>{
    const beforeStep=copy(live());
    const seat=openEquipmentTrial(useGameStore,id,{plan,floor:5});
    const p=seat.preview; guard(p.status==='ready','unavailable: '+id);
    const outcome=seat.decide(choice);
    transitions.push({event:choice,id,before:beforeStep,after:copy(live())});
    steps.push({event:choice,id,facts:{trialBefore:seat.original,originalSlot:p.status==='ready'?p.displaced:null,
      simulatedSlot:p.status==='ready'?p.slot:null,canConfirm:p.status==='ready'&&!!p.action,
      tried:attempts[id]?.tried ?? null, outcome,actual:snap(id),
      reopened:checkReopenedEquipment(parseSave(raw,fixtureTime),id,'weapon')}});
    if(choice==='confirm')guard(outcome.status==='equipped','could not confirm '+id+': '+outcome.status);
  };
  const fight=(floor:number)=>{
    const equipped=live().equippedBySlot.weapon, beforeStep=copy(live());
    const issued=live().beginInk(plan,floor);
    if(!issued || !live().launchInk(issued)) throw Error('start '+floor);
    const result=runInkDuel(issued);
    const pre=live(); guard(live().settleInk(issued,result),'settle '+floor);
    const post=live(), ledger=readTowerSettlement(pre,post,{floor,won:result.won});
    guard(ledger,'missing ledger');
    if(ledger!.receipt.newRelicIds.length) acquisitions.push({floor,before:copy(pre),after:copy(post),newRelicIds:[...ledger!.receipt.newRelicIds]});
    transitions.push({event:'verified-bout',floor,id:equipped,before:beforeStep,after:copy(post)});
    if(equipped) attempts[equipped]={tried:true};
    const read=compareEquipmentJourney(post,ledger!.receipt,{floor,plan,saveEpoch:post.saveEpoch},attempts);
    steps.push({event:'verified-bout',floor,id:equipped ?? undefined,
      facts:{won:result.won,reason:result.reason,ticks:result.ticks,tape:result.tape,weapon:equipped,chosen:plan,
        newRelics:ledger!.receipt.newRelicIds,credit:ledger!.receipt,canContinue:read.canKeepOriginal,
        suggestions:read.rows.map(r=>({id:r.id,attempt:r.evidence,original:r.proof?.original,reason:r.reason,canTry:r.canTryNow})),
        realSlot:post.equippedBySlot.weapon,refresh:checkReopenedEquipment(parseSave(raw,fixtureTime),equipped ?? wood,'weapon')}});
    return {result,ledger:ledger!};
  };
  try {
    steps.push({event:'constructed-start',id:wood,facts:snap(wood)});
    for(let floor=1;floor<=4;floor++)guard(fight(floor).result.won,'base may not clear '+floor);
    guard(snap(silk)?.owned,'fourth floor did not award silk');
    tryItem(silk,'keep'); tryItem(silk,'confirm'); fight(4); tryItem(wood,'confirm');
    const fifth=fight(5);guard(fifth.result.won && fifth.ledger.receipt.newRelicIds.includes(blade),'fifth blade');
    tryItem(blade,'cancel');tryItem(blade,'confirm');fight(5);tryItem(wood,'confirm');fight(5);
    const old=snap(wood),preBind=copy(live());guard(live().setNatalWeapon(wood),'bind old sword');
    transitions.push({event:'explicit-bind',id:wood,before:preBind,after:copy(live())});
    steps.push({event:'explicit-bind',id:wood,facts:{old,after:snap(wood),other:snap(blade)}});
    const after=copy(live());return {before:copy(before),after,steps,acquisitions,transitions,
      receiptNew:steps.filter(x=>x.event==='verified-bout'),intrinsicV21InstanceId:null};
  } finally {useGameStore.setState(orig,true);}
}

/** An explicitly separate branch of the same actor at the *actual* first cleaver equip.
 * Walk each newly open floor through the game's Store, without editing bestWave, rewards or receipts.
 * This intentionally poor manual input is not evidence about a skilled player or a touch device.
 */
export function runBladeSetback(start: GameState) {
  if(typeof window!=='undefined' || typeof localStorage!=='undefined' && !('__v822bTestOnly' in localStorage))
    throw Error('ephemeral Node Store only');
  guard(start.equippedBySlot.weapon===blade && start.bestTowerWave===5,'expected real floor-five cleaver survivor');
  const original=useGameStore.getState(), live=useGameStore.getState, time=Date.now, rng=Math.random;
  Date.now=()=>fixtureTime;Math.random=seededRandom(47);
  const manual={form:'sword',stance:'A',auto:false} as const;
  let raw=serializeSave(start,fixtureTime);
  try{
    useGameStore.setState({...copy(start),saveEpoch:47228,saveStatus:'ready',
      saveNow:()=>{raw=serializeSave(live(),fixtureTime);}});
    const settled=(floor:number)=>{
      const beforeLaunch=live().towerInk.bouts, setup=live().beginInk(manual,floor);
      if(!setup||!live().launchInk(setup))throw Error('sealed encounter '+floor);
      const result=runInkDuel(setup), pre=live();
      guard(live().settleInk(setup,result),'real Store refused the outcome');
      const post=live(), ledger=readTowerSettlement(pre,post,{floor,won:result.won});
      guard(ledger,'missing actual tower receipt');
      return {floor,id:pre.equippedBySlot.weapon,won:result.won,reason:result.reason,ticks:result.ticks,
        verified:post.towerInk.bouts===beforeLaunch+1 && ledger!.leg.bouts.length===1,depth:post.bestTowerWave,tape:result.tape,
        newRelics:ledger!.receipt.newRelicIds,receipt:ledger!.receipt};
    };
    const approach:{floor:number;id:string|null;won:boolean;depth:number;ticks:number;newRelics:readonly string[]}[]=[];
    for(let floor=6;floor<=60;floor++){
      const before=copy(live()), bout=settled(floor);
      guard(bout.verified,'bout count did not advance');
      if(bout.won){approach.push({floor,id:bout.id,won:true,depth:bout.depth,ticks:bout.ticks,newRelics:bout.newRelics});continue;}
      const after=copy(live()),ticket=openEquipmentTrial(useGameStore,wood,{floor,plan:manual});
      guard(ticket.decide('confirm').status==='equipped','must deliberately restore original sword');
      const restored=copy(live()),reopen=checkReopenedEquipment(parseSave(raw,fixtureTime),wood,'weapon');
      guard(reopen.status==='verified-worn','real save did not confirm return');
      const retry=settled(floor);
      return {fork:'real-first-cleaver-equip',seed:47,plan:manual,description:'manual-empty-tape-not-comparable-to-skilled-play',
        approach,defeat:{before,after,bout},returnToBamboo:{before:after,after:restored,reopened:reopen},
        retry:{before:restored,after:copy(live()),bout:retry}};
    }
    throw Error('no observed defeat at an open floor');
  }finally{useGameStore.setState(original,true);Math.random=rng;Date.now=time;}
}
