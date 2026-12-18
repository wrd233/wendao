import assert from 'node:assert/strict'
import {reopen,e,T,s,mount,save,clone,inventory,book,get,tx,grow,life,tower,strikes,duel,now,write,sha,wood,old,stats,fights} from './runtime.mjs'
const names=['enhance','star','refine','quality']
const must=r=>{assert(r.ok,JSON.stringify(r));return r}
export async function receipts(out){
 now(T);Math.random=e.seededRandom(240410)
 const supply={...e.createInitialState(T,e.seededRandom(17)),realmIndex:7,unlockedSystems:[...e.REALMS[7].unlocksSystems],daoTiers:{gear_soul:4},spirit:50000,spiritStones:1000000,relicEssence:5000,reforgeStones:20,heartDemon:200,
  herbs:{green_spirit_grass:50,jade_dew_orchid:10,corrosive_vine:20},sectLegacySupplies:{stones:0,grass:0,pages:0,fragments:3}}
 mount(supply);const wit=tower(1);assert(wit.won);const inp=save();const list=[]
 const inspect=()=>({stats:stats(),active:get(),attack:e.makeHordeSetup(s(),{form:'sword',stance:'A',auto:true},1).player.attack,
  price:e.traditionalEconomy24(s(),old)?.prices})
 const doStep=(k,call)=>{const before=inspect(),a=must(call()),after=inspect();list.push({k,settlement:a,before,after});return a}
 for(const k of names){const n={enhance:5,star:4,refine:10,quality:3}[k];for(let i=0;i<n;i++){doStep(k,()=>grow(k))};assert(!grow(k).ok)}
 doStep('bind',()=>life('bind'))
 const cast=doStep('plain-smith',()=>tx({type:'growth',action:{kind:'smith',species:wood,method:'plain',keep:'all'}})),extra=cast.receipt.target
 // One ordinary material donor, one voluntary named sacrificial object, and real unspecific duplicate-credit allocation.
 const donor=must(tx({type:'growth',action:{kind:'smith',species:wood,method:'plain',keep:'all'}})).receipt.target
 const sacrifice=doStep('star-with-named-donor',()=>grow('star',extra,{donor}))
 assert.equal(sacrifice.receipt.forfeited.id,donor);assert.equal(grow('star',extra,{donor}).reason,'protected-donor')
 const grant=e.grantTreasure(s(),{kind:'relic',itemId:wood,rarity:'rare'});e.useGameStore.setState(grant.nextState)
 const picked=book().legacyStars?.[wood]??0,rc=book().legacyRefine?.[wood]??0
 if(picked>0){doStep('allocate-star',()=>grow('allocate-star',extra))}
 if(rc>0){doStep('allocate-refine',()=>grow('allocate-refine',old))}
 // Isolated named-credit fixture exercises both values even if the particular legacy drop is already maxed.
 const prior=clone(s());const corrected={...prior,relicLifetime:{...book(prior),legacyStars:{[wood]:1},legacyRefine:{[wood]:1}}}
 mount(corrected)
 doStep('allocate-star-held-credit',()=>grow('allocate-star',extra))
 assert(!grow('allocate-star',extra).ok)
 // Fully invested old sword has no refine headroom; invest the OTHER original exclusively.
 while(get(extra).stars<5)must(grow('star',extra));doStep('allocate-refine-held-credit',()=>grow('allocate-refine',extra));assert(!grow('allocate-refine',extra).ok)
 // Independent second sword: a paid, undetermined wash does not use the first sword's mask or affixes.
 for(const boosted of [false,true]){
  const before=clone(s()),req={type:'growth',action:{kind:'wash',objectId:extra,boosted}}
  const peek=e.previewOriginalAction23(req);assert(peek.ok);assert(!JSON.stringify(peek.preview).includes('"pendingRelicRoll"'))
  assert(e.cancelOriginalAction23(peek.ticket));assert.equal(save(),save(before))
  doStep('wash-'+(boosted?'boosted':'plain'),()=>tx(req));const aff=s().pendingRelicRoll.affixes
  assert.equal(s().pendingRelicRoll.original23,extra);assert.equal(tx(req).reason,'unsettled-reforge')
  const paid=save();mount(reopen(paid,T));assert.deepEqual(s().pendingRelicRoll.affixes,aff)
  const x=s().spiritStones;assert(s().settleRelicReforge(boosted));assert.equal(x,s().spiritStones)
  assert(!s().settleRelicReforge(true));assert.equal(get().affixes,undefined)
  if(boosted)assert.deepEqual(get(extra).affixes,aff);else assert.equal(get(extra).affixes,undefined)
  list.at(-1).resolution={accept:boosted,drawn:aff,savedOn:get(extra).affixes??null,paidOn:extra,worn:book().slots.weapon,
    unchangedOnSibling:get().affixes??null,settlementFree:s().spiritStones===x}
  if(boosted){
   const before=clone(s());must(life('equip',extra));list.at(-1).resolution.whenActuallyWorn={stats:stats(),opening:e.makeHordeSetup(s(),{form:'sword',stance:'A',auto:true},1).player.attack}
   must(life('equip',old));assert.deepEqual(get().affixes,get(old,before).affixes)
  }
 }
 // Real captured wash on the contracted original; its independent lock can be previewed, applied, washed, settled and released.
 doStep('wash-contract',()=>grow('wash',old,{boosted:false}));assert(s().settleRelicReforge(true))
 doStep('attune-lone',()=>grow('attune',old,{spirit:'lone'}))
 assert.equal(grow('attune',old,{spirit:'lone'}).reason,'unchanged')
 const boundLone=get().swordSpirit;assert.equal(boundLone,'lone');must(life('equip',extra));assert(!get(extra).swordSpirit)
 assert.equal(grow('attune',extra,{spirit:'lone'}).reason,'spirit-occupied')
 must(grow('attune',old,{spirit:null}));must(grow('attune',extra,{spirit:'lone'}));must(life('equip',old))
 assert(!get().swordSpirit&&get(extra).swordSpirit===boundLone)
 // Named warmth: enable a real pool via the real game action. Simulated time is explicitly constructed and not passed off as income from a user.
 const pos=s().caveGrid.flat().find(c=>!c.buildingId);assert(s().placeCaveBuilding(pos.row,pos.col,'sword_pool'))
 const warms=[];for(let i=0;i<3;i++){
  const bef=s(),w=e.calculateOfflineProgress(clone(s()),8*3600,e.seededRandom(2406+i),true);e.useGameStore.setState(w.nextState)
  const beforeUpgrade=stats(),z=must(grow('consecrate'))
  warms.push({seconds:28800,which:old,before:get(old,bef).spirit,after:get().spirit,inactive:get(extra).spirit,receipt:z,beforeUpgrade,afterUpgrade:stats()})
  list.push({k:'consecrate',settlement:z,actual:get().forge})
 }
 const originalAffix=get().affixes[0];doStep('lock-affix',()=>grow('lock-affix',old,{index:0}))
 doStep('wash-locked',()=>grow('wash',old,{boosted:false}));assert(s().settleRelicReforge(true))
 assert.deepEqual(get().affixes[0],originalAffix);doStep('unlock-affix',()=>grow('lock-affix',old,{index:null}))
 for(const tier of ['silver','violet','karmic'])for(const payment of ['stones','karma']){
  // All six price entries have their own snapshot; do not count 6 ritual wins as a single budget.
  const one=clone({...s(),heartDemon:220,spiritStones:1000000,spirit:6000})
  mount(one);doStep('inscribe-'+tier+'-'+payment,()=>grow('inscribe',old,{tier,payment}))
  const moves=strikes('inscribe'),end=s();assert(moves.length===9&&end.refiningResult?.inscription)
  assert.equal(end.refiningResult.inscription.id,get().inscription.id)
  list.at(-1).resolution={moves,affix:get().inscription,stats:stats(),opening:e.makeHordeSetup(s(),{form:'sword',stance:'A',auto:true},1).player.attack,extraGuardSpirit:moves.reduce((sum,m)=>sum+m.spiritDebited,0)}
  s().dismissRefiningResult?.();mount(clone(s()))
 }
 // Upper-realm daily wash: genuinely pay the quota three times on an explicitly late constructed state.
 // Accepting the result is an independent free choice. The user cannot submit their own clock or result.
 const beforeImmortal=clone(s()),rank=e.IMMORTAL_RANKS.length
 mount({...beforeImmortal,realmIndex:11,immortalRank:rank,abyssBestWave:e.rankGateWave(rank),spirit:5000000,spiritStones:50000000,reforgeStones:4})
 const immortalQuote=e.immortalReforgeQuote(s(),T);assert(immortalQuote.left===3)
 for(let n=0;n<3;n++){doStep('wash-immortal',()=>grow('wash',extra,{boosted:'immortal'}));assert(s().settleRelicReforge(false))}
 assert.equal(grow('wash',extra,{boosted:'immortal'}).reason,'wash-unavailable');mount(beforeImmortal)
 // Price vector for every pattern / realm / rarity, both common material methods, sacrificial discount, credits and all etch school discounts.
 const priceTable={from:JSON.parse(inp),one:e.traditionalEconomy24(s(),old),catalogueByRealm:[],smith:[],ritual:[],immortal:{rank,wave:e.rankGateWave(rank),...immortalQuote,spirit:'same named wash debit as the normal quote',reforgeStones:1},voluntaryDonor:'ceil(baseEssence/2), plus normal stone cost + named eligible ordinary donor',credit:'one same-species unassigned native credit; zero stones and essence',
  attune:{cost:0,reaassign:'release unique spirit first'},contract:{bind:0,switch:0,release:0},warmth:{activation:'build or already own sword_pool; observe its actual production, no per-tick charge'},
  shape:{base:'branches units of green_spirit_grass, tether = one corrosive_vine; a new use of the same housing follows the formal quotation and may cost zero'},thunder:{take:{stones:2,essence:1},later:0,decline:0,undo:'when allowed, restore a taken scar cost'} }
 for(const realm of e.REALMS){
  const r={...s(),realmIndex:realm.index,lifeDoctrine:'free',relicLockedAffix:{}}
  priceTable.catalogueByRealm.push({realm:realm.index,washAll:e.RELICS.map(o=>({species:o.id,rarity:o.rarity,...e.reforgeCost(o.id,r)}))})
 }
 for(const sp of Object.keys(e.stocks))for(const method of ['plain','field','directed']){
  const p=e.smithPrice24(method)
  priceTable.smith.push({sp,method,stones:p.stones,herb:e.ore[sp],qty:p.units,pursuit:method==='directed'?12:null,rebate:method==='plain'?0:2})
 }
 for(const destiny of [null,'destiny_thunder_body'])for(const school of [null,'taixu'])for(const ward of [false,true])
  for(const t of e.REFINING_TIERS)priceTable.ritual.push({destiny,school,ward,tier:t.id,realm:t.realmIndex,...e.refiningCosts({...s(),activeDestinyId:destiny,activeSchoolId:school,unlockedTalents:ward?['thunder_ward']:[]},t)})
 priceTable.consecration=[];for(const doctrine of ['free','sword'])for(const fragments of Array.from({length:9},(_,i)=>i))for(let tier=0;tier<3;tier++)
  priceTable.consecration.push({doctrine,fragments,tier,...e.natalUpgradeCost({...s(),lifeDoctrine:doctrine,sectLegacySupplies:{...s().sectLegacySupplies,fragments},weaponForgeTier:{[wood]:tier}},wood)})
 priceTable.washModifiers=[];for(const realm of e.REALMS)for(const item of ['rare','epic','mythic'].map(r=>e.RELICS.find(o=>o.rarity===r).id))for(const doctrine of ['free','sword'])for(const locked of [false,true]){
  const v={...s(),realmIndex:realm.index,daoTiers:{gear_soul:4},lifeDoctrine:doctrine,natalWeaponId:item,weaponForgeTier:{[item]:1},relicAffixes:{[item]:get().affixes},relicLockedAffix:locked?{[item]:0}:{}}
  priceTable.washModifiers.push({realm:realm.index,item,rarity:e.RELIC_MAP[item].rarity,doctrine,locked,...e.reforgeCost(item,v)})
 }
 const negative={sameSpecies:grow('enhance',wood),bulkDissolve:e.dissolveIdleMinorRelics(s(),null),bySpeciesDissolve:e.dissolveIdleRelic(s(),wood),
  nextForge:grow('consecrate'),nonexistent:grow('refine','not-an-original')}
 assert(!negative.sameSpecies.ok&&!negative.bulkDissolve&&!negative.bySpeciesDissolve&&!negative.nextForge.ok&&!negative.nonexistent.ok)
 await write(out,'price-table.json',priceTable);await write(out,'A-actual-debits.json',{input:JSON.parse(inp),pressure:true,description:'Rows use Store preview/commit + second exact ticket read, checked against before/after. Native paid-credit / high gate fixtures are marked.',ledger:list,warmth:warms,negative})
 return {debitSamples:list.length,actions:[...new Set(list.map(x=>x.k))],negative,consecration:warms.map(w=>({exp:w.after,cost:w.receipt.receipt.cost})),finalGrade:get().quality,tableEntries:priceTable.catalogueByRealm.reduce((n,x)=>n+x.washAll.length,0)}
}
