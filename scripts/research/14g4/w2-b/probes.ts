import { createGrandInitialState, serializeSave, SAVE_KEY } from '../../../../src/engine/saveEngine';
import { canReincarnate,resetMortalLife } from '../../../../src/engine/prestigeEngine';
import { seededRandom } from '../../../../src/utils/random';
import { REALMS } from '../../../../src/data/realms';
import { REINCARNATION_GATE_SPECS } from '../../../../src/data/playerLoopContract';

import { generateCaveLeylines } from '../../../../src/engine/caveGrid';
import { applyGrowth } from '../../../../src/engine/natalCraft/growth';
import { pickReincarnationArtifactPatch, readArtifactAggregateBonuses } from '../../../../src/engine/reincarnationArtifactEngine';
import { combinePills, refinePills } from '../../../../src/engine/sinkEngine';
import { synthesizeRecipe, claimCodexMilestone, reconcileCurios } from '../../../../src/engine/curioEngine';
import { CODEX_ENTRIES } from '../../../../src/data/codex';
import { maxShelf,appraise } from '../../../../src/engine/marketDao/pokerScore';
import { type V3Session,type V3Action,isV3 } from '../../../../src/engine/marketDao/pokerV3Types';
import { readMarketBook,writeMarketBook,type MarketAction } from '../../../../src/engine/marketDao/pokerWorld';
import { buildMarketDaoSyncPayload } from '../../../../src/engine/marketDao/worldBridge';
import { identity,openPage,marketKey } from '../../../../src/engine/marketDao/archive';
import { saveSession } from '../../../../src/store/saveSession';
import { useWorldStore as store } from '../../../../src/store/worldStore';
import type { GameState } from '../../../../src/types/game';
import { claimFirstStarCallGiftPatch } from '../../../../src/engine/starGuardians/engine';

export const SEED=0x14d40b, T=1_800_000_000_000;
function check(c:unknown,why:string):asserts c{if(!c)throw Error(why);}
const world=(r:number,stage:number):GameState=>{
  const s=createGrandInitialState(T);
  return {...s,realmIndex:r,bestTowerWave:stage,towerPeakWave:stage,unlockedSystems:[...REALMS[r].unlocksSystems],
    spiritStones:250_000,spirit:2_500,herbs:{green_spirit_grass:100},daoTiers:{...s.daoTiers,market_tycoon:2,alchemy_sage:2},caveLeylines:generateCaveLeylines(seededRandom(SEED))};
};
function patched(s:GameState,p:Partial<GameState>|null,why:string){check(p,why);return {...s,...p};}
export function goods(){
  const s=world(6,300);
  const forge=(q:GameState)=>applyGrowth(q,{kind:'smith',species:'relic_wooden_sword',method:'plain',keep:'all'});
  const results=[0,5].map(stars=>{
    const w:GameState=stars?{...s,reincarnationArtifacts:{pendingChoices:[],owned:{kunlun_forge_anvil:stars}}}:s;
    const a=forge(w);check(a.ok&&a.receipt.target,'plain blank exists');
    const next={...w,...a.patch},x=applyGrowth(next,{kind:'reclaim',objectId:a.receipt.target});
    check(x.ok,'genuine paid spare should reclaim');
    const out={...next,...x.patch},twice=applyGrowth(out,{kind:'reclaim',objectId:a.receipt.target});
    check(!twice.ok,'absence stops a second disposal');
    return {stars,bonus:readArtifactAggregateBonuses(w).salvageMult,vector:{stones:out.spiritStones-w.spiritStones,green:(out.herbs.green_spirit_grass??0)-w.herbs.green_spirit_grass,essence:out.relicEssence-w.relicEssence},secondRejected:!twice.ok};
  });
  const s1={...s,pills:{qi_gathering_pill:30},spirit:100};
  const p=patched(s1,combinePills(s1,'qi_gathering_pill','battle_wind'),'condense');
  const stop=combinePills(p,'qi_gathering_pill','battle_wind');
  const wrong=refinePills(p,'battle_wind');
  const g={...s,clones:{...s.clones,fragments:25},daoEvidence:{...s.daoEvidence,craftedCurios:0}};
  let trial=g as GameState;
  const synth=[1,2,3].map(n=>{
    const before=trial,patch=synthesizeRecipe(before,'vault_key');if(patch)trial={...before,...patch};
    return {n,ok:!!patch,stone:trial.spiritStones-before.spiritStones,fragments:trial.clones.fragments-before.clones.fragments,
      newKeys:trial.ownedCurios.filter(x=>x==='old_vault_key').length-before.ownedCurios.filter(x=>x==='old_vault_key').length,
      evidence:(trial.daoEvidence.craftedCurios??0)-(before.daoEvidence.craftedCurios??0)};
  });
  const m={...s,discoveredCodex:CODEX_ENTRIES.slice(0,20).map(e=>e.id),starDust:159};
  const one=patched(patched(m,claimFirstStarCallGiftPatch(m),'first ordinary star gift'),claimCodexMilestone(m,20),'legit codex claim');
  const seedBefore={...one,starDust:159};
  const next=resetMortalLife(seedBefore,createGrandInitialState(T),null,0,seedBefore.lifeDoctrine,null,seededRandom(SEED));
  const tooLow=patched({...seedBefore,starDust:15},resetMortalLife({...seedBefore,starDust:15},createGrandInitialState(T),null,0,seedBefore.lifeDoctrine,null,seededRandom(SEED)),'reset low dust');
  return {smith:results,condense:{base:p.pills.qi_gathering_pill-30,spirit:p.spirit-100,combatDose:p.pills.battle_wind,secondBlocked:!stop,combatDoseRefineryBlocked:!wrong},
    vaultKey:synth,crossLife:{life:next.reincarnationCount-seedBefore.reincarnationCount,stayClaimed:!claimCodexMilestone(next,20),starGiftRepeatedAfterMarketReopen:!!claimFirstStarCallGiftPatch({...next,realmIndex:6,bestTowerWave:300,unlockedSystems:s.unlockedSystems}),
      codexFirstPaid:one.daoFruits-m.daoFruits,dustBefore:seedBefore.starDust,dustAfter:next.starDust,essenceMinted:next.daoEssence-seedBefore.daoEssence,lowDustEssence:tooLow.daoEssence-seedBefore.daoEssence}};
}
// Policy sees no reserve or hidden prices. This is a reachability witness, not a calibrated win-rate.
function choose(s:V3Session):V3Action{
  if(s.choosing)return {type:'enter'};
  if(s.phase==='box')return {type:'box',open:false};
  if(s.phase==='shop'){
    const order=['snow','winter','reserve','pillow','incense','magnet','bank','abacus','ledger'];
    const id=order.find(x=>s.relics.length<5&&s.offers.some(o=>o.id===x&&o.price<=s.silver));
    if(id)return {type:'buy',id};const c=s.stock.find(x=>!x.finish);
    if(c&&s.silver>=4)return {type:'craft',craft:'玄铁',id:c.id};return {type:'next'};
  }
  const avail=s.hand.filter(c=>!s.concealed.includes(c.id)&&c.id!==s.forced).map(c=>c.id),cap=maxShelf(s);
  if(s.forced)return {type:'hammer',ids:[s.forced,...avail.slice(0,cap-1)]};
  let score=-1,pick:string[]=[];
  for(let m=1;m<(1<<avail.length);m++){const ids=avail.filter((_,i)=>m&(1<<i));if(ids.length>cap)continue;
    const v=appraise(s,ids,false).total;if(v>score){score=v;pick=ids;}}
  return {type:'hammer',ids:pick};
}
function installHost(){
  const ram=new Map<string,string>();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(k:string)=>ram.get(k)??null,setItem:(k:string,v:string)=>{ram.set(k,v);},removeItem:(k:string)=>{ram.delete(k);}}});
  Object.defineProperty(globalThis,'window',{configurable:true,value:{}});
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{locks:{request:(_name:string,_options:unknown,cb?:()=>unknown)=>typeof _options==='function'?_options():cb?.()}}});
  return ram;
}
export async function lifeBooks(){
  const ram=installHost(),gate=REINCARNATION_GATE_SPECS[0],f=world(6,300);
  const base:GameState={...f,worldBoss:{tickets:3,lastTicketAt:T,crystals:50,lifeRebirthSeals:gate.requiredRebirthSeals,records:{
    [gate.requiredWorldBossId]:{lifeSlain:true,everSlain:true,bestBarsBroken:3,totalRaids:2,claimedBarMilestones:[1,3]}}}};
  check(canReincarnate(base),'synthetic starting life must satisfy the real gate');
  const snap=()=>{const s=store.getState();return {life:s.reincarnationCount,stones:s.spiritStones,essence:s.relicEssence,xp:s.daoMastery?.exp.market_tycoon??0,claimed:s.daoEvidence.marketPokerClaimedMilestones??[],curios:s.ownedCurios.length,weights:Number(s.ownedCurios.includes("merchant_weights"))};};
  const pocket=(a:ReturnType<typeof snap>,b:ReturnType<typeof snap>)=>({stones:b.stones-a.stones,essence:b.essence-a.essence,xp:b.xp-a.xp,curios:b.curios-a.curios,weights:b.weights-a.weights});
  const host=(s:GameState)=>{ram.set(SAVE_KEY,serializeSave(s,T));const loaded=saveSession.load();check(loaded.saveStatus==='ready','synthetic V21 save accepted');store.setState({...loaded.state,saveStatus:loaded.saveStatus});};
  host({...base,...reconcileCurios(base)});let book=readMarketBook();
  async function act(a:MarketAction){const r=await writeMarketBook(book,a);check(r.ok,'valid port operation '+a.type+': '+(!r.ok?r.error:''));book=r.book;}
  let actions=0,nights=0;const before=snap();
  for(;nights<12 && !book.conquests.stamps.length;nights++){
    await act({type:'start',deck:'lantern',stake:1,school:'玄铁留手'});actions++;
    for(let k=0;k<400 && book.run?.phase!=='lost'&&book.run?.phase!=='won';k++){
      const run=book.run;check(run&&isV3(run),'real V3 night');await act(choose(run));actions++;}
  }
  check(book.conquests.stamps.length>0,'one real victory must be witnessed');
  const first=snap();host(store.getState());book=readMarketBook();const refreshed=snap();await act({type:'leave'});const same=snap();
  const raw=ram.get(marketKey);check(raw,'durable book exists');
  // Use real normal reset mechanics; this isolates settlement semantics, not time to earn rebirth.
  const old=store.getState(), next=resetMortalLife(old,createGrandInitialState(T),null,0,old.lifeDoctrine,null,seededRandom(SEED));
  host(next);const onLoad=snap();book=readMarketBook();const carried=book.conquests.stamps.length;
  const afterRead=snap();
  // Bring the new life to an unlocked market without inventing a victory. Cumulative data stays as loaded.
  const w=store.getState(), options=w.reincarnationArtifacts?.pendingChoices??[];
  check(options.length>0,'real new artifact offering');
  const finish=patched(w,pickReincarnationArtifactPatch(w,options[0]),'claim an offered artifact');
  const decided={...finish,activeDestinyId:finish.pendingDestinyChoices[0],pendingDestinyChoices:[]};
  host({...decided,realmIndex:base.realmIndex,bestTowerWave:base.bestTowerWave,unlockedSystems:[...base.unlockedSystems]});
  book=readMarketBook();const reenter=snap();
  await act({type:'start',deck:'lantern',stake:1,school:'玄铁留手'});await act({type:'leave'});
  const delivered=snap();
  const page=openPage(store.getState(),identity(store.getState(),saveSession.beforeReplace()),ram.get(marketKey)!);
  const payload=buildMarketDaoSyncPayload(page);
  store.getState().syncMarketDaoProgress(payload);const afterRepeat=snap();
  return {firstLife:{canReincarnate:canReincarnate(old),nights,actions,firstRealVictory:pocket(before,first),sameLifeSaveReloadRead:pocket(first,refreshed),sameLifeLeave:pocket(refreshed,same),ids:first.claimed},
    nextLife:{from:old.reincarnationCount,to:next.reincarnationCount,carryStamps:carried,afterResetIds:onLoad.claimed,
      readOnlyDelta:pocket(onLoad,afterRead),startThenLeaveNoSecondWin:pocket(reenter,delivered),afterRepeat:pocket(delivered,afterRepeat),finalIds:delivered.claimed,
      bookAggregate:{wins:payload.totalWins,stakes:payload.maxStakeCleared,stamps:payload.deckStamps}}};
}
