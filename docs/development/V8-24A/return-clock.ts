// This probe only imports modules present at the fixed baseline. Use its exact
// same source for both builds. A changed V21 timestamp is measured independently
// of the optional V24 return UI projection.
import { createInitialState, serializeSave } from '../../../src/engine/saveEngine';
import { useGameStore as store } from '../../../src/store/useGameStore';
import { saveSession } from '../../../src/store/saveSession';
import { REALMS } from '../../../src/data/realms';
import { seededRandom } from '../../../src/utils/random';

const T=1_800_000_000_000,H=3_600_000;
export function probeRollback(path:'autosave'|'spend') {
  const saveRandom=Math.random, saveNow=Date.now,originalWindow=Object.getOwnPropertyDescriptor(globalThis,'window');
  let now=T;Date.now=()=>now;Math.random=seededRandom(42);
  const balance=()=>{
    const s=store.getState();return {anchor:s.lastSavedAt,stones:s.spiritStones,herbs:{...s.herbs},
      pills:{...s.pills},sweeps:s.sweepSerial,dew:s.timeDew,oldChests:{...s.longevityChests}};
  };
  try{
    const s=createInitialState(T,seededRandom(17));
    s.realmIndex=4;s.unlockedSystems=[...REALMS[4].unlocksSystems];s.towerAuto.enabled=false;s.soundEnabled=false;
    s.bestTowerWave=s.towerPeakWave=s.towerRewardWave=s.imprintedSweepWave=10;s.herbs={green_spirit_grass:15};
    s.longevityChests={0:1};
    Object.defineProperty(globalThis,'window',{configurable:true,value:{}});
    saveSession.load();
    if(!store.getState().importSaveBase64(serializeSave(s,T)))throw Error('return.clock.import');
    const before=balance();now=T+8*H;store.getState().resumeFromBackground(T);
    const paid=balance(),receipt=store.getState().pendingOfflineSummary;
    now-=H;
    if(path==='autosave')store.getState().saveNow();else if(!store.getState().openLongevityChest(false))throw Error('return.clock.no-chest');
    const atCorrection=balance();now=T+8*H+1;
    store.getState().resumeFromBackground(T);
    const late=balance();
    return {seed:17,windowMs:8*H,backwardMs:H,lateMs:1,path,before,paid,atCorrection,late,
      repeatStoneDelta:late.stones-atCorrection.stones,repeatSweepDelta:late.sweeps-atCorrection.sweeps,
      keptOriginal:store.getState().pendingOfflineSummary===receipt};
  } finally {
    Math.random=saveRandom;Date.now=saveNow;
    if(originalWindow)Object.defineProperty(globalThis,'window',originalWindow);else Reflect.deleteProperty(globalThis,'window');
  }
}
