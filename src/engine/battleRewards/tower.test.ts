import { actLives } from '../chronicle/lives';
import { applyLifetime } from '../natalCraft/lifetime/actions';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RELIC_MAP, RELICS } from '../../data/relicsAndTechniques';
import { REALMS } from '../../data/realms';
import { useGameStore } from '../../store/useGameStore';
import { createCombatTestEnvironment } from '../../test/combatHarness';
import { seededRandom } from '../../utils/random';
import { calculateOfflineProgress } from '../offlineEngine';
import { collectRelics } from '../equipmentCollection';
import { dissolveIdleRelic } from '../gearDepthEngine';
import { computeDerivedStats } from '../modifierEngine';
import { advanceTowerAuto } from '../towerAutoEngine';
import { runInkDuel } from '../towerInk';
import { createInitialState, parseSave, serializeSave } from '../saveEngine';
import { afterDissolution } from '../chronicle/livesCarry';
import { readTowerSourceIndex } from './towerSources';
import { towerFrontierLoot, towerHallTarget, towerRelicFloor, excludedTowerRelics } from './tower';
const t=1798471800000;
const init=()=>createInitialState(t,seededRandom(17));
const live=useGameStore.getState;
const bare={herbs:{},spiritStones:0,newCodexIds:[]};
afterEach(()=>{useGameStore.setState(useGameStore.getInitialState(),true);vi.restoreAllMocks();vi.unstubAllGlobals();});
describe('first-frontier provenance and the right not to equip or melt an item',()=>{
  it('uncredentialed newborn raw callbacks, sequential or jumping, mint nothing',()=>{
    createCombatTestEnvironment();const s=init();useGameStore.setState(s);
    for(const floor of [19,1,2,3,4,5,5,20]) {
      live().recordCombatProgress(floor,{...bare,spiritStones:1000000},true);
      live().recordTowerBossDefeat(floor,true);
    }
    expect(live()).toMatchObject({bestTowerWave:0,towerRewardWave:0,spiritStones:s.spiritStones,relicEssence:s.relicEssence,
      towerManualFirstClears:[],ownedRelics:s.ownedRelics});
    const repeated=live().beginInk({form:'sword',stance:'A',auto:true},19);
    expect(repeated).toBeNull();
    // Imported genuine prior frontiers are not blank worlds. Four cleared floors do
    // not issue a fifth king ticket or substantiate a manually defeated king.
    const imported=parseSave(serializeSave({...s,bestTowerWave:4,towerPeakWave:4},t),t)!;
    useGameStore.setState(imported);
    live().recordTowerBossDefeat(5,true);
    expect(live().ownedRelics).toEqual(imported.ownedRelics);
    expect(live().towerManualFirstClears).not.toContain(5);
    expect(live().spiritStones).toBe(imported.spiritStones);
  });
  it('exact targets: five distinct originals through 19, two by first king; no catch-up on 20',()=>{
    let s=init();const grants:string[]=[];
    for(let floor=1;floor<=20;floor++){
      const {items,essence}=towerFrontierLoot(s,floor,excludedTowerRelics(s));
      if(floor===20)expect(items).toEqual([]);
      if(floor<=19)grants.push(...items);
      if(floor===5)expect(grants).toEqual(['relic_silk_sword','relic_iron_cleaver']);
      if(floor>5&&!items.length){
        if(floor<10)expect(towerFrontierLoot(s,floor,excludedTowerRelics(s))).toEqual({items:[],essence:0,stones:80});
        else expect(essence).toBeGreaterThan(0);
      }
      s={...s,...collectRelics(s,items),bestTowerWave:floor};
      expect(towerFrontierLoot(s,floor,excludedTowerRelics(s))).toEqual({items:[],essence:0});
    }
    expect(grants).toEqual(['relic_silk_sword','relic_iron_cleaver','relic_sun_furnace','relic_cloud_sword','relic_ink_lantern']);
  });
  it('a prior history entry is not a backpack; replica and echo can restore, an actual allocation cannot',()=>{
    const id='relic_cloud_sword';
    const s={...init(),bestTowerWave:10,historicalRelics:[id],relicStars:{[id]:3}};
    const award=(st:typeof s)=>towerFrontierLoot(st,11,excludedTowerRelics(st)).items;
    expect(award(s)).toEqual([id]);expect(award({...s,ownedRelics:[id]})).toEqual([]);
    expect(award({...s,ownedRelics:[id],phantomRelicIds:[id]})).toEqual([id]);
    expect(award({...s,ownedRelics:[id],starterReplicaIds:[id]})).toEqual([id]);
    expect(award({...s,sectTeaching:{0:{relicId:id}}})).toEqual([]);
    expect(towerFrontierLoot({...s,bestTowerWave:35},36,excludedTowerRelics(s)).items).not.toContain(id);
  });
  it('deterministic advance/loss: selling a real treasure-hall original cannot repay at its scheduled floor',()=>{
    createCombatTestEnvironment();const life=[...Array(50).keys()].find(n=>towerHallTarget({...init(),reincarnationCount:n},23))!;
    const s={...init(),realmIndex:10,unlockedSystems:[...REALMS[10].unlocksSystems],reincarnationCount:life,bestTowerWave:22,towerPeakWave:22,
      bodyTemperExp:2_000_000,daoUpgrades:{dao_sword_mult:12}};
    const id=towerHallTarget(s,23)!;expect(id).toBeTruthy();
    useGameStore.setState({...s,saveEpoch:1,saveStatus:'ready'});const p=live().beginInk({form:'sword',stance:'A',auto:true},23)!;
    expect(live().launchInk(p)).toBe(true);const fight=runInkDuel(p);expect(fight.won).toBe(true);expect(live().settleInk(p,fight)).toBe(true);
    const received=live();expect(received.ownedRelics).toContain(id);expect(received.clearedSpecialFloors).toContain(23);
    expect(dissolveIdleRelic(received,id)).toBeNull();
    const pupil = (life+1)+':qingxuan';
    const taught={...received,...actLives(received,{type:'admit',id:pupil})};
    const original=received.relicLifetime!.items.find(o=>o.species===id)!;
    const gift=applyLifetime(taught,{kind:'gift',id:original.id,to:pupil});
    expect(gift).toMatchObject({ok:true});
    if (!gift.ok) throw Error('gift failed');
    const transferred=parseSave(serializeSave({...taught,...gift.patch},t),t)!;
    expect(transferred.ownedRelics).not.toContain(id);
    expect(transferred.lives!.students[0].gift?.originalId).toBe(original.id);
    const due=towerRelicFloor(id)!;
    const later={...transferred,bestTowerWave:due-1};
    expect(towerFrontierLoot(later,due,excludedTowerRelics(later)).items).not.toContain(id);
    // A pre-identity V21 file could have sold this gift. Preserve the floor proof across import.
    const legacy={...received,relicLifetime:undefined};
    const sale={ownedRelics:legacy.ownedRelics.filter(x=>x!==id)};
    const sold={...legacy,...afterDissolution(legacy,sale)};
    expect(sold.ownedRelics).not.toContain(id);expect(sold.lives?.finds?.[id]).toBeUndefined();
    const next={...parseSave(serializeSave(sold,t),t)!,bestTowerWave:towerRelicFloor(id)!-1};
    expect(towerFrontierLoot(next,next.bestTowerWave+1,excludedTowerRelics(next)).items).not.toContain(id);
    // The same archived ID without having completed the hall is not a paid reserve.
    const absent={...next,clearedSpecialFloors:[]};
    expect(towerFrontierLoot(absent,absent.bestTowerWave+1,excludedTowerRelics(absent)).items).toContain(id);
  });
  it('only an expressly entrusted, completed fifth encounter can pay the background cleaver',()=>{
    createCombatTestEnvironment();const s=init();
    useGameStore.setState({...s,unlockedSystems:['meridian','combat'],bestTowerWave:4,towerPeakWave:4,saveStatus:'ready',saveEpoch:7});
    expect(live().setTrust(5,true)).toBe(false);
    const p=live().beginInk({form:'sword',stance:'A',auto:false},5)!;expect(live().launchInk(p)).toBe(true);
    const failed=runInkDuel(p);expect(failed.won).toBe(false);expect(live().settleInk(p,failed)).toBe(true);
    expect(live().ownedRelics).not.toContain('relic_iron_cleaver');
    expect(live().setTrust(5,true)).toBe(true);
    // Isolate the consent/timing case with a constructed stronger loadout, not a natural upgrade-time claim.
    useGameStore.setState({realmIndex:6,unlockedSystems:[...REALMS[6].unlocksSystems],bodyTemperExp:2_000_000});
    const before=live(),stats=computeDerivedStats(before);
    const part={...before,...advanceTowerAuto(before,.1,stats)};expect(part.ownedRelics).not.toContain('relic_iron_cleaver');
    const restored=parseSave(serializeSave(part,t),t)!;
    const done={...restored,...advanceTowerAuto(restored,60,stats)};
    expect(done.ownedRelics).toContain('relic_iron_cleaver');expect(done.towerManualFirstClears).not.toContain(5);
    const later={...done,...advanceTowerAuto(done,60,computeDerivedStats(done))};
    expect(later.relicStars.relic_iron_cleaver).toBe(1);
  });
  it('all 49 relics & every original identity are accounted for without rewriting other sources',()=>{
    const rows=readTowerSourceIndex();const relics=rows.filter(x=>x.kind==='relic');
    expect(rows).toHaveLength(569);expect(relics).toHaveLength(49);
    expect(new Set(rows.map(r=>r.kind+':'+r.id)).size).toBe(569);
    expect(relics.every(row=>RELIC_MAP[row.id]&&row.sources.length>0)).toBe(true);
    expect(relics.filter(row=>row.tower?.exactFirstFrontier!==null).length).toBe(RELICS.filter(r=>r.dropWave!==undefined).length);
    expect(rows.every(r=>r.kind==='relic'||r.sourceGate===r.oldSourceGate)).toBe(true);
  });
  it('two eligible rare originals, guaranteed payout, split+V21 replay near the real eight-hour drop-window boundary',()=>{
    const s=init();s.bestTowerWave=10;s.imprintedSweepWave=10;s.towerPeakWave=10;s.towerAuto.enabled=false;s.sweepRelicPity=99.7;
    const policy=(slices:number[],reload:boolean)=>{
      let state=s;const drops:string[]=[];let remnants=0;
      for(const sec of slices){const {nextState,summary}=calculateOfflineProgress(state,sec);state={...state,...nextState,
        lastSavedAt:state.lastSavedAt+Math.round(sec*1000)};drops.push(...summary.relicDrops);remnants+=summary.sweepRelicRemnants;
        if(reload)state=parseSave(serializeSave(state,state.lastSavedAt),state.lastSavedAt)!;}
      return {drops,remnants,pity:state.sweepRelicPity,serial:state.sweepSerial,items:state.ownedRelics,
        gate:state.idleClock?.drops,seconds:state.idleClock?.dropSec,coins:state.reforgeStones};};
    const whole=policy([58200],false),split=policy([240,14399,14161,240,3000,24000,2160],true);
    expect(split).toEqual(whole);expect(whole.serial).toBe(242);
    expect(whole.drops.slice().sort()).toEqual(['relic_moon_bell','relic_star_sail']);
  });
});
