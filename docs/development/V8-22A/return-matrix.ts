import { REALMS } from '../../../src/data/realms';
import { createInitialState, parseSave, serializeSave, resumeCultivation } from '../../../src/engine/saveEngine';
import { settleReturnForReview, readReturnLedger } from '../../../src/engine/returnLedger';
import { calculateOfflineProgress, offlineEfficiencyCap } from '../../../src/engine/offlineEngine';
import { startRefining } from '../../../src/engine/refiningEngine';
import { useGameStore } from '../../../src/store/useGameStore';
import type { GameState } from '../../../src/types/game';

const T = 1800000000000;
const fresh = () => createInitialState(T);
function field() {
  const s = fresh(); s.realmIndex = 4; s.unlockedSystems = [...REALMS[4].unlocksSystems];
  s.soundEnabled = false; s.towerAuto.enabled = false; s.caveLeylines = [];
  s.bestTowerWave = s.towerRewardWave = s.towerPeakWave = s.imprintedSweepWave = 10;
  s.caveGrid[0][0]={...s.caveGrid[0][0],buildingId:'herb_plot',farm:{herbId:'green_spirit_grass',plantedAt:T,progressSec:0}};
  s.caveGrid[0][1].buildingId='sword_pool'; s.herbs = {green_spirit_grass:15};
  return s;
}
const qty = (bag: Record<string,number>) => Object.values(bag).reduce((x,y)=>x+y,0);
const fixed = (v: number) => Number(v.toFixed(6));
function balances(s: GameState) {
  return { qi:fixed(s.qi), spirit:fixed(s.spirit), stones:s.spiritStones, dew:fixed(s.timeDew), herbs:qty(s.herbs), pills:qty(s.pills),
    herbBag:s.herbs,pillBag:s.pills,sweepRuns:s.sweepSerial, pity:fixed(s.sweepRelicPity), currencyCarry:fixed(s.idleClock?.sweepCarry??0),
    idleSeed:s.idleClock?.seed, rngFarm:s.idleClock?.farms, rngKiln:s.idleClock?.furnace, rngDrops:s.idleClock?.drops, relics:s.ownedRelics,
    exp:fixed(s.relicSpiritExp[s.equippedRelics[0]]??0), elapsedFurnace:fixed(s.alchemy.batch?.elapsedSec??0),
    chest:s.longevityChests, chestProgress:s.longevityChestProgressSec, freeRerolls:s.bazaar.freeRerolls };
}
function restored(s:GameState) {
  const r=parseSave(serializeSave(s,s.lastSavedAt),s.lastSavedAt);
  if(!r) throw Error('V21 read failed');return r;
}
function segment(s:GameState, windows:readonly number[]) { for(const n of windows) s=restored(resumeCultivation(s,s.lastSavedAt+n*1000)); return s; }
function foreground(s:GameState,seconds:number,quantum:number) {
  const previous=useGameStore.getState();
  try {
    useGameStore.setState(s);
    for(let t=0;t<seconds;t+=quantum)useGameStore.getState().tick(Math.min(quantum,seconds-t));
    return useGameStore.getState();
  } finally {useGameStore.setState(previous,true);}
}
export function runMatrix() {
  const f=field(), cap=offlineEfficiencyCap(f);
  const time=[0,1,599,600,7200,28800,cap-1,cap,cap+1,cap+4*3600].map(seconds=>{
    const {state,ledger}=settleReturnForReview(f,T+seconds*1000);
    if(ledger.issues.length)throw Error('unexpected return residual: '+seconds+' '+ledger.issues);
    return {seconds,context:ledger.context,duration:ledger.duration,stones:ledger.stones,herbs:ledger.herbs,pills:ledger.pills,
      dew:ledger.dew, rng:{farms:state.idleClock?.farms??null,furnace:state.idleClock?.furnace??null},action:ledger.action?.reason,
      diagnosis:ledger.settlementDiagnosis?.primaryAction.kind??null, events:ledger.important};
  });
  const parity=[
    {id:'ten-minutes',s:f,seconds:600,q:1,w:[59,141,120,280]},
    {id:'two-hours',s:f,seconds:7200,q:5,w:[600,2400,4200]},
    {id:'eight-hours',s:f,seconds:28800,q:30,w:[7200,10800,10800]},
    {id:'period-cap',s:f,seconds:cap+4*3600,q:60,w:[cap/2,cap/2+4*3600]},
  ].map(({id,s,seconds,q,w})=>{
    const whole=balances(resumeCultivation(s,T+seconds*1000)), split=balances(segment(s,w)),online=balances(foreground(s,seconds,q));
    return {id,seconds,onlineQuantumSeconds:q,splitSeconds:w,whole,split,online,
      different:Object.keys(whole).filter(k=>JSON.stringify(Reflect.get(whole,k))!==JSON.stringify(Reflect.get(split,k))||JSON.stringify(Reflect.get(whole,k))!==JSON.stringify(Reflect.get(online,k)))};
  });
  const store=field();store.imprintedSweepWave=0;store.bestTowerWave=0;store.caveGrid[0][0].buildingId=null;delete store.caveGrid[0][0].farm;
  const byStock=[0,55].map(stock=>{const before={...store,herbs:{green_spirit_grass:stock}}; const r=settleReturnForReview(before,T+7200_000);
    return {stock,herbs:r.ledger.herbs,pills:r.ledger.pills,stop:r.ledger.details.furnace?.stopped??null};});
  const nascent=field();nascent.realmIndex=5;nascent.unlockedSystems=[...REALMS[5].unlocksSystems];
  nascent.bestTowerWave=nascent.towerPeakWave=nascent.imprintedSweepWave=54;nascent.towerRewardWave=0;nascent.reincarnationCount=1;
  nascent.towerAuto.enabled=true;nascent.clones.slots[0].job='travel';nascent.qi=REALMS[5].qiCap;nascent.timeDew=119.75;
  const overnight=settleReturnForReview(nascent,T+72*3600_000);
  const veteran={...nascent,towerRewardWave:overnight.state.towerRewardWave};
  const paid=settleReturnForReview(veteran,T+72*3600_000);
  const poor=fresh();poor.bestTowerWave=poor.towerPeakWave=poor.imprintedSweepWave=4;poor.towerAuto.enabled=true;
  const blocked=settleReturnForReview(poor,T+600000);
  const strong={...blocked.state,realmIndex:4,unlockedSystems:[...REALMS[4].unlocksSystems]};
  const retry=settleReturnForReview(strong,strong.lastSavedAt+600000);
  const short=settleReturnForReview(overnight.state,overnight.state.lastSavedAt+500);
  const old=readReturnLedger(overnight.state,{elapsedSec:3600,herbsHarvested:{}});
  const tamper=readReturnLedger(overnight.state,{...overnight.receipt!,spiritStonesGained:overnight.receipt!.spiritStonesGained+1},nascent);
  return {schema:1,base:'619534ce44add5ab9bba6cecfd4fa71db82fb5f4',fixedStart:T,actualCapSec:cap,time,parity,byStock,
    contacts:{secondLife:overnight.ledger.life,grossSources:overnight.ledger.herbs.sources,events:overnight.ledger.important,dewUnclaimedMilestones:overnight.ledger.dew,dewPreviouslyPaid:paid.ledger.dew,
      blocked:blocked.ledger.tower,retry:retry.ledger.tower,alreadyBrokenRealm:strong.realmIndex,short:short.ledger.context,
      oldMissing:old.missing,tamper:tamper.issues}};
}
export function refiningPair() {
  const initial:GameState={...fresh(),realmIndex:6,unlockedSystems:[...REALMS[6].unlocksSystems],qi:22000000,spirit:2600,spiritStones:80000,soundEnabled:false};
  const start=startRefining(initial,'relic_wooden_sword','silver','stones',()=>.1);
  if(!start)throw Error('refining fixture could not pay');
  const before={...initial,...start};
  const left=(s:GameState)=>({strike:s.refiningTrial?.strike,remaining:s.refiningTrial?.strikeTimeLeft,stones:s.spiritStones});
  const direct={...before,...calculateOfflineProgress(before,1).nextState};
  return {initial:left(before),online:left(foreground(before,1,.5)),whole:left(direct),split:left(segment(before,[.5,.5]))};
}
