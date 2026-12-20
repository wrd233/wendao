import {afterEach,describe,expect,it,vi} from 'vitest';
import {REALMS} from '../../data/realms';
import {useGameStore as store} from '../../store/useGameStore';
import {createCombatTestEnvironment,seedCombatRandom} from '../../test/combatHarness';
import {createInitialState,parseSave,serializeSave} from '../saveEngine';
import {calculateOfflineProgress} from '../offlineEngine';
import {verifiedActiveLaws} from '../lawEngine';
import {seededRandom} from '../../utils/random';
import {runInkDuel} from '../towerInk';
import {createJourneyCompass26} from './compass';
import {readOriginalReturn26,readRealmChoice26} from './guidance';
import {readLifetime,projectLifetime,newOriginal} from '../natalCraft/lifetime/core';
import {deriveGrowthGoal25} from '../journeyGuidance/growthGoals25';
import {createOriginalApi23} from '../../store/natalCraft';

const T=1790000000000,id='old:relic_wooden_sword',get=store.getState;
function start(realm=0){
  createCombatTestEnvironment();seedCombatRandom(17);vi.spyOn(Date,'now').mockReturnValue(T);
  store.setState({...createInitialState(T,()=>.5),realmIndex:realm,unlockedSystems:REALMS[realm].unlocksSystems.slice(),
    soundEnabled:false,saveEpoch:31,saveStatus:'ready'});return createJourneyCompass26(get);
}
afterEach(()=>{store.setState(store.getInitialState(),true);vi.restoreAllMocks();vi.unstubAllGlobals()});
describe('V26 opt-in live journey',()=>{
 it('keeps a single voluntary pursuit, re-reads real receipts, invalidates old visit and never marks an unplayed lesson learned',()=>{
   const c=start();expect(c.read().primary).toBeNull();
   c.track({kind:'journey',request:{pace:'active'}});const a=c.snapshot();expect(c.current(a)).toBe(true);
   const before=serializeSave(get(),T);c.read();c.read();expect(serializeSave(get(),T)).toBe(before);
   get().manualMeditate();expect(get().mainQuest.meditate).toBe('complete');expect(c.current(a)).toBe(false);
   c.track({kind:'target',request:{kind:'goal',id:'meditate'}});const paid=c.snapshot();
   expect(paid.value.primary?.reason).toBe('fixed-reward');expect(get().claimMainQuest('meditate')).toBe(true);
   expect(c.current(paid)).toBe(false);expect(c.read().primary).toBeNull();
   c.track({kind:'journey',request:{pace:'idle'}});store.setState({reincarnationCount:1});
   expect(c.read()).toEqual({primary:null,reason:'closed'});
 });
 it('never overrides tracking-off, busy, refusal or failed save; recovery requires a fresh invitation',()=>{
   const c=start();c.track({kind:'journey',request:{pace:'mixed'}});
   const a=c.snapshot();expect(c.read({source:'home',host:{busy:'transition'}}).primary).toBeNull();
   store.setState({saveStatus:'unavailable'});expect(c.read().primary).toBeNull();store.setState({saveStatus:'ready'});
   expect(c.current(a)).toBe(false);expect(c.read().primary).not.toBeNull();
   store.setState({tracking:'off'});expect(c.read().primary).toBeNull();store.setState({tracking:'main'});
   c.close();expect(c.read().primary).toBeNull();expect(get().mainQuest.meditate).toBeUndefined();
 });
 it('shows a real task/optional trial without treating navigation as a settlement',()=>{
   const c=start(2);const before=serializeSave(get(),T);
   c.track({kind:'target',request:{kind:'trial'}});const t=c.read();
   expect(t).toEqual({primary:null,reason:'wait'});expect(serializeSave(get(),T)).toBe(before);
   store.setState({trials:{activeId:'lone_sword',completed:[]}});
   const p=c.snapshot();expect(p.value.primary).toMatchObject({target:{kind:'trial'},next:{reason:'trial',entityId:'lone_sword'}});
   const fight=get().beginInk({form:'sword',stance:'A',auto:true},1);if(!fight)throw Error('first-floor');
   expect(get().launchInk(fight)).toBe(true);expect(get().settleInk(fight,runInkDuel(fight))).toBe(true);
   expect(c.current(p)).toBe(false);expect(c.read().primary?.next).toMatchObject({progress:{current:1}});
   expect(get().trials.completed).toEqual([]);
   const after=serializeSave(get(),T);c.track({kind:'return'});expect(c.read().primary?.next).toBeDefined();
   expect(serializeSave(get(),T)).toBe(after);
 });
 it('no funds, reserved ingredients or unavailable systems mean no suggestion to spend, with no false receipt',()=>{
   start(4);store.setState({herbs:{green_spirit_grass:2},alchemy:{...get().alchemy,reserve:1},spiritStones:0});const q={pace:'active' as const,skipClaim:true};
   expect(readRealmChoice26(get(),q).primary?.action.method).not.toBe('craftPillNow');
   store.setState({unlockedSystems:['meridian','combat'],herbs:{green_spirit_grass:100}});
   expect(readRealmChoice26(get(),q).primary?.action.method).not.toBe('craftPillNow');
   expect(get().alchemy.batch).toBeNull();
 });
 it('offers same UID carry separately from epoch, full receipt data survives a genuine V21 round trip, no namesake substitute',()=>{
   const c=start(8);const api=createOriginalApi23(get,()=>false);const q={pace:'active' as const,skipClaim:true,originalId:id};
   const b=readLifetime(get()),other=newOriginal(b,'relic_wooden_sword','controlled:second');b.seq++;b.items.push(other);
   store.setState(projectLifetime(get(),b));expect(readOriginalReturn26(get(),id)).toMatchObject({sameBody:true,carried:false,epoch:false});
   const p=readRealmChoice26(get(),q).primary;expect(p?.action.args[0]).toEqual({type:'life',action:{kind:'carry',id}});
   const preview=api.previewOriginalAction23({type:'life',action:{kind:'carry',id}});
   expect(preview.ok).toBe(true);if(!preview.ok)throw Error(preview.reason);expect(api.commitOriginalAction23(preview.ticket,{deliberate:true}).ok).toBe(true);
   const parsed=parseSave(serializeSave(get(),T),T);if(!parsed)throw Error('V21');expect(readOriginalReturn26(parsed,id)).toMatchObject({carried:true,epoch:false});
   expect(readOriginalReturn26(parsed,other.id).carried).toBe(false);expect(readRealmChoice26(get(),{...q,originalId:other.id}).primary).toBeNull();
   expect(readRealmChoice26(get(),q)).toEqual({primary:null,reason:'selection-blocked'});
   const book=readLifetime(get());book.items.find(v=>v.id===id)!.phase='projection';store.setState(projectLifetime(get(),book));
   expect(readRealmChoice26(get(),q).reason).toBe('original-not-in-hand');expect(readOriginalReturn26(get(),id).sameBody).toBe(false);
   expect(c.read().primary).toBeNull();
 });
 it('tracks a requested material through a real frontier fight and paid native craft; a repeated read cannot grant a second blank',()=>{
   const c=start(8),species='relic_iron_cleaver',material='crimson_ginseng';store.setState({
     bodyTemperExp:2e6,bestTowerWave:5,towerPeakWave:5,historicalRelics:[...get().historicalRelics,species],
     herbs:{...get().herbs,[material]:0},spiritStones:500,relicEssence:500});
   const request={kind:'smith',species,method:'plain',keep:'all'} as const;
   c.track({kind:'growth',request:{kind:'craft',goal:request,pace:'hands-on'}});
   const first=c.snapshot();expect(first.value.primary?.next).toMatchObject({kind:'seek-material',floor:6,herb:material});
   const fight=get().beginInk({form:'sword',stance:'A',auto:true},6);if(!fight)throw Error('frontier');
   expect(get().launchInk(fight)).toBe(true);const r=runInkDuel(fight);expect(r.won).toBe(true);expect(get().settleInk(fight,r)).toBe(true);
   expect(c.current(first)).toBe(false);expect(c.read().primary?.next).toMatchObject({kind:'material',step:{type:'ready'}});
   const before=get().spiritStones,api=createOriginalApi23(get,()=>false);
   const p=api.previewOriginalAction23({type:'growth',action:request});if(!p.ok)throw Error(p.reason);
   expect(api.commitOriginalAction23(p.ticket,{deliberate:true}).ok).toBe(true);
   expect(before-get().spiritStones).toBe(12);expect(c.read().primary).toBeNull();
   const paid=serializeSave(get(),T);expect(c.read().primary).toBeNull();expect(serializeSave(get(),T)).toBe(paid);
 });
 it('counterexample: fitting two learned laws is not proof of both; a 15 minute ordinary garden has no four-hour bounty',()=>{
   start(10);const ids=['sumeru_wheel','emerald_rebirth'];store.setState({learnedLaws:ids,equippedLaws:[ids[0]],daoEssence:0,spiritStones:2000});
   expect(get().placeCaveBuilding(0,0,'herb_plot')).toBe(true);expect(get().changeLaw(ids[1])).toBe(true);
   expect(verifiedActiveLaws(get())).toEqual([]);const night=calculateOfflineProgress(get(),900,seededRandom(17));
   store.setState(night.nextState);expect(verifiedActiveLaws(get()).map(l=>l.id)).toEqual(['emerald_rebirth']);
 });
 it('negative: invalid wallet refuses a seemingly payable growth quote instead of returning a NaN gap',()=>{
   start(6);store.setState({spiritStones:NaN});
   const r=deriveGrowthGoal25(get(),{kind:'train',objectId:id,method:'star',targetLevel:2});
   expect(r).toMatchObject({primary:null,reason:'unavailable',detail:'invalid-wallet'});
 });
});
