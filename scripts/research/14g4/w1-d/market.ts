// Offline research only. Stdout is the reproducible artifact; no UI, network or save files.
import assert from 'node:assert/strict';
import { seededRandom } from '../../../../src/utils/random';
import { createGrandInitialState } from '../../../../src/engine/saveEngine';
import { REALMS } from '../../../../src/data/realms';
import { BAZAAR_PRODUCT_MAP, BLACK_MARKET_PRODUCTS, FOUNDATION_PACK, ODDITY_SLOT_INDEX as ODD, ODDITY_LIFETIME_MS as LIFE, BAZAAR_REFRESH_RESET_SEC, bazaarBasePrice } from '../../../../src/data/bazaar';
import { buyBazaarSlot, bazaarLockLimit, marketSlot, rerollBazaar, toggleLockBazaarSlot, isBazaarProductEligible } from '../../../../src/engine/bazaarEngine';
import { resolveGhost, ghostView, marketSession, PRESSURE_DEMON, type GhostAction } from '../../../../src/engine/ghostMarketEngine';
import { GHOST_LOTS, type GhostQuality } from '../../../../src/data/ghostMarket';
import { gatheringView, resolveGathering } from '../../../../src/engine/gatheringEngine';
import { SINK_CURVES } from '../../../../src/data/balance';
import { buySinkLevels, sinkLevelCost, leylineBonuses, starDustBonuses, swordVaultBonuses, type LevelSink } from '../../../../src/engine/sinkEngine';
import { grandIdleStonesPerMin, grandIdleEssencePerMin } from '../../../../src/data/grandTower';
import { advanceStarIdle } from '../../../../src/engine/talentEngine';
import { calculateOfflineProgress } from '../../../../src/engine/offlineEngine';
import { DAO_PRACTICE_XP_EVENTS } from '../../../../src/engine/daoMasteryEngine';
import type { GameState } from '../../../../src/types/game';

export const SEED = 14040041, T = 1800000000000;
export const round = (n: number) => +n.toFixed(6);
// Nearest rank incl. both tails; if a measured series is censored the caller must say so.
export function dist(ns: number[]) {
  assert(ns.length && ns.every(Number.isFinite));
  const a = ns.slice().sort((x,y) => x-y), n=a.length, mean = a.reduce((x,y)=>x+y,0)/n;
  const q = (p:number) => round(a[Math.ceil(n*p)-1]);
  const tail=Math.max(1, Math.ceil(n/100)), avg=(v:number[]) => round(v.reduce((x,y)=>x+y,0)/v.length);
  return {n,min:round(a[0]),p01:q(.01),p10:q(.1),p25:q(.25),p50:q(.5),p75:q(.75),p90:q(.9),p99:q(.99),max:round(a[n-1]),
    mean:round(mean),variance:round(a.reduce((t,x)=>t+(x-mean)**2,0)/n),lo1Avg:avg(a.slice(0,tail)),hi1Avg:avg(a.slice(-tail)) };
}
export function fixture(realm:number,stage:number):GameState {
  const s=createGrandInitialState(T);
  return {...s, realmIndex:realm, bestTowerWave:stage, towerPeakWave:stage, unlockedSystems:[...REALMS[realm].unlocksSystems],spiritStones:1e10};
}
function patch(s:GameState,p:Partial<GameState>|null){assert(p);return {...s,...p};}
function black(realm:number,stage:number,target:string,salt:number) {
  const n=10000, s=fixture(realm,stage), rng=seededRandom(SEED+salt);
  assert.equal(s.grandTowerScale,600);
  assert.equal(s.daoTiers.market_tycoon??0,0,'no clue pity in the targeted ordinary-shelf benchmark');
  const waits:number[]=[], rerollsPaid:number[]=[], prices:number[]=[];
  let retained=0, redrawTarget=0, redrawnSameTerms=0, expiryRejections=0, worst={n:0,path:0,cost:0};
  let example:GameState|undefined;
  for(let i=0;i<n;i++){
    let a=s, k=0;
    do {
      a=patch(a,rerollBazaar(a,'stones',rng,T)); k++;
      assert(k<1500,'uncensored estimate exceeded guard');
    } while(a.bazaar.oddity?.slot.productId!==target);
    const cost=s.spiritStones-a.spiritStones, slot=marketSlot(a.bazaar,ODD,T)!;
    waits.push(k);rerollsPaid.push(cost); prices.push(slot.price); if(k>worst.n)worst={n:k,path:i,cost};
    example??=a;
    const nextSeed=Math.floor(rng()*0x100000000);
    const locked=patch(a,toggleLockBazaarSlot(a,ODD,T));
    const b=patch(locked,rerollBazaar(locked,'stones',seededRandom(nextSeed),T+LIFE+1));
    const c=patch(a,rerollBazaar(a,'stones',seededRandom(nextSeed),T+LIFE+1));
    if(marketSlot(b.bazaar,ODD,T+LIFE+1)?.locked && b.bazaar.oddity?.slot.price===slot.price&&b.bazaar.oddity.slot.productId===target)retained++;
    if(c.bazaar.oddity?.slot.productId===target){redrawTarget++; if(c.bazaar.oddity.slot.price===slot.price)redrawnSameTerms++;}
    if(buyBazaarSlot(a,ODD,T+LIFE,seededRandom(i))===null)expiryRejections++;
  }
  assert.equal(retained,n);assert.equal(expiryRejections,n);assert(example);
  const l=patch(example,toggleLockBazaarSlot(example,ODD,T));
  const after=patch(l,calculateOfflineProgress(l,BAZAAR_REFRESH_RESET_SEC,seededRandom(SEED)).nextState);
  const at=T+BAZAAR_REFRESH_RESET_SEC*1000, lockedSlot=marketSlot(after.bazaar,ODD,at)!;
  assert(lockedSlot.locked&&lockedSlot.productId===target);
  const unlocked=patch(after,toggleLockBazaarSlot(after,ODD,at));
  assert.equal(unlocked.bazaar.oddity!.expiresAt,at+LIFE);
  const bought=patch(after,buyBazaarSlot(after,ODD,at,seededRandom(SEED)));assert.equal(buyBazaarSlot(bought,ODD,at),null);
  const owned=(x:GameState)=>target.startsWith('seed:')?x.bazaar.seeds[FOUNDATION_PACK.targetId]??0:x.reforgeStones;
  assert.equal(owned(bought)-owned(after),2);
  const rate=60*grandIdleStonesPerMin(stage);
  const total=waits.map((_,i)=>rerollsPaid[i]+prices[i]);
  return {realm,stage,target,baselineStonesPerHour:round(rate),totalCostIncludingTarget:dist(total),idleEquivalentHoursIncludingTarget:dist(total.map(t=>t/rate)),ordinaryPool:realm<4?[FOUNDATION_PACK.id]:BLACK_MARKET_PRODUCTS.filter(p=>isBazaarProductEligible(p,s)).map(p=>p.id),
    source:'fresh T0 market, no school, no wish, empty collection, first roll free, consecutive rolls without offline reset, no purchases until first target',
    lockSlots:bazaarLockLimit(s),waitRolls:dist(waits),refreshCostStones:dist(rerollsPaid),targetPriceStones:dist(prices),worstPath:worst,
    conditionalPostRefresh:{pairs:n,lockedSameTerms:retained,unlockedTargetAvailable:redrawTarget,unlockedSameTerms:redrawnSameTerms,expiredRejected:expiryRejections,pityTriggerRate:0},
    twoHourTest:{originalPrice:lockedSlot.price,received:owned(bought)-owned(after),paid:after.spiritStones-bought.spiritStones,repeatRejected:true,freeRerolls:after.bazaar.freeRerolls,unlockExtendsMinutes:LIFE/60000}};
}
function clueCounter() {
  const s={...fixture(5,180),daoTiers:{market_tycoon:1 as const}}, n=10000, counts:number[]=[], rng=seededRandom(SEED+12);
  let fourth=0;
  for(let i=0;i<n;i++){let a=s as GameState,j=0;while(!a.bazaar.oddity?.clueSource){
    a=patch(a,rerollBazaar(a,'stones',rng,T));assert(++j<=4);
  }counts.push(j);if(j===4)fourth++;
    if(i===0){const again=patch(a,rerollBazaar(a,'stones',rng,T+LIFE*3));
      assert.deepEqual(again.bazaar.oddity,a.bazaar.oddity);assert.equal(toggleLockBazaarSlot(a,ODD,T),null);assert.equal(buyBazaarSlot(a,ODD,T),null);}
  }
  const bookable={...fixture(5,180),daoTiers:{market_tycoon:2 as const}};
  const reserved=patch(bookable,rerollBazaar(bookable,'stones',seededRandom(SEED+13),T,'merchant_weights'));
  const product=marketSlot(reserved.bazaar,ODD,T)!; assert.equal(product.productId,'curio:merchant_weights');
  const won=patch(reserved,buyBazaarSlot(reserved,ODD,T)); assert(won.ownedCurios.includes('merchant_weights'));
  return {n,ordinaryTargetPity:false,curioReservation:{target:product.productId,refreshPaid:bookable.spiritStones-reserved.spiritStones,buyPaid:reserved.spiritStones-won.spiritStones,repeatRejected:buyBazaarSlot(won,ODD,T)===null},firstDaoClueRoll:dist(counts),pityShare:round(fourth/n),
    unverifiedClueSurvivesRefresh:true,unverifiedUnbuyableAndNotManuallyLockable:true};
}
function nightMarket(){
  const n=10000, interval=2*3600000, s=fixture(6,180), grades:Record<string,number>={};
  const blindCredits:number[]=[], knownCredits:number[]=[], auctionCosts:number[]=[], paid:number[]=[];
  let highWins=0, midWins=0, offeredTwiceRefusals=0, jade=0, duplicateFailed=false;
  let worst={delta:Infinity,session:0,item:'',paid:0,reference:0};
  for(let i=0;i<n;i++){
    // Deterministic adjacent sessions (not independent players). Blind strategy buys the first stall.
    const t=T+i*interval,session=marketSession(s,t), op=(a:GameState,action:GhostAction)=>patch(a,resolveGhost(a,action,t));
    const open=op(s,{kind:'open',session}),seen=op(open,{kind:'inspect',index:0,session});
    const v=ghostView(seen,t).lots[0], isJade=v.clues.some(c=>c.tone==='jade'), mask=GHOST_LOTS.find(l=>l.form===v.form)!;
    const bought=op(seen,{kind:'buy',index:0,session}),r=bought.bazaar.ghost!.deals[0].receipt!;
    if(i===0)duplicateFailed=resolveGhost(bought,{kind:'buy',index:0,session},t)===null;
    grades[r.quality]=(grades[r.quality]??0)+1;
    const product=BAZAAR_PRODUCT_MAP[mask.reading[r.quality as GhostQuality][4]];
    const count=r.quality==='flawed'&&product.targetId==='crimson_ginseng'?2:1;
    const value=bazaarBasePrice(product,s.realmIndex)*count,delta=value-r.paid; // shelf value, NEVER cash/income.
    if(delta<worst.delta) worst={delta,session,item:r.name,paid:r.paid,reference:value};
    paid.push(r.paid);blindCredits.push(delta);
    const h1=op(seen,{kind:'haggle',index:0,session,round:0}),h2=op(h1,{kind:'haggle',index:0,session,round:1});
    const refused=h2.bazaar.ghost!.deals[0].closed==='refused';offeredTwiceRefusals+=+refused;
    if(isJade){jade++;const chosen=op(h1,{kind:'buy',index:0,session});
      knownCredits.push(value-chosen.bazaar.ghost!.deals[0].receipt!.paid);} else knownCredits.push(0);
    const view=op(open,{kind:'inspect',index:3,session});
    const auction=ghostView(view,t).lots[3];
    const win=(level:number)=>!!op(view,{kind:'bid',session,index:3,bid:auction.bids[level]}).bazaar.ghost!.deals[3].receipt;
    highWins+=+win(2);midWins+=+win(1);
    const press=op(view,{kind:'pressure',session,index:3});
    assert.equal(press.heartDemon,s.heartDemon+PRESSURE_DEMON);
    assert.equal(press.bazaar.ghost!.grudges.length,1);auctionCosts.push(auction.bids[2]-auction.pressurePrice);
  }
  assert(duplicateFailed);assert.equal(highWins,n);
  return {n,session0:marketSession(s,T),realm:s.realmIndex,lot:0,grades,
    blindCostStones:dist(paid),blindShelfMinusPaid:dist(blindCredits),worst,
    inspectTakeJadeOnceHaggleOtherwiseLeave:{accepted:jade,perVisitShelfMinusPaid:dist(knownCredits)},
    hardSecondHaggleClosed:offeredTwiceRefusals,auction:{midWins,topWins:highWins,pressureDemon:PRESSURE_DEMON,perAuctionExtraCostTopVsPressure:dist(auctionCosts)},
    repeatRejected:duplicateFailed,pity:'none; by construction 1 fake, 1 flawed, 1 true or legend among 3 regular stalls per session'};
}
function gathering(){
  const s=fixture(6,200);s.relicEssence=190;s.herbs={...s.herbs,green_spirit_grass:50}; const now=T, session=marketSession(s,now);
  const offer=gatheringView(s,now).merchants.find(h=>h.id==='smith')!.offers.find(o=>o.id==='essence')!;
  const action={merchantId:'smith',offerId:offer.id,session};
  const next=patch(s,resolveGathering(s,action,now));assert.equal(next.reforgeStones-s.reforgeStones,1);
  assert.equal(resolveGathering(next,action,now),null);assert.equal(resolveGathering(next,action,now+2*3600000),null);
  const herbsAction={merchantId:'herbalist',offerId:'green',session};
  const herbs=patch(s,resolveGathering(s,herbsAction,now));
  const protectedState={...s,alchemy:{...s.alchemy,reserve:30}};
  assert.equal(resolveGathering(protectedState,herbsAction,now),null);
  return {smith:{paidEssence:s.relicEssence-next.relicEssence,reforgeAdded:1,repeatRejected:true,wrongSessionRejected:true},
    herbalist:{paidGrass:s.herbs.green_spirit_grass-herbs.herbs.green_spirit_grass,blueprint:herbs.bazaar.blueprints.wind_bell_pavilion,remainingWouldBreachReserveRejected:true}};
}
function sinks(){
  const s=fixture(9,480);
  s.starIdlePointsEarned=s.realmIndex*2;
  const windowHours=180, starWindow=advanceStarIdle(s,windowHours*3600);
  assert.equal(starWindow.starDustProgressSec,0,'control window must end on an exact dust award');
  const starRate=((starWindow.starDust??s.starDust)-s.starDust)/windowHours;
  const rates={leyline:60*grandIdleStonesPerMin(s.bestTowerWave),swordVault:60*grandIdleEssencePerMin(s,s.bestTowerWave),starDust:starRate};
  const bonus={leyline:leylineBonuses,starDust:starDustBonuses,swordVault:swordVaultBonuses};
  return Object.fromEntries((Object.keys(SINK_CURVES) as LevelSink[]).map(id=>{
    const c=SINK_CURVES[id], gain=(l:number)=>(bonus[id](l+1).might/bonus[id](l).might-1)*100, cost=(l:number)=>sinkLevelCost(id,l);
    const cum=(l:number)=>Array.from({length:l},(_,j)=>cost(j)).reduce((a,b)=>a+b,0);
    let unsafe=0,tiny=0,overDay=0,overWeek=0;
    while(Number.isSafeInteger(cost(unsafe)))unsafe++;
    while(gain(tiny)>=.1)tiny++;
    while(cost(overDay)<=24*rates[id])overDay++;
    while(cost(overWeek)<=168*rates[id])overWeek++;
    const levels=[...new Set([0,5,10,c.threshold,20,tiny,overDay,overWeek,30,40])].sort((a,b)=>a-b);
    const rows=levels.map(l=>({level:l,priceToNext:cost(l),totalInvested:round(cum(l)),nextHours:round(cost(l)/rates[id]),hoursSinceZero:round(cum(l)/rates[id]),
      nextRelativeMightPct:round(gain(l)),bonuses:bonus[id](l)}));
    const block=buySinkLevels({...s,[c.level]:unsafe,[c.currency]:Number.MAX_SAFE_INTEGER},id);
    assert.equal(block,null);
    const next=buySinkLevels({...s,[c.level]:0,[c.currency]:cost(0)+cost(1)-1},id,true);
    assert(next);assert.equal(next[c.level],1);
    return [id,{currency:c.currency,capType:'asymptotic bonus, no gameplay hard level cap; safe integer guard only',realm:s.realmIndex,stage:s.bestTowerWave,
      unitsPerHour:round(rates[id]),unlockedRealm:c.realm,threshold:c.threshold,firstNextBelowPointOnePct:tiny,firstNextOver24h:overDay,firstNextOver168h:overWeek,
      firstUnsafeNextCostAtLevel:unsafe,unsafePurchaseRejected:true,partialMilestoneBuysOnlyAffordable:true,rows}];
  }));
}

export function marketReport(){
  return {schema:'wendao.14g4.w1d.market.1',rngSeed:SEED,clock:T,black:[black(3,115,FOUNDATION_PACK.id,3),black(5,180,'reforge-stone:superb',5)],
    clueCounter:clueCounter(),ghost:nightMarket(),gathering:gathering(),sinks:sinks(),practice:DAO_PRACTICE_XP_EVENTS.market_tycoon};
}
