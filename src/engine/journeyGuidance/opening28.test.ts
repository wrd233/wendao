import {afterEach, expect, it, vi} from 'vitest';
import {inkSynth} from '../../audio/inkSynth';
import {REALMS} from '../../data/realms';
import {createCombatTestEnvironment, seedCombatRandom} from '../../test/combatHarness';
import {useGameStore} from '../../store/useGameStore';
import {createInitialState,parseSave,serializeSave,resumeCultivation} from '../saveEngine';
import {runInkDuel} from '../towerInk';
import {readTowerSettlement} from '../lootReceipt';
import {nextAction} from '../nextAction';
import {reconcileOpeningVisit} from '../onboardingProgress';
import {createJourneyGuide} from './guide';
import {readOpening28} from './opening28';

const t=1797753600000, silk='relic_silk_sword',wood='relic_wooden_sword';
const get=useGameStore.getState;
afterEach(()=>{useGameStore.setState(useGameStore.getInitialState(),true);vi.restoreAllMocks();vi.unstubAllGlobals();inkSynth.enabled=true;});

it('shares a genuine observed comparison and rejected/accepted retry across guides, never across another Store or reload',()=>{
  createCombatTestEnvironment();seedCombatRandom(17);
  const initial=createInitialState(t,()=>.5);
  useGameStore.setState({...initial,saveEpoch:71,saveStatus:'ready'});
  const g=createJourneyGuide(get),send=g.bind();
  let s=get();
  expect(readOpening28(s).surfaces).toEqual({map:'defer',rank:'locked',idle:'locked',track:'defer'});
  const p=g.read().primary;
  for(const source of ['home','chapter','offline'] as const)
    expect(g.read({source}).primary).toEqual(p);
  for (let n=0;n<60 && get().qi<140;n++) get().manualMeditate();
  expect(get().qi).toBeGreaterThanOrEqual(140);
  get().unlockMeridian('qi_1');
  expect(send({type:'arrived',location:'combat',via:'guide'}).status).toBe('accepted');
  function fight(floor:number, kind:'finish'|'left'|'reject'='finish') {
    const x=get().beginInk({form:'sword',stance:'A',auto:true},floor,'chosen')!; expect(get().launchInk(x)).toBe(true);
    const before=get(),bout=before.towerInk.bouts;
    expect(send({type:'bout-start',floor,bout,mode:'auto'}).status).toBe('accepted');
    expect(readOpening28(get(),undefined,get)).toMatchObject({phase:'pending',decision:null});
    if(kind==='left') { get().leaveInk(x);expect(send({type:'bout-left',bout}).status).toBe('accepted');return; }
    const result=runInkDuel(x);
    if(kind==='reject') {
      expect(get().settleInk(x,{...result,hp:result.hp+1},silk)).toBe(false);
      expect(get().towerInk.gearPractice).toBeUndefined();get().leaveInk(x);send({type:'bout-left',bout});return;
    }
    expect(get().settleInk(x,result,before.ownedRelics.includes(silk)?silk:undefined)).toBe(true);
    const receipt=readTowerSettlement(before,get(),{floor,won:result.won})?.leg;
    expect(!!receipt).toBe(true);
    expect(send({type:'bout-end',leg:receipt!}).status).toBe('accepted');
  }
  for(let n=1;n<=4;n++)fight(n);
  expect(readOpening28(get(),undefined,get)).toMatchObject({itemId:silk,objectId:'r1',decision:{reason:'compare-gear'}});
  const other=createJourneyGuide(get);
  const otherSend=other.bind();
  expect(otherSend({type:'arrived',location:'combat',via:'guide'}).status).toBe('accepted');
  expect(otherSend({type:'compare',id:silk}).status).toBe('accepted');
  expect(otherSend({type:'decision',id:silk,choice:'equipped'}).status).toBe('no-evidence');
  other.clear();
  expect(readOpening28(get(),undefined,get).decision?.reason).toBe('compare-gear');
  expect(send({type:'compare',id:silk}).status).toBe('accepted');
  other.clear(); // a stale/inactive publisher can't remove an observed comparison
  const free=send({type:'arrived',location:'world',via:'chosen'});expect(free.status).toBe('accepted');
  expect(readOpening28(get(),undefined,get).decision).toBeNull();
  expect(g.read({source:'home',opening:{}}).primary).toBeNull();
  expect(send({type:'arrived',location:'combat',via:'guide'}).status).toBe('accepted');
  expect(readOpening28(get(),undefined,get).decision?.reason).toBe('decide-gear');
  expect(readOpening28(get(),undefined,()=>get()).decision?.reason).toBe('compare-gear'); // unrelated session
  expect(send({type:'decision',id:silk,choice:'equipped'}).status).toBe('no-evidence');
  expect(send({type:'decision',id:silk,choice:'kept'}).status).toBe('accepted');expect(get().equippedBySlot.weapon).toBe(wood);
  for(const k of ['left','reject'] as const){
    fight(4,k);const oldHost={gear:{id:silk,comparison:'kept' as const,retriedTower:'auto' as const}};
    expect(g.read({source:'home',opening:oldHost}).primary?.reason).toBe('retry-tower');
    expect(readOpening28(get(),undefined,get).decision?.reason).toBe('retry-tower');
  }
  fight(4);
  expect(readOpening28(get(),undefined,get)).toMatchObject({practiced:true});
  s=get();const bytes=serializeSave(s,t);
  useGameStore.setState({...parseSave(bytes,t)!,saveEpoch:s.saveEpoch+1});
  expect(readOpening28(get(),undefined,get).decision?.target.kind).not.toBe('opening');
  expect(send({type:'request-help',system:'gear'}).status).toBe('wrong-visit');
  // One historical flag does not vouch for another item's same-visit retry.
  expect(reconcileOpeningVisit(get(),{gear:{id:silk,comparison:'kept',retriedTower:'auto'}}).gear?.retriedTower).toBeUndefined();
});

it('preserves nonconsecutive historical victories without inheriting a payout or explicit task, distinguishes real gates',()=>{
  const initial=createInitialState(t,()=>.4);
  const s={...initial,realmIndex:4,unlockedSystems:[...REALMS[4].unlocksSystems],
    storyBossVictories:['awakening','golden_truth'] as const};
  const old=parseSave(serializeSave({...s,storyBossVictories:[...s.storyBossVictories]},t),t)!;
  expect(old).toBeTruthy();
  const snapshot=serializeSave(old,t);
  const page=readOpening28(old);
  expect(page).toMatchObject({phase:'established',surfaces:{map:'available',rank:'available',track:'available'}});
  expect(page.decision?.target).not.toEqual({kind:'goal',id:'meditate'});
  expect(nextAction(old,{source:'chapter',target:{kind:'goal',id:'meditate'}}).primary?.reason).toBe('mastered-no-record');
  expect(old.mainQuest.meditate).toBeUndefined();expect(serializeSave(old,t)).toBe(snapshot);
  expect(readOpening28({...old,tracking:'off'}).decision).toBeNull();
  expect(readOpening28({...initial,saveStatus:'blocked'}).decision).toBeNull();
  const returned=resumeCultivation(initial,t+600_000);
  expect(returned.pendingOfflineSummary).toBeTruthy();
  useGameStore.setState({...returned,saveEpoch:99,saveStatus:'ready'});
  expect(readOpening28(get(),undefined,get)).toMatchObject({phase:'pending',decision:null});
  get().dismissOfflineSummary();
  expect(readOpening28(get(),undefined,get).decision?.reason).toBe('first-breath');
  expect(readOpening28({...old,pendingDestinyChoices:['destiny_thunder_body']}).decision).toBeNull();
});

it('does not pass passive tower records off as a hand entry or a projection as the first physical drop',()=>{
  const s=createInitialState(t,()=>.5);
  s.unlockedMeridians.push('qi_1');s.mainQuest.meditate='claimed';s.bestTowerWave=5;
  s.ownedRelics.push(silk);s.phantomRelicIds=[silk];
  expect(readOpening28(s)).toMatchObject({decision:{reason:'try-tower'},itemId:undefined,objectId:undefined});
});
