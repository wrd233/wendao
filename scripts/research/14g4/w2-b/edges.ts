import { createGrandInitialState } from '../../../../src/engine/saveEngine';
import { REALMS } from '../../../../src/data/realms';
import { DAO_MASTERY_EXP_THRESHOLDS } from '../../../../src/data/playerLoopContract';
import { MAX_ENGRAVE_LEVEL,MAX_GUARDIAN_RANK,ENGRAVE_RESPEC_STONES,engraveStepCost,ELITE_GUARDIAN_IDS,VENERABLE_GUARDIAN_IDS,SHARD_EXCHANGE_COST } from '../../../../src/data/starGuardians';
import { grantGuardianCopy,readStarGuardians,engraveGuardian,resetGuardianEngrave,exchangeGuardianWithShards,upgradeGuardianGu,craftGuardianAperture } from '../../../../src/engine/starGuardians/engine';
import { exchangeHeavenShards } from '../../../../src/engine/gachaEngine';
import { HEAVEN_EXCHANGE_COST,TREASURE_POOL,MAX_ITEM_STARS,MAX_ITEM_REFINE } from '../../../../src/data/gacha';
import { SYNTHESIS_RECIPES } from '../../../../src/data/curios';
import { FAITH_CAP } from '../../../../src/data/sect';
import { buyWorldBossShopItemPatch,WORLD_BOSS_SHOP_ITEMS } from '../../../../src/engine/worldBossMetaEngine';
import type { GameState } from '../../../../src/types/game';
import { T } from './probes';
function eq(c:unknown,m:string):asserts c{if(!c)throw Error(m);}
const full={...createGrandInitialState(T),realmIndex:8,bestTowerWave:380,unlockedSystems:[...REALMS[8].unlocksSystems]};
export function economies(){
  const name=ELITE_GUARDIAN_IDS[0], sg=grantGuardianCopy(readStarGuardians(full),name).sg;
  const lengths={cyan:0,violet:0};
  for(let i=0;i<MAX_ENGRAVE_LEVEL;i++){const c=engraveStepCost(i)!;lengths[c.tier]+=c.amount;}
  const state:GameState={...full,spiritStones:ENGRAVE_RESPEC_STONES*2,starGuardians:{...sg,owned:{...sg.owned,[name]:{...sg.owned[name]!,rank:7}},materials:{...sg.materials,sandCyan:lengths.cyan,sandViolet:lengths.violet}}};
  const high=engraveGuardian(state,name,MAX_ENGRAVE_LEVEL);eq(high,'eligible deep engraving');let s={...state,...high};
  const resetRows=[];
  for(let i=0;i<3;i++){
    const prior=s,x=resetGuardianEngrave(s,name);if(x){s={...s,...x};const z=engraveGuardian(s,name,MAX_ENGRAVE_LEVEL);eq(z,'real refunded sand sufficient');s={...s,...z};}
    resetRows.push({ok:!!x,stone:s.spiritStones-prior.spiritStones,identicalMaterials:JSON.stringify(s.starGuardians?.materials)===JSON.stringify(prior.starGuardians?.materials),
      identicalItem:JSON.stringify(s.starGuardians!.owned[name])===JSON.stringify(prior.starGuardians!.owned[name]),
      xp:(s.daoMastery?.exp.talent_sovereign??0)-(prior.daoMastery?.exp.talent_sovereign??0)});
  }
  const shardRows=[ELITE_GUARDIAN_IDS[0],VENERABLE_GUARDIAN_IDS[0]].map((id,i)=>{
    const draft=grantGuardianCopy(readStarGuardians(full),id).sg;
    const input:GameState={...full,starGuardians:{...draft,owned:{...draft.owned,[id]:{...draft.owned[id]!,rank:MAX_GUARDIAN_RANK,copies:0}},
      materials:{...draft.materials,starShards:SHARD_EXCHANGE_COST[i?'venerable':'elite']}}};
    const out=exchangeGuardianWithShards(input,id);
    return {id,accepted:!!out,ask:input.starGuardians!.materials.starShards,refund:out?.outcome.convertedShards??0,
      net:out?out.nextState.starGuardians!.materials.starShards-input.starGuardians!.materials.starShards:0};
  });
  // Counterexample: different currency, different production receiver.
  const sku=TREASURE_POOL.find(x=>x.kind==='technique'&&x.rarity==='mythic'&&!x.upperRealm)!;
  const cap:GameState={...full,gacha:{...full.gacha,heavenShards:HEAVEN_EXCHANGE_COST},unlockedTechniques:[...new Set([...full.unlockedTechniques,sku.itemId])],
    techniqueStars:{...full.techniqueStars,[sku.itemId]:MAX_ITEM_STARS},techniqueRefineLevels:{...full.techniqueRefineLevels,[sku.itemId]:MAX_ITEM_REFINE}};
  const sky=exchangeHeavenShards(cap,sku.kind,sku.itemId);
  const fresh:GameState={...full,gacha:{...full.gacha,heavenShards:HEAVEN_EXCHANGE_COST},historicalTechniques:[],unlockedTechniques:[],techniqueStars:{},techniqueRefineLevels:{}};
  const newCopy=exchangeHeavenShards(fresh,sku.kind,sku.itemId);
  const shopState:GameState={...full,worldBoss:{crystals:180,tickets:1,lastTicketAt:T,lifeRebirthSeals:0,records:{}}};
  const g=readStarGuardians(full), ids=WORLD_BOSS_SHOP_ITEMS.filter(x=>x.guardian).map(x=>x.guardian!);
  let all=g;for(const id of ids)all=grantGuardianCopy(all,id).sg;
  const owned={...all.owned};
  for(const id of ids)owned[id]={...owned[id]!,rank:MAX_GUARDIAN_RANK,natalGuLevel:30,apertureCount:9};
  const terminal={...shopState,starGuardians:{...all,owned}},sinks:Record<string,{open:boolean,payment:number}>= {};
  for(const offer of WORLD_BOSS_SHOP_ITEMS.filter(x=>!x.guardian || x.guardian===ids[0])){
    const p=buyWorldBossShopItemPatch(terminal,offer.id);
    sinks[offer.id]={open:!!p,payment:p?terminal.worldBoss!.crystals-p.worldBoss!.crystals:0};
  }
  const guBuy=buyWorldBossShopItemPatch(terminal,'gu_essence'),matBuy=buyWorldBossShopItemPatch(terminal,'aperture_mat');
  eq(guBuy&&matBuy,'saturated purchase is allowed at this baseline');
  const guAfter={...terminal,...guBuy},matAfter={...terminal,...matBuy};
  const boughtButUnusable={guMortal:guAfter.starGuardians.materials.guMortal-terminal.starGuardians.materials.guMortal,
    apertureMat:matAfter.starGuardians.materials.apertureMat-terminal.starGuardians.materials.apertureMat,
    guReceivers:ids.filter(id=>upgradeGuardianGu(guAfter,id)).length,apertureReceivers:ids.filter(id=>craftGuardianAperture(matAfter,id)).length};
  return {engrave:{reusableStock:lengths,rows:resetRows,ceiling:DAO_MASTERY_EXP_THRESHOLDS.at(-1),unitStone:ENGRAVE_RESPEC_STONES},
    twoShardSystems:{guardian:shardRows,heaven:{id:sku.itemId,price:HEAVEN_EXCHANGE_COST,capAccepted:!!sky,missingBought:!!newCopy}},
    saturated:{maxedGuardians:ids.length,boughtButUnusable,faithCap:FAITH_CAP,crystalShop:sinks}};
}
export function graph(){
  // Material→output is an over-approximation: a recipe needs EVERY input, not any one edge. No reciprocal pricing assumed.
  const nodes=new Set<string>(),adj=new Map<string,Set<string>>(),edges:{recipe:string,from:string,to:string}[]=[];
  for(const r of SYNTHESIS_RECIPES){
    const to=r.output[0]==='reforge'?'reforge':r.output[0]+':'+r.output[1];
    nodes.add(to);for(const m of r.materials){const from=m[0]==='herb'||m[0]==='blueprint'?m[0]+':'+m[1]:m[0];
      nodes.add(from);const set=adj.get(from)??new Set<string>();set.add(to);adj.set(from,set);edges.push({recipe:r.id,from,to});}
  }
  const cycles=new Set<string>();
  for(const n of nodes){const search=(here:string,path:string[])=>{for(const next of adj.get(here)??[]){
    if(next===n)cycles.add([...path].sort().join(' / '));else if(!path.includes(next))search(next,[...path,next]);}};
    search(n,[n]);}
  return {productionRecipes:SYNTHESIS_RECIPES.length,nodes:nodes.size,materialToProductEdges:edges.length,cycles:[...cycles],inputGroups:edges};
}
