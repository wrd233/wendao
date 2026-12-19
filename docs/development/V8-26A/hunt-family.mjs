// Resource audit: take the player's real 30-minute bag. No arbitrary cash, free token or extra starting relic.
import assert from 'node:assert/strict';
import {hosted} from './hunt-probe.mjs';
export function familyLedger(m,checkpoint){
 const h=hosted(m),{get,reset,v21,tick}=h,rows=[],plan={form:'sword',stance:'A',auto:true};
 assert(Number.isSafeInteger(checkpoint.rng),'family.explicit-rng');Math.random=m.seededRandom(checkpoint.rng);
 const cp=m.parseSave(checkpoint.bytes,JSON.parse(checkpoint.bytes).lastSavedAt);
 Math.random=m.seededRandom(checkpoint.rng);
 assert(cp&&cp.immortalSeekTokens===1,'family.checkpoint.earned-ticket');
 const snap=()=>({...m.readMaterialStock24(get()),qi:get().qi,realm:get().realmIndex});
 const book=()=>m.readLifetime(get());
 const watch=(id,fn)=>{const before=snap(),start=h.now,proof=fn(),after=snap(),reload=v21();
   const changes=Object.fromEntries(Object.keys({...before,...after}).filter(k=>before[k]!==after[k]).map(k=>[k,[before[k]??0,after[k]??0]]));
   const r={id,start,end:h.now,proof,changes,readback:reload.sha};rows.push(r);return r;};
 const buyQuote=spec=>m.previewOriginalAction23({type:'growth',action:spec});
 const pay=q=>{assert(q.ok,'family.original.quote.'+q.reason);const r=m.commitOriginalAction23(q.ticket,{deliberate:true});assert(r.ok,'family.original.commit');return r;};
 const lookupReal=m.REALMS[3].unlocksSystems;
 reset(cp);const bag=get().immortalSeekTokens;watch('sealed-token',()=>({result:get().drawTreasurePool(1,'token'),stock:get().immortalSeekTokens}));
 assert.equal(get().immortalSeekTokens,bag);
 // Grant access only, not stock, coins, input odds, pre-known output or coupons. Same unopened seeded bag and shelves.
 reset({...cp,realmIndex:3,unlockedSystems:lookupReal});
 const first=watch('use-earned-token',()=>({result:get().drawTreasurePool(1,'token')}));assert.equal(first.proof.result.length,1);
 const later=watch('no-token-retry',()=>({result:get().drawTreasurePool(1,'token')}));assert.equal(later.proof.result.length,0);
 const slot=get().bazaar.slots[0];assert(!slot.sold&&get().spiritStones>=slot.price);
 watch('visible-shelf',()=>({id:slot.productId,quote:slot.price,ok:get().buyBazaarSlot(0)}));assert(get().bazaar.slots[0].sold);
 watch('same-sold-shelf',()=>({ok:get().buyBazaarSlot(0)}));
 const baselineOriginal=book().items.find(x=>x.species==='relic_wooden_sword'&&x.phase==='body');
 assert(baselineOriginal);const craft=watch('plain-spare',()=>pay(buyQuote({kind:'smith',method:'plain',species:'relic_wooden_sword',keep:'all'})).receipt);
 const spare=craft.proof.target;assert(spare&&spare!==baselineOriginal.id);
 const reclaim=buyQuote({kind:'reclaim',objectId:spare});const rec=watch('one-named-reclaim',()=>pay(reclaim).receipt);assert.equal(rec.proof.essenceReturned,2);
 watch('repeat-reclaim',()=>{const r=m.commitOriginalAction23(reclaim.ticket,{deliberate:true});return {ok:r.ok,duplicate:!!r.duplicate};});
 watch('other-bamboo-protected',()=>{const q=buyQuote({kind:'reclaim',objectId:baselineOriginal.id});return {ok:q.ok,reason:q.reason};});
 assert(book().items.some(x=>x.id===baselineOriginal.id));
 const rolls=cp.bazaar.slots;const sources=[];for(const species of ['relic_wooden_sword','relic_silk_sword','relic_iron_cleaver','relic_water_mirror','relic_venom_gourd','relic_earth_seal']){
   const q=m.readForgeSources26(get(),species);assert(q&&q.species===species);
   sources.push({species,material:q.material,ordinary:q.equipment.ordinary,ownedPattern:get().historicalRelics.includes(species)||get().ownedRelics.includes(species),frontiers:q.routes.frontier,patrol:q.hunts,sweep:q.routes.sweep,arena:q.equipment.arena,market:q.equipment.market,farm:q.equipment.farm});
 }
 const old=m.createInitialState(1790000000000,m.seededRandom(17));reset({...old,...m.queueCuratedPick(old,'sword',m.seededRandom(42))});
 const savedOld=v21().s;reset(savedOld);const chosen=get().pendingCuratedPick.optionIds[0];
 const head=watch('old-right-at-reload',()=>({id:chosen,ok:get().resolveCuratedPick(chosen)}));assert(head.proof.ok);
 watch('old-right-replay',()=>({id:chosen,ok:get().resolveCuratedPick(chosen)}));assert(!get().pendingCuratedPick);
 const specials=[];for(const floor of [23,37,45]){
   const fixture=h.fixture(floor-1,42);reset({...fixture,towerRewardWave:floor-1});
   const fights=[];
   for(let n=0;n<2;n++){
     const baseline=get(),before=m.inspectEncounter25(baseline,{kind:'tower',floor}),x=get().beginInk(plan,floor);assert(x&&get().launchInk(x));
     const battleStart=get(),r=m.runInkDuel(x);assert(r.won&&get().settleInk(x,r),'family.special.take.'+floor);
     const after=get(),p=m.readTowerSettlement(battleStart,after,{floor,won:r.won});assert(p,'family.native-receipt.'+floor+'.'+n);
     const reused=get().settleInk(x,r);assert(!reused);get().leaveInk(x);
     fights.push({n,kind:before.source,special:before.special,frontier:before.firstFrontier,surpriseOffered:before.surprisePossible,rolePayout:before.individualRoleGrant,
        won:r.won,ticks:r.ticks,paid:p.receipt.amounts.filter(d=>d.delta!==0),objects:p.receipt.newRelicIds,stampBefore:baseline.clearedSpecialFloors.includes(floor),
        stampAfter:after.clearedSpecialFloors.includes(floor),reused});
   }specials.push({floor,fights});
 }
 // A real first-life rite from a fresh opening. Advance until the REAL conditions permit it; never write ready flags.
 reset(m.createInitialState(1790000000000,m.seededRandom(17)));const setup=get().beginInk(plan,1);assert(setup&&get().launchInk(setup));
 const won=m.runInkDuel(setup);assert(won.won&&get().settleInk(setup,won));get().leaveInk(setup);
 let elapsed=0;for(;elapsed<120&&!m.meetsPathRequirements(get());elapsed++){get().manualMeditate();tick(1);}
 assert(m.meetsPathRequirements(get()),'family.real-rite');watch('legitimate-breakthrough',()=>{const r=get().attemptBreakthrough();return {action:r??'instant',elapsed,from:0,to:get().realmIndex,requires:m.REALMS[0].breakthroughReq};});
 assert.equal(get().realmIndex,1);
 return {rng:checkpoint.rng,source:'seed17 true 30min V21 inventory; controlled realm 3 access ONLY for shop/ticket. First breakthrough a fresh native play.',specials,marketInput:rolls.map(s=>[s.productId,s.price]),rows,sources};
}
export function checkFamily(v){
 const m=Object.fromEntries(v.rows.map(r=>[r.id,r]));assert.deepEqual(Object.keys(m),['sealed-token','use-earned-token','no-token-retry','visible-shelf','same-sold-shelf','plain-spare','one-named-reclaim','repeat-reclaim','other-bamboo-protected','old-right-at-reload','old-right-replay','legitimate-breakthrough'],'hunt26.family.ids');
 const d=(id,key)=>{const pair=m[id].changes[key];return pair?pair[1]-pair[0]:0;};
 assert.equal(m['sealed-token'].proof.result.length,0);assert.equal(d('use-earned-token','wallet:immortalSeekTokens'),-1,'hunt26.family.ticket');
 assert.equal(m['use-earned-token'].proof.result.length,1);assert(m['visible-shelf'].proof.ok&&d('visible-shelf','wallet:spiritStones')===-m['visible-shelf'].proof.quote,'hunt26.family.shop');
 assert.equal(m['one-named-reclaim'].proof.essenceReturned,2);assert.equal(d('one-named-reclaim','wallet:relicEssence'),2,'hunt26.family.reclaim');
 for(const id of ['sealed-token','no-token-retry','same-sold-shelf','repeat-reclaim','other-bamboo-protected'])assert.deepEqual(m[id].changes,{},'hunt26.family.no-double.'+id);
 assert(m['old-right-at-reload'].proof.ok&&!m['old-right-replay'].proof.ok&&d('old-right-at-reload','right:pendingCuratedPicks')===-1,'hunt26.family.old-right');
 assert.deepEqual(m['old-right-replay'].changes,{},'hunt26.family.old-right-once');
 assert.deepEqual(v.specials.map(x=>[x.floor,x.fights[0].special]),[[23,'treasure'],[37,'altar'],[45,'twin_kings']],'hunt26.family.special');
 for(const {fights:[a,b]} of v.specials){
   assert(a.frontier&&!b.frontier&&!a.rolePayout&&!b.rolePayout&&a.won&&b.won&&!a.reused&&!b.reused,'hunt26.family.special-replay');
   assert.equal(b.objects.length,0,'hunt26.family.special-no-second-original');
 }
 assert.equal(d('legitimate-breakthrough','realm'),1);assert(d('legitimate-breakthrough','qi')<0,'hunt26.family.breakthrough');
 assert.deepEqual(v.sources.map(q=>q.material),['green_spirit_grass','corrosive_vine','crimson_ginseng','jade_dew_orchid','corrosive_vine','scorpion_grass']);return v;
}
