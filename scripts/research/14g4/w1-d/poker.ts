// V3 uses actual 24-market reducers and hammer replay. Legacy balance.ts is a control, not the live payout oracle.
import assert from 'node:assert/strict';
import { seededRandom } from '../../../../src/utils/random';
import { actV3, newV3Session } from '../../../../src/engine/marketDao/pokerV3Session';
import { appraise, maxShelf } from '../../../../src/engine/marketDao/pokerScore';
import { interestCap, sale, refreshCost } from '../../../../src/engine/marketDao/pokerV3Shop';
import { type V3Action, type V3Session } from '../../../../src/engine/marketDao/pokerV3Types';
import { playNight as legacyNight } from '../../../../src/engine/marketDao/balance';
import { buildMarketDaoSyncPayload, emptyConquests, recordWin } from '../../../../src/engine/marketDao/worldBridge';
import { blank, identity } from '../../../../src/engine/marketDao/archive';
import { dwell } from '../../../../src/components/panels/market/inkReplay';
import { grandIdleStonesPerMin, grandIdleEssencePerMin } from '../../../../src/data/grandTower';
import { daoMasteryScale } from '../../../../src/data/daoAttachment';
import { DAO_PRACTICE_XP_EVENTS } from '../../../../src/engine/daoMasteryEngine';
import { rerollBazaar } from '../../../../src/engine/bazaarEngine';
import { saveSession } from '../../../../src/store/saveSession';
import { useWorldStore as store } from '../../../../src/store/worldStore';
import { serializeSave, SAVE_KEY } from '../../../../src/engine/saveEngine';
import { fixture, SEED, dist, round, T } from './market';

type Plan='牌面构筑'|'顺手出牌';
const focus=['snow','winter','reserve','pillow','incense','magnet','bank','abacus','ledger'];
function choose(s:V3Session,plan:Plan):V3Action|undefined {
  if(s.choosing)return {type:'enter'};
  if(s.phase==='box')return {type:'box',open:false};
  if(s.phase==='shop'){
    if(s.relics.length<5) {
      const id=plan==='牌面构筑'?focus.find(id=>s.offers.some(o=>o.id===id&&o.price<=s.silver)):s.offers.find(o=>o.price<=s.silver)?.id;
      if(id)return {type:'buy',id};
    }
    if(plan==='牌面构筑'){
      const plain=s.stock.find(c=>!c.finish);
      if(plain&&s.silver>=4)return {type:'craft',craft:'玄铁',id:plain.id};
    }
    return {type:'next'};
  }
  if(plan==='牌面构筑'&&s.relics[0]?.id==='pearl'&&s.relics.length>1)return {type:'move',from:1,to:0};
  const visible=s.hand.filter(c=>!s.concealed.includes(c.id)&&c.id!==s.forced);
  const cap=maxShelf(s);
  // A forced face-down card has no public price preview. Never price that secret or read the reserve.
  if(s.forced)return {type:'hammer',ids:[s.forced,...visible.slice(0,cap-1).map(c=>c.id)]};
  if(plan==='顺手出牌')return {type:'hammer',ids:visible.slice(0,cap).map(c=>c.id)};
  let score=0,ids:string[]=[];
  for(let mask=1;mask<2**visible.length;mask++){
    const cards=visible.filter((_,i)=>mask & 1<<i).map(c=>c.id);if(cards.length>cap)continue;
    const total=appraise(s,cards,false).total;
    if(total>score){score=total;ids=cards;}
  }
  if(ids.length)return {type:'hammer',ids};
  if(s.swaps&&visible.length)return {type:'swap',ids:visible.slice(0,cap).map(c=>c.id)};
}
function night(seed:number,plan:Plan) {
  let s=newV3Session(seed,{deck:'lantern',stake:1,school:'玄铁留手'});
  let actions=0,cardPress=0,normal=0,fast=0,hits=0,enters=0,stalled=false;
  for(;s.phase!=='won'&&s.phase!=='lost';) {
    assert(actions<500,'policy did not converge');
    const a=choose(s,plan); if(!a){stalled=true;break;}
    const next=actV3(s,a); if(next===s){stalled=true;break;}
    actions++;if(a.type==='enter')enters++;
    if(a.type==='hammer'){hits++;cardPress+=a.ids.length-(s.forced?1:0);
      for(const [i,b] of (next.last?.beats??[]).entries()){normal+=dwell(b,i,false,'rich');fast+=dwell(b,i,true,'rich');}}
    s=next;
  }
  // "actions" are accepted reducer intentions, plus card placements. No market browsing/hesitation/extra shop confirmations charged.
  const presses=actions+cardPress;
  return {s,won:s.phase==='won',stalled,enters,actions,cardPress,presses,hits,normalSec:round(normal/1000),fastSec:round(fast/1000),
    fastMin:round((fast/1000+presses*.5)/60),centralMin:round((normal/1000+presses*1.5)/60),readMin:round((normal/1000+presses*3)/60)};
}
function settlementEvidence(one:V3Session){
  // A disposable Map is the only storage; isolation is deliberate and does NOT exercise a browser.
  const files=new Map<string,string>();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(k:string)=>files.get(k)??null,setItem:(k:string,v:string)=>{files.set(k,v)},removeItem:(k:string)=>{files.delete(k)}}});
  Object.defineProperty(globalThis,'window',{configurable:true,value:{}});
  const s=fixture(5,180); files.set(SAVE_KEY,serializeSave(s,T));
  const load=saveSession.load();assert.equal(load.saveStatus,'ready');store.setState({...load.state,saveStatus:load.saveStatus});
  const page=blank(identity(s,null));
  const snap=()=>{const x=store.getState();return{stones:x.spiritStones,essence:x.relicEssence,curios:x.ownedCurios.length,xp:x.daoMastery?.exp.market_tycoon??0,mastery:round(daoMasteryScale(x,'market_tycoon'))};};
  const delta=(a:ReturnType<typeof snap>,b:ReturnType<typeof snap>)=>({stones:b.stones-a.stones,essence:b.essence-a.essence,curios:b.curios-a.curios,xp:b.xp-a.xp,mastery:round(b.mastery-a.mastery)});
  function claim(){store.getState().syncMarketDaoProgress(buildMarketDaoSyncPayload(page));return snap();}
  const before=snap();recordWin(page,one,store.getState().ownedCurios);
  const first=claim(), afterReplay=claim();assert.deepEqual(first,afterReplay);
  recordWin(page,one,store.getState().ownedCurios);const again=claim(); // legitimate second win, same seed under controlled conditions
  const firstDelta=delta(before,first),againDelta=delta(first,again);
  assert(firstDelta.curios===1&&firstDelta.essence>0&&firstDelta.stones>0);
  assert.equal(againDelta.essence,0);assert.equal(againDelta.stones,0);assert.equal(againDelta.curios,0);
  assert.equal(againDelta.xp,DAO_PRACTICE_XP_EVENTS.market_tycoon.appraisal);
  const snapshot={...emptyConquests(),wins:84,stamps:Array.from({length:64},(_,i)=>i),trials:Array.from({length:20},(_,i)=>i+1),endless:15,clearedEndless:15};
  const payload=buildMarketDaoSyncPayload({...page,conquests:snapshot});
  const all=payload.milestoneRewards!;
  // Paired same stall, same wallet and real store actions; the only difference is one lock immediately before purchase.
  const shelf={...s,...rerollBazaar(s,'stones',seededRandom(SEED),T)};
  function buy(locked:boolean){
    files.set(SAVE_KEY,serializeSave(shelf,T));const l=saveSession.load();
    assert.equal(l.saveStatus,'ready');store.setState({...l.state,saveStatus:l.saveStatus});
    const start=snap();if(locked)assert(store.getState().toggleLockBazaarSlot(0));
    assert(store.getState().buyBazaarSlot(0));return delta(start,snap());
  }
  const ordinary=buy(false),locked=buy(true);assert.equal(ordinary.stones,locked.stones);
  assert.equal(ordinary.xp,DAO_PRACTICE_XP_EVENTS.market_tycoon.buy);assert.equal(locked.xp,DAO_PRACTICE_XP_EVENTS.market_tycoon.lockPurchase);
  return {buyVsLockThenBuy:{product:shelf.bazaar.slots[0].productId,ordinary,locked},first:firstDelta,identicalPayload:delta(first,afterReplay),repeatWin:againDelta,
    terminalBridgeBudget:{kind:'conditional thresholds encoded, not a claim that every threshold was played',ids:all.map(r=>r.id),
      essenceExclDuplicates:all.reduce((sum,g)=>sum+(g.relicEssence??0),0), stones:all.reduce((sum,g)=>sum+(g.spiritStones??0),0),
      fixedCurios:all.filter(g=>g.id.startsWith('poker_stake_')).flatMap(g=>g.curioId?[g.curioId]:[]),
      additionalPinnedBoxes:all.filter(r=>!r.id.startsWith('poker_stake_')).length}};
}
export function pokerReport(){
  const rng=seededRandom(SEED+213);
  const seeds=Array.from({length:128},()=>Math.floor(rng()*2**32));
  let firstWon:V3Session|undefined;
  const profiles=Object.fromEntries((['牌面构筑','顺手出牌'] as const).map(plan=>{
    const rows=seeds.map(seed=>night(seed,plan));
    const wins=rows.filter(x=>x.won);firstWon??=wins[0]?.s;
    const minutes=rows.reduce((s,x)=>s+x.centralMin,0);
    const worstScore=rows.reduce((a,b)=>a.s.ante<b.s.ante||a.s.ante===b.s.ante&&a.s.best<=b.s.best?a:b);
    return [plan,{seeds:seeds.length,wins:wins.length,losses:rows.filter(x=>x.s.phase==='lost').length,policyStops:rows.filter(x=>x.stalled).length,
      turns:dist(rows.map(x=>x.actions)), presses:dist(rows.map(x=>x.presses)),ante:dist(rows.map(x=>x.s.ante)),
      normalAnimationSeconds:dist(rows.map(x=>x.normalSec)),minutesFastHalfSecondPress:dist(rows.map(x=>x.fastMin)),
      minutesNormalOneAndHalfSecondPress:dist(rows.map(x=>x.centralMin)),minutesNormalThreeSecondPress:dist(rows.map(x=>x.readMin)),
      winsOnly:wins.length?{count:wins.length,marketsEntered:dist(wins.map(x=>x.enters)),minutes:dist(wins.map(x=>x.centralMin))}:null,
      repeatXpPerModeledHour:round(60*wins.length*DAO_PRACTICE_XP_EVENTS.market_tycoon.appraisal/minutes),
      worstStageWitness:{seed:worstScore.s.seed,ante:worstScore.s.ante,market:worstScore.s.market,outcome:worstScore.stalled?'policy-stopped':worstScore.s.phase}}];
  }));
  assert(firstWon,'public policy must record at least one genuine win');
  const evidence=settlementEvidence(firstWon);
  const legacy=Array.from({length:128},(_,i)=>legacyNight(seeds[i],1,'照单全收'));
  const first=profiles['牌面构筑'], minutes=first.minutesNormalOneAndHalfSecondPress.mean, winRate=first.wins/seeds.length;
  const firstRates={xp:round(winRate*60*evidence.first.xp/minutes),stones:round(winRate*60*evidence.first.stones/minutes),
    essence:round(winRate*60*evidence.first.essence/minutes)};
  const s=fixture(5,180), shop=newV3Session(SEED,{deck:'lantern',stake:1});
  return {schema:'wendao.14g4.w1d.poker.1',seed:SEED+213,profiles,bridge:evidence,
    modeledMarginalHourly:{assumption:'each independent player has not yet earned white-stake milestone; one attempt; aggregated reward per total modeled time; fresh profiles NOT a recurring rate',
      firstAttempt:firstRates,onceClaimed:{stones:0,essence:0,repeatXp:profiles['牌面构筑'].repeatXpPerModeledHour},
      baseline180Hour:{stones:round(60*grandIdleStonesPerMin(180)),essence:round(60*grandIdleEssencePerMin(s,180))}},
    localSilver:{opening:shop.silver,sale: sale(shop.relics[0]),interestCap:interestCap(shop),openingRefresh:refreshCost(shop),transferToMain:false},
    legacyControl:{edition:'antique five-watch, NOT default 24-market V3',plan:'照单全收',n:legacy.length,wins:legacy.filter(x=>x.won).length,
      turns:dist(legacy.map(x=>x.turns)),terminalWatch:dist(legacy.map(x=>x.watch))}};
}
