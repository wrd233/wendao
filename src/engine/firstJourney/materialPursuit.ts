// Load from a requested workshop/guidance action, not the app shell. No draws, writes, or stock grants.
import type { GameState } from '../../types/game';
import { HERB_MAP } from '../../data/herbs';
import { ore, isStock } from '../../data/natalCraft/lifetimeGrowth/templates';
import { canBuildCaveBuilding } from '../../data/buildings';
import { applyGrowth, type GrowthCommand } from '../natalCraft/growth';
import { caveBuildPayment } from '../caveGrid';
import { canPlaceFootprint } from '../caveFootprint';
import { canPlantHerb, herbSeedPrice } from '../farmEngine';

export interface MaterialReserve24 { stones?:number; herbs?:Readonly<Record<string,number>> }
export type MaterialPursuit24 = Extract<GrowthCommand,{kind:'smith'}> | {kind:'enhance';objectId:string};
type Position = { row:number;col:number };
type Next =
 | {type:'ready'} | {type:'blocked';reason:string}
 | {type:'reserve-stones';missing:number}
 | {type:'wait-crop'|'gather';at:Position;material:string;needed:number;workSecondsLeft:number;manual:boolean}
 | {type:'switch-crop';at:Position;material:string;seedStones:number;discardedCrop:string|null;discardedWork:number}
 | {type:'build-plot';at:Position;cash:number;bound:number;seedStones:number}
 | {type:'buy-seed';slot:number;sku:string;price:number;expiresAt:number|null};
type Quote = {ok:boolean; reason:string|null; bill:{stones:number;essence:number;herbs:Record<string,number>}|null;next:Next};
const blocked=(reason:string):Quote=>({ok:false,reason,bill:null,next:{type:'blocked',reason}});
const valid=(x:number)=>Number.isSafeInteger(x)&&x>=0;

/** Real growth rules determine the price. An unaffordable preview uses ONLY a private budget
 * probe, never exposes its random outcome, creates an item or grants readiness. Live preview/commit
 * through natalCraft still owns write validity (including battle, save epoch and original identity).
 * Resource reservations are advisory: no save field and no hidden charge. */
export function readMaterialPursuit24(s:GameState,goal:MaterialPursuit24,reserve:MaterialReserve24={}):Quote {
  const held=reserve.stones??0, herbs=reserve.herbs??{};
  if(!valid(held)||Object.values(herbs).some(n=>!valid(n)))return blocked('invalid-reserve');
  const current=applyGrowth(s,goal);
  if(!current.ok&&current.reason!=='materials')return blocked(current.reason);
  const species=goal.kind==='smith'&&isStock(goal.species)?goal.species:null;
  const material=species?ore[species]:null;
  const terms=current.ok?current:applyGrowth({...s,spiritStones:Number.MAX_SAFE_INTEGER,relicEssence:Number.MAX_SAFE_INTEGER,
    herbs:material?{...s.herbs,[material]:Number.MAX_SAFE_INTEGER}:s.herbs},goal);
  if(!terms.ok)return blocked(terms.reason);
  const {stones,essence,herbs:ingredients}=terms.receipt.cost,bill={stones,essence,herbs:{...ingredients}};
  const next=(n:Next):Quote=>({ok:n.type==='ready',reason:n.type==='ready'?null:n.type==='blocked'?n.reason:n.type,bill,next:n});
  const cash=(extra:number):Next|null=>s.spiritStones-stones-held<extra
    ?{type:'reserve-stones',missing:extra-(s.spiritStones-stones-held)}:null;
  if(s.relicEssence<essence)return next({type:'blocked',reason:'essence'});
  const need=material?Math.max(0,(ingredients[material]??0)+(herbs[material]??0)-(s.herbs[material]??0)):0;
  if(!material||!need)return next(cash(0)??{type:'ready'});
  if(!s.unlockedSystems.includes('cave'))return next({type:'blocked',reason:'cave-closed'});
  const herb=HERB_MAP[material];
  if(!herb)return next({type:'blocked',reason:'unrecorded-material'});
  const all=s.caveGrid.flat(), plots=all.filter(c=>c.buildingId==='herb_plot');
  const planted=plots.filter(c=>c.farm?.herbId===material&&c.farm.keptSec===undefined)
    .sort((a,b)=>(b.farm?.progressSec??0)-(a.farm?.progressSec??0))[0];
  if(planted?.farm){
    const manual=s.caveCare?.autoGather===false, workSecondsLeft=Math.max(0,herb.growthSec-planted.farm.progressSec);
    // Work seconds, not wall-clock time. Multipliers, kiln consumption and travel can change completion.
    return next({type:manual&&workSecondsLeft===0?'gather':'wait-crop',material,at:{row:planted.row,col:planted.col},needed:need,workSecondsLeft,manual});
  }
  const free=plots.find(c=>!c.farm || c.farm.keptSec===undefined&&c.farm.progressSec===0);
  const pad=free?null:all.find(c=>!c.buildingId&&canPlaceFootprint(s.caveGrid,'herb_plot',c));
  if(!free&&!pad)return next({type:'blocked',reason:'no-safe-plot'});
  const build=free?{stones:0,bound:0}:caveBuildPayment(s,'herb_plot');
  if(!canPlantHerb(herb,s)){
    // Only a real live seed offer; a codex box and a prediction are not seeds.
    const sku='seed:'+material,slot=s.unlockedSystems.includes('market')?s.bazaar.slots.findIndex(x=>!x.sold&&x.productId===sku):-1;
    if(slot<0)return next({type:'blocked',reason:'no-owned-seed-or-live-offer'});
    const offer=s.bazaar.slots[slot];
    return next(cash(build.stones+offer.price)??{type:'buy-seed',slot,sku,price:offer.price,expiresAt:null});
  }
  // A new ordinary plot is already sown with green grass. Don't charge/plough it twice.
  const seedStones=!free&&material==='green_spirit_grass'?0:herbSeedPrice(herb,s);
  const wait=cash(build.stones+seedStones);if(wait)return next(wait);
  if(free)return next({type:'switch-crop',material,at:{row:free.row,col:free.col},seedStones,
    discardedCrop:free.farm?.herbId??null,discardedWork:free.farm?.progressSec??0});
  return next(pad&&canBuildCaveBuilding(s,'herb_plot')?{type:'build-plot',at:{row:pad.row,col:pad.col},cash:build.stones,bound:build.bound,seedStones}
    :{type:'blocked',reason:'plot-closed'});
}
