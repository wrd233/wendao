// Explorer for the isolated checkout, not an alternate production engine.
// Two prepared conditions: V21 research gold with an existing paid-choice queue;
// V23A's productive 10-floor kitchen. Neither is called a naturally grown save.
import type { GameState } from '../../../src/types/game';
import { useGameStore as store } from '../../../src/store/useGameStore';
import { SAVE_KEY, createInitialState, parseSave, resumeCultivation, serializeSave } from '../../../src/engine/saveEngine';
import { saveSession } from '../../../src/store/saveSession';
import { watchJourneyReturn } from '../../../src/engine/returnLedger/continuity';
import { readArenaChoice, claimArenaChoice } from '../../../src/store/firstJourney/arena';
import { offlineEfficiencyCap } from '../../../src/engine/offlineEngine';
import { queueCuratedPick } from '../../../src/engine/curatedPickEngine';
import { setPowerMode, getPowerMode, type PowerMode } from '../../../src/utils/powerProfile';
import { seededRandom } from '../../../src/utils/random';
import { browserInputs, fixtureTime as T } from '../V8-21B/fixtures/browser-inputs';
import { model } from '../V8-23A/return-probe';
import { runInkDuel } from '../../../src/engine/towerInk';
import { listOriginals23, previewOriginalAction23, commitOriginalAction23, type OriginalAction23 } from '../../../src/store/natalCraft';

const HOUR = 3_600_000;
const decoded = (s:GameState) => {
  const v = parseSave(serializeSave(s,s.lastSavedAt),s.lastSavedAt);
  if (!v) throw Error('return.V21.read');
  return v;
};
function savedEconomy(s:GameState) {
  return {stones:s.spiritStones,sweeps:s.sweepSerial,essence:s.relicEssence,herbs:s.herbs,pills:s.pills,
    brew:s.alchemy.batch?.recipeId??null,progress:s.alchemy.batch?.elapsedSec??null,dew:s.timeDew,qi:s.qi,
    spirit:s.spirit,carry:s.idleClock?.sweepCarry??0,gear:s.ownedRelics,levels:s.relicStars,pity:s.sweepRelicPity,
    choice:s.pendingCuratedPick,queue:s.queuedCuratedPicks,chests:s.longevityChests,bank:s.longevityChestProgressSec,
    farmDraws:s.idleClock?.farms??0,brewDraws:s.idleClock?.furnace??0,dropDraws:s.idleClock?.drops??0,
    track:s.tracking,dao:s.trackedDaoId};
}
function chose(s:GameState,seed:number) {
  let result={...s,...queueCuratedPick(s,'sword',seededRandom(seed))};
  result={...result,...queueCuratedPick(result,'formation',seededRandom(seed+1))};
  return result;
}
/** Escalates only the choice comparison input, never the Store's verified grant. */
export function runContinuity(seed:number,mode:PowerMode,inject:string|null) {
  const savedWall=Date.now,savedRandom=Math.random;
  let now=T;
  Date.now=()=>now;Math.random=seededRandom(seed);setPowerMode(mode);
  const watcher=watchJourneyReturn(store),old={...Object.getOwnPropertyDescriptor(globalThis,'window')};
  try {
    // This process has a private mock disk. Opening, writing, re-importing and
    // stale/failure checks use saveSession's real compare-and-write implementation.
    Object.defineProperty(globalThis,'window',{configurable:true,value:{}});
    const g=parseSave(browserInputs().gold,T);
    if(!g) throw Error('test-input.V21');
    const p=chose(g,seed);
    const paid=resumeCultivation(p,T+(offlineEfficiencyCap(p)*1000)+8*HOUR);
    now=paid.lastSavedAt;
    if(!store.getState().importSaveBase64(serializeSave(paid,now)))throw Error('test-input.import');
    store.getState().trackDao('gear_soul');
    const since=store.getState().lastSavedAt, left=store.getState();
    const before=serializeSave(left,since), seen=readArenaChoice();
    if(!seen)throw Error('test-input.head');
    now=since+8*HOUR;
    store.getState().resumeFromBackground(since);
    const after=store.getState(), one=watcher.read(), end=now, firstRaw=localStorage.getItem(SAVE_KEY);
    const savedBackupMatches=saveSession.previous()===before;
    if(!firstRaw||!one.atReturn)throw Error('return.observation.missing');
    // Return recomputes current suggestion; never interpret opening the summary
    // as yesterday's deliberate goal or the earning of a new queued box.
    const wrongBoxes=inject==='old-box'?one.current.inventory.choice.count:one.atReturn.choiceAdded;
    const afterRaw=serializeSave(after,end), keptTicket=readArenaChoice();
    if(!keptTicket)throw Error('test-input.headAfter');
    now+=237;
    store.getState().resumeFromBackground(since);  // actual late callback, duplicate window
    const twice=inject==='offline-double'
      ? resumeCultivation({...store.getState(),lastSavedAt:since},end) // intentionally broken replay with the consumed anchor reset
      : store.getState();
    const actualDoubled=serializeSave(twice,end);
    const returned=watcher.read();
    // Old head is spendable now, not granted now. Even equal option IDs in the next head
    // don't authorize a second click on the old ticket.
    const reward=claimArenaChoice(seen,seen.optionIds[0]);
    const stale=claimArenaChoice(keptTicket,keptTicket.optionIds[0]);
    const afterRedemption=watcher.read();
    const chest=store.getState().openLongevityChest(false);
    const paidChests=watcher.read();
    if(!store.getState().importSaveBase64(serializeSave(store.getState(),now)))throw Error('return.roundtrip');
    const reopened=watcher.read();
    return {seed,mode:getPowerMode(),begin:since,end,fixture:'prepared gold; existing two queued choices and two earned overflow chests',
      before,after:afterRaw,diskRaw:firstRaw,repeatRaw:actualDoubled,savedBackupMatches,
      left:{tracking:left.tracking,trackedDao:left.trackedDaoId},observed:one.atReturn,reportedNewChoices:wrongBoxes,
      once:savedEconomy(after),repeat:savedEconomy(twice), quiet:watcher.read({tracking:'off'}).journal.action,
      recommendation:one.journal.action?.target??null,receiptDuration:one.journal.timeBudget,
      seenOnDuplicate:returned.atReturn,
      oldChoiceRedeemed:reward.ok,staleTicket:stale.ok?null:stale.reason,
      openedOldChest:chest?.count??null,afterRedemption:afterRedemption.current.inventory,
      postChest:{current:paidChests.current.inventory,atReturn:paidChests.atReturn,transactions:paidChests.journal.chestRedemptionsAfterReturn},
      afterReload:{status:reopened.status,atReturn:reopened.atReturn,tracking:reopened.current.intent,rights:reopened.current.inventory}};
  } finally {
    watcher.stop(); Date.now=savedWall;Math.random=savedRandom;setPowerMode(null);
    if('value' in old || 'get' in old) Object.defineProperty(globalThis,'window',old);
    else Reflect.deleteProperty(globalThis,'window');
  }
}
export function parity(seed:number, mode:PowerMode) {
  setPowerMode(mode);
  const originalRandom=Math.random; Math.random=seededRandom(seed);
  try{
    let start=chose(model(true,15),seed);
    // V21 generated with the official initialization + explicit field/realm, not an organic new character.
    start=decoded(start);
    const span=8*HOUR,end=start.lastSavedAt+span, whole=resumeCultivation(start,end);
    const random=seededRandom(seed);
    const cuts=[];for(let rest=span;rest>0;){const d=Math.min(rest,1+Math.floor(random()*1200000));cuts.push(d);rest-=d;}
    const sliced=cuts.reduce((s,d)=>decoded(resumeCultivation(s,s.lastSavedAt+d)),start);
    const prior=store.getState(); let online;
    try{store.setState(start);for(let t=0;t<span;t+=60000)store.getState().tick(Math.min(60000,span-t)/1000);online=savedEconomy(store.getState());}
    finally{store.setState(prior,true);}
    return {seed,mode:getPowerMode(),span,cuts,whole:savedEconomy(whole),sliced:savedEconomy(sliced),online};
  } finally {Math.random=originalRandom;setPowerMode(null);}
}

export function runNewcomerNight(seed:number) {
  const originalRandom=Math.random,originalWall=Date.now,orig=Object.getOwnPropertyDescriptor(globalThis,'window');
  let now=T; Date.now=()=>now;Math.random=seededRandom(seed);
  const watcher=watchJourneyReturn(store),get=store.getState;
  // All character fields are the game's original starting values.
  const born=createInitialState(T,seededRandom(seed)),old='relic_wooden_sword',silk='relic_silk_sword';
  const bouts=[];
  try {
    Object.defineProperty(globalThis,'window',{configurable:true,value:{}});
    saveSession.load();if(!get().importSaveBase64(serializeSave(born,T)))throw Error('return.newcomer.import');
    const bout=(floor:number,auto:boolean)=>{
      const before=get(),a=before.beginInk({form:'sword',stance:'A',auto},floor);
      if(!a||!get().launchInk(a))throw Error('return.newcomer.launch:'+floor);
      const r=runInkDuel(a);
      now+=Math.ceil(r.ticks*1000/120);
      if(!get().settleInk(a,r))throw Error('return.newcomer.rejected:'+floor);
      return {floor,auto,weapon:before.equippedBySlot.weapon,won:r.won,reason:r.reason,ticks:r.ticks,
        requested:get().towerInk.requested,newItemIds:get().ownedRelics.filter(id=>!before.ownedRelics.includes(id))};
    };
    for(const floor of [1,2,3,4])bouts.push(bout(floor,true));
    if(!get().ownedRelics.includes(silk))throw Error('return.newcomer.real-drop');
    get().inspectRelic(silk); if(!get().equipRelicSlot('weapon',silk))throw Error('return.newcomer.equip-silk');
    const failure=bout(5,false),stoneAtFail=get().spiritStones;
    const choice=seed===42?'keep-silk':'return-bamboo';
    if(choice==='return-bamboo'&&!get().equipRelicSlot('weapon',old))throw Error('return.newcomer.equip-bamboo');
    const before=serializeSave(get(),now),since=now,gearCost=stoneAtFail-get().spiritStones;
    now+=8*HOUR;get().resumeFromBackground(since);
    const w=watcher.read();
    if(!w.atReturn)throw Error('return.newcomer.no-observation');
    const after=serializeSave(get(),now);
    if(!get().importSaveBase64(after))throw Error('return.newcomer.reopen');
    const fresh=watcher.read();
    const next=bout(5,true);
    return {seed,start:serializeSave(born,T),source:'natural V21, four actual battles, no gear/realm/economic grants',
      ticksPerSecond:120,bouts,failure,choice,gearCost,before,after,elapsed:w.journal.timeBudget.elapsed,
      manualVictoriesDuringAbsence:w.journal.tower.manualVictoriesDuringAbsence,quiet:w.journal.action===null,
      remembered:w.atReturn.whenLeft,afterReload:fresh.current.intent,hasHistoricalWindow:fresh.atReturn!==null,next};
  } finally {
    watcher.stop();Date.now=originalWall;Math.random=originalRandom;
    if(orig)Object.defineProperty(globalThis,'window',orig);else Reflect.deleteProperty(globalThis,'window');
  }
}

export function twoOriginalsOvernight() {
  const originalRandom=Math.random,originalWall=Date.now,orig=Object.getOwnPropertyDescriptor(globalThis,'window');
  let now=T;Date.now=()=>now;Math.random=seededRandom(42);
  const watch=watchJourneyReturn(store),get=store.getState,wood='relic_wooden_sword';
  const tx=(action:OriginalAction23)=>{
    const p=previewOriginalAction23(action);if(!p.ok)throw Error('return.twin.quote:'+p.reason);
    const x=commitOriginalAction23(p.ticket,{deliberate:true});if(!x.ok||x.duplicate)throw Error('return.twin.commit');
    return x;
  };
  try{
    Object.defineProperty(globalThis,'window',{configurable:true,value:{}});
    saveSession.load();const fresh=createInitialState(T,seededRandom(42));
    if(!get().importSaveBase64(serializeSave(fresh,T)))throw Error('return.twin.init');
    const wanted={type:'growth',action:{kind:'smith',species:wood,method:'plain',keep:'all'}} as const;
    const first=tx(wanted).receipt?.target,second=tx(wanted).receipt?.target;
    if(!first||!second||first===second)throw Error('return.twin.originals');
    tx({type:'life',action:{kind:'equip',id:second}});
    const costs={stones:fresh.spiritStones-get().spiritStones,grass:fresh.herbs.green_spirit_grass-get().herbs.green_spirit_grass};
    const before=serializeSave(get(),now);
    now+=8*HOUR;get().resumeFromBackground(T);
    const atReturn=watch.read().atReturn;
    if(!atReturn)throw Error('return.twin.observation');
    tx({type:'life',action:{kind:'equip',id:first}});
    const swapped=watch.read(),bytes=serializeSave(get(),now);
    if(!get().importSaveBase64(bytes))throw Error('return.twin.reload');
    const items=listOriginals23().items.filter(x=>x.species===wood).map(({id,source,phase})=>({id,source,phase}));
    return {seed:42,first,second,costs,before,bytes,items,departed:atReturn.whenLeft.wornOriginals,
      afterSwap:swapped.current.intent.wornOriginals,frozen:swapped.atReturn?.whenLeft.wornOriginals,reloaded:watch.read().current.intent.wornOriginals};
  }finally{
    watch.stop();Date.now=originalWall;Math.random=originalRandom;
    if(orig)Object.defineProperty(globalThis,'window',orig);else Reflect.deleteProperty(globalThis,'window');
  }
}
