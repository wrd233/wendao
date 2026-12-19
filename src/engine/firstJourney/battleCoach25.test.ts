import {afterEach,describe,expect,it,vi} from 'vitest';
import {useGameStore} from '../../store/useGameStore';
import {createCombatTestEnvironment} from '../../test/combatHarness';
import {createInitialState,serializeSave} from '../saveEngine';
import {seededRandom} from '../../utils/random';
import {runInkDuel} from '../towerInk';
import {witnessTowerDefeat} from './diagnosis';
import {loadTowerCoach25} from '../journeyGuidance/recovery';
import {createBattleCoach25} from './battleCoach25';
import {previewOriginalAction23,commitOriginalAction23} from '../../store/natalCraft';
import {readLifetime} from '../natalCraft/lifetime/core';
import {improvement25,useful25} from './battlePlayback25';

const now=1790000000000,get=useGameStore.getState,bytes=()=>serializeSave(get(),now),turn=async()=>{};
function bout(floor:number,auto=false){
  const setup=get().beginInk({form:'sword',stance:'A',auto},floor);
  if(!setup||!get().launchInk(setup))throw Error('native setup');
  const result=runInkDuel(setup);const accepted=get().settleInk(setup,result);expect(accepted).toBe(true);get().leaveInk(setup);
  return {setup,result,saveEpoch:get().saveEpoch,witness:witnessTowerDefeat(get(),get().saveEpoch,setup,result,accepted)};
}
function loss(){
  createCombatTestEnvironment();
  useGameStore.setState({...createInitialState(now,seededRandom(17)),saveEpoch:5,saveStatus:'ready'});
  for(let f=1;f<5;f++)expect(bout(f,true).result.won).toBe(true);
  const ep=bout(5,false);expect(ep.result.won).toBe(false);return ep;
}
afterEach(()=>{useGameStore.setState(useGameStore.getInitialState(),true);vi.restoreAllMocks();vi.unstubAllGlobals();});
describe('one-bout sealed practice',()=>{
  it('retains real danger, reads only, accepts a human action at three timings and never settles training',async()=>{
    const ep=loss(),initial=bytes(),coach=await loadTowerCoach25(get);
    const r=await coach.inspect(ep,{preference:'manual',yieldTurn:turn});if(!r.ok)throw Error(r.reason);
    expect(r.rows.some(x=>x.change.kind==='assist')).toBe(false);
    const g=r.primary?.change;if(!g||!('cue'in g)||!r.practice)throw Error('need a reproducible manual lesson');
    const clip=r.practice, opening=clip.view();expect(opening.status).toBe('playing');
    if(!('observed'in opening)||!opening.observed)throw Error('opening');
    for(const shift of [-9,0,9]){
      const old=clip.replay();expect(old).toEqual(opening);
      const tick=g.tick+shift;
      expect(clip.step(tick-opening.observed.tick-1).status).toBe('playing');
      expect(clip.input({type:'mode',mode:'auto'})).toBe(false);
      expect(clip.input(g.input)).toBe(true);
      const final=clip.step(720);expect(final.status).toBe('complete');
      if(!('observed'in final))throw Error('missing frame');
      const sample=r.primary!.samples.find(x=>x.shift===shift)!;
      if(r.source.currentKey===r.source.originalKey)expect(final.observed).toEqual(sample.segment);
      expect(sample.observedInput).toBe(true);
      expect(final.inputs).toEqual([{tick,input:g.input}]);
    }
    const original=clip.replay();expect(original).toEqual(opening);expect(clip.step(720).inputs).toEqual([]);
    expect(clip.close().status).toBe('closed');expect(clip.input({type:'q'})).toBe(false);
    expect(get().settleInk(ep.setup,ep.result)).toBe(false);expect(bytes()).toBe(initial);
    expect(r.work.ticks).toBeLessThanOrEqual(r.work.cap);
  });
  it('explicitly opting into full assisted policy is distinguishable from a one-gesture change',async()=>{
    const ep=loss(),s=bytes(),r=await createBattleCoach25(get).inspect(ep,{preference:'assist',yieldTurn:turn});if(!r.ok)throw Error(r.reason);
    expect(r.primary?.change).toMatchObject({kind:'assist',policy:'explicit-full-assist'});
    const old=ep.result.tape??[];expect(r.primary?.change.kind==='assist'&&r.primary.change.replacesRecordedInputs).toBe(old.length);
    expect(bytes()).toBe(s);
  });
  it.each(['new-request','import','equip','opponent','abort-after-open','new-bout'] as const)('invalidates without reviving or spending: %s',async cause=>{
    const ep=loss(),abort=new AbortController();let floor=5;
    const coach=createBattleCoach25(get,()=>({floor,canStartBattle:true}));
    const r=await coach.inspect(ep,{signal:abort.signal,yieldTurn:turn});if(!r.ok||!r.practice)throw Error('missing clip');
    if(cause==='new-request')void coach.inspect(null);
    if(cause==='abort-after-open')abort.abort();
    if(cause==='import')useGameStore.setState({saveEpoch:get().saveEpoch+1});
    if(cause==='opponent')floor=4;
    if(cause==='new-bout')bout(4,true);
    if(cause==='equip'){
      const o=readLifetime(get()).items.find(i=>i.species==='relic_silk_sword')!;
      const q=previewOriginalAction23({type:'life',action:{kind:'equip',id:o.id}});if(!q.ok)throw Error(q.reason);
      expect(commitOriginalAction23(q.ticket,{deliberate:true}).ok).toBe(true);
    }
    const stable=bytes();expect(r.practice.step().status).toBe('stale');floor=5;expect(r.practice.replay().status).toBe('stale');
    expect(bytes()).toBe(stable);
    if(cause==='equip')expect(await coach.inspect(ep,{yieldTurn:turn})).toMatchObject({ok:false,reason:'changed-or-unwitnessed-loadout'});
  });
  it('rejects counterfeit outcomes, zero work, busy lanes and cooperative cancellation',async()=>{
    const ep=loss(),s=bytes(),coach=createBattleCoach25(get);
    expect((await coach.inspect({...ep,result:{...ep.result,dodges:5413}},{yieldTurn:turn}))).toMatchObject({ok:false,reason:'tape-mismatch'});
    expect(await coach.inspect(ep,{tickBudget:0,yieldTurn:turn})).toMatchObject({ok:false,reason:'budget'});
    const signal=new AbortController();let calls=0;
    expect(await coach.inspect(ep,{signal:signal.signal,yieldTurn:async()=>{calls++;signal.abort();}})).toMatchObject({ok:false,reason:'cancelled'});
    expect(calls).toBe(1);expect(bytes()).toBe(s);
    expect(await createBattleCoach25(get,()=>({canStartBattle:false})).inspect(ep)).toMatchObject({ok:false});
  });
  it('default follows a real manual takeover, not the initial assisted checkbox',async()=>{
    loss();useGameStore.setState({bestTowerWave:59,towerPeakWave:59});
    const setup=get().beginInk({form:'sword',stance:'A',auto:true},60)!;expect(get().launchInk(setup)).toBe(true);
    const result=runInkDuel(setup,[{tick:18,input:{type:'move',x:1,y:0}}]);
    expect(result.won).toBe(false);const accepted=get().settleInk(setup,result);expect(accepted).toBe(true);get().leaveInk(setup);
    const ep={setup,result,saveEpoch:get().saveEpoch,witness:witnessTowerDefeat(get(),get().saveEpoch,setup,result,accepted)};
    const r=await createBattleCoach25(get).inspect(ep,{yieldTurn:turn});if(!r.ok)throw Error(r.reason);
    expect(r.recordedMode).toBe('mixed');expect(r.preference).toBe('manual');expect(r.rows.some(x=>x.change.kind==='assist')).toBe(false);
    expect(r.blocked).toContainEqual({kind:'manual',reason:'mixed-or-assist-recording'});
    expect(r.practice).toBeNull();
  });
  it('fewer contacts before dying sooner is not an improvement',()=>{
    const ep=loss();expect(ep.witness).not.toBeNull();
    const a={tick:500,hp:0,shield:0,enemyHp:80,hits:3,taken:120,counters:0,casts:0,interrupts:0,mode:'manual' as const,status:'lose' as const};
    expect(useful25(improvement25(a,{...a,tick:300,hits:2,enemyHp:60}),'end',100)).toBe(false);
    expect(useful25(improvement25(a,{...a,enemyHp:79.9,hits:4}),'end',1000)).toBe(false);
  });
});
