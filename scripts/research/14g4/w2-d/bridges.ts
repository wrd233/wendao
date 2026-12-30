// 七种实际来源；上半部调用生产读口，下半部是有限、一次性的研究提案，不写入存档。
import {createGrandInitialState} from '../../../../src/engine/saveEngine';
import {createTrial} from '../../../../src/engine/swordDeck/trials';
import {PUZZLES} from '../../../../src/data/swordDeck/puzzles';
import {legalActions,stepBattle} from '../../../../src/engine/swordDeck/battle';
import type {BattleAction} from '../../../../src/engine/swordDeck/types';
import {claimFirstStarCallGiftPatch} from '../../../../src/engine/starGuardians/engine';
import {firstMap} from '../../../../src/engine/caveDao/campaignRecord';
import {buildCaveDaoSyncPayload} from '../../../../src/engine/caveDao/worldBridge';
import {recordAlchemyProof,alchemyMaterials} from '../../../../src/engine/alchemyEngine';
import {PILL_MAP,HIDDEN_PILLS} from '../../../../src/data/pills';
import {STRATEGIES} from '../../../../src/engine/meridianDao/strategies';
import {TRIALS,replayTrial} from '../../../../src/engine/meridianDao/trial';
import {blank,identity} from '../../../../src/engine/marketDao/archive';
import {buildMarketDaoSyncPayload,emptyConquests} from '../../../../src/engine/marketDao/worldBridge';
import {SECT_RTS_FIRST_CLEAR} from '../../../../src/engine/sectRtsBridge';
import assert from 'node:assert/strict';

export function bridgeAudit(){
 const state=createGrandInitialState(1700000000000);
 const puzzles=PUZZLES.map(p=>{let b=createTrial(p.id);for(const key of p.solution){
  const a:BattleAction=key==='end'||key==='switch'?{type:key}:{type:'play',uid:b.hand.find(c=>c.id===key)!.uid};
  assert(legalActions(b).some(x=>JSON.stringify(a)===JSON.stringify(x)));b=stepBattle(b,a);
 }assert.equal(b.result,'won');return p.id;});
 const gift=claimFirstStarCallGiftPatch({...state,realmIndex:1,bestTowerWave:10});assert(gift);
 const map=firstMap();map.stars.fill(3);map.bossKills.fill(true);const td=buildCaveDaoSyncPayload(map);
 const brew=recordAlchemyProof(state,[{pillId:'qi_gathering_pill',manualGold:true}]);
 const proof=TRIALS.map(t=>{const r=replayTrial(t.id,STRATEGIES[t.id]);assert.equal(r?.status,'won');return {id:t.id,route:r?.proof?.route,turns:r?.history.length};});
 const page=blank(identity(state,null));page.conquests={...emptyConquests(),wins:1,stamps:[0]};
 const market=buildMarketDaoSyncPayload(page); const maps=Object.entries(SECT_RTS_FIRST_CLEAR);
 const firsts={gear_soul:{source:'剑匣五局',ids:puzzles.map(String),requested:200,insideTimeModel:false},
  talent_sovereign:{source:'首次上场且发生对应阵营协同的实战',ids:['court','shadow','domains','rogue'],requested:150,insideTimeModel:false},
  cave_world:{source:'塔防五章+五章首领',ids:Array.from({length:5},(_,i)=>['chapter'+(i+1),'boss'+(i+1)]).flat(),requested:620,insideTimeModel:true},
  alchemy_sage:{source:'历世首次合法入手的前五种隐藏方（本例取冻结目录前五个）',ids:HIDDEN_PILLS.slice(0,5).map(x=>x.id),requested:300,insideTimeModel:false},
  meridian_innate:{source:'六试首次有存证的不同解题',ids:proof.map(x=>String(x.id)),requested:320,insideTimeModel:false},
  market_tycoon:{source:'同帐号第一次从已验证鬼市线索做出此前不同的真假判断，三类',ids:['authentic','flaw','forgery'],requested:180,insideTimeModel:false},
  sect_court:{source:'首次确取每一张常规灵脉地图',ids:maps.map(x=>x[0]),requested:280,insideTimeModel:false}};
 const totals=Object.fromEntries(Object.entries(firsts).map(([dao,f])=>{
  let seen=new Set<string>();const settle=(id:string,won:boolean)=>{if(!won||!f.ids.includes(id)||seen.has(id))return 0;seen.add(id);return f.requested;};
  const neg=settle(f.ids[0],false)+settle('not-an-earned-id',true),first=f.ids.reduce((n,id)=>n+settle(id,true),0),
   replay=f.ids.reduce((n,id)=>n+settle(id,true),0);
  // 已有领取历史持久化；历世的原始实证键不随新肉身变更。
  seen=new Set<string>(JSON.parse(JSON.stringify([...seen])));
  const secondLifeReplay=f.ids.reduce((n,id)=>n+settle(id,true),0);
  assert.equal(neg,0);assert.equal(replay,0);assert.equal(secondLifeReplay,0);assert.equal(first,f.ids.length*f.requested);
  return [dao,{...f,conditionalPreBudgetSum:first,replay,secondLifeReplay,defeatOrUnknown:neg}];}));
 function paidBody(before:number,after:number){return Math.max(0,Math.floor(after/40)-Math.floor(before/40))*80;}
 assert.equal(paidBody(0,0),0);assert.equal(paidBody(0,100),paidBody(0,33)+paidBody(33,78)+paidBody(78,100));
 return {production:{puzzles,firstStarGift:gift.immortalSeekTokens,firstStarGiftXp:gift.daoMastery?.exp.talent_sovereign??0,
  cave:{chapters:td.chaptersCleared,bosses:td.bossesCleared,oldRewards:td.milestoneRewards},
  alchemy:{baseRecipe:alchemyMaterials(PILL_MAP.qi_gathering_pill),manualGoldFixtureXp:brew.daoMastery?.exp.alchemy_sage},
  meridian:proof,market,sect:{regularMaps:maps.length,firstMap:SECT_RTS_FIRST_CLEAR.jade_spring}},
  candidate:{conditionalBeforeSharedAttentionBudget:totals,bodyBaseline0to100:paidBody(0,100),
   guaranteedWalletIncreases:0,newPermanentGlobalDamageMultiplier:1,notes:'数字是条件已证且研究奖额仍有余量时的上界，不是免费物资；洞府已计在日历，不能再发一遍。其它未观测事件亦不塞入四种画像。'}};
}
