import { describe, expect, it, vi } from 'vitest';
import { BAZAAR_PRODUCT_MAP, TECHNIQUE_SCROLLS_REQUIRED } from '../../data/bazaar';
import { HERBS } from '../../data/herbs';
import { CRAFTABLE_PILLS } from '../../data/pills';
import { REALMS } from '../../data/realms';
import * as market from '../../store/marketActions';
import { useWorldStore } from '../../store/worldStore';
import type { GameState, FireMode, RecipeSignature } from '../../types/game';
import type { SpiritFireId } from '../../data/alchemyDepth';
import { startAlchemyBatch, resolveAlchemyBatch, creditAlchemyResult, canInscribe } from '../alchemyEngine';
import { buyBazaarSlot, makeBazaarSlot } from '../bazaarEngine';
import { evaluateGameCave } from '../caveGrid';
import { getMarketItemIdentity, listItemCatalog } from '../itemCatalog';
import { createInitialState } from '../saveEngine';
import { auditItemRoutes, itemRoutes, itemStoreCalls, observeCredit, quoteItemAction, readAllItemUses, readItemBatch, readItemUse, recheckItemAction, type Scope, type ItemRef } from '.';

const NOW=1780000000000;
const starting=()=>createInitialState(NOW,()=>.45);
const rich=():GameState=>{
  const s=starting();
  return {...s,realmIndex:6,unlockedSystems:REALMS[6].unlocksSystems,spiritStones:1e7,spirit:10000,qi:1e7,
    alchemy:{...s.alchemy,autoCraft:false},herbs:Object.fromEntries(HERBS.map(h=>[h.id,100])),
    daoTiers:{alchemy_sage:2,cave_world:2,market_tycoon:2,talent_sovereign:2}};
};
const scope:Scope={session:'spec-A',epoch:0,revision:3};
const c={scope,now:NOW};
const item=(kind:ItemRef['kind'],id:string):ItemRef=>({kind,id});
const sources=(kind:ItemRef['kind'],id:string)=>itemRoutes(item(kind,id))!.sources;
const putShelf=(s:GameState,sku:string,bonus=false):GameState=>({...s,bazaar:{...s.bazaar,slots:[{...makeBazaarSlot(BAZAAR_PRODUCT_MAP[sku],0,false,s.realmIndex),bonusCopy:bonus}]}});
const counts={relic:49,technique:18,herb:19,seed:16,pill:108,codex:188,blueprint:14,curio:30,'star-core':14,'spirit-fire':5,offer:80,scroll:4,resource:24};

describe('canonical inventory, derived records and attributable sources',()=>{
  it('covers 569 across 13 sets; duplicate SKU declarations are aliases, never a new receipt',()=>{
    const a=auditItemRoutes();
    expect(a.counts).toEqual(counts);expect(a.total).toBe(569);expect(a.canonicalDuplicates).toBe(0);
    expect(a.unverifiedSource).toEqual([]);expect(a.noDeclaredUse).toHaveLength(7);
    expect(a.cycles).toEqual([]);expect(a.transformationEdges).toBeGreaterThan(50);
    expect(Object.keys(a.skuAliases)).toHaveLength(3);
    for(const slots of Object.values(a.skuAliases))expect(slots).toEqual(['reservation','oddity']);
    expect(Object.keys(a.sameName).length).toBeGreaterThan(0);expect(Object.keys(a.sameRawId).length).toBeGreaterThan(0);
    expect(itemRoutes(item('pill','__proto__'))).toBeNull();expect(readItemUse(starting(),item('codex','constructor'))).toBeNull();
    const s=starting();
    for(const r of listItemCatalog().filter(x=>sources(x.kind,x.id).some(q=>q.rule==='initial-state'))) expect(readItemUse(s,r,c)!.quantity,r.id).toBeGreaterThan(0);
    expect(sources('seed','green_spirit_grass').map(x=>x.mode)).toContain('on-plant');
  });

  it('every balance and index query is deterministic, clockless, and non-mutating in early and late snapshots',()=>{
    const snapshots=[starting(),rich()];const observed=snapshots.map(x=>JSON.stringify(x));const store=useWorldStore.getState();
    const noEntropy=vi.spyOn(Math,'random').mockImplementation(()=>{throw Error('read used random')});
    const noClock=vi.spyOn(Date,'now').mockImplementation(()=>{throw Error('read used clock')});
    try {
      for(const [idx,s] of snapshots.entries()){
        const first=readAllItemUses(s,c),again=readAllItemUses(s,c);
        expect(first).toHaveLength(569);expect(again).toEqual(first);
        expect(first.every(x=>x.report&&x.report.recentSource===null)).toBe(true);
        for(const row of first){for(const m of [...row.report!.legalUses,...row.report!.legalAcquisition]) {
          const real=itemStoreCalls(m);expect(real.length,m.action).toBeGreaterThan(0);
          for(const call of real)expect(typeof (call.store==='worldStore'?store[call.name]:market[call.name]),call.name).toBe('function');
        }}
        expect(JSON.stringify(s)).toBe(observed[idx]);
      }
    } finally {noClock.mockRestore();noEntropy.mockRestore();}
  });

  it('same-name seed, physical herb, achievement record and current SKU remain distinct; age-qualified passives are not spends',()=>{
    const s=rich(),id='crimson_ginseng',h=listItemCatalog('herb').find(x=>x.id===id)!;
    const query=readItemBatch({...s,discoveredCodex:[h.codexId!]},[item('seed',id),item('herb',id),item('codex',h.codexId!),item('offer','seed:'+id),item('herb',id),item('resource','not-a-balance')],c);
    expect(query.map(x=>x.report?.quantity??null)).toEqual([0,100,1,null,100,null]);
    expect(query[2].report?.codex?.physicalCopyGranted).toBe(false);expect(query[2].report?.classification).toBe('record');
    expect(query[1].report?.notes).not.toContain('derived-or-permanent-no-spend');
    for(const id of ['bodyTemperExp','pillRefinedEssence','arenaPrestige']){
      const r=readItemUse(s,item('resource',id),c)!;expect(r.classification).toBe('counter');expect(r.legalUses).toEqual([]);
    }
    const herbs=listItemCatalog('herb').filter(x=>readItemUse(s,x,c)?.notes.includes('no-named-recipe-input-in-snapshot'));
    expect(herbs).toHaveLength(7);
    expect(herbs.every(x=>!readItemUse(s,x,c)!.legalUses.some(m=>m.action==='sellHerb'))).toBe(true);
  });

  it('persisted origin is unknown without adjacent attributed credit; conflicting or cross-profile evidence is refused',()=>{
    const offer=listItemCatalog('offer').find(row=>BAZAAR_PRODUCT_MAP[row.id].category==='pill')!;
    const qi=item('pill',BAZAAR_PRODUCT_MAP[offer.id].targetId);
    const before=putShelf(rich(),offer.id),after={...before,...buyBazaarSlot(before,0,NOW,()=>.4)!};
    const next={...scope,revision:4},bounds={before:scope,after:next};
    const witness={transaction:'synthetic sale:1',action:'buyBazaarSlot',credited:[qi]};
    for(const action of ['unknown','exit','launch','refused','look','tower','draw','resolved-kiln'])expect(observeCredit(qi,before,after,bounds,{...witness,action}),action).toBeNull();
    expect(observeCredit(qi,before,{...after,bazaar:before.bazaar},bounds,witness)).toBeNull();
    expect(observeCredit(qi,before,{...after,spiritStones:before.spiritStones},bounds,witness)).toBeNull();
    const e=observeCredit(qi,before,after,bounds,witness)!;expect(e.afterQuantity).toBe(after.pills[qi.id]);
    expect(observeCredit(qi,before,after,{...bounds,after:{...next,revision:5}},witness)).toBeNull();
    expect(observeCredit(qi,before,after,bounds,{...witness,credited:[]})).toBeNull();
    expect(observeCredit(qi,before,{...after,ascensionCount:1},bounds,witness)).toBeNull();
    expect(observeCredit(qi,after,after,bounds,witness)).toBeNull();
    expect(readItemUse(after,qi,{scope:next,credits:[{...e}]})!.recentSource).toBeNull(); // serialized claims must be reverified
    expect(readItemUse(after,qi,{scope:next})!.recentSource).toBeNull();
    expect(readItemUse(after,qi,{scope:next,credits:[e]})!.recentSource?.transaction).toBe(witness.transaction);
    expect(readItemUse(after,qi,{scope:{...next,session:'B'},credits:[e]})!.recentSource).toBeNull();
    expect(readItemUse(after,qi,{scope:next,credits:[e,{...e,action:'other'}]})!.recentSource).toBeNull();
  });

  it('write-disabled views convey no available installation or supplier even when the mechanical seat is open',()=>{
    const r=listItemCatalog('relic').find(x=>x.slot==='weapon')!;
    const s=putShelf({...rich(),ownedRelics:[r.id],equippedBySlot:{weapon:null,armor:null,artifact:null,ornament:null,natal:null},herbs:{}},'seed:crimson_ginseng');
    const old={...c,saveStatus:'stale' as const};const row=readItemUse(s,r,old)!;
    expect(row.access.canEquipNow).toBe(true);
    expect(row.classification).toBe('inspect-only');expect(row.legalUses).toEqual([]);
    const embedded={...s,saveStatus:'unavailable' as const};
    expect(readItemUse(embedded,r,c)!.classification).toBe('inspect-only');
    expect(quoteItemAction(embedded,item('offer','seed:crimson_ginseng'),'buyBazaarSlot',[0],c)).toBeNull();
    expect(row.blockers).toContain('save-unavailable');expect(row.prerequisites.every(x=>x.candidate===null)).toBe(true);
    expect(quoteItemAction(s,item('offer','seed:crimson_ginseng'),'buyBazaarSlot',[0],old)).toBeNull();
    const ticket=quoteItemAction(s,item('offer','seed:crimson_ginseng'),'buyBazaarSlot',[0],c)!;
    expect(recheckItemAction(s,ticket,{...c,scope:{...scope,session:'other-save'}})).toBe('different-session');
    expect(recheckItemAction(s,ticket,{...c,saveStatus:'invalid'})).toBe('save-unavailable');
    const pending=listItemCatalog('relic').find(x=>x.curatedOptionId&&x.slot==='weapon')!;
    const b={...s,ownedRelics:[],pendingCuratedPick:{optionIds:[pending.curatedOptionId!, 'seed:crimson_ginseng', 'blueprint:wind_bell_pavilion'] as [string,string,string]}};
    expect(readItemUse(b,pending,c)!.canEquipIfClaimed).toBe(true);
    expect(readItemUse(b,pending,old)!.canEquipIfClaimed).toBe(false);
    expect(readItemUse(b,pending,old)!.classification).toBe('inspect-only');
  });

  it('selecting a different formula must not silently cancel an entrusted prescription',()=>{
    const s=rich();s.alchemy={...s.alchemy,selectedRecipeId:'qi_gathering_pill',entrusted:true};
    const result=readItemUse(s,item('herb','crimson_ginseng'),c)!;
    expect(result.blocked.find(m=>m.action==='brew'&&m.args[0]==='spirit_focus_pill')?.blockers).toContain('entrustment-consent');
    expect(quoteItemAction(s,item('herb','crimson_ginseng'),'brew',['spirit_focus_pill'],c)).toBeNull();
  });
});

describe('producer-to-inventory evidence using actual game reducers',()=>{
  it('every one of the 108 bottle IDs is really obtainable with its formula, legal signature, fire and RNG roll',()=>{
    const s=rich(),cave=evaluateGameCave(s),seen=new Set<string>();
    for(const p of CRAFTABLE_PILLS)for(const note of [null,'warm','clear'] as const){
      const signature:RecipeSignature|undefined=note?{name:'试丹',note}:undefined;
      const kiln={...s.alchemy,selectedRecipeId:p.id,mastered:{[p.id]:'gentle' as const}};
      if(signature && !canInscribe(kiln,signature))continue;
      const modes:FireMode[]=note?[note==='clear'?'gentle':'fierce']:['gentle','demonic'];
      for(const mode of modes)for(const spiritFire of [undefined,'nether','lotus','chaos'] as (SpiritFireId|undefined)[]){
        const started=startAlchemyBatch(p,mode,s.herbs,0,cave,1,false,spiritFire)!;
        expect(started,p.id).toBeTruthy();
        expect(Object.keys(p.ingredients).every(id=>started.herbs[id]<s.herbs[id])).toBe(true);
        const batch=signature?{...started.batch,signature}:started.batch;
        for(const roll of [.01,.5,.99]){
          const product=resolveAlchemyBatch(batch,()=>roll);
          const delta=creditAlchemyResult({...s,herbs:started.herbs,pills:{}},product);
          expect(delta.pills[product.pillId]).toBeGreaterThan(0);seen.add(product.pillId);
        }
      }
    }
    expect([...seen].sort()).toEqual(listItemCatalog('pill').map(r=>r.id).sort());
  });

  it('quotes all 80 SKUs against actual purchase, correct entity, budget, no second buy, and no named item for an option box',()=>{
    let bought=0;
    for(const offer of listItemCatalog('offer')){
      const s=putShelf(rich(),offer.id); const m=readItemUse(s,offer,c)!.legalAcquisition[0];
      const delivery=getMarketItemIdentity(offer.id)!;
      const patch=buyBazaarSlot(s,0,NOW,()=>.41);
      expect(patch!==null,offer.id).toBe(!!m);if(!patch||!m)continue;
      bought++;const after={...s,...patch};const detail=m.detail as {product:string;price:number;receipt:ItemRef};
      expect(detail.product).toBe(offer.id);expect(s.spiritStones-after.spiritStones).toBe(detail.price);
      expect(buyBazaarSlot(after,0,NOW,()=>.41)).toBeNull();
      if(delivery.queuesChoice){expect(after.pendingCuratedPick).not.toBeNull();expect(after.discoveredCodex).toEqual(s.discoveredCodex);expect(detail.receipt).toEqual(item('resource','pendingCuratedPicks'));}
      else {
        const receipt=delivery.receipt!;expect(detail.receipt).toEqual(item(receipt.kind,receipt.id));
        const was=readItemUse(s,receipt,c)!.quantity,got=readItemUse(after,receipt,c)!.quantity;
        expect((got??0)>(was??0),offer.id).toBe(true);
      }
    }
    expect(bought).toBe(80);
  });
  it('a repeat sold blank improves that one original rather than awarding a second copy or rerolling known affixes',()=>{
    const offer=listItemCatalog('offer').find(x=>BAZAAR_PRODUCT_MAP[x.id].category==='relic-blank')!;
    const id=BAZAAR_PRODUCT_MAP[offer.id].targetId;const s=putShelf({...rich(),ownedRelics:[id],relicStars:{[id]:5}},offer.id);
    const m=readItemUse(s,offer,c)!.legalAcquisition[0];
    const effect=(m.detail as {grant:{shardsGained:number;essenceGained:number;trueHoldingGained:boolean}}).grant;
    expect(m.consequence).toBe('duplicate-training-or-overflow-not-new-holding');expect(effect.trueHoldingGained).toBe(false);
    const p=buyBazaarSlot(s,0,NOW,()=>.55)!;
    expect(p.ownedRelics?.filter(x=>x===id)).toEqual([id]);expect(p.gacha!.heavenShards-s.gacha.heavenShards).toBe(effect.shardsGained);
    expect(p.relicEssence!-s.relicEssence).toBe(effect.essenceGained);
  });
  it('a scroll at threshold really learns the technique, rather than granting a third stored page',()=>{
    const sku=listItemCatalog('offer').find(x=>BAZAAR_PRODUCT_MAP[x.id].category==='scroll')!;
    let s=putShelf(rich(),sku.id);const id=BAZAAR_PRODUCT_MAP[sku.id].targetId;
    s={...s,bazaar:{...s.bazaar,scrolls:{[id]:TECHNIQUE_SCROLLS_REQUIRED-1}}};
    const m=readItemUse(s,sku,c)!.legalAcquisition[0];
    expect(m.consequence).toBe('grant-technique-and-retain-remainder');
    const patch=buyBazaarSlot(s,0,NOW,()=>.4)!;
    expect(patch.bazaar?.scrolls[id]).toBe(0);expect(patch.unlockedTechniques).toContain(id);
  });
});
