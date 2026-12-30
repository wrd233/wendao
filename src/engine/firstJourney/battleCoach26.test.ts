import {afterEach,describe,expect,it,vi} from 'vitest';
import {createCombatTestEnvironment} from '../../test/combatHarness';
import {useGameStore} from '../../store/useGameStore';
import {seededRandom} from '../../utils/random';
import {previewOriginalAction23,commitOriginalAction23} from '../../store/natalCraft';
import {createInitialState,serializeSave} from '../saveEngine';
import {REALMS} from '../../data/realms';
import {type InkResult} from '../towerFusion';
import {runInkDuel,type RecordedInput} from '../towerInk';
import {witnessTowerDefeat} from './diagnosis';
import {loadTowerCoach26} from '../journeyGuidance/recovery';
import {readDrill26} from './battleDrill26';
const at=1790000000000,get=useGameStore.getState,quiet=async()=>{};
const plain={form:'sword',stance:'A',auto:false} as const;
const start=(seed=3301,floor=10,cash=12)=>{
 createCombatTestEnvironment();
 const s=createInitialState(at,seededRandom(seed));s.bestTowerWave=s.towerPeakWave=floor-1;s.spiritStones=cash;
 if(floor===30){s.realmIndex=2;s.unlockedSystems=[...REALMS[2].unlocksSystems];s.towerAuto.enabled=true;s.towerAuto.currentWave=29;}
 useGameStore.setState({...s,saveEpoch:72,saveStatus:'ready'});
};
function defeat(floor=10,auto=false){
 const setup=get().beginInk({...plain,auto},floor);
 if(!setup||!get().launchInk(setup))throw Error('native issue');
 const tape:RecordedInput[]=auto?[]:[{tick:19,input:{type:'aim',x:-1,y:1}},{tick:35,input:{type:'guard'}}];
 const result=runInkDuel(setup,tape),accepted=get().settleInk(setup,result);get().leaveInk(setup);
 expect(accepted&&!result.won).toBe(true);
 return {setup,result,saveEpoch:get().saveEpoch,witness:witnessTowerDefeat(get(),get().saveEpoch,setup,result,accepted)};
}
const bytes=()=>serializeSave(get(),at);
afterEach(()=>{useGameStore.setState(useGameStore.getInitialState(),true);vi.restoreAllMocks();vi.unstubAllGlobals();});
describe('authenticated loss, transferable read and optional retry',()=>{
 it('never issues a practice result; preserves save and shares a single two-button instruction across sampled reaction times',async()=>{
  start();const ep=defeat(),checkpoint=bytes(),coach=await loadTowerCoach26(get),r=await coach.inspect(ep,{yieldTurn:quiet});
  if(!r.ok)throw Error(r.reason);
  expect(r.primary).toMatchObject({claim:'win',change:{kind:'read-tell'}});
  expect(r.samples.map(s=>s.timing)).toEqual([-9,0,9]);
  for(const sample of r.samples){expect(sample.terminal.status).toEqual('win');expect(sample).not.toHaveProperty('result');
   expect(sample.responses.length).toBeLessThanOrEqual(8);expect(sample.responses.every(v=>v.visibleTicks>=18)).toBe(true);}
  const pulse=r.projected[0],clip=r.practice,opening=clip?.view();
  if(!clip||!opening?.observed)throw Error('missing window');
  clip.step(pulse.tick-opening.start-1);expect(clip.input(pulse.input)).toBe(true);
  const practiced=clip.step(720);expect(practiced.inputs).toEqual([{tick:pulse.tick,input:pulse.input}]);
  expect(clip.replay()).toEqual(opening);expect(clip.step(720).inputs).toEqual([]);
  expect(bytes()).toEqual(checkpoint);r.close();expect(clip.view().status).toBe('closed');
 });
 it.each(['adopt','ignore','different'] as const)('does not mistake %s for an automatic or duplicate win',async mode=>{
  start();const ep=defeat(),coach=await loadTowerCoach26(get),r=await coach.inspect(ep,{yieldTurn:quiet});
  if(!r.ok||!r.primary)throw Error('no live review');
  const opt=ep.result.tape??[],extra=mode==='adopt'?r.projected.map(({tick,input})=>({tick,input})):mode==='different'?[{tick:100,input:{type:'q'} as const}]:[];
  // UI objects are not receipt authority: even this false edit cannot change the later conclusion.
  r.primary.claim='conditional-investment';
  const setup=get().beginInk(plain,10)!;expect(r.bindRetry(setup)).toBe(true);expect(r.bindRetry(setup)).toBe(false);
  expect(get().launchInk(setup)).toBe(true);
  const rr=runInkDuel(setup,[...opt,...extra].sort((a,b)=>a.tick-b.tick));
  const committed=r.settleAndCompare(setup,rr);
  if(!committed.reviewed)throw Error(committed.reason);
  expect(committed.relation).toBe(mode==='adopt'?'sample-reproduced':mode==='ignore'?'unchanged-input':'different-input-or-kit');
  expect(committed.claim).toBe(mode==='adopt'?'win':null);expect(committed.actual.won).toBe(rr.won);
  const stored=bytes();expect(r.settleAndCompare(setup,rr)).toMatchObject({accepted:false,reviewed:false});expect(bytes()).toBe(stored);
 });
 it('recorded mode without the new lesson is preserved, including a known loss and its genuine old improvement',async()=>{
  start();const ep=defeat(),r=await (await loadTowerCoach26(get)).inspect(ep,{rehearseTells:false,yieldTurn:quiet});
  if(!r.ok)throw Error(r.reason);expect(r.samples).toEqual([]);expect(r.primary?.claim).toBe('terminal-improvement');
 });
 it('cash required by the actual forge is a goal only, and the material estimate expires after a real wallet update',async()=>{
  start(829,30,0);const ep=defeat(30,true),pre=bytes(),r=await (await loadTowerCoach26(get)).inspect(ep,{preference:'assist',yieldTurn:quiet});
  if(!r.ok)throw Error(r.reason);
  expect(r.primary).toMatchObject({claim:'conditional-investment',change:{kind:'collect',shortage:{stones:12}}});
  expect(r.source?.action).toMatchObject({kind:'allow-background',resource:'stones'});expect(bytes()).toBe(pre);
  useGameStore.setState({spiritStones:12});expect(r.isCurrent()).toBe(false);
 });
 it('does not attach an assessment to a different native retry; accepted gameplay still settles normally',async()=>{
  start();const ep=defeat(),r=await (await loadTowerCoach26(get)).inspect(ep,{yieldTurn:quiet});if(!r.ok)throw Error(r.reason);
  const other=get().beginInk(plain,9)!;expect(r.bindRetry(other)).toBe(false);expect(get().launchInk(other)).toBe(true);
  const outcome=runInkDuel(other);expect(r.settleAndCompare(other,outcome)).toMatchObject({accepted:true,reviewed:false});
 });
 it('a real intervening gear revision expires the old free lesson but cannot cancel a genuine new fight',async()=>{
  start();const ep=defeat(),r=await (await loadTowerCoach26(get)).inspect(ep,{yieldTurn:quiet});
  if(!r.ok)throw Error(r.reason);
  const q=previewOriginalAction23({type:'growth',action:{kind:'enhance',objectId:'old:relic_wooden_sword'}});
  if(!q.ok)throw Error(q.reason);
  expect(commitOriginalAction23(q.ticket,{deliberate:true}).ok).toBe(true);
  expect(r.isCurrent()).toBe(false);expect(r.practice?.view().status).toBe('stale');
  const next=get().beginInk(plain,10)!;expect(r.bindRetry(next)).toBe(false);expect(get().launchInk(next)).toBe(true);
  expect(r.settleAndCompare(next,runInkDuel(next))).toMatchObject({accepted:true,reviewed:false});
 });
 it('host withdrawal cannot secretly bind an attempt; a newer review owns the remaining lesson',async()=>{
  start();const ep=defeat();let available=true;
  const c=await loadTowerCoach26(get,()=>({canStartBattle:available,floor:10})),r=await c.inspect(ep,{yieldTurn:quiet});
  if(!r.ok)throw Error(r.reason);
  const setup=get().beginInk(plain,10)!;available=false;expect(r.bindRetry(setup)).toBe(false);expect(r.isCurrent()).toBe(false);
  available=true;const fresh=await (await loadTowerCoach26(get)).inspect(ep,{yieldTurn:quiet});
  expect(fresh.ok).toBe(true);expect(r.bindRetry(setup)).toBe(false);expect(r.practice?.view().status).toBe('stale');
  get().leaveInk(setup);if(fresh.ok)fresh.close();
 });
 it('rejects a forged verdict or a cancelled session; provides no unbounded budget or alternate authority',async()=>{
  start();const ep=defeat(),c=await loadTowerCoach26(get);
  const altered:InkResult={...ep.result,dodges:1234};
  expect(await c.inspect({...ep,result:altered},{yieldTurn:quiet})).toMatchObject({ok:false});
  expect(await c.inspect(ep,{tickBudget:60,yieldTurn:quiet})).toMatchObject({ok:false,reason:'budget'});
  const signal=new AbortController();signal.abort();expect(await c.inspect(ep,{signal:signal.signal,yieldTurn:quiet})).toMatchObject({ok:false});
  await expect(readDrill26(ep.setup,[],0,quiet,9)).rejects.toThrow('battle26.response-budget');
 });
});
