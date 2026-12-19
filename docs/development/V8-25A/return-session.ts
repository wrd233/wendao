// Synthetic V21 states only. These are the shipped parser, session, Store.tick
// and calendar/production functions, not an alternate calculation of payouts.
// This source also bundles against the fixed unmodified composite checkout.
import { createInitialState, serializeSave, SAVE_KEY } from '../../../src/engine/saveEngine';
import { createSaveSession } from '../../../src/store/saveSession';
import { offlineEfficiencyCap } from '../../../src/engine/offlineEngine';
import { useGameStore as store } from '../../../src/store/useGameStore';
import { setPowerMode } from '../../../src/utils/powerProfile';
import { REALMS } from '../../../src/data/realms';
import { seededRandom } from '../../../src/utils/random';
import type { GameState } from '../../../src/types/game';
import type { PowerMode } from '../../../src/utils/powerProfile';

const T=1_800_000_000_000, H=3_600_000;
type Disk=Map<string,string>;
function memory(d:Disk) {
  Object.defineProperty(globalThis,'window',{configurable:true,value:{}});
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:(k:string)=>d.get(k)??null,
    setItem:(k:string,v:string)=>d.set(k,v),
    removeItem:(k:string)=>d.delete(k),
  }});
}
function model(seed:number,field:boolean,born=T) {
  const s=createInitialState(born,seededRandom(seed));
  s.realmIndex=4;s.unlockedSystems=[...REALMS[4].unlocksSystems];s.towerAuto.enabled=false;s.soundEnabled=false;
  s.bestTowerWave=s.towerPeakWave=s.towerRewardWave=s.imprintedSweepWave=10;s.herbs={green_spirit_grass:15};
  if(field){
    s.caveLeylines=[];
    s.caveGrid[0][0]={...s.caveGrid[0][0],buildingId:'herb_plot',farm:{herbId:'green_spirit_grass',plantedAt:born,progressSec:0}};
    s.caveGrid[0][1].buildingId='sword_pool';
  }
  return s;
}
function inventory(s:GameState) {
  return {qi:s.qi,spirit:s.spirit,stones:s.spiritStones,dew:s.timeDew,temper:s.bodyTemperExp,
    spiritFires:s.spiritFires,daoEssence:s.daoEssence,relicEssence:s.relicEssence,reforgeStones:s.reforgeStones,
    tokens:s.immortalSeekTokens,star:s.starIdlePointsEarned,talent:s.talentPoints,deduction:s.deductionPoints,
    herbs:{...s.herbs},pills:{...s.pills},furnace:s.alchemy.batch,farm:s.caveGrid[0][0].farm,
    brews:s.alchemyBrewCount,gear:[...s.ownedRelics],worn:s.equippedBySlot,relics:s.relicStars,
    warmed:s.relicSpiritExp,chests:s.longevityChests,chestRemainder:s.longevityChestProgressSec,
    choice:s.pendingCuratedPick,queue:s.queuedCuratedPicks,sweeps:s.sweepSerial,pity:s.sweepRelicPity,
    clock:s.idleClock,floor:s.bestTowerWave,gearHistory:s.historicalRelics,
    caveRemainder:s.caveStoneCarry,dispatchRemainder:s.dispatchStoneCarry,
    clones:s.clones,sectFaith:s.sect.faith};
}
function openAt(ms:number) {
  Date.now=()=>ms;const session=createSaveSession(), loaded=session.load();
  if(loaded.saveStatus!=='ready')throw Error('return.load.'+loaded.saveStatus);
  return {session,state:loaded.state,save(s: GameState, at=ms) {
    const raw=serializeSave(s,Math.max(s.lastSavedAt,at));
    const status=session.write(raw);
    if(status!=='ready') throw Error('return.write.'+status);
    return raw;
  }};
}
export function restart(times:number[],loseProof=false) {
  const oldNow=Date.now,oldRandom=Math.random;
  Date.now=()=>T;Math.random=seededRandom(42);
  const raw=serializeSave(model(17,false),T),disk=new Map([[SAVE_KEY,raw]]);memory(disk);
  try{return times.map(hour=>{
    if(loseProof&&hour===7)for(const k of disk.keys())if(k.startsWith(SAVE_KEY+':paid:'))disk.delete(k);
    const r=openAt(T+hour*H);r.save(r.state);
    return {hour,anchor:r.state.lastSavedAt,sweeps:r.state.sweepSerial,stones:r.state.spiritStones,
      elapsed:r.state.pendingOfflineSummary?.elapsedSec??0,stocks:inventory(r.state),savedRaw:disk.get(SAVE_KEY)};
  });}finally{Date.now=oldNow;Math.random=oldRandom;}
}
export function parity(seed:number,hours:number,power:PowerMode) {
  const oldNow=Date.now,oldRandom=Math.random, oldStore=store.getState();
  // The first real production stream is seeded from the initial save time.
  // Vary birth by seed as well as the cut schedule; do not call one stream three independent robes.
  const born=T+(seed-17)*1000,span=hours*H;
  const dr=seededRandom(seed),cuts:number[]=[];
  for(let rem=span;rem;){const dt=Math.min(rem,1+Math.floor(dr()*611123));cuts.push(dt);rem-=dt;}
  const cutsMs=cuts;
  try{
    function run(mode:'online'|'whole'|'sliced'|'mixed',manual=false) {
      const disk=new Map<string,string>();memory(disk);
      Date.now=()=>born;Math.random=seededRandom(seed);setPowerMode(power);
      const s=model(seed,true,born);
      disk.set(SAVE_KEY,serializeSave(s,born));
      let elapsed=0,state=s;
      const segments=mode==='online'||mode==='whole'?[span]:cuts;
      let n=0,manualPulse:null|{before:number;after:number}=null;
      for(const dt of segments){
        if(mode==='online'||(mode==='mixed'&&n%2===0)){
          const session=openAt(born+elapsed);
          store.setState(session.state);
          if(manual&&!n){const before=store.getState().qi;store.getState().manualMeditate();manualPulse={before,after:store.getState().qi};}
          for(let rem=dt;rem;){
            const step=Math.min(rem,60_000); rem-=step;elapsed+=step;Date.now=()=>born+elapsed;store.getState().tick(step/1000);
          }
          state=store.getState();session.save(state,born+elapsed);
        }else{
          elapsed+=dt;const r=openAt(born+elapsed);state=r.state;r.save(state);
        }
        n++;
      }
      return {assets:inventory(state),manualPulse};
    }
    return {seed,born,hours,power,cutsMs,online:run('online').assets,whole:run('whole').assets,
      sliced:run('sliced').assets,mixed:run('mixed').assets,
      realInput:power==='rich'&&seed===17&&hours===1?run('mixed',true):null};
  }finally{Date.now=oldNow;Math.random=oldRandom;store.setState(oldStore,true);setPowerMode(null);}
}
export function storageCost() {
  const original=Math.random,wall=Date.now;Date.now=()=>T;Math.random=seededRandom(17);
  try {
    const s=model(17,true);
    // Large but legal log text passes the real V21 parser. Presentation logs
    // are bounded to 25 in the original serializer. The payload stays outside the repo.
    const entry={id:'audit',kind:'info' as const,text:'记'.repeat(6000),timestamp:T};
    s.logs=Array.from({length:25},(_,i)=>({...entry,id:'audit-'+i}));
    const disk=new Map<string,string>();memory(disk);const raw=serializeSave(s,T);disk.set(SAVE_KEY,raw);
    const size=()=>[...disk].reduce((n,[k,v])=>n+2*(k.length+v.length),0);
    let writes=0,largest=size();const normal=localStorage.setItem.bind(localStorage);
    localStorage.setItem=(k,v)=>{normal(k,v);writes++;largest=Math.max(largest,size());};
    Date.now=()=>T+1; // one genuine elapsed millisecond establishes a local settlement on both revisions
    const sess=createSaveSession(),fresh=sess.load();if(fresh.saveStatus!=='ready')throw Error('return.large.rejected');
    const one=serializeSave({...fresh.state,spiritStones:201},T+1);
    const r1=sess.write(one),firstWrites=writes,steady=size();
    const two=serializeSave({...fresh.state,spiritStones:202},T+1);
    const r2=sess.write(two),nextWrites=writes-firstWrites;
    // The first identical save may align the recoverable previous snapshot.
    const align=sess.write(two);const pre=writes;const noChange=sess.write(two);
    const identicalWrites=writes-pre;
    // A deterministic UTF-16 accounting budget, not a measurement of Chromium's
    // actual free quota. The second write can replace in-place in the old system.
    const limit=size()+512, normalSet=localStorage.setItem.bind(localStorage);
    localStorage.setItem=(k,v)=>{
      const old=disk.get(k);
      const bytes=size()+2*(v.length-(old?.length??0)+(old===undefined?k.length:0));
      if(bytes>limit)throw new DOMException('synthetic UTF-16 budget','QuotaExceededError');normalSet(k,v);
    };
    const three=serializeSave({...fresh.state,spiritStones:203},T+1),blocked=sess.write(three);
    const unchanged=disk.get(SAVE_KEY)===two;
    localStorage.setItem=normalSet;const retried=sess.write(three);
    return {rawCodeUnits:raw.length,originalUTF16:2*(SAVE_KEY.length+raw.length),steadyUTF16:steady,
      peakUTF16:largest,writes:[firstWrites,nextWrites,identicalWrites],statuses:[r1,r2,align,noChange],
      budget:{limit,blocked,unchanged,retried,reopened:createSaveSession().load().state.spiritStones},
      witnessKeys:[...disk.keys()].filter(k=>k.startsWith(SAVE_KEY+':paid:')).length};
  }finally{Date.now=wall;Math.random=original;}
}

export function extremeAndFault() {
  const oldNow=Date.now,oldRandom=Math.random;
  Date.now=()=>T;Math.random=seededRandom(42);
  try {
    const far=24*365*20, s=model(17,false);
    const original=serializeSave(s,T+far*H-1),d=new Map([[SAVE_KEY,original]]);memory(d);
    const first=openAt(T+far*H);first.save(first.state);
    const years=[0,1,far+1,far+2,2,3].map(h=>{
      const r=openAt(T+h*H);r.save(r.state);
      return {h,anchor:r.state.lastSavedAt,stones:r.state.spiritStones,sweeps:r.state.sweepSerial};
    });
    const disk=new Map([[SAVE_KEY,serializeSave(s,T)]]);memory(disk);
    const paid=openAt(T+8*H);paid.save(paid.state);const raw8=disk.get(SAVE_KEY);
    const ninth=openAt(T+9*H),raw9=serializeSave(ninth.state,T+9*H);
    const normal=localStorage.setItem.bind(localStorage);
    localStorage.setItem=(k,v)=>{if(k===SAVE_KEY)throw new DOMException('quota','QuotaExceededError');normal(k,v);};
    const failure=ninth.session.write(raw9),originalUntouched=disk.get(SAVE_KEY)===raw8;
    localStorage.setItem=normal;
    const seven=openAt(T+7*H),afterFailure=seven.state.sweepSerial;
    const retry=openAt(T+9*H);retry.save(retry.state);
    const reopened=openAt(T+9*H);
    return {years,failure,originalUntouched,afterFailure,retry:retry.state.sweepSerial,reopen:reopened.state.sweepSerial};
  }finally{Date.now=oldNow;Math.random=oldRandom;}
}

export function capBoundary() {
  const oldNow=Date.now,oldRandom=Math.random,oldStore=store.getState();
  try {
    Date.now=()=>T;Math.random=seededRandom(42);const s=model(17,true);
    const raw=serializeSave(s,T),limit=offlineEfficiencyCap(s),hours=limit/3600+4;
    function path(visit:boolean) {
      const disk=new Map([[SAVE_KEY,raw]]);memory(disk);
      Date.now=()=>T;Math.random=seededRandom(42);
      const periods=[];
      for(const h of visit?[hours/2,hours]:[hours]){
        const r=openAt(T+h*H);
        periods.push({h,effective:r.state.pendingOfflineSummary?.effectiveSec,overflow:r.state.pendingOfflineSummary?.overflowSec});
        store.setState(r.state);
        if(visit && h<hours)store.getState().dismissOfflineSummary();
        r.save(store.getState());
      }
      return {periods,assets:inventory(store.getState())};
    }
    return {limit,wallHours:hours,one:path(false),twoRealVisits:path(true)};
  }finally{Date.now=oldNow;Math.random=oldRandom;store.setState(oldStore,true);}
}
