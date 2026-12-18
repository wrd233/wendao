import { afterEach, describe, expect, it, vi } from 'vitest';
import { REALMS } from '../../data/realms';
import { useGameStore } from '../../store/useGameStore';
import { createCombatTestEnvironment } from '../../test/combatHarness';
import { seededRandom } from '../../utils/random';
import { setBattleActive } from '../combat/battleActivity';
import { queueCuratedPick } from '../curatedPickEngine';
import { actLives } from '../chronicle/lives';
import { previewOriginalAction23,commitOriginalAction23 } from '../../store/natalCraft';
import { witnessTowerDefeat } from '../firstJourney/diagnosis';
import { proveTowerRecovery } from '../journeyGuidance/recovery';
import { readLifetime } from '../natalCraft/lifetime/core';
import { createInitialState, parseSave, serializeSave } from '../saveEngine';
import { runInkDuel } from '../towerInk';
import { readBattlePursuit } from './pursuit24';
import { targetTowerGathering } from './tower';

const get=useGameStore.getState, now=1790000000000, wood='relic_wooden_sword',cleaver='relic_iron_cleaver';
function start(){createCombatTestEnvironment(); const s=createInitialState(now,seededRandom(17));useGameStore.setState({...s,saveEpoch:15,saveStatus:'ready'});return s;}
function fight(floor:number,auto:boolean){
  const ticket=get().beginInk({form:'sword',stance:'A',auto},floor); if(!ticket||!get().launchInk(ticket))throw Error('fight unavailable');
  const result=runInkDuel(ticket);const accepted=get().settleInk(ticket,result);expect(accepted).toBe(true);get().leaveInk(ticket);
  return {setup:ticket,result,witness:witnessTowerDefeat(get(),get().saveEpoch,ticket,result,accepted),saveEpoch:get().saveEpoch};
}
afterEach(()=>{useGameStore.setState(useGameStore.getInitialState(),true);vi.restoreAllMocks();vi.unstubAllGlobals()});
describe('first clear material identity, not another delivery',()=>{
 it.each([[5,'corrosive_vine'],[10,'crimson_ginseng'],[23,'scorpion_grass']] as const)('only one rolled green at %i; never touches rarer stock', (n,target)=>{
  const rolled={green_spirit_grass:2,ancient_star_lotus:1};
  expect(targetTowerGathering(n,rolled)).toEqual({green_spirit_grass:1,ancient_star_lotus:1,[target]:1});
  expect(rolled.green_spirit_grass).toBe(2);
  expect(targetTowerGathering(n,{ancient_star_lotus:2})).toEqual({ancient_star_lotus:2});
  const enough={...rolled,[target]:1};expect(targetTowerGathering(n,enough)).toEqual({...enough,green_spirit_grass:1,[target]:2});expect(targetTowerGathering(n,{})).toEqual({});
 });
 it('an earned old box, queued directions, and main-quest rights survive leaving, a cross-tab-stale ticket, settled retry and re-read',()=>{
  const s=start();const first=queueCuratedPick(s,null,seededRandom(1));
  useGameStore.setState({...first,...queueCuratedPick({...s,...first},'sword',seededRandom(2))});
  const boxes=JSON.stringify([get().pendingCuratedPick,get().queuedCuratedPicks]),quests={...get().mainQuest};
  for(let n=1;n<=4;n++)expect(fight(n,true).result.won).toBe(true);
  const begin=()=>get().beginInk({auto:true,form:'sword',stance:'A'},5)!;
  const a=begin();get().leaveInk(a);expect(get().launchInk(a)).toBe(false);
  const b=begin();expect(get().launchInk(b)).toBe(true);
  const r=runInkDuel(b);const imported=parseSave(serializeSave(get(),now),now)!;
  useGameStore.setState({...imported,saveEpoch:get().saveEpoch+1});expect(get().settleInk(b,r)).toBe(false);
  expect(get().ownedRelics).not.toContain(cleaver);expect(get().bestTowerWave).toBe(4);
  const token={};const c=begin();expect(get().launchInk(c)).toBe(true);
  try{setBattleActive(token,true);get().tick(1);expect(get().bestTowerWave).toBe(4);
    const outcome=runInkDuel(c);expect(get().settleInk(c,outcome)).toBe(true);expect(get().settleInk(c,outcome)).toBe(false);
  } finally {setBattleActive(token,false);get().leaveInk(c);}
  const earned=readLifetime(get()).items.filter(o=>o.species===cleaver&&o.phase==='body');expect(earned).toHaveLength(1);
  expect(fight(5,true).result.won).toBe(true);
  const disk=parseSave(serializeSave(get(),now),now)!;expect(readLifetime(disk).items.filter(o=>o.species===cleaver).map(o=>o.id)).toEqual([earned[0].id]);
  expect(JSON.stringify([disk.pendingCuratedPick,disk.queuedCuratedPicks])).toBe(boxes);expect(disk.mainQuest).toEqual(quests);
 });
 it.each([17,42,73])('mixed real ticks and fights, seed %i: background overtakes four; the first actual fifth win recovers silk exactly once',seed=>{
  start(); const s=createInitialState(now,seededRandom(seed));useGameStore.setState({...s,saveEpoch:15,saveStatus:'ready'});let t=0;
  for (const [floor,time] of [[1,15],[2,32],[3,50],[4,68],[5,90]]) {
    for(;t<time;t++)get().tick(1);
    if(floor===4){expect(get().bestTowerWave).toBeGreaterThanOrEqual(4);expect(get().ownedRelics).not.toContain('relic_silk_sword');}
    if(floor===5){expect(readBattlePursuit(get(),'relic_silk_sword')?.catchup).toMatchObject({floor:5,canEnter:true}); const loss=fight(floor,false);expect(loss.result.won).toBe(false);expect(get().ownedRelics).not.toContain('relic_silk_sword');}
    expect(fight(floor,true).result.won).toBe(true);
  }
  const duo=()=>readLifetime(get()).items.filter(o=>o.species===cleaver||o.species==='relic_silk_sword').map(o=>[o.id,o.species,o.source]);
  const receipts=duo();expect(receipts).toHaveLength(2);expect(receipts.find(o=>o[1]==='relic_silk_sword')?.[2]).toContain('missed-fourth');
  expect(fight(5,true).result.won).toBe(true);expect(duo()).toEqual(receipts);
  const reread=parseSave(serializeSave(get(),now),now)!;
  expect(readLifetime(reread).items.filter(o=>o.species===cleaver||o.species==='relic_silk_sword').map(o=>[o.id,o.species,o.source])).toEqual(receipts);
 });
 it('having disposed of the legitimate fourth-floor award never regenerates it at the king',()=>{
  start();for(let f=1;f<=4;f++)expect(fight(f,true).result.won).toBe(true);
  const silk='relic_silk_sword';expect(get().ownedRelics).toContain(silk);
  // Native B refuses a species-only destructive call; use an explicit real owner transfer instead.
  expect(get().dissolveIdleRelic(silk)).toBe(false);
  useGameStore.setState({realmIndex:6,unlockedSystems:[...REALMS[6].unlocksSystems]});
  expect(get().chronicleAction(s=>actLives(s,{type:'admit',id:'1:qingxuan'}))).toBe(true);
  const id=readLifetime(get()).items.find(o=>o.species===silk)!.id;
  const q=previewOriginalAction23({type:'life',action:{kind:'gift',id,to:'1:qingxuan'}});
  if(!q.ok)throw Error(q.reason);
  expect(commitOriginalAction23(q.ticket,{deliberate:true}).ok).toBe(true);
  expect(get().ownedRelics).not.toContain(silk);
  const reopened=parseSave(serializeSave(get(),now),now)!;useGameStore.setState(reopened);
  expect(fight(5,true).result.won).toBe(true);expect(get().ownedRelics).not.toContain(silk);
  expect(get().ownedRelics).toContain(cleaver);
 });
 it('routes separate acquisition, eligibility, horticulture and actual inventory',()=>{
  const s=start();expect(readBattlePursuit(s,'missing')).toBeNull();
  const heavy=readBattlePursuit(s,cleaver)!;expect(heavy.ordinary).toMatchObject({floor:5,canEnter:false,unpaid:true});expect(heavy.farm?.safeNow).toBe(false);
  expect(heavy.gathering.map(g=>g.floor)).toEqual([10,20,30,40]);
  expect(readBattlePursuit(s,'relic_moon_bell')?.sweep).toMatchObject({minimum:4,imprinted:false,random:true});
 });
});
describe('authenticated loss, one reversible plan',()=>{
 it('opening smoke, identical default path and one real same-input contrast, stale epoch/rite/pills/incomplete witness rejected',()=>{
  start();for(let n=1;n<5;n++)fight(n,true);const ep=fight(5,false),s=get();expect(ep.result.won).toBe(false);
  const saved=serializeSave(s,now);
  expect(proveTowerRecovery(s,ep).reason).toBe('existing-input');
  const options={canStartBattle:true,detailed:true} as const,p=proveTowerRecovery(s,ep,options).inspection!;
  expect(p.observed).toMatchObject({outcome:'slain'});expect(p.retry).toMatchObject({floor:5,cost:{stones:0,essence:0},outcomePromised:false});
  expect(p.primary?.cost).toEqual({stones:0,essence:0});expect(p.alternatives.some(x=>x.action.kind==='enhance')).toBe(true);
  expect(serializeSave(get(),now)).toBe(saved);expect(proveTowerRecovery({...s,saveEpoch:99},ep,options).inspection).toBeNull();
  expect(proveTowerRecovery(s,{...ep,result:{...ep.result,ticks:ep.result.ticks-1}},options).inspection).toBeNull();
  expect(proveTowerRecovery({...s,saveStatus:'error'},ep,options).inspection).toBeNull();
  expect(proveTowerRecovery(s,ep,{canStartBattle:false,detailed:true}).inspection).toBeNull();
 });
 it('controlled depleted 60th floor: resource block is not proof that shopping would win; never offer a losing experiment',()=>{
  const s=start();useGameStore.setState({...s,realmIndex:0,unlockedSystems:[...REALMS[0].unlocksSystems],bestTowerWave:59,spiritStones:0});
  const ep=fight(60,false), initial=serializeSave(get(),now),r=proveTowerRecovery(get(),ep,{canStartBattle:true,detailed:true});
  expect(r.inspection?.unavailable).toContainEqual({kind:'enhance',id:'old:'+wood,reason:'materials'});
  expect(r.inspection?.primary).toBeNull();expect(r.inspection?.alternatives[0].result.won).toBe(false);
  expect(serializeSave(get(),now)).toBe(initial);
 });
});
