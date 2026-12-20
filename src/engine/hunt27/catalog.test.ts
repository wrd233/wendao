import type {GameState} from '../../types/game';
import {describe,expect,it,vi} from 'vitest';
import {RELICS,RELIC_MAP} from '../../data/relicsAndTechniques';
import {TREASURE_POOL} from '../../data/gacha';
import {createInitialState,parseSave,SAVE_KEY} from '../saveEngine';
import {createCombatTestEnvironment} from '../../test/combatHarness';
import {useGameStore} from '../../store/useGameStore';
import {runInkDuel} from '../towerInk';
import {seededRandom} from '../../utils/random';
import {towerFrontierLoot,towerRelicFloor,towerHallTarget,excludedTowerRelics} from '../battleRewards/tower';
import {collectRelics} from '../equipmentCollection';
import {applyLifetime} from '../natalCraft/lifetime/actions';
import {readLifetime,projectLifetime,newOriginal} from '../natalCraft/lifetime/core';
import {synthesizeRecipe} from '../curioEngine';
import {drawTreasurePool} from '../gachaEngine';
import {readRelicSources27,readRelicCatalog27} from './catalog';
import {drawDistribution27} from './catalogOdds';
const at=1790000000000,key='relic_jiuxiao_armor',s=()=>createInitialState(at,seededRandom(17));
const rich=():GameState=>{const b=s();return {...b,realmIndex:6,daoTiers:{...b.daoTiers,market_tycoon:2 as const},
  spiritStones:6000,immortalSeekTokens:6,unlockedSystems:[...new Set([...b.unlockedSystems,'market' as const,'combat' as const])]};};
describe('all-species, read-only attributed acquisition routes',()=>{
 it('aligns every dated floor with real frontier settlement, never promotes a sweep or old rumour to a dated item',()=>{
   const state=s(), rows=readRelicCatalog27(state,{nowMs:at});
   expect(rows.map(r=>r.species)).toEqual(RELICS.map(r=>r.id));expect(rows).toHaveLength(49);
   expect(rows.every(r=>r.sources.length>0)).toBe(true);
   for(const r of rows){
     const f=towerRelicFloor(r.species), dated=r.sources.find(x=>x.channel==='dated');
     if(f===undefined){expect(dated).toBeUndefined();continue;}
     expect(dated?.floor).toBe(f);
     const b={...state,bestTowerWave:f-1,ascensionCount:RELIC_MAP[r.species].upperRealm?1:0};
     expect(towerFrontierLoot(b,f,excludedTowerRelics(b)).items).toContain(r.species);
     expect(towerFrontierLoot({...b,bestTowerWave:f},f,excludedTowerRelics(b)).items).not.toContain(r.species);
   }
   expect(readRelicSources27(state,'__proto__')).toBeNull();
 });
 it('recomputes a real non-tower armor route at payment boundaries, and does not advertise a second while held',()=>{
   const b=rich(),route=(x:typeof b)=>readRelicSources27(x,key)!.sources.find(o=>o.channel==='synthesis');
   expect(route(b)).toMatchObject({state:'available',gate:{recipeId:'storm_armor'},cost:{tokens:6,stones:6000}});
   for(const limited of [{...b,immortalSeekTokens:5},{...b,spiritStones:5999},{...b,realmIndex:5},{...b,daoTiers:{...b.daoTiers,market_tycoon:1 as const}}]){
     expect(synthesizeRecipe(limited,'storm_armor')).toBeNull();
     expect(readRelicSources27(limited,key)!.sources.find(o=>o.channel==='synthesis')?.state).toBe('closed');
   }
   const after={...b,...synthesizeRecipe(b,'storm_armor')}; expect(after.ownedRelics).toContain(key);
   expect([after.spiritStones,after.immortalSeekTokens]).toEqual([0,0]);
   expect(readRelicSources27({...after,spiritStones:9999,immortalSeekTokens:99},key)!.sources.find(o=>o.channel==='synthesis')?.state).toBe('closed');
 });
 it('separates history, knowledge, legal body, actually equipable and trial-limited states, from transfer of an existing ID',()=>{
   const b=rich(),r=RELIC_MAP[key],known={...b,discoveredCodex:[...b.discoveredCodex,r.codexId],historicalRelics:[...b.historicalRelics,key]};
   expect(readRelicSources27({...b,discoveredCodex:[r.codexId]},key)?.access).toBe('rumour-only');
   const before=readRelicSources27(known,key)!;
   expect(before).toMatchObject({historical:true,knownInCodex:true,holding:'no-current-body',originals:[]});
   const owned={...b,...collectRelics(b,[key])},orig=readRelicSources27(owned,key)!.originals.find(x=>x.selfBody)!;
   expect(orig.nativeEquipNow).toBe(true);
   const limited={...owned,trials:{...owned.trials,activeId:'lone_sword'}};
   expect(readRelicSources27(limited,key)?.access).toBe('held-but-unavailable');
   expect(readRelicSources27(limited,key)!.originals.find(x=>x.id===orig.id)).toMatchObject({selfBody:true,nativeEquipNow:false,blocked:'slot-or-trial',towerMechanismWitness:[]});
   const book=readLifetime(b),o=newOriginal(book,key,'fixture:loan');book.seq++;o.holder=o.owner='pupil:x';book.items.push(o);
   expect(readRelicSources27({...b,...projectLifetime(b,book)},key)).toMatchObject({holding:'held-elsewhere',sources:expect.arrayContaining([
     expect.objectContaining({channel:'lineage-return',state:'held',probability:0})])});
   expect(applyLifetime(limited,{kind:'equip',id:orig.id})).toMatchObject({ok:false});
 });
 it('repeated lookups do not mutate V21, invoke random, or leak unopened offers/next innate/lot',()=>{
   const b=rich(),bytes=JSON.stringify(b),random=vi.spyOn(Math,'random').mockImplementation(()=>{throw Error('future roll');});
   const wall=vi.spyOn(Date,'now').mockImplementation(()=>{throw Error('implicit wall clock');});
   try {
     const a=readRelicSources27(b,'relic_earth_seal');
     expect(readRelicSources27(b,'relic_earth_seal')).toEqual(a);expect(JSON.stringify(b)).toBe(bytes);
     expect(a?.sources.some(x=>Object.hasOwn(x,'nextRoll')||Object.hasOwn(x,'trait')||Object.hasOwn(x,'rolledIds'))).toBe(false);
   } finally {random.mockRestore();wall.mockRestore();}
 });
 it('single-draw rates sum to one, respect pity and eligible pools, and price the already missed named track without peeking',()=>{
   const b=rich(),total=(odds:Map<string,number>)=>[...odds.values()].reduce((a,n)=>a+n,0);
   expect(total(drawDistribution27(b))).toBeCloseTo(1,12);
   const item=TREASURE_POOL.find(x=>x.kind==='relic'&&x.rarity==='mythic'&&!x.upperRealm)!;
   const v={...b,gacha:{...b.gacha,pityMythic:99,upRelicId:item.itemId,upMissRelic:1}};
   const rates=drawDistribution27(v);expect(rates.get(item.itemId)).toBe(1);expect([...rates.values()].every(p=>p>=0&&p<=1)).toBe(true);
   for(const seed of [17,42,73,103,137,211])expect(drawTreasurePool(v,1,'stones',seededRandom(seed))?.items[0].itemId).toBe(item.itemId);
 });
});

describe('treasure hall: read real settlement instead of assuming the secret lot',()=>{
 const hall=(state:GameState)=>readRelicCatalog27(state).flatMap(({species,sources})=>
   sources.flatMap(route=>route.channel==='hall-advance'?[{species,route}]:[]));
 it('does not mark any of 11 advances paid on a save that skipped the hall',()=>{
   const b=rich(),late={...b,bestTowerWave:100,towerPeakWave:100};
   const rows=hall(late);expect(rows).toHaveLength(11);
   expect(rows.every(x=>x.route.state==='closed'&&x.route.probability===0)).toBe(true);
 });
 it('reads only the actual current-life advance through real settlement and V21 reload, not its other lots or an old life',()=>{
   const disk=createCombatTestEnvironment(),get=useGameStore.getState;
   try {
     const b=rich(),olderLife=Array.from({length:50},(_,i)=>i).find(n=>towerHallTarget({...b,reincarnationCount:n},23))!;
     const prepared:GameState={...b,realmIndex:10,reincarnationCount:olderLife,bestTowerWave:22,towerPeakWave:22,
       bodyTemperExp:2_000_000,daoUpgrades:{dao_sword_mult:12}};
     const lots=hall(prepared);
     expect(lots).toHaveLength(11);
     expect(lots.every(x=>x.route.state==='opportunity'&&x.route.probability===null)).toBe(true);
     expect(new Set(lots.map(x=>JSON.stringify(x.route.gate))).size).toBe(1);
     const emptyLotLife=Array.from({length:50},(_,i)=>i).find(n=>!towerHallTarget({...b,reincarnationCount:n},23))!;
     expect(hall({...prepared,reincarnationCount:emptyLotLife})).toEqual(lots);
     const capacity=lots[0]?.route.gate?.capacity;
     expect(capacity).toMatchObject({required:2,reserved:1,canAccept:true});
     useGameStore.setState({...prepared,saveEpoch:get().saveEpoch+1,saveStatus:'ready'});
     const p=get().beginInk({form:'sword',stance:'A',auto:true},23,'chosen');
     expect(p&&get().launchInk(p)).toBe(true);
     const won=runInkDuel(p!);expect(won.won).toBe(true);expect(get().settleInk(p!,won)).toBe(true);
     const restored=parseSave(disk.storage.get(SAVE_KEY)!,at)!;expect(restored.clearedSpecialFloors).toContain(23);
     const awarded=restored.relicLifetime!.items.filter(o=>lots.some(x=>x.species===o.species)&&o.source.startsWith('tower:23:'));
     expect(awarded).toHaveLength(1);
     const paid=hall(restored).filter(x=>x.route.state==='paid');
     expect(paid.map(x=>x.species)).toEqual(awarded.map(o=>o.species));
     const id=awarded[0].species, old={...restored,relicLifetime:undefined};
     expect(readRelicSources27(old,id)!.sources.find(x=>x.channel==='hall-advance')?.state).toBe('unproven');
     const nextLife={...restored,reincarnationCount:restored.reincarnationCount+1};
     expect(hall(nextLife).some(x=>x.route.state==='paid')).toBe(false);
     expect(hall({...restored,relicLifetime:{...restored.relicLifetime!,awardReceipts:[]}}).
       filter(x=>x.route.state==='paid').map(x=>x.species)).toEqual([id]);
   }finally{
     useGameStore.setState(useGameStore.getInitialState(),true);
     vi.restoreAllMocks();vi.unstubAllGlobals();
   }
 });
});

it('does not promise the first of two atomic recoveries when the verified win only has room for one',()=>{
 const disk=createCombatTestEnvironment(),get=useGameStore.getState;
 const plan={form:'sword',stance:'A',auto:true} as const;
 const fight=(floor:number)=>{
   const setup=get().beginInk(plan,floor,'chosen');
   expect(setup&&get().launchInk(setup)).toBe(true);
   const terminal=runInkDuel(setup!);expect(terminal.won).toBe(true);
   const launched=disk.storage.get(SAVE_KEY);
   return {accepted:get().settleInk(setup!,terminal),launched};
 };
 try {
   const b=rich();useGameStore.setState({...b,realmIndex:10,bestTowerWave:3,towerPeakWave:3,
     bodyTemperExp:2_000_000,daoUpgrades:{dao_sword_mult:12},saveEpoch:get().saveEpoch+1,saveStatus:'ready'});
   expect(fight(4).accepted).toBe(true);
   const established=parseSave(disk.storage.get(SAVE_KEY)!,at)!;
   const targets=['relic_thunder_box','relic_zhoutian_robe'];
   expect(targets.map(towerRelicFloor)).toEqual([24,24]);
   // This is an isolated capacity fixture: a real earlier win plus an artificial crossing
   // checkpoint and absent padding. Padding never grants a held body or a hall award.
   for(const used of [511,510]){
     const book=readLifetime(established);
     while(book.items.length<used)book.items.push({...book.items[0],id:'catalog-pad-'+book.items.length,holder:null,phase:'absent',journal:undefined});
     useGameStore.setState({...established,relicLifetime:book,bestTowerWave:100,towerPeakWave:100,
       saveEpoch:get().saveEpoch+1,saveStatus:'ready'});
     const offers=targets.map(id=>readRelicSources27(get(),id)!);
     const victory=fight(24);
     expect(victory.accepted).toBe(used===510);
     if(used===511)expect(disk.storage.get(SAVE_KEY)).toBe(victory.launched);
     const reloaded=parseSave(disk.storage.get(SAVE_KEY)!,at)!;
     expect(reloaded.relicLifetime?.items.length).toBe(used===510?512:511);
     expect(targets.map(id=>reloaded.ownedRelics.includes(id))).toEqual([used===510,used===510]);
     for(const offer of offers){
       expect(offer.recovery?.status).toBe('recoverable');
       expect(offer.sources.find(x=>x.channel==='dated')).toMatchObject({state:used===510?'recoverable':'closed',
         probability:used===510?1:0,gate:{capacity:{used,required:2,free:512-used,canAccept:used===510}}});
     }
   }
 }finally{
   useGameStore.setState(useGameStore.getInitialState(),true);
   vi.restoreAllMocks();vi.unstubAllGlobals();
 }
});
