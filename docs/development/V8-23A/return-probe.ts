// Runs against either supplied checkout. No UI, fake pay, or direct inventory grants
// after these explicitly labelled synthetic starting positions.
import {createInitialState, parseSave, resumeCultivation, serializeSave} from '../../../src/engine/saveEngine';
import {seededRandom} from '../../../src/utils/random';
import {useGameStore as store} from '../../../src/store/useGameStore';
import {REALMS} from '../../../src/data/realms';
import {startRefining} from '../../../src/engine/refiningEngine';
import {setPowerMode, getPowerMode} from '../../../src/utils/powerProfile';
import type {GameState} from '../../../src/types/game';

export const T=1_800_000_000_000;
const green='green_spirit_grass';
export function model(field:boolean,stock:number) {
  const s=createInitialState(T,seededRandom(17));
  s.realmIndex=4; s.unlockedSystems=[...REALMS[4].unlocksSystems]; s.towerAuto.enabled=false;
  s.caveLeylines=[]; s.herbs={[green]:stock}; s.soundEnabled=false;
  if (field) {
    s.bestTowerWave=s.towerPeakWave=s.towerRewardWave=s.imprintedSweepWave=10;
    s.caveGrid[0][0]={...s.caveGrid[0][0],buildingId:'herb_plot',farm:{herbId:green,plantedAt:T,progressSec:0}};
    s.caveGrid[0][1].buildingId='sword_pool';
  }
  return s;
}
function decoded(s:GameState) {
  const x=parseSave(serializeSave(s,s.lastSavedAt),s.lastSavedAt);
  if(!x)throw Error('roundtrip.V21');
  return x;
}
const amount=(x:Record<string,number>)=>Object.values(x).reduce((a,n)=>a+n,0);
function key(s:GameState) {
  return {stones:s.spiritStones,essence:s.relicEssence,qi:s.qi,spirit:s.spirit,dew:s.timeDew,
    herbCount:amount(s.herbs),pillCount:amount(s.pills),herbs:s.herbs,pills:s.pills,
    brewing:s.alchemy.batch?.recipeId??null, heat:s.alchemy.batch?.elapsedSec??0,spiritOfSword:s.relicSpiritExp[s.equippedRelics[0]]??0,
    bag:s.ownedRelics, pity:s.sweepRelicPity,stoneCarry:s.idleClock?.sweepCarry??0,runs:s.sweepSerial,
    rollFarms:s.idleClock?.farms??0,rollFurnace:s.idleClock?.furnace??0,rollDrops:s.idleClock?.drops??0,
    overflowChests:s.longevityChests,bankedOverflow:s.longevityChestProgressSec};
}
function cuts(totalMs:number,seed:number) {
  const random=seededRandom(seed), out=[];
  while(totalMs) {
    const d=Math.min(totalMs,1+Math.floor(random()*Math.max(10_000,Math.min(1_200_000,totalMs/2))));
    totalMs-=d; out.push(d);
  }
  return out;
}
function hop(s:GameState, windows:number[], reload:boolean) {
  for(const ms of windows){s=resumeCultivation(s,s.lastSavedAt+ms); if(reload)s=decoded(s);}
  return s;
}
function online(from:GameState,ms:number,step:number) {
  const saved=store.getState();
  try {
    store.setState(from); for(let t=0;t<ms;t+=step) store.getState().tick(Math.min(step,ms-t)/1000);
    return store.getState();
  } finally {store.setState(saved,true);}
}
export function probe() {
  const before=model(true,15);
  const schedules=[600,7_200,28_800,86_400,259_200].map(seconds=>{
    const ms=seconds*1000, seed=17, splitMs=cuts(ms,seed),browserStepMs=seconds<=7200?5000:60000;
    const once=resumeCultivation(before,T+ms);
    const whole=key(once), split=key(hop(before,splitMs,false)), reloaded=key(hop(before,splitMs,true));
    const foreground=key(online(before,ms,browserStepMs));
    const profiles=(['rich','eco','still'] as const).map(mode=>{
      setPowerMode(mode);return {mode:getPowerMode(),key:key(resumeCultivation(before,T+ms))};
    }); setPowerMode(null);
    return {seconds,seed,splitMs,onlineStepMs:browserStepMs,whole,split,reloaded,foreground,
      time:{elapsed:once.pendingOfflineSummary?.elapsedSec,effective:once.pendingOfflineSummary?.effectiveSec,
        overflow:once.pendingOfflineSummary?.overflowSec},profiles};
  });
  const stock=model(false,318);
  const end=T+(24*3600+43*60)*1000;
  const after=resumeCultivation(stock,end);
  const rich={...model(false,0),realmIndex:6,unlockedSystems:[...REALMS[6].unlocksSystems],spiritStones:80000,spirit:2600};
  const paid=startRefining(rich,'relic_wooden_sword','silver','stones',()=>.1);
  if(!paid)throw Error('denied.startRefining');
  const src={...rich,...paid};
  const strike=(s:GameState)=>({n:s.refiningTrial?.strike,left:s.refiningTrial?.strikeTimeLeft,paidBalance:s.spiritStones,hp:s.refiningTrial?.hp});
  const refining=[{ms:10,parts:[5,5]}, {ms:1000,parts:[500,500]}, {ms:1850,parts:[500,500,850]},
    {ms:1851,parts:[1849,2]}, {ms:5550,parts:[1850,1850,1850]}].map(({ms,parts})=>({
      ms,parts,whole:strike(resumeCultivation(src,T+ms)),splitReload:strike(hop(src,parts,true)),online:strike(online(src,ms,500))}));
  // A warm veteran at 120% of their stage's cap, not a grant during the retry.
  const veteran=createInitialState(T,()=>.5);
  Object.assign(veteran,{realmIndex:4,unlockedSystems:[...REALMS[4].unlocksSystems],qi:REALMS[4].qiCap*1.2,
    bestTowerWave:4,towerPeakWave:4,imprintedSweepWave:4,soundEnabled:false});
  veteran.towerAuto.enabled=true;
  const wall=Date.now, previous=store.getState(), blocked=resumeCultivation(veteran,T+600000);
  const patrol=(s:GameState)=>({highest:s.bestTowerWave,blockedAt:s.towerAuto.blockedBossWave,
    autoRetried:s.pendingOfflineSummary?.towerAutoAutoRetried??null});
  let retry;
  try {
    Date.now=()=>T+600000;
    store.setState(decoded(blocked)); store.getState().retryTowerAuto();
    const untouched=resumeCultivation(store.getState(),T+1200000);
    store.setState(decoded(blocked));
    if(!store.getState().temperBody(1))throw Error('return.patrol.paid.temper');
    const paid=store.getState(), crossing=resumeCultivation(paid,T+1200000);
    retry={before:patrol(blocked),withoutTraining:patrol(untouched),afterTraining:patrol(crossing),
      qiBefore:blocked.qi,qiPaid:blocked.qi-paid.qi,bodyBefore:blocked.bodyTemperExp,bodyAfter:paid.bodyTemperExp};
  } finally {Date.now=wall;store.setState(previous,true);}
  return {retry,timeOrigin:T,seed:17,scheduledBefore:JSON.parse(serializeSave(before,T)),
    dryField:{before:JSON.parse(serializeSave(stock,T)),after:JSON.parse(serializeSave(after,end)),receipt:after.pendingOfflineSummary},
    refining,schedules};
}
