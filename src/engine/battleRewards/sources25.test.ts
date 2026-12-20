import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCombatTestEnvironment } from '../../test/combatHarness';
import { useGameStore as store } from '../../store/useGameStore';
import { createInitialState, serializeSave, parseSave } from '../saveEngine';
import { seededRandom } from '../../utils/random';
import { REALMS } from '../../data/realms';
import { runInkDuel } from '../towerInk';
import { queueCuratedPick } from '../curatedPickEngine';
import { inspectEncounter25, readMaterialRoutes25 } from './sources25';
import { targetTowerGathering } from './tower';
const get=store.getState,t=1790000000000;
const stock=(id:string)=>get().herbs[id]??0;
function setup(floor:number,seed=17){
  const raw=createInitialState(t,seededRandom(seed));
  const first={...raw,bestTowerWave:floor-1,towerPeakWave:floor-1,realmIndex:8,unlockedSystems:REALMS[8].unlocksSystems,bodyTemperExp:2e6};
  store.setState({...first,...queueCuratedPick(first,null,seededRandom(seed)),saveEpoch:8,saveStatus:'ready'});
}
function fight(f:number){
  const ticket=get().beginInk({form:'sword',stance:'A',auto:true},f);
  if(!ticket||!get().launchInk(ticket))throw Error('native launch');
  const result=runInkDuel(ticket);expect(result.won).toBe(true);
  expect(get().settleInk(ticket,result)).toBe(true);
  expect(get().settleInk(ticket,result)).toBe(false);get().leaveInk(ticket);
}
beforeEach(()=>{createCombatTestEnvironment()});
afterEach(()=>{store.setState(store.getInitialState(),true);vi.restoreAllMocks();vi.unstubAllGlobals()});
describe('finite field samples and real repeatable alternatives',()=>{
  it.each([[6,'crimson_ginseng'],[26,'scorpion_grass']] as const)('matches real settlement at %i, no refight, reward box or import reroll', (floor,id)=>{
    setup(floor);const before=stock(id),box=JSON.stringify(get().pendingCuratedPick);
    const hint=readMaterialRoutes25(get(),id)!.frontier.find(x=>x.floor===floor)!;
    expect(hint).toMatchObject({open:true,unpaid:true,ifWonNow:{min:1,max:6},basis:'field-sample'});
    expect(inspectEncounter25(get(),{kind:'tower',floor})).toMatchObject({sampleSource:id,herbSample:id});
    const overflow={...get(),herbs:{...get().herbs,[id]:Number.MAX_SAFE_INTEGER}};
    expect(readMaterialRoutes25(overflow,id)?.frontier.find(r=>r.floor===floor)).toMatchObject({storable:false,ifWonNow:{min:0,max:0}});
    expect(inspectEncounter25(overflow,{kind:'tower',floor})).toMatchObject({sampleSource:id,herbSample:null});
    expect(get().beginInk({form:'sword',stance:'A',auto:true},floor+1)).toBeNull();
    const departed=get().beginInk({form:'sword',stance:'A',auto:true},floor)!;
    expect(get().launchInk(departed)).toBe(true);get().leaveInk(departed);
    expect(get().settleInk(departed,runInkDuel(departed))).toBe(false);expect(stock(id)).toBe(before);
    fight(floor);expect(stock(id)-before).toBeGreaterThanOrEqual(hint.ifWonNow.min);
    const saved=parseSave(serializeSave(get(),t),t)!;store.setState({...saved,saveEpoch:9});
    const paid=stock(id);fight(floor);expect(stock(id)).toBe(paid);
    expect(inspectEncounter25(get(),{kind:'tower',floor})).toMatchObject({sampleSource:id,herbSample:null});
    expect(JSON.stringify(get().pendingCuratedPick)).toBe(box);
    expect(readMaterialRoutes25(get(),id)?.frontier.find(x=>x.floor===floor)?.ifWonNow).toEqual({min:0,max:0});
  });
  it.each([[6,'crimson_ginseng'],[26,'scorpion_grass']] as const)('sprint at an inherited conquered doorway %i advances without a field sample',(f,id)=>{
    setup(f);store.setState({towerInk:{...get().towerInk,seen:[f],conquered:[f]}});
    const from=stock(id);expect(get().sprintInk({form:'sword',stance:'A',auto:true},f)).toBe(true);
    expect(get().bestTowerWave).toBe(f);expect(stock(id)).toBe(from);
  });
  it('preserves rare, guarantees a target even when green misses, never pays extra for an existing target',()=>{
    for(const [floor,target] of [[6,'crimson_ginseng'],[26,'scorpion_grass']] as const) {
      expect(targetTowerGathering(floor,{})).toEqual({});
      const rare={ancient_star_lotus:2};expect(targetTowerGathering(floor,rare,{})).toEqual({...rare,[target]:1});
      const full={...rare,green_spirit_grass:2,[target]:1};expect(targetTowerGathering(floor,full,{})).toBe(full);
      expect(targetTowerGathering(floor,{...rare,green_spirit_grass:2},{})).toEqual({...rare,green_spirit_grass:1,[target]:1});
      expect(targetTowerGathering(floor,{green_spirit_grass:1},{[target]:Number.MAX_SAFE_INTEGER})).toEqual({green_spirit_grass:1});
      expect(rare).toEqual({ancient_star_lotus:2});
    }
  });
  it('a passed frontier is not an entitlement; an eligible patrol costs actual elapsed time, not extra clears',()=>{
    setup(27);const id='crimson_ginseng';const q=readMaterialRoutes25(get(),id)!;
    expect(q.frontier.find(r=>r.floor===6)).toMatchObject({open:true,unpaid:false,ifWonNow:{min:0,max:0}});
    expect(q.patrol.find(r=>r.floor===10)).toMatchObject({count:1,seconds:300,remaining:300});
    expect(readMaterialRoutes25({...get(),spiritStones:Number.MAX_SAFE_INTEGER},id)?.patrol).toEqual([]);
    expect(readMaterialRoutes25({...get(),herbs:{[id]:Number.MAX_SAFE_INTEGER}},id)?.patrol).toEqual([]);
    expect(get().setSuppression(10)).toBe(true);
    const held=stock(id);get().tick(299);expect(stock(id)).toBe(held);
    get().tick(1);expect(stock(id)).toBe(held+1);
    expect(readMaterialRoutes25(get(),'__proto__')).toBeNull();
  });
  it('true offer for a live paid letter; insufficient money, consumed serial and test-world rewards cannot claim it',()=>{
    setup(20);const id='snowbell',serial=77;
    store.setState({spiritStones:259,clones:{...get().clones,notices:[{eventId:'robber_pass',serial}]}});
    expect(readMaterialRoutes25(get(),id)?.letters).toHaveLength(0);
    store.setState({spiritStones:260});
    const q=readMaterialRoutes25(get(),id)!.letters[0];
    expect(q).toMatchObject({eventId:'robber_pass',serial,count:3,stoneDelta:-260});
    const count=stock(id);get().settleJourney(serial,q.decision);expect(get().spiritStones).toBe(0);expect(stock(id)).toBe(count+3);
    expect(readMaterialRoutes25(get(),id)?.letters).toHaveLength(0);get().settleJourney(serial,q.decision);expect(stock(id)).toBe(count+3);
  });
  it('previews are not receipts; fifth king substitutes for both possible forage rolls, a whole pack has one settlement',()=>{
    setup(5);const before=serializeSave(get(),t);
    expect(inspectEncounter25(get(),{kind:'tower',floor:5})).toMatchObject({source:'king',individualRoleGrant:false,firstFrontier:true});
    expect(inspectEncounter25(get(),{kind:'tower',floor:23})).toMatchObject({special:'treasure',open:false});
    expect(inspectEncounter25(get(),{kind:'arena',id:'lu_qingsong'})).toMatchObject({offer:{terms:{firstWin:true}}});
    expect(readMaterialRoutes25(get(),'corrosive_vine')?.frontier.find(x=>x.floor===5)?.ifWonNow).toEqual({min:1,max:1});
    expect(serializeSave(get(),t)).toBe(before);
  });
});
