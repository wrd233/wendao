import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {createCombatTestEnvironment} from '../../test/combatHarness';
import {useGameStore as store} from '../../store/useGameStore';
import {isBattleActive,isTowerPaused} from '../combat/battleActivity';
import {openHunt26} from '../../store/firstJourney/hunt26';
import {createInitialState,parseSave,serializeSave} from '../saveEngine';
import {REALMS} from '../../data/realms';
import {seededRandom} from '../../utils/random';
import {runInkDuel} from '../towerInk';
import {readForgeSources26,readHunt26} from './hunt26';
const owner=(c=new AbortController())=>({signal:c.signal,subscribe:store.subscribe});
const t=1790000000000, get=store.getState, plan={form:'sword',stance:'A',auto:true} as const;
function init(floor:number,seconds:number,weak=false){
 const s=createInitialState(t,seededRandom(17));
 store.setState({...s,realmIndex:weak?0:8,bodyTemperExp:weak?0:2e6,bestTowerWave:floor,towerPeakWave:floor,
   unlockedSystems:REALMS[weak?0:8].unlocksSystems,saveEpoch:7,saveStatus:'ready'});
 expect(get().setSuppression(floor)).toBe(true);
 get().tick(seconds);
}
beforeEach(()=>{createCombatTestEnvironment()});
afterEach(()=>{store.setState(store.getInitialState(),true);vi.restoreAllMocks();vi.unstubAllGlobals();});
describe('an optional patrol hunt uses one native encounter and one measurable elapsed budget',()=>{
 it.each([5,10,15,25,30,40])('shows the actual local enemy and never spends from a preview, floor %s',f=>{
   init(f,224);const snap=serializeSave(get(),t);
   expect(readHunt26(get(),f)).toMatchObject({ready:false,reason:'not-ready',required:225});
   expect(openHunt26(get,f,plan,owner())).toBeNull();expect(serializeSave(get(),t)).toBe(snap);
   get().tick(1);expect(readHunt26(get(),f)).toMatchObject({ready:true,earned:225,automatic:{count:1,seconds:300}});
 });
 it('acknowledges actual victory and early receipt separately; carry, disk, retry and ordinary patrol remain fair',()=>{
   init(10,235);const q=readHunt26(get(),10)!;
   const h=openHunt26(get,10,plan,owner())!;expect(h.launch()).toBe(true);expect(h.launch()).toBe(false);const result=runInkDuel(h.setup);
   expect(result.won).toBe(true);const stock=get().herbs[q.material]??0;
   expect(h.settle(result)).toMatchObject({battle:true,harvest:{count:1,secondsBefore:235,secondsAfter:10,stockAfter:stock+1}});
   expect(h.settle(result)).toEqual({battle:false,harvest:null});expect(openHunt26(get,10,plan,owner())).toBeNull();
   const after=parseSave(serializeSave(get(),t),t)!;expect(after.towerInk.suppressionSeconds).toBe(10);expect(after.herbs[q.material]).toBe(stock+1);
   store.setState({...after,saveEpoch:8});get().tick(289);expect(get().herbs[q.material]).toBe(stock+1);
   get().tick(1);expect(get().herbs[q.material]).toBe(stock+2);
 });
 it('a fake result, stale import and an abandoned encounter pay no herb and consume no patrol time',()=>{
   init(10,225);const id=readHunt26(get(),10)!.material, start=get().herbs[id]??0;
   let h=openHunt26(get,10,plan,owner())!;expect(h.launch()).toBe(true);let result=runInkDuel(h.setup);
   expect(h.settle({...result,ticks:result.ticks+1})).toEqual({battle:false,harvest:null});
   h=openHunt26(get,10,plan,owner())!;expect(h.launch()).toBe(true);h.cancel();expect(h.settle(runInkDuel(h.setup)).battle).toBe(false);
   h=openHunt26(get,10,plan,owner())!;expect(h.launch()).toBe(true);result=runInkDuel(h.setup);store.setState({saveEpoch:8});
   expect(h.settle(result)).toEqual({battle:false,harvest:null});expect(get().herbs[id]??0).toBe(start);
   expect(get().towerInk.suppressionSeconds).toBe(225);
 });
 it('unmount abort and a different world release both locks immediately, before any delayed callback',()=>{
   init(10,225);
   const dead=new AbortController();dead.abort();expect(openHunt26(get,10,plan,owner(dead))).toBeNull();
   for(const trigger of ['abort','epoch'] as const){
     const c=new AbortController(), before=get().towerInk.bouts;
     const h=openHunt26(get,10,plan,owner(c))!;expect(h.launch()).toBe(true);
     expect(isBattleActive()).toBe(true);expect(isTowerPaused()).toBe(true);
     const r=runInkDuel(h.setup);
     if(trigger==='abort')c.abort();else store.setState({saveEpoch:get().saveEpoch+1});
     expect(isBattleActive()).toBe(false);expect(isTowerPaused()).toBe(false);
     expect(h.settle(r)).toEqual({battle:false,harvest:null});expect(get().towerInk.bouts).toBe(before+1);
   }
 });
 it('a later cycle or a clock rollback cannot redeem the previous promise, even with identical native stock and elapsed values',()=>{
   for(const offset of [310000,-1000]){
     vi.mocked(Date.now).mockReturnValue(t);
     init(10,225);const q=openHunt26(get,10,plan,owner())!;expect(q.launch()).toBe(true);const r=runInkDuel(q.setup);
     vi.mocked(Date.now).mockReturnValue(t+offset);
     expect(q.settle(r)).toEqual({battle:true,harvest:null});expect(get().towerInk.suppressionSeconds).toBe(225);
     expect(isBattleActive()).toBe(false);
   }
 });
 it('a patrol that finished during combat cannot be paid twice, even by a valid victory',()=>{
   init(10,299);const h=openHunt26(get,10,plan,owner())!;expect(h.launch()).toBe(true);
   const r=runInkDuel(h.setup);get().tick(1);const after=get().herbs.crimson_ginseng;
   expect(h.settle(r)).toEqual({battle:true,harvest:null});expect(get().herbs.crimson_ginseng).toBe(after);
   expect(get().towerInk.suppressionSeconds).toBe(0);
 });
 it('lost or optional second-write failure produces no harvest; never substitutes a false receipt',()=>{
   init(10,225);const h=openHunt26(get,10,plan,owner())!;expect(h.launch()).toBe(true);
   const r=runInkDuel(h.setup),stock=get().herbs.crimson_ginseng;
   const original=get().chronicleAction;store.setState({chronicleAction:()=>false});expect(h.settle(r)).toEqual({battle:true,harvest:null});
   store.setState({chronicleAction:original});expect(get().towerInk.suppressionSeconds).toBe(225);expect(get().herbs.crimson_ginseng).toBe(stock);
   init(80,225,true);const weak=openHunt26(get,80,plan,owner())!;expect(weak.launch()).toBe(true);const l=runInkDuel(weak.setup);
   expect(l.won).toBe(false);expect(weak.settle(l)).toEqual({battle:true,harvest:null});expect(get().towerInk.suppressionSeconds).toBe(225);
 });
 it('all six actual B species use the same material as the native forge; no fictitious mirror patrol or unseen realm',()=>{
   init(30,225);const ids=['relic_wooden_sword','relic_silk_sword','relic_iron_cleaver','relic_water_mirror','relic_venom_gourd','relic_earth_seal'];
   expect(ids.map(id=>readForgeSources26(get(),id)?.material)).toEqual(['green_spirit_grass','corrosive_vine','crimson_ginseng','jade_dew_orchid','corrosive_vine','scorpion_grass']);
   expect(readForgeSources26(get(),'relic_water_mirror')?.hunts).toEqual([]);
   expect(readForgeSources26(get(),'__proto__')).toBeNull();expect(readHunt26(get(),105)).toBeNull();
   expect(readHunt26({...get(),herbs:{ancient_star_lotus:Number.MAX_SAFE_INTEGER}},30)?.ready).toBe(false);
 });
});
