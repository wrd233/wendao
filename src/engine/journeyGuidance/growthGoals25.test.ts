import {afterEach,describe,expect,it,vi} from 'vitest';
import {REALMS} from '../../data/realms';
import {useGameStore as store} from '../../store/useGameStore';
import {createOriginalApi23} from '../../store/natalCraft';
import {createCombatTestEnvironment,seedCombatRandom} from '../../test/combatHarness';
import {createInitialState,serializeSave,parseSave} from '../saveEngine';
import {newOriginal,readLifetime,projectLifetime} from '../natalCraft/lifetime/core';
import {runInkDuel} from '../towerInk';
import {makeHordeSetup} from '../towerFusion';
import {applyGrowth} from '../natalCraft/growth';
import {seededRandom} from '../../utils/random';
import {attachGrowthGoals25,createJourneyGuide} from './guide';
import {createGrowthGoals25,deriveGrowthGoal25,type GrowthIntent25} from './growthGoals25';
const t=1790000000000,wood='relic_wooden_sword',id='old:'+wood;
const initial=(seed=17)=>({...createInitialState(t,seededRandom(seed)),saveEpoch:35,saveStatus:'ready' as const});
const get=store.getState;
function init(seed=17){
  createCombatTestEnvironment();seedCombatRandom(seed);vi.spyOn(Date,'now').mockReturnValue(t);
  store.setState(initial(seed));return createJourneyGuide(get);
}
afterEach(()=>{store.setState(store.getInitialState(),true);vi.restoreAllMocks();vi.unstubAllGlobals()});
describe('first-hour guidance and optional next-step reader',()=>{
  it('first real win with no spare item offers the next reachable tower bout rather than a dead end',()=>{
    const g=init();get().manualMeditate();
    for(let n=0;n<60;n++)get().tick(1);
    get().unlockMeridian('qi_1');expect(get().unlockedMeridians).toContain('qi_1');
    const setup=get().beginInk({form:'sword',stance:'A',auto:true},1)!;
    expect(get().launchInk(setup)).toBe(true);const result=runInkDuel(setup);expect(result.won).toBe(true);
    expect(get().settleInk(setup,result)).toBe(true);expect(get().bestTowerWave).toBe(1);
    expect(get().ownedRelics).toEqual(['relic_wooden_sword']);
    expect(g.read().primary).toMatchObject({target:{kind:'opening',id:'tower'},reason:'try-tower'});
    expect(get().towerInk.bouts).toBe(1);expect(g.read().evidence.opening.tower.observed).toBeNull();
    g.bind()({type:'dismiss'});expect(g.read().primary).toBeNull();
  });
  it('choosing a real node and tower on passive qi bypasses a gesture without recording or paying it',()=>{
    const g=init();g.read();for(let i=0;i<60;i++)get().tick(1);
    get().unlockMeridian('qi_1');const b=get().beginInk({form:'sword',stance:'A',auto:true},1)!;
    expect(get().launchInk(b)).toBe(true);const r=runInkDuel(b);expect(get().settleInk(b,r)).toBe(true);
    expect(g.read().evidence.opening.meditation).toMatchObject({recorded:'unrecorded',settlement:'unclaimed',mastered:false});
    expect(g.read().primary?.reason).not.toBe('first-breath');expect(get().mainQuest.meditate).toBeUndefined();
  });
  it('one formal smith receipt retires an explicit craft pursuit, even if the next one would still be affordable',()=>{
    const g=init(),r=createGrowthGoals25(get,g),api=createOriginalApi23(get,()=>false);
    const goal={kind:'smith',species:wood,method:'plain',keep:'all'} as const;
    store.setState({herbs:{...get().herbs,green_spirit_grass:2},spiritStones:100});
    r.track({kind:'craft',goal});expect(r.read().primary?.action).toMatchObject({kind:'material'});
    const q=api.previewOriginalAction23({type:'growth',action:goal});
    if(!q.ok)throw Error(q.reason);expect(api.commitOriginalAction23(q.ticket,{deliberate:true}).ok).toBe(true);
    const after=serializeSave(get(),t);expect(r.read()).toMatchObject({reason:'complete',primary:null});expect(r.current().intent).toBeNull();
    expect(serializeSave(get(),t)).toBe(after);
  });
  it('an actually paid pursuit no longer hides the next home decision; explicit inspection retains paid history',()=>{
    const g=init(42);g.track({kind:'goal',id:'meditate'});get().manualMeditate();
    expect(g.read().primary?.status).toBe('claim');expect(get().claimMainQuest('meditate')).toBe(true);
    const before=serializeSave(get(),t);const record=g.read({source:'chapter',target:{kind:'goal',id:'meditate'}});
    expect(record.primary?.status).toBe('complete');
    const next=g.read();expect(next.pursuit).toBeNull();expect(next.primary?.target).not.toEqual({kind:'goal',id:'meditate'});
    expect(serializeSave(get(),t)).toBe(before);
  });
  it('gives a numeric observed change on the exact equipped original, then clears after formal payment without repeating',()=>{
    const g=init(73),r=createGrowthGoals25(get,g);const request={kind:'train',method:'enhance',objectId:id,targetLevel:1} as const;
    r.track(request);const before=get(),bytes=serializeSave(before,t),v=r.read();
    expect(v.primary).toMatchObject({objectId:id,price:{stones:12,essence:0},evidence:{kind:'live-opening'},action:{kind:'preview-training'}});
    expect(serializeSave(get(),t)).toBe(bytes);
    const api=createOriginalApi23(get,()=>false),q=api.previewOriginalAction23({type:'growth',action:{kind:'enhance',objectId:id}});
    if(!q.ok)throw Error(q.reason);expect(api.commitOriginalAction23(q.ticket,{deliberate:true}).ok).toBe(true);
    expect(get().spiritStones).toBe(before.spiritStones-12);
    const actual=makeHordeSetup(get(),get().towerInk,1).player;
    if(v.primary?.evidence.kind!=='live-opening')throw Error('missing native effect');
    for(const d of v.primary.evidence.deltas)expect(actual[d.stat]).toBe(d.after);
    expect(r.read()).toMatchObject({reason:'complete',primary:null});expect(r.current().intent).toBeNull();
    r.close();expect(r.read().primary).toBeNull();expect(get().mainQuest.meditate).toBeUndefined();
  });
  it('suggests a real prior claim if short, never pretends the price was paid',()=>{
    const g=init();get().manualMeditate();store.setState({spiritStones:6});const r=createGrowthGoals25(get,g);
    r.track({kind:'train',objectId:id,method:'enhance',targetLevel:1});const x=r.read().primary;
    expect(x).toMatchObject({gap:{stones:6},evidence:{kind:'quoted-opening',floor:1},action:{kind:'claim-fixed',id:'meditate',receivable:8}});
    expect(get().spiritStones).toBe(6);expect(get().claimMainQuest('meditate')).toBe(true);
    expect(r.read().primary?.action.kind).toBe('preview-training');expect(get().spiritStones).toBe(14);
  });
  it('selects an actually payable, still-open field sample only on request, then re-prices the original recipe',()=>{
    const g=init(),r=createGrowthGoals25(get,g),species='relic_iron_cleaver',material='crimson_ginseng';
    store.setState({realmIndex:8,unlockedSystems:[...REALMS[8].unlocksSystems],bodyTemperExp:2e6,bestTowerWave:5,towerPeakWave:5,
      historicalRelics:[...get().historicalRelics,species],herbs:{...get().herbs,[material]:0}});
    const goal={kind:'smith',species,method:'plain',keep:'all'} as const;r.track({kind:'craft',goal,pace:'hands-on'});
    const bytes=serializeSave(get(),t);expect(r.read().primary).toMatchObject({species,price:{stones:12,herbs:{[material]:1}},
        action:{kind:'seek-material',mode:'unpaid-frontier',floor:6,count:1}});
    expect(serializeSave(get(),t)).toBe(bytes);
    const b=get().beginInk({form:'sword',stance:'A',auto:true},6)!;expect(get().launchInk(b)).toBe(true);
    const fight=runInkDuel(b);expect(fight.won).toBe(true);expect(get().settleInk(b,fight)).toBe(true);
    expect(r.read().primary?.action).toMatchObject({kind:'material',step:{type:'ready'}});
    expect(get().herbs[material]).toBeGreaterThanOrEqual(1);expect(get().ownedRelics).not.toContain(species);
  });
  it('player choice can temporarily override, mute, or retire a tracked goal; stale original does not silently become another',async()=>{
    const g=init(),r=await attachGrowthGoals25(get,g);r.track({kind:'train',method:'enhance',objectId:id,targetLevel:1});
    const explicit=r.read({source:'chapter',target:{kind:'goal',id:'meditate'}});
    expect(explicit.primary?.action.kind).toBe('inspect');expect(r.read().primary?.action.kind).toBe('preview-training');
    expect(r.read({source:'home',tracking:'off'}).primary).toBeNull();
    expect(r.read({source:'home',host:{busy:'battle'}}).primary).toBeNull();
    const body=readLifetime(get()),another=newOriginal(body,wood,'smith:plain:7');body.seq++;body.items.push(another);body.slots.weapon=another.id;
    store.setState(projectLifetime(get(),body));expect(r.read()).toMatchObject({primary:null,reason:'not-held-and-worn'});
    expect(r.current().intent).toBeNull();
  });
  it('when a current quality path is exactly one action away, proves the unlock using B before suggesting it',()=>{
    const s=initial(),b=readLifetime(s),o=b.items.find(x=>x.id===id)!;o.used=1;o.enhance=3;
    const live={...s,...projectLifetime(s,b),realmIndex:2,unlockedSystems:[...REALMS[2].unlocksSystems],spiritStones:600,relicEssence:25};
    const q=deriveGrowthGoal25(live,{kind:'train',method:'quality',targetLevel:1,objectId:id});
    expect(q.primary).toMatchObject({evidence:{kind:'opens-quality',claimsImmediateStatChange:false,nextPrice:{stones:320,essence:16}},action:{kind:'preview-training',method:'enhance'}});
    expect(applyGrowth(live,{kind:'quality',objectId:id})).toEqual({ok:false,reason:'grade-not-ready'});
    const step=applyGrowth(live,{kind:'enhance',objectId:id});if(!step.ok)throw Error(step.reason);
    const after={...live,...step.patch};expect(deriveGrowthGoal25(after,{kind:'train',method:'quality',targetLevel:1,objectId:id}).primary)
      .toMatchObject({action:{method:'quality'},evidence:{kind:'live-opening'},price:{stones:320,essence:16}});
    o.used=0;expect(deriveGrowthGoal25({...live,...projectLifetime(live,b)},{kind:'train',method:'quality',targetLevel:1,objectId:id}).primary).toBeNull();
  });
  it('does not sell a redundant star, unworn sibling, unowned original or unavailable floor',()=>{
    const s=initial(),b=readLifetime(s),two=newOriginal(b,wood,'smith:plain:1');b.seq++;b.items.push(two);
    const tested={...s,...projectLifetime(s,b)};const fixed={kind:'train',method:'enhance',targetLevel:1} as const;
    for(const oid of [wood,two.id,'wrong'])expect(deriveGrowthGoal25(tested,{...fixed,objectId:oid}).primary).toBeNull();
    expect(deriveGrowthGoal25(tested,{...fixed,objectId:id,targetLevel:20})).toMatchObject({primary:null,reason:'invalid-goal'});
    expect(deriveGrowthGoal25(tested,{...fixed,objectId:id,floor:999}).primary).toBeNull();
    expect(deriveGrowthGoal25(tested,{...fixed,objectId:id,method:'star'})).toMatchObject({reason:'complete',primary:null});
  });
  it('recovery offers a reachable combat meridian without swapping the weapon or claiming a win; before/after and cancellation',()=>{
    const g=init(),r=createGrowthGoals25(get,g);r.track({kind:'recover',floor:1});
    expect(r.read().primary?.action.kind).toBe('gather-qi');const original=get().equippedBySlot.weapon;
    for(let i=0;i<60;i++)get().manualMeditate();
    const ready=r.read();expect(ready.primary).toMatchObject({gap:{qi:0},action:{kind:'open-node',id:'sword_1'}});
    get().unlockMeridian('sword_1');expect(get().unlockedMeridians).toContain('sword_1');expect(r.read().reason).toBe('complete');
    expect(get().equippedBySlot.weapon).toBe(original);
    const intent:GrowthIntent25={kind:'recover',floor:1,node:'sword_2'};r.track(intent);
    expect(r.read().primary).toMatchObject({action:{kind:'gather-qi',id:'sword_2'}});
    for(let i=0;i<150;i++)get().tick(1);
    expect(get().qi).toBeGreaterThan(REALMS[0].qiCap);expect(r.read().primary?.action.kind).toBe('open-node');
    get().unlockMeridian('sword_2');expect(get().unlockedMeridians).toContain('sword_2');expect(r.read().reason).toBe('complete');
    r.track(intent);
    store.setState({saveEpoch:get().saveEpoch+1});r.read();expect(r.current().intent).toBeNull();
  });
  it('a re-opened Foundation save does not call its old unequipped original a new drop; an observed fresh receipt still works',()=>{
    const g=init(),before=get(),silk='relic_silk_sword';
    const controlled={...before,realmIndex:2,unlockedSystems:[...REALMS[2].unlocksSystems],unlockedMeridians:['dantian','qi_1'],
      bestTowerWave:19,towerPeakWave:19,ownedRelics:[wood,silk],historicalRelics:[wood,silk],
      equippedRelics:[silk],equippedBySlot:{...before.equippedBySlot,weapon:silk}};
    const reopened=parseSave(serializeSave(controlled,t),t)!;store.setState({...reopened,saveEpoch:36,saveStatus:'ready'});
    const old=g.read().evidence.opening;expect(old.next?.reason).not.toBe('compare-gear');
    expect(old.meditation.recorded).toBe('unrecorded');const bytes=serializeSave(get(),t);
    const actual=g.read({source:'home',opening:{acquiredRelicId:wood}}).evidence.opening;
    expect(actual.next).toMatchObject({reason:'compare-gear',entityId:wood});
    expect(serializeSave(get(),t)).toBe(bytes);
  });
  it('old skipped manual practice is not forged and an overnight or later-life visitor can leave global suggestions closed',()=>{
    const g=init(),r=createGrowthGoals25(get,g);store.setState({realmIndex:2,unlockedSystems:[...REALMS[2].unlocksSystems]});
    expect(g.read().evidence.opening.meditation).toMatchObject({mastered:true,recorded:'unrecorded'});
    r.close();expect(r.read().reason).toBe('quiet');store.setState({reincarnationCount:1});
    expect(r.current().intent).toBeNull();expect(g.read().evidence.opening.next).toBeNull();expect(get().mainQuest.meditate).toBeUndefined();
  });
});
