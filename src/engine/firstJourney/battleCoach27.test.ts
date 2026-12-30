import {afterEach,describe,expect,it,vi} from 'vitest';
import {createCombatTestEnvironment} from '../../test/combatHarness';
import {useGameStore} from '../../store/useGameStore';
import {seededRandom} from '../../utils/random';
import {createInitialState,serializeSave} from '../saveEngine';
import {runInkDuel,type RecordedInput} from '../towerInk';
import {witnessTowerDefeat} from './diagnosis';
import {createHuntBattleCoach27,readHuntBattleCosts27} from './battleCoach27';
import {stanceLoss27} from './battleCoach27Replay';
import {REALMS} from '../../data/realms';
const now=1790000000000,get=useGameStore.getState,quiet=async()=>{};
function loss(){
 createCombatTestEnvironment();
 const s=createInitialState(now,seededRandom(3301));s.bestTowerWave=s.towerPeakWave=9;s.spiritStones=270;
 useGameStore.setState({...s,saveEpoch:27,saveStatus:'ready'});
 const setup=get().beginInk({form:'sword',stance:'A',auto:false},10);
 if(!setup||!get().launchInk(setup))throw Error('not a native bout');
 const tape:RecordedInput[]=[{tick:19,input:{type:'aim',x:-1,y:1}},{tick:35,input:{type:'guard'}}];
 const result=runInkDuel(setup,tape),wonReceipt=get().settleInk(setup,result);
 if(result.won||!wonReceipt)throw Error('expected native accepted loss');
 const witness=witnessTowerDefeat(get(),get().saveEpoch,setup,result,wonReceipt);get().leaveInk(setup);
 return {result,witness,setup,saveEpoch:get().saveEpoch};
}
const bytes=()=>serializeSave(get(),now);
afterEach(()=>{useGameStore.setState(useGameStore.getInitialState(),true);vi.restoreAllMocks();vi.unstubAllGlobals();});
describe('battle27 live loss review',()=>{
 it('pairs real same-enemy no extra, halt, movement, late movement and no-input; keeps previously proven manual wins', async()=>{
  const ep=loss(),base=bytes(),c=createHuntBattleCoach27(get);
  const r=await c.inspect(ep,{yieldTurn:quiet});if(!r.ok)throw Error(r.reason);
  expect(r.rows.unchanged.terminal.tick).toBe(ep.result.ticks);
  expect(r.rows.unchanged.terminal.status).toBe('lose');expect(r.rows['hands-off'].issued).toBeNull();
  expect(r.rows.stand.issued?.input).toEqual({type:'move',x:0,y:0});
  expect(r.rows.mistimed.issued?.tick).toBeGreaterThan(r.rows.move.issued?.tick??Infinity);
  expect(r.rows.mistimed.issued?.input).toEqual(r.rows.move.issued?.input);
  expect(r.controlMode).toBe('manual');expect(r.handsOffStartsAs).toBe('manual');
  expect(r.primary).toEqual({kind:'read-tell',claim:'three-paired-wins'});
  expect(r.localAction?.claim).toBe('paired-improvement');
  expect(r.supporting?.samples.map(s=>[s.timing,s.terminal.status])).toEqual([[-9,'win'],[0,'win'],[9,'win']]);
  expect(r.practice).not.toBeNull();
  const clip=r.practice!;const initial=clip.view();expect(clip.input({type:'guard'})).toBe(true);clip.step(20);
  expect(clip.replay()).toEqual(initial);expect(bytes()).toBe(base);
  expect(r).not.toHaveProperty('settleInk');expect(r).not.toHaveProperty('settleAndCompare');r.close();
  expect(clip.view().status).toBe('closed');
 });
 it('rejects forged or stale records; cancelled executions do not yield playable or settlement authorities',async()=>{
  const ep=loss(),coach=createHuntBattleCoach27(get),saved=bytes();
  expect((await coach.inspect({...ep,result:{...ep.result,dodges:ep.result.dodges+1}},{yieldTurn:quiet})).ok).toBe(false);
  expect(await coach.inspect(ep,{tickBudget:80,yieldTurn:quiet})).toMatchObject({ok:false,reason:'budget'});
  const cancelled=new AbortController();cancelled.abort();expect((await coach.inspect(ep,{signal:cancelled.signal})).ok).toBe(false);
  useGameStore.setState({saveEpoch:get().saveEpoch+1});
  expect((await coach.inspect(ep,{yieldTurn:quiet})).ok).toBe(false);expect(bytes()).toBe(saved);
 });
 it('checks live quotes; receipts and practice cannot be reused after wallet, world, kit or host changes',async()=>{
  const ep=loss();let inScene=true;const c=createHuntBattleCoach27(get,()=>({canStartBattle:inScene,floor:10}));
  const r=await c.inspect(ep,{yieldTurn:quiet});if(!r.ok)throw Error(r.reason);
  const was=get().spiritStones;useGameStore.setState({spiritStones:was-1});
  expect(r.isCurrent()).toBe(false);useGameStore.setState({spiritStones:was});expect(r.isCurrent()).toBe(false);
  const v=await c.inspect(ep,{yieldTurn:quiet});if(!v.ok)throw Error(v.reason);
  inScene=false;expect(v.isCurrent()).toBe(false);v.close();
 });
 it('prices optional learning, smith and prepared medicine without paying, rolling, inventing a source or forcing a reserve',()=>{
  loss();const s=get(),init=bytes();
  const threshold=REALMS[4].breakthroughReq!.spiritStones??0;
  const prepared={...s,daoTiers:{...s.daoTiers,alchemy_sage:2},realmIndex:4,unlockedSystems:[...REALMS[4].unlocksSystems],spiritStones:threshold,relicEssence:4,
    ownedRelics:[...s.ownedRelics,'relic_venom_gourd'],herbs:{...s.herbs,corrosive_vine:2},pills:{...s.pills,battle_fury:1},
    battlePillSlots:['battle_fury',null] as typeof s.battlePillSlots};
  const terms=readHuntBattleCosts27(prepared,23,{study:{objectId:'not-owned',sourceId:'relic_venom_gourd'},
    forge:{species:'relic_venom_gourd',choice:{method:'directed',keep:'all',target:'wrong'}}});
  expect(terms.study).toBeNull();expect(terms.forge).toBeNull();
  expect(terms.studyTariff.breakthroughBudget).toMatchObject({displaced:true,shortfall:48});
  expect(terms.realRetry.pills).toEqual(['battle_fury']);expect(terms.spendingRequired).toBe(false);
  const field=readHuntBattleCosts27(prepared,23,{forge:{species:'relic_venom_gourd',choice:{method:'field',keep:'all'}}});
  expect(field.forge).toMatchObject({cost:{stones:40,units:1},breakthroughBudget:{displaced:true,shortfall:40}});
  expect(prepared.pills.battle_fury).toBe(1);expect(prepared.spiritStones).toBe(threshold);expect(bytes()).toBe(init);
 });
 it('rejects loss of contact, damage or break pressure even when the mover happens to survive longer',()=>{
  const baseline={hits:2,damage:130,poise:4};
  expect(stanceLoss27(baseline,{hits:1,damage:131,poise:5})).toBe(true);
  expect(stanceLoss27(baseline,{hits:2,damage:129,poise:4})).toBe(true);
  expect(stanceLoss27(baseline,{hits:2,damage:130,poise:3})).toBe(true);
  expect(stanceLoss27(baseline,{...baseline})).toBe(false);
 });
});
