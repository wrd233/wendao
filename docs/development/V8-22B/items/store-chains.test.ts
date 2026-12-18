import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { useWorldStore as store } from '../../../../src/store/worldStore';
import { actGathering } from '../../../../src/store/marketActions';
import { marketEndsAt } from '../../../../src/engine/ghostMarketEngine';
import { createInitialState, parseSave, SAVE_KEY, serializeSave } from '../../../../src/engine/saveEngine';
import { saveSession } from '../../../../src/store/saveSession';
import { BAZAAR_PRODUCT_MAP, ODDITY_LIFETIME_MS, ODDITY_SLOT_INDEX } from '../../../../src/data/bazaar';
import { REALMS } from '../../../../src/data/realms';
import { HEAVEN_EXCHANGE_COST, MAX_ITEM_STARS } from '../../../../src/data/gacha';
import { makeBazaarSlot } from '../../../../src/engine/bazaarEngine';
import { actLives } from '../../../../src/engine/chronicle/lives';
import { HERB_MAP } from '../../../../src/data/herbs';
import { inspectSettlement } from '../../../../src/engine/natalCraft/receipts';
import { readSettlementUses, readItemUse, observeCredit, quoteItemAction, recheckItemAction, type Scope, type ItemRef, type Move } from '../../../../src/engine/itemProvenance';
import type { GameState } from '../../../../src/types/game';

const now=1780000000000, get=store.getState, originalRuntime=store.getState();
const storage=new Map<string,string>();
const scope:Scope={session:'synthetic-profile-A',epoch:1,revision:1};
const ctx={scope,now,saveStatus:'ready' as const};
const item=(kind:ItemRef['kind'],id:string):ItemRef=>({kind,id});
const book=(r:ItemRef)=>readItemUse(get(),r,ctx)!;
const offered=(sku:string)=>{const s=get();store.setState({bazaar:{...s.bazaar,slots:s.bazaar.slots.map((v,i)=>i===0?makeBazaarSlot(BAZAAR_PRODUCT_MAP[sku],0,false,s.realmIndex):v)}});};
let initial='', stages:Record<string,unknown>[];
function capture(stage:string,data:unknown) { stages.push({stage,data}); }
function finish(id:string){
  get().saveNow();
  const stored=storage.get(SAVE_KEY)!;
  expect(get().saveStatus).toBe('ready');expect(parseSave(stored,now),'round-trip store wire').toBeTruthy();
  const dir=process.env.V822B_ITEM_EVIDENCE;if(dir){mkdirSync(dir,{recursive:true});writeFileSync(join(dir,id+'.json'),JSON.stringify({synthetic:true,now,initial:JSON.parse(initial),stages,final:JSON.parse(stored)},null,2)+'\n');}
}
function fixture(patch:Partial<GameState>={}){
  const s=createInitialState(now,()=>.45);
  const v={...s,realmIndex:6,unlockedSystems:REALMS[6].unlocksSystems,spirit:4000,spiritStones:190000,
    daoTiers:{alchemy_sage:2 as const,cave_world:2 as const,market_tycoon:2 as const,talent_sovereign:2 as const},
    alchemy:{...s.alchemy,autoCraft:false,entrusted:false,batch:null},...patch};
  store.setState({...v,saveStatus:'ready',saveEpoch:1});get().saveNow();initial=storage.get(SAVE_KEY)!;stages=[];
}
function ticket(r:ItemRef,name:string,args:Move['args']){
  const t=quoteItemAction(get(),r,name,args,ctx);expect(t,name).not.toBeNull();
  expect(recheckItemAction(get(),t!,ctx)).toBeNull();
  expect(recheckItemAction(get(),t!,{...ctx,scope:{...scope,epoch:2}})).toBe('different-session');
  expect(recheckItemAction(get(),t!,{...ctx,scope:{...scope,revision:2}})).toBe('stale-revision');
  expect(recheckItemAction(get(),t!,{...ctx,saveStatus:'stale'})).toBe('save-unavailable');
  return t!;
}
beforeEach(()=>{storage.clear();vi.spyOn(Date,'now').mockReturnValue(now);vi.spyOn(Math,'random').mockReturnValue(.45);
  vi.stubGlobal('window',{});vi.stubGlobal('localStorage',{getItem:(k:string)=>storage.get(k)??null,setItem:(k:string,v:string)=>storage.set(k,v)});
  saveSession.load();});
afterEach(()=>{store.setState(originalRuntime);vi.restoreAllMocks();vi.unstubAllGlobals();});

describe('V21 actual Store dispatch, controlled state; previews never write the in-memory storage',()=>{
  it('seed sale -> protected replacement -> paid seed -> timed harvest -> real paid furnace',()=>{
    fixture({herbs:{green_spirit_grass:2},caveCare:{autoGather:false,decor:[],gentleSealUsed:false}});
    const sku='seed:crimson_ginseng',seed=item('seed','crimson_ginseng'),herb=item('herb',seed.id),product=item('offer',sku);
    offered(sku);
    const sale=ticket(product,'buyBazaarSlot',[0]),original=get().bazaar.slots[0],cost=original.price;
    store.setState({bazaar:{...get().bazaar,slots:get().bazaar.slots.map((p,i)=>i?p:{...p,price:cost+5})}});
    expect(recheckItemAction(get(),sale,ctx)).toBe('quote-changed');offered(sku);
    const pre=get();expect(get().buyBazaarSlot(0)).toBe(true);
    expect(get().spiritStones).toBe(pre.spiritStones-cost);expect(get().bazaar.seeds[seed.id]).toBe(1);
    const credited=observeCredit(seed,pre,get(),{before:scope,after:{...scope,revision:2}},{transaction:'fixture:buy:1',action:'buyBazaarSlot',credited:[seed]});
    expect(credited).not.toBeNull();expect(get().buyBazaarSlot(0)).toBe(false);
    capture('buy',{sku,cost,credited});
    // Select a pre-existing healthy crop intentionally. Building selection null means demolition.
    const grid=get().caveGrid.map(row=>row.map(c=>({...c,buildingId:null,farm:undefined}))) as GameState['caveGrid'];
    grid[0][0]={row:0,col:0,buildingId:'herb_plot',level:1,farm:{herbId:'green_spirit_grass',plantedAt:now-1000,progressSec:20}};
    store.setState({caveGrid:grid,selectedBuildingId:null});
    expect(quoteItemAction(get(),seed,'plant',[seed.id,0,0],ctx)).toBeNull();
    const consent={...ctx,allowReplaceCrop:true},plant=quoteItemAction(get(),seed,'plant',[seed.id,0,0],consent)!;
    expect(plant).toBeTruthy(); expect(recheckItemAction(get(),plant,consent,'before-dispatch')).toBe('selection-changed');
    get().selectBuilding('herb_plot');get().selectSeed(seed.id);expect(recheckItemAction(get(),plant,consent,'before-dispatch')).toBeNull();
    const wallet=get().spiritStones;get().clickCaveCell(0,0);
    expect(get().bazaar.seeds[seed.id]).toBe(0);expect(get().caveGrid[0][0].farm?.herbId).toBe(seed.id);expect(get().spiritStones).toBe(wallet);
    expect(recheckItemAction(get(),plant,consent)).not.toBeNull();
    expect(get().tendCave({type:'gather'})).toBe(false);
    get().tick(HERB_MAP[seed.id].growthSec*3+1);
    const harvest=ticket(herb,'tendCave',['gather']);
    expect(get().tendCave({type:'gather'})).toBe(true);expect(get().herbs[seed.id]).toBe(1);
    expect(recheckItemAction(get(),harvest,ctx)).not.toBeNull();expect(get().tendCave({type:'gather'})).toBe(false);
    const recipe='spirit_focus_pill',p=book(herb).legalUses.find(a=>a.action==='brew'&&a.args[0]===recipe)!;
    expect(p?.bill.map(x=>[x.item.id,x.required])).toEqual([['green_spirit_grass',2],['crimson_ginseng',1]]);
    const brew=ticket(herb,'brew',[recipe]);get().selectRecipe(recipe);
    expect(recheckItemAction(get(),brew,ctx,'before-dispatch')).toBeNull();get().craftPillNow();
    expect(get().herbs[seed.id]).toBe(0);expect(get().alchemy.batch?.recipeId).toBe(recipe);
    expect(recheckItemAction(get(),brew,ctx)).not.toBeNull();capture('harvest-brew',{crop:seed.id,recipe,bill:p.bill,batch:get().alchemy.batch});finish('01-seed-harvest-furnace');
  });
  it('finite furnace time -> actual named bottle -> effects and retry read vs stale inventory',()=>{
    fixture({herbs:{green_spirit_grass:4},pills:{},qi:42,spirit:300});const recipe='qi_gathering_pill',h=item('herb','green_spirit_grass');
    const t=ticket(h,'brew',[recipe]);get().selectRecipe(recipe);expect(recheckItemAction(get(),t,ctx,'before-dispatch')).toBeNull();
    get().craftPillNow();const paid=get().alchemy.batch!;expect(paid.recipeId).toBe(recipe);
    get().tick(paid.durationSec+.05);
    const produced=Object.entries(get().pills).find(([,count])=>count>0)!;expect(produced[0]).toBe(recipe);
    const v=book(item('pill',recipe)),dose=v.legalUses.find(m=>m.action==='consumePill')!,forecast=dose.detail as {totalQi:number;totalSpirit:number;nextToxicity:number};
    const consume=ticket(item('pill',recipe),'consumePill',[recipe,1]),q=get().qi,sp=get().spirit;
    const available=get().pills;store.setState({pills:{}});expect(recheckItemAction(get(),consume,ctx)).not.toBeNull();
    get().consumePill(recipe);expect(get().qi).toBe(q);store.setState({pills:available});
    expect(recheckItemAction(get(),consume,ctx)).toBeNull();get().consumePill(recipe);
    expect(get().qi-q).toBeCloseTo(forecast.totalQi,7);expect(get().spirit-sp).toBeCloseTo(forecast.totalSpirit,7);
    expect(get().pillToxicity).toBe(forecast.nextToxicity);capture('credit-consume',{produced,forecast,after:{qi:get().qi,spirit:get().spirit,tox:get().pillToxicity}});finish('02-dose');
  });
  it('buy master blueprint, build, capture layout, demolish, restore legally; unrelated occupied cell survives',()=>{
    fixture({daoUpgrades:{dao_cave_blueprint:1}});const id='wind_bell_pavilion',sku='blueprint:'+id,b=item('blueprint',id);
    offered(sku);expect(get().buyBazaarSlot(0)).toBe(true);expect(get().bazaar.blueprints[id]).toBe(1);
    const place=book(b).legalUses.find(m=>m.action==='placeCaveBuilding')!;expect(place).toBeTruthy();
    const [row,col]=place.args as readonly [number,number,string];const q=ticket(b,'placeCaveBuilding',place.args);
    expect(get().placeCaveBuilding(row,col,id)).toBe(true);
    expect(recheckItemAction(get(),q,ctx)).not.toBeNull();expect(get().bazaar.blueprints[id]).toBe(1);
    get().saveCaveBlueprint();expect(get().caveBlueprint?.[row]?.[col]).toBe(id);expect(get().demolishCaveCell(row,col)).toBe(true);
    const restore=ticket(b,'rebuildCaveBlueprint',[]),fund=get().spiritStones;
    expect(get().placeCaveBuilding(row,col,'herb_plot')).toBe(true);
    expect(recheckItemAction(get(),restore,ctx)).not.toBeNull();
    get().rebuildCaveBlueprint();expect(get().caveGrid[row][col].buildingId).toBe('herb_plot');
    expect(get().demolishCaveCell(row,col)).toBe(true);
    const live=ticket(b,'rebuildCaveBlueprint',[]);expect(recheckItemAction(get(),live,ctx)).toBeNull();get().rebuildCaveBlueprint();
    expect(get().caveGrid[row][col].buildingId).toBe(id);expect(get().bazaar.blueprints[id]).toBe(1);
    const paid=get().spiritStones;get().rebuildCaveBlueprint();expect(get().spiritStones).toBe(paid);
    capture('restore',{row,col,retainedBlueprint:1,paidSinceDemo:fund-paid,remaining:paid});finish('03-blueprint');
  });
  it('first exact tower altar -> actual two shards -> real synthesis -> real socket; duplicate denied',()=>{
    fixture({starCoreShards:0,immortalSeekTokens:5});const shard=item('resource','starCoreShards'),target=item('star-core','set_core');
    const loot={spiritStones:0,herbs:{},newCodexIds:[],specialFloor:'altar' as const};
    get().recordCombatProgress(37,loot);expect(get().starCoreShards).toBe(2);
    get().recordCombatProgress(37,loot);expect(get().starCoreShards).toBe(2);
    const t=ticket(shard,'synthesizeRecipe',['set_core']);
    store.setState({immortalSeekTokens:4});expect(recheckItemAction(get(),t,ctx)).toBe('not-enough');expect(get().synthesizeRecipe('set_core')).toBe(false);expect(get().starCoreShards).toBe(2);
    store.setState({immortalSeekTokens:5});expect(recheckItemAction(get(),t,ctx)).toBeNull();expect(get().synthesizeRecipe('set_core')).toBe(true);
    expect(get().starCoreShards).toBe(0);expect(get().immortalSeekTokens).toBe(0);expect(get().ownedStarCores).toContain(target.id);
    expect(get().synthesizeRecipe('set_core')).toBe(false);
    expect(get().socketStarCore(0,'set_core')).toBe(true);expect(book(target).access.equipped).toBe(true);
    capture('altar-synthesis-socket',{before:[2,5],after:[get().starCoreShards,get().immortalSeekTokens],sockets:get().starCoreSockets});finish('04-shard-core');
  });
  it('recorded ten-draw duplicates -> shards -> exchange; opening read cannot advance pity',()=>{
    fixture({immortalSeekTokens:10});
    // Find a real draw at the same random stream in an isolated live Store, then reset the synthetic snapshot with ONLY that item maxed.
    const probe=get().drawTreasurePool(1,'token')[0];expect(probe).toBeTruthy();
    const r=probe.kind==='relic';fixture({immortalSeekTokens:20,ownedRelics:r?[probe.itemId]:[],unlockedTechniques:r?[]:[probe.itemId],
      relicStars:r?{[probe.itemId]:MAX_ITEM_STARS}:{},techniqueStars:r?{}:{[probe.itemId]:MAX_ITEM_STARS}});
    const old=get().gacha,t=ticket(item('resource','immortalSeekTokens'),'drawTreasurePool',[10,'token']);
    expect(get().gacha).toBe(old);
    store.setState({immortalSeekTokens:9});expect(recheckItemAction(get(),t,ctx)).toBe('not-enough');expect(get().drawTreasurePool(10,'token')).toEqual([]);
    store.setState({immortalSeekTokens:20});const beforeDraw=get(), firstTen=get().drawTreasurePool(10,'token');
    const inspected=inspectSettlement(beforeDraw,get(),{kind:'draw',currency:'token',items:firstTen}), adjacent={before:scope,after:{...scope,revision:scope.revision+1}};
    expect(inspected.issues).toEqual([]);
    // Another profile or two separately parsed snapshots can have the very same two changes;
    // the prior verified inspection is valid for neither of their object boundaries.
    const otherBefore={...beforeDraw}, otherAfter={...get()};
    expect(readSettlementUses(otherBefore,otherAfter,inspected,adjacent,'other-profile',{now})).toEqual([]);
    expect(observeCredit(item('resource','heavenShards'),otherBefore,otherAfter,adjacent,{action:'draw',
      transaction:'other-profile',credited:[item('resource','heavenShards')],inspection:inspected})).toBeNull();
    const credited=readSettlementUses(beforeDraw,get(),inspected,adjacent,'store-replay:draw-1',{now});
    expect(credited.map(r=>r.requested)).toContainEqual(item('resource','heavenShards'));
    expect(credited.map(r=>r.requested)).not.toContainEqual(item('resource','immortalSeekTokens'));
    expect(credited.map(r=>r.requested)).not.toContainEqual(item(probe.kind,probe.itemId)); // a max-star duplicate is not a newly acquired item
    expect(credited.every(r=>r.report?.recentSource?.transaction==='store-replay:draw-1')).toBe(true);
    expect(readSettlementUses(beforeDraw,get(),{...inspected,phase:'unattributed'},adjacent,'store-replay:draw-1',{now})).toEqual([]);
    const firstCredit=firstTen.reduce((n,x)=>n+x.shardsGained,0);
    expect(firstCredit).toBe(9);expect(firstCredit).toBeLessThan(HEAVEN_EXCHANGE_COST);
    expect(book(item('resource','heavenShards')).legalUses.some(x=>x.action==='exchangeHeavenShards')).toBe(false);
    const secondTen=get().drawTreasurePool(10,'token'),rows=[...firstTen,...secondTen],shards=rows.reduce((n,x)=>n+x.shardsGained,0);
    expect(rows).toHaveLength(20);expect(shards).toBeGreaterThanOrEqual(HEAVEN_EXCHANGE_COST);expect(get().gacha.heavenShards).toBe(shards);
    const pick=book(item('resource','heavenShards')).legalUses.find(m=>m.action==='exchangeHeavenShards')!;
    expect(pick).toBeTruthy();const [kind,id]=pick.args as readonly ['relic'|'technique',string];
    const e=ticket(item('resource','heavenShards'),'exchangeHeavenShards',pick.args);expect(recheckItemAction(get(),e,ctx)).toBeNull();
    expect(get().exchangeHeavenShards(kind,id)?.itemId).toBe(id);
    expect(get().gacha.heavenShards).toBe(shards-HEAVEN_EXCHANGE_COST);expect(get().gacha.totalDraws).toBe(20);
    capture('draw-exchange',{probe,firstCredit,rows,shards,exchange:{kind,id,cost:HEAVEN_EXCHANGE_COST}});finish('05-duplicate-exchange');
  });
  it('actual gift to a disciple moves original; no spend on failed write, no repeat, history is not a copy',()=>{
    const id='relic_cloud_sword',student='1:qingxuan',r=item('relic',id);
    fixture({bestTowerWave:25,ownedRelics:[id],historicalRelics:[id],relicStars:{[id]:3},relicRefineLevels:{[id]:2}});
    expect(get().chronicleAction(s=>actLives(s,{type:'admit',id:student}))).toBe(true);
    const q=ticket(r,'chronicleAction:gift',[student,id]);const input={type:'gift' as const,id:student,item:id};
    const fail=vi.spyOn(localStorage,'setItem').mockImplementationOnce(()=>{throw Error('isolated quota');});
    expect(get().chronicleAction(s=>actLives(s,input))).toBe(false);expect(get().ownedRelics).toContain(id);expect(get().lives?.students[0].gift).toBeUndefined();
    expect(recheckItemAction(get(),q,{...ctx,saveStatus:'unavailable'})).toBe('save-unavailable');fail.mockRestore();
    get().saveNow();expect(get().saveStatus).toBe('ready');expect(recheckItemAction(get(),q,ctx)).toBeNull();
    expect(get().chronicleAction(s=>actLives(s,input))).toBe(true);expect(get().chronicleAction(s=>actLives(s,input))).toBe(false);
    expect(book(r).quantity).toBe(0);expect(book(r).physicalOwners?.disciples[0]).toMatchObject({student,uid:student+':'+id});
    expect(get().lives?.students[0].gift).toMatchObject({stars:3,refinement:2});
    expect(get().historicalRelics).toContain(id);expect(recheckItemAction(get(),q,ctx)).not.toBeNull();
    capture('recipient',get().lives?.students[0].gift);finish('06-gift');
  });
  it('offline assigned clone -> actual herb delivery -> two-material recipe; stale/cross-save quote refused',()=>{
    fixture({herbs:{green_spirit_grass:2},alchemy:{...createInitialState(now).alchemy,autoCraft:false,entrusted:false}});
    const r=item('herb','crimson_ginseng');
    expect(book(r).quantity).toBe(0);get().assignCloneJob(0,'travel');expect(get().clones.slots[0].job).toBe('travel');
    get().resumeFromBackground(now-721_000);expect(get().clones.trips).toBeGreaterThanOrEqual(1);expect(get().herbs[r.id]).toBeGreaterThan(0);
    expect(get().pendingOfflineSummary?.clones.herbs[r.id]).toBeGreaterThan(0);
    const origin=book(r).recentSource;expect(origin).toBeNull(); // aggregate herb stock does not identify its last source
    const t=ticket(r,'brew',['spirit_focus_pill']);
    store.setState({herbs:{...get().herbs,[r.id]:0}});
    expect(recheckItemAction(get(),t,ctx)).toBe('not-enough');
    store.setState({herbs:{...get().herbs,[r.id]:1}});
    get().selectRecipe('spirit_focus_pill');expect(recheckItemAction(get(),t,ctx,'before-dispatch')).toBeNull();
    get().craftPillNow();expect(get().alchemy.batch?.recipeId).toBe('spirit_focus_pill');expect(get().herbs[r.id]).toBe(0);
    capture('offline-clone',{summary:get().pendingOfflineSummary?.clones,after:get().alchemy.batch});finish('07-clone-return');
  });
  it('the current tea offer really consumes 12 actual pills, no stale cross-session tea or already-spent agreement',()=>{
    fixture({pills:{qi_gathering_pill:12}});
    const p=item('pill','qi_gathering_pill'),seed=item('seed','crimson_ginseng');
    const move=book(p).legalUses.find(m=>m.action==='actGathering'&&m.args[1]==='taoist'&&m.args[2]==='qi')!;
    expect(move.bill).toEqual([{item:p,current:12,required:12,deficit:0}]);
    const session=Number(move.args[0]),input={session,merchantId:'taoist',offerId:'qi'},t=ticket(p,move.action,move.args);
    expect(recheckItemAction(get(),t,{...ctx,now:marketEndsAt(session)})).not.toBeNull();
    expect(book(seed).legalAcquisition.some(m=>m.action==='actGathering')).toBe(true);
    store.setState({pills:{qi_gathering_pill:11}});
    expect(recheckItemAction(get(),t,ctx)).not.toBeNull();expect(actGathering(input)).toBe(false);
    store.setState({pills:{qi_gathering_pill:12}});
    expect(recheckItemAction(get(),t,ctx)).toBeNull();expect(actGathering(input)).toBe(true);
    expect(get().pills.qi_gathering_pill).toBe(0);expect(get().bazaar.seeds.crimson_ginseng).toBe(3);
    expect(actGathering(input)).toBe(false);expect(recheckItemAction(get(),t,ctx)).not.toBeNull();
    capture('real-tea-trade',{debit:12,credit:3,session});finish('08-current-tea-market');
  });
  it('expired oddity, same-price wrong entity and two structurally equal saves never share an approval',()=>{
    fixture();const id='spirit-fire:nether',r=item('offer',id),s=get(),expiry=now+ODDITY_LIFETIME_MS;
    const index=ODDITY_SLOT_INDEX;store.setState({bazaar:{...s.bazaar,oddity:{slot:makeBazaarSlot(BAZAAR_PRODUCT_MAP[id],0,false,s.realmIndex),expiresAt:expiry}}});
    const q=book(r).legalAcquisition[0];expect(q.action).toBe('buyBazaarSlot');
    const t=ticket(r,q.action,q.args);expect(recheckItemAction(get(),t,{...ctx,now:expiry})).toBe('offer-expired');
    expect(recheckItemAction(get(),t,{...ctx,scope:{...scope,session:'B'}})).toBe('different-session');
    expect(index).toBe(q.args[0]);expect(get().spiritFires).not.toContain('nether');
    const before=serializeSave(get(),now),read=book(r);expect(read.item.id).toBe(id);expect(serializeSave(get(),now)).toBe(before);
  });
});
