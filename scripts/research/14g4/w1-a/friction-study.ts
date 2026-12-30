import assert from 'node:assert/strict'
import { APERTURE_CRAFT_COST,APERTURE_PITY_SELECT,APERTURE_WISH_LIMIT,MAX_APERTURE_COUNT,MAX_ENGRAVE_LEVEL,MAX_NATAL_GU_LEVEL,ENGRAVE_RESPEC_STONES,MERCHANT_GUEST_COST,OVERFLOW_COPY_SHARDS,SHARD_EXCHANGE_COST,STAR_CALL_POOLS,engraveStepCost,natalGuStepCost,type GuardianId } from '../../../../src/data/starGuardians'
import { DAO_PRACTICE_XP_EVENTS } from '../../../../src/engine/daoMasteryEngine'
import { applyGuardianPreset,buildStarBattleSquad,canClaimStarterGuardian,claimFirstStarCallGiftPatch,claimStarterStarGift,craftGuardianAperture,offlineGuardianYield,effectiveGuardianProgression,engraveGuardian,exchangeGuardianWithShards,grantGuardianCopy,hireMerchantGuest,performStarCall,promoteGuardianRank,readStarGuardians,resetGuardianEngrave,saveGuardianPreset,setActiveGuardians,setApertureWishlist,setFactionPoolConfig,setVenerableTarget,starPoolUnlocked,toggleStarReflection,upgradeGuardianGu } from '../../../../src/engine/starGuardians/engine'
import { EPIC_PITY,MYTHIC_PITY,HEAVEN_EXCHANGE_COST,MAX_ITEM_STARS,TREASURE_POOL } from '../../../../src/data/gacha'
import { treasurePityLimits,drawTreasurePool,grantTreasure,exchangeHeavenShards } from '../../../../src/engine/gachaEngine'
import { costs,fixture,TARGET,PARTNER,accountRng,accountSeed,profileBudgets,STREAM } from './lib'
import type { GameState } from '../../../../src/types/game'
import { calculateOfflineProgress,offlineEfficiencyCap } from '../../../../src/engine/offlineEngine'
import { cofferEvolutionPatch } from '../../../../src/engine/cofferEvolutionEngine'
const checks:string[]=[]
const walletControls:Array<{elapsedHours:number,effectiveHours:number,coffer:number,guardian:number,actual:number}>=[]
function check(title:string,fn:()=>void){fn();checks.push(title)}
function apply(s:GameState,p:Partial<GameState>|null){assert(p);return Object.assign(s,p)}
function trained(id:GuardianId,desired:number,base=fixture()){
 const s={...base}, c=costs(id,desired);let sg=readStarGuardians(s)
 for(let i=0;i<c.bodies;i++)sg=grantGuardianCopy(sg,id).sg
 const faction=id===TARGET?'shadow':id===PARTNER?'domains':undefined
 s.starGuardians={...sg,materials:{...sg.materials,traces:{...sg.materials.traces,...(faction?{[faction]:c.traces}:{})}}}
 for(let rank=sg.owned[id]!.rank;rank<desired;rank++)apply(s,promoteGuardianRank(s,id))
 assert.equal(s.starGuardians!.owned[id]!.rank,desired);return s
}
const mats={guMortal:0,guImmortal:0,guVenerable:0,sandCyan:0,sandViolet:0}
for(let i=0;i<MAX_NATAL_GU_LEVEL;i++){const c=natalGuStepCost(i)!;mats[c.tier==='mortal'?'guMortal':c.tier==='immortal'?'guImmortal':'guVenerable']+=c.amount}
for(let i=0;i<MAX_ENGRAVE_LEVEL;i++){const c=engraveStepCost(i)!;mats[c.tier==='cyan'?'sandCyan':'sandViolet']+=c.amount}
const base=trained(TARGET,11);base.realmIndex=8;base.spiritStones=ENGRAVE_RESPEC_STONES*4
const built={...base},sg=readStarGuardians(base)
built.starGuardians={...sg,materials:{...sg.materials,...mats,apertureMat:MAX_APERTURE_COUNT*APERTURE_CRAFT_COST}}
check('首礼不可叠发；无所有权、缺升阶前置或余额不足拒绝',()=>{
 const z=fixture();assert.equal(upgradeGuardianGu(z,TARGET),null);assert.equal(craftGuardianAperture(z,TARGET),null)
 const three=trained(TARGET,3);assert.equal(upgradeGuardianGu(three,TARGET),null);assert.equal(promoteGuardianRank(three,TARGET),null)
 assert.equal(engraveGuardian(trained(TARGET,6),TARGET),null);assert.equal(starPoolUnlocked(z,'venerable'),false)
 assert.equal(canClaimStarterGuardian(z),false);assert.equal(claimFirstStarCallGiftPatch(z),null);assert.equal(claimStarterStarGift(z),null)
 for(const h of [8,72]){
   const q=fixture();q.realmIndex=3;q.bestTowerWave=164;q.imprintedSweepWave=0
   q.idleClock={...q.idleClock!,seed:accountSeed(0,STREAM.income)}
   const effective=Math.min(offlineEfficiencyCap(q),h*3600)
   const coffer=cofferEvolutionPatch(q,effective).immortalSeekTokens!-q.immortalSeekTokens
   const guardian=offlineGuardianYield(q,effective).tokens
   const actual=calculateOfflineProgress(q,h*3600,accountRng(0,STREAM.income),true).summary.immortalSeekTokensGained
   assert.equal(actual,coffer+guardian)
   walletControls.push({elapsedHours:h,effectiveHours:effective/3600,coffer,guardian,actual})
 }
})
check('蛊30/窍9/铭60逐阶预算确实扣尽，满阶不再扣',()=>{
 apply(built,upgradeGuardianGu(built,TARGET,MAX_NATAL_GU_LEVEL))
 for(let k=0;k<MAX_APERTURE_COUNT;k++)apply(built,craftGuardianAperture(built,TARGET))
 apply(built,engraveGuardian(built,TARGET,MAX_ENGRAVE_LEVEL));const m=built.starGuardians!.materials,x=built.starGuardians!.owned[TARGET]!
 assert.deepEqual([x.natalGuLevel,x.apertureCount,x.engraveLevel],[30,9,60])
 for(const k of Object.keys(mats) as (keyof typeof mats)[])assert.equal(m[k],0)
 assert.equal(m.apertureMat,0);assert.equal(m.apertureSelectScrolls,0);assert.equal(engraveGuardian(built,TARGET),null)
 assert.equal(craftGuardianAperture(built,TARGET),null);assert.equal(upgradeGuardianGu(built,TARGET),null)
})
const xp=(s:GameState)=>s.daoMastery!.exp.talent_sovereign!, before=built.starGuardians!.owned[TARGET]!
const reset=apply({...built},resetGuardianEngrave(built,TARGET)),again=apply({...reset},engraveGuardian(reset,TARGET,MAX_ENGRAVE_LEVEL))
check('500石只退青紫砂，再刻同人会重复获得修习',()=>{
 assert.equal(built.spiritStones-reset.spiritStones,ENGRAVE_RESPEC_STONES)
 assert.equal(reset.starGuardians!.materials.sandCyan,mats.sandCyan);assert.equal(reset.starGuardians!.materials.sandViolet,mats.sandViolet)
 assert.equal(reset.starGuardians!.owned[TARGET]!.natalGuLevel,before.natalGuLevel);assert.equal(reset.starGuardians!.owned[TARGET]!.apertureCount,before.apertureCount)
 assert.deepEqual(again.starGuardians!.owned[TARGET],before);assert.deepEqual(again.starGuardians!.materials,built.starGuardians!.materials)
 assert.equal(xp(again)-xp(built),MAX_ENGRAVE_LEVEL*DAO_PRACTICE_XP_EVENTS.talent_sovereign.engrave)
 assert.equal(resetGuardianEngrave(reset,TARGET),null);assert.equal(resetGuardianEngrave({...built,spiritStones:ENGRAVE_RESPEC_STONES-1},TARGET),null)
})
const switched=trained(PARTNER,0,built);apply(switched,setActiveGuardians(switched,[TARGET]));apply(switched,saveGuardianPreset(switched,0,'旧队'));apply(switched,setActiveGuardians(switched,[PARTNER]))
const naked=buildStarBattleSquad(switched,{hp:1000,attack:100}).members.find(x=>x.id===PARTNER)!
const old=buildStarBattleSquad(apply({...switched},applyGuardianPreset(switched,0)),{hp:1000,attack:100}).members[0]
const sealed=effectiveGuardianProgression({...built,realmIndex:3,daoMastery:undefined,daoTiers:{}},before)
check('切阵、预设零消费；上阵替补不借阶；境界封印不抹所有权',()=>{
 assert.equal(switched.spiritStones,built.spiritStones);assert.equal(switched.starGuardians!.owned[TARGET]!.rank,11)
 assert.equal(naked.effectiveRank,0);assert.equal(naked.guLevel,0);assert.equal(naked.engraveLevel,0);assert.equal(old.id,TARGET)
 assert(sealed.sealed);assert.equal(sealed.guLevel,0);assert.equal(before.rank,11)
 const pair=trained(PARTNER,0,trained(TARGET,0));pair.realmIndex=3;pair.bestTowerWave=164
 apply(pair,setActiveGuardians(pair,[TARGET,PARTNER]))
 assert.deepEqual(buildStarBattleSquad(pair,{hp:1000,attack:100}).members.map(x=>x.id),[TARGET,PARTNER])
})
const eligible={...built,daoTiers:{...built.daoTiers,talent_sovereign:4,market_tycoon:1} as GameState['daoTiers'],spiritStones:MERCHANT_GUEST_COST*2}
const guest=apply({...eligible},toggleStarReflection(eligible,'merchant'));apply(guest,hireMerchantGuest(guest,PARTNER))
const proj=buildStarBattleSquad(guest,{hp:1000,attack:100}).members.find(x=>x.id===PARTNER)!
check('客卿只临时投影、非毕业；同人再雇可再扣款；未开映星不能雇',()=>{
 assert.equal(hireMerchantGuest(eligible,PARTNER),null);assert.equal(guest.spiritStones,MERCHANT_GUEST_COST);assert(!guest.starGuardians!.owned[PARTNER])
 assert.deepEqual([proj.isGuest,proj.effectiveRank,proj.guLevel,proj.apertureCount,proj.engraveLevel],[true,4,20,0,0])
 assert.equal(hireMerchantGuest(guest,PARTNER)?.spiritStones,0)
})
check('第30次制窍赠一卷，卷开不计数，未上心愿单同样能定向',()=>{
 const z=trained(TARGET,6),g=z.starGuardians!
 z.starGuardians={...g,pity:{...g.pity,apertureCraftCount:APERTURE_PITY_SELECT-1},materials:{...g.materials,apertureMat:APERTURE_CRAFT_COST}}
 apply(z,setApertureWishlist(z,[PARTNER,'long_gong','chen_yi','bai_ningbing']));assert.equal(z.starGuardians!.apertureWishlist.length,APERTURE_WISH_LIMIT)
 apply(z,craftGuardianAperture(z,TARGET));assert.equal(z.starGuardians!.materials.apertureSelectScrolls,1)
 apply(z,craftGuardianAperture(z,TARGET,true));assert.equal(z.starGuardians!.pity.apertureCraftCount,APERTURE_PITY_SELECT);assert.equal(z.starGuardians!.owned[TARGET]!.apertureCount,2)
})
check('未升但已攒够全阶本体即溢出30；花60/90兑换已满同人净损',()=>{
 for(const [id,rarity] of [[TARGET,'elite'],['xing_su','venerable']] as const){
  const s=fixture();let g=readStarGuardians(s);for(let k=0;k<costs(id,11).bodies;k++)g=grantGuardianCopy(g,id).sg
  assert(g.owned[id]!.rank<11);assert.equal(grantGuardianCopy(g,id).convertedShards,OVERFLOW_COPY_SHARDS)
  s.starGuardians={...g,materials:{...g.materials,starShards:SHARD_EXCHANGE_COST[rarity]}}
  const result=exchangeGuardianWithShards(s,id);assert(result);assert.equal(result.nextState.starGuardians!.materials.starShards,OVERFLOW_COPY_SHARDS)
 }
})
check('强制坏随机验证首十与30/30/40硬保底、换目标清歪计数；十单抽不领十连星潮礼',()=>{
 const z=fixture(),singles={...z}, r=accountRng(5,STREAM.standard)
 const m=performStarCall(z,'standard',10,accountRng(5,STREAM.standard))!;const ids=[]
 for(let k=0;k<10;k++){const q=performStarCall(singles,'standard',1,r)!;apply(singles,q.nextState);ids.push(q.outcomes[0])}
 assert.deepEqual(m.outcomes,ids);assert.equal(singles.starGuardians!.materials.guMortal+5,m.nextState.starGuardians!.materials.guMortal)
 // Every funded 7/14/30-day wallet is spent on whole tens plus actual singles, no credit.
 // Compare all card/trace/pity outcomes against the virtual prefix; only full tens may earn the tide gift.
 for(let i=0;i<24;i++){
   const budget=profileBudgets(i),keys=Object.values(budget).sort((a,b)=>a-b),q=fixture(),v=fixture()
   q.realmIndex=v.realmIndex=3;q.bestTowerWave=v.bestTowerWave=164
   v.immortalSeekTokens=10*Math.ceil(keys.at(-1)!/10)
   const r1=accountRng(i,STREAM.standard),r2=accountRng(i,STREAM.standard)
   const ref=[]
   while(v.immortalSeekTokens){const row=performStarCall(v,'standard',10,r2)!;apply(v,row.nextState);ref.push(...row.outcomes)}
   let paid=0
   for(const end of keys){
     q.immortalSeekTokens=end-paid
     while(q.immortalSeekTokens>0){const count=q.immortalSeekTokens>=10?10:1
       const row=performStarCall(q,'standard',count,r1)!;assert.deepEqual(row.outcomes,ref.slice(paid,paid+count));apply(q,row.nextState);paid+=count
     }
     assert.equal(paid,end)
   }
 }
 z.realmIndex=5;z.immortalSeekTokens=200;const g=readStarGuardians(z);z.starGuardians={...g,materials:{...g.materials,factionTickets:100,starJade:100}}
 apply(z,setFactionPoolConfig(z,'shadow',TARGET));apply(z,setVenerableTarget(z,'xing_su'))
 const pulls=(p:'standard'|'faction'|'venerable',n:number)=>Array.from({length:n},()=>{const q=performStarCall(z,p,1,()=>.999999)!;apply(z,q.nextState);return q.outcomes[0]})
 const first=pulls('standard',10);assert(first.slice(0,9).every(o=>o.kind!=='guardian'));assert.equal(first[9].kind,'guardian')
 assert.equal(pulls('standard',STAR_CALL_POOLS.standard.pity).filter(o=>o.kind==='guardian').length,1)
 assert.notEqual(pulls('faction',STAR_CALL_POOLS.faction.pity).at(-1)!.guardianId,TARGET);assert.equal(setFactionPoolConfig(z,'shadow','bai_ningbing').starGuardians!.pity.factionMiss,0)
 assert.equal(pulls('faction',STAR_CALL_POOLS.faction.pity).at(-1)!.guardianId,TARGET);assert.equal(pulls('venerable',STAR_CALL_POOLS.venerable.pity).at(-1)!.guardianId,'xing_su')
})
check('珍宝：普通与天赋保底不同，未开市/不足价不能扣费',()=>{
 const z=fixture();assert.equal(drawTreasurePool(z,1,'token',()=>.25),null);assert.deepEqual(treasurePityLimits(z),{epic:EPIC_PITY,mythic:MYTHIC_PITY})
 z.unlockedTalents=[...z.unlockedTalents,'fortune_pity'];assert.deepEqual(treasurePityLimits(z),{epic:8,mythic:40})
 z.unlockedSystems=[...z.unlockedSystems,'market'];z.spiritStones=0;assert.equal(drawTreasurePool(z,1,'stones',()=>.25),null)
 const partial={...z,immortalSeekTokens:9}
 assert.equal(drawTreasurePool(partial,10,'token',()=>.25),null);assert.equal(partial.immortalSeekTokens,9)
 const target=TREASURE_POOL.find(x=>x.itemId==='tech_sword_rain_intent')!
 const upper=TREASURE_POOL.find(x=>x.upperRealm&&x.rarity==='mythic')!
 z.gacha={...z.gacha,heavenShards:HEAVEN_EXCHANGE_COST}
 assert.equal(exchangeHeavenShards(z,upper.kind,upper.itemId),null)
 assert.equal(exchangeHeavenShards({...z,gacha:{...z.gacha,heavenShards:HEAVEN_EXCHANGE_COST-1}},target.kind,target.itemId),null)
 assert.equal(exchangeHeavenShards(z,target.kind,target.itemId)?.result.isNew,true)
 for(let i=0;i<MAX_ITEM_STARS;i++){apply(z,grantTreasure(z,target).nextState as Partial<GameState>)}
 assert.equal(exchangeHeavenShards(z,target.kind,target.itemId),null);assert.equal(z.gacha.heavenShards,HEAVEN_EXCHANGE_COST)
})
console.log(JSON.stringify({schema:'14g4/w1-a/friction/2',checks,walletControls,fullElite:costs(TARGET,11),fullVenerable:costs('xing_su',11),
 fullExtraMaterials:{...mats,apertureMat:MAX_APERTURE_COUNT*APERTURE_CRAFT_COST},
 reEngrave:{stones:ENGRAVE_RESPEC_STONES,netMaterials:0,rawStarDaoXp:xp(again)-xp(built)},
 switch:{squadCost:0,guRefunded:0,aperturesRefunded:0,r3NoStarMastery:sealed,guestStones:MERCHANT_GUEST_COST,guest:[proj.trueRank,proj.guLevel,proj.apertureCount,proj.engraveLevel]},
 fullExchangeNet:{elite:OVERFLOW_COPY_SHARDS-SHARD_EXCHANGE_COST.elite,venerable:OVERFLOW_COPY_SHARDS-SHARD_EXCHANGE_COST.venerable}},null,2))
