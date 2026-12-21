import {afterEach,describe,expect,it,vi} from 'vitest';
import {createCombatTestEnvironment} from '../../test/combatHarness';
import {createInitialState,serializeSave} from '../saveEngine';
import {seededRandom} from '../../utils/random';
import {REALMS} from '../../data/realms';
import {useGameStore as useWorldStore} from '../../store/useGameStore';
import {readAcceptedTower28} from '../../store/hunt27/accepted28';
import {runInkDuel} from '../towerInk';
import {readCoach28,prepareCoach28} from './coach28';
const get=useWorldStore.getState, at=1790000000000, quiet=async()=>{};
const bytes=()=>serializeSave(get(),at);
let epoch=28;
function begin(floor=10){
  createCombatTestEnvironment();
  const fresh=createInitialState(at,seededRandom(3301));
  useWorldStore.setState({...fresh,bestTowerWave:floor-1,towerPeakWave:floor-1,spiritStones:270,saveEpoch:++epoch,saveStatus:'ready'});
  const setup=get().beginInk({form:'sword',stance:'A',auto:false},floor);
  if(!setup||!get().launchInk(setup))throw Error('not-issued');
  const result=runInkDuel(setup,floor===10?[{tick:19,input:{type:'aim',x:-1,y:1}},{tick:35,input:{type:'guard'}}]:[]);
  return {setup,result};
}
function accepted(){
  const {setup,result}=begin();
  if(result.won||!get().settleInk(setup,result))throw Error('not-accepted');
  const receipt=readAcceptedTower28(get());if(!receipt)throw Error('no-settlement');
  return {receipt,setup,result};
}
afterEach(()=>{useWorldStore.setState(useWorldStore.getInitialState(),true);vi.restoreAllMocks();vi.unstubAllGlobals();});
describe('on-demand accepted-loss card',()=>{
  it('does not prescribe on first read; one free measured action follows an explicitly requested same-enemy review',async()=>{
    const {receipt,setup,result}=accepted(),saved=bytes(),win=get().towerInk.conquered.length;
    const first=readCoach28(get(),receipt);expect(first).toMatchObject({kind:'coach',action:'inspect',facts:{category:'unassessed',observed:'slain'}});
    expect(await prepareCoach28(get,readAcceptedTower28,receipt.eventId,{yieldTurn:quiet})).toEqual({ok:true});
    const settled=readCoach28(get(),readAcceptedTower28(get()));
    expect(settled).toMatchObject({floor:10,action:'retry',facts:{flipped:true,cost:0,costUnit:'stones',candidate:'win',control:'lose',timingSamples:3}});
    expect(settled?.facts.damageDelta).toBeGreaterThan(0);expect(settled?.facts.candidateTicks).toBeGreaterThan(0);
    expect(bytes()).toBe(saved);expect(get().towerInk.conquered.length).toBe(win);
    expect(get().settleInk(setup,result)).toBe(false);
    // This object is a detached result, not a mutable cache or an instruction to grant anything.
    if(settled)settled.facts.candidate='invented';expect(readCoach28(get(),receipt)?.facts.candidate).toBe('win');
  });
  it('cannot be inferred from floors, unverifiable outcomes, successes or a different archive',async()=>{
    const {setup,result}=begin();expect(readAcceptedTower28(get())).toBeNull();
    expect(get().settleInk(setup,{...result,ticks:result.ticks+1})).toBe(false);expect(readCoach28(get(),readAcceptedTower28(get()))).toBeNull();
    expect(get().settleInk(setup,result)).toBe(true);const receipt=readAcceptedTower28(get())!;
    expect(await prepareCoach28(get,readAcceptedTower28,'tower:wrong')).toMatchObject({ok:false});
    useWorldStore.setState({saveEpoch:get().saveEpoch+1});expect(readCoach28(get(),receipt)).toBeNull();
    expect(await prepareCoach28(get,readAcceptedTower28,receipt.eventId)).toMatchObject({ok:false});
    const f=begin(1);expect(f.result.won&&get().settleInk(f.setup,f.result)).toBe(true);
    expect(readCoach28(get(),readAcceptedTower28(get()))).toBeNull();
  });
  it('rejects changed wallet/owner mid-review and never revives stale offers after a new bout',async()=>{
    const {receipt}=accepted(),s=get();
    expect(await prepareCoach28(get,readAcceptedTower28,receipt.eventId,{available:()=>false})).toMatchObject({ok:false});
    let altered=false;
    const res=await prepareCoach28(get,readAcceptedTower28,receipt.eventId,{yieldTurn:async()=>{
      if(!altered){altered=true;useWorldStore.setState({spiritStones:s.spiritStones-1});}
    }});
    expect(altered).toBe(true);expect(res.ok).toBe(false);expect(readCoach28(get(),receipt)?.action).toBe('inspect');
    expect((await prepareCoach28(get,readAcceptedTower28,receipt.eventId,{yieldTurn:quiet})).ok).toBe(true);
    useWorldStore.setState({spiritStones:get().spiritStones+1});
    expect(readCoach28(get(),receipt)?.action).toBe('inspect');
    const newOne=get().beginInk({form:'sword',stance:'A',auto:true},1);
    expect(newOne&&get().launchInk(newOne)).toBe(true);expect(readCoach28(get(),receipt)).toBeNull();if(newOne)get().leaveInk(newOne);
  });
  it('caps the possible debit without revealing preservation rolls or treating a dose as free',async()=>{
    const {receipt}=accepted();
    useWorldStore.setState({realmIndex:4,unlockedSystems:[...REALMS[4].unlocksSystems],daoTiers:{...get().daoTiers,alchemy_sage:2},pills:{...get().pills,battle_fury:1},battlePillSlots:['battle_fury',null]});
    const untouched=bytes();
    expect(await prepareCoach28(get,readAcceptedTower28,receipt.eventId,{yieldTurn:quiet})).toEqual({ok:true});
    expect(readCoach28(get(),receipt)).toMatchObject({action:null,facts:{category:'resource',reason:'retry-may-consume-prepared-dose',costMax:1,costIsUpperBound:true,paid:false}});
    expect(bytes()).toBe(untouched);
  });
  it('cannot infer a receipt from failed saves',async()=>{
    const {receipt}=accepted();
    useWorldStore.setState({saveStatus:'invalid'});
    expect(readCoach28(get(),receipt)).toBeNull();
    expect((await prepareCoach28(get,readAcceptedTower28,receipt.eventId)).ok).toBe(false);
  });
});
