// Scene/lab-only. The registry remains the 21B registry. This index describes edges, not a second inventory.
import { ABYSS_CODEX_MILESTONES } from '../../data/abyss';
import { ASCENSION_CODEX_ID } from '../../data/ascension';
import { BAZAAR_PRODUCTS, BLACK_MARKET_PRODUCTS, CURIO_RESERVATIONS, SCHOOL_CURATED_PRODUCTS } from '../../data/bazaar';
import { CONSTELLATIONS, constellationCodexId } from '../../data/constellations';
import { CODEX_MAP, CODEX_SYNERGIES } from '../../data/codex';
import { FRAGMENT_RELIC, JOURNEY_EVENTS } from '../../data/clones';
import { CURIOS, SYNTHESIS_RECIPES } from '../../data/curios';
import { HERBS } from '../../data/herbs';
import { LAWS, lawCodexId } from '../../data/laws';
import { PILL_MAP, BATTLE_PILL_CONDENSATION } from '../../data/pills';
import { ENCOUNTERS, TOWER_CODEX_MILESTONES } from '../../data/roguelike';
import { SIDE_QUESTS } from '../../data/sideQuests';
import { PRACTICE_TRIALS } from '../../data/trials';
import { getItemIdentity, getMarketItemIdentity, listItemCatalog, type ItemIdentity, type ItemRef } from '../itemCatalog';

export const keyOf = (r: ItemRef) => r.kind + ':' + r.id;
export const ref = (kind: ItemRef['kind'], id: string): ItemRef => ({ kind, id });
export type SourceRule = { rule: string; mode: 'fixed-if' | 'chance' | 'choice' | 'on-plant' | 'projection' };
export type Relation = { as: 'records' | 'output' | 'material' | 'gate' | 'sold-by' | 'base' | 'seed-of' | 'converts-to' | 'record-of'; item: ItemRef; via: string; amount?: number };
export type CatalogRoute = { sources: SourceRule[]; related: Relation[]; declaredUses: readonly string[];
  nature: 'stock' | 'record' | 'offer' | 'counter' | 'automatic' };
type S = SourceRule['mode'];
type K = ItemRef['kind'];
const byId = new Map<string, CatalogRoute>();
const dedup = <T>(xs: T[]) => [...new Map(xs.map(x => [JSON.stringify(x), x] as const)).values()];
function row(r: ItemRef) { return byId.get(keyOf(r)); }
function source(r: ItemRef, rule: string, mode: S) { row(r)?.sources.push({rule, mode}); }
function link(r: ItemRef, as: Relation['as'], target: ItemRef, via: string, amount?: number) {
  if (row(r) && row(target)) row(r)!.related.push({as, item:target, via, ...(amount === undefined ? {} : {amount})});
}
const counters = new Set(['arenaPrestige','bodyTemperExp','pillRefinedEssence']);
// Only amount-bearing transformations below enter the dependency audit. A codex view is not a physical herb.
const edgePairs: [ItemRef,ItemRef,string][]=[];
function convert(input: ItemRef, output: ItemRef, via:string, amount?:number) {
  if (!row(input) || !row(output)) return;
  link(input,'converts-to',output,via,amount); link(output,'material',input,via,amount); edgePairs.push([input,output,via]);
}
let built=false;
function build() {
  if (built) return;
  const all=listItemCatalog();
  for (const i of all) byId.set(keyOf(i),{sources:[],related:[],declaredUses:i.uses,
    nature:i.kind==='offer'?'offer':i.kind==='codex'?'record':i.kind==='resource'&&counters.has(i.id)?'counter':i.kind==='resource'&&i.id==='pendingCuratedPicks'?'automatic':'stock'});
  for (const i of all) {
    for (const rule of i.sources) {
      if (rule.includes('_MAP.') || rule==='collectSpiritFire' || i.kind==='pill' && rule.startsWith('furnace:') ||
        i.kind==='curio' && CURIOS.some(c=>c.id===i.id && c.source===rule)) continue;
      const mode:S=rule==='treasure-draw'||rule==='market-slot'||rule==='tower-sweep'||rule.startsWith('mutation:')||
        rule==='tower-drop'&&i.kind==='herb'||rule==='furnace-failure'?'chance':
        rule==='curated-pick'||rule.startsWith('chapter:')?'choice':rule==='buy-on-plant'?'on-plant':
        rule==='first-ever-arena-win'?'projection':'fixed-if';
      source(i,rule,mode);
    }
    if (i.kind!=='codex' && i.codexId) {
      const c=ref('codex',i.codexId); link(i,'records',c,'discovery'); link(c,'record-of',ref(i.kind,i.id),'discovery');
      source(c,i.kind==='pill'?'discover-recipe:'+i.id:'register:'+keyOf(i),'fixed-if');
    }
    if (i.kind==='offer') {
      const sale=getMarketItemIdentity(i.id)!;
      const output=sale.receipt??(sale.queuesChoice?ref('resource','pendingCuratedPicks'):null);
      if (output) {
        link(i,'output',ref(output.kind,output.id),'buyBazaarSlot',sale.amount);
        link(output,'sold-by',ref('offer',i.id),'buyBazaarSlot',sale.amount);
        if(sale.queuesChoice) source(output,'market:'+i.id,'fixed-if');
      }
    }
    if (i.kind==='scroll' && getItemIdentity('technique',i.id)) {
      convert(i,ref('technique',i.id),'scroll-threshold'); source(ref('technique',i.id),'scroll-threshold:'+i.id,'fixed-if');
    }
    if (i.kind==='pill') {
      const p=PILL_MAP[i.id], base=p.basePillId ?? p.id;
      if (p.basePillId) link(i,'base',ref('pill',base),'PILL_MAP.basePillId');
      if (p.isWaste) source(i,p.id==='refined_waste_pill_nether'?'failed-furnace:nether-fire':'failed-furnace:'+p.id,'chance');
      else {
        const signed=!!p.basePillId && /_(warm|clear)(_|$)/.test(p.id);
        source(i,(signed?'signed-furnace:':'furnace:')+base+ (p.potency ? ':'+p.id.split('_').at(-1) : ''),'chance');
      }
      if(!p.isWaste&&!p.battleOnly&&!p.potency && PILL_MAP[p.id+'_fine']) convert(i,ref('pill',p.id+'_fine'),'combineBasePills',10);
      if(BATTLE_PILL_CONDENSATION[p.id]) convert(i,ref('pill',BATTLE_PILL_CONDENSATION[p.id]!), 'combineBasePills',10);
      if(!p.basePillId) for(const [material,amt] of Object.entries(p.ingredients)) convert(ref('herb',material),i,'herbBill:'+p.id,amt);
      if(p.hidden?.byproductHerbId) source(ref('herb',p.hidden.byproductHerbId),'recipe-byproduct:'+p.id,'fixed-if');
    }
  }
  // Explicit grants in the V21 initializer. Unit tests cross-check these against the genuine fresh snapshot.
  // Do not instantiate a new save inside a read query (log IDs may consume RNG).
  for(const [kind,id] of [
    ['resource','qi'],['resource','spirit'],['resource','spiritStones'],['resource','timeDew'],
    ['codex','codex_relic_bamboo'],['codex','codex_tech_qingyun'],
  ] as const) source(ref(kind,id),'initial-state','fixed-if');
  source(ref('herb','green_spirit_grass'),'foundation-cave','fixed-if');
  source(ref('codex','codex_herb_green'),'foundation-cave','fixed-if');
  for(const h of HERBS) {
    const seed=ref('seed',h.id), herb=ref('herb',h.id);
    link(seed,'seed-of',herb,'canPlantHerb'); convert(seed,herb,'farm-harvest');
    if(h.seedUnlockCodexId) link(seed,'gate',ref('codex',h.seedUnlockCodexId),'coin-purchase-only'); // bound stock does not need this permission
    for(const id of [h.mutatesIntoId,h.ascendedMutationId]) if(id) link(ref('herb',id),'base',herb,'possible-mutation');
  }
  for(const item of CURIOS) if(item.source!=='market')
    source(ref('curio',item.id),'reconcile:'+item.source+':'+item.threshold,'fixed-if');
  // See actual tick/settlement paths rather than treating authoring notes or a static MAP as awards.
  for (const [id,rule] of [['lotus','boss:15'],['moon','journey:moon_ferry']]) source(ref('spirit-fire',id),rule,'fixed-if');
  source(ref('star-core','boundary_core'),'first-correct-special-floor:altar','fixed-if');
  source(ref('curio','old_vault_key'),'first-correct-special-floor:treasure','fixed-if');
  source(ref('curio','altar_censer'),'first-correct-special-floor:non-altar-non-treasure','fixed-if');
  source(ref('herb','heaven_reed'),'first-upper-abyss-if-codex-undiscovered','fixed-if');
  for(const relic of all.filter(i=>i.kind==='relic'&&i.sourceGate.upperRealm&&i.sourceGate.sweepWave)) {
    source(relic,'upper-boss-dao-essence-chance:'+relic.sourceGate.sweepWave,'chance');
  }
  // Public offer clauses come from gatheringEngine. Enforcement/scope/current inventory is read
  // via gatheringView + resolveGathering, never these static discovery labels.
  for(const [kind,id,offer] of [
    ['blueprint','wind_bell_pavilion','herbalist:green'],['blueprint','taiji_pool','herbalist:aged-plot'],
    ['star-core','alchemy_core','herbalist:private-orchid'],['seed','crimson_ginseng','taoist:qi'],
    ['spirit-fire','nether','taoist:third-signed-ember'],['resource','reforgeStones','taoist:signed-after-nether'],
    ['curio','merchant_weights','taoist:private-scale'],['scroll','tech_thunder_gate','swordsman:patrol-or-eligible-original'],
    ['blueprint','sword_corridor','swordsman:private-lotus'],['resource','reforgeStones','smith:essence-or-pieces'],
    ['blueprint','thunder_hall','smith:private-thunder'],
  ] as const) source(ref(kind,id),'gathering:'+offer,'choice');
  source(ref('relic',FRAGMENT_RELIC),'forgeAncientRelic','fixed-if'); convert(ref('resource','fragments'),ref('relic',FRAGMENT_RELIC),'forgeAncientRelic');
  for(const h of ['snowbell','crimson_ginseng','immortal_peach','chaos_tea','ancient_star_lotus']) source(ref('herb',h),'clone-travel-cycle:'+h,'fixed-if');
  for(const e of JOURNEY_EVENTS) {
    source(ref('codex',e.codexId),'settleJourney:'+e.id,'choice');
    for(const choice of (e.kind==='journey'?e.choices:[{id:'bid',reward:e.reward}])) {
      const k='settleJourney:'+e.id+':'+choice.id;
      for(const id of Object.keys(choice.reward.herbs??{})) source(ref('herb',id),k,'choice');
      if(choice.reward.relicId) source(ref('relic',choice.reward.relicId),k,'choice');
    }
  }
  for (const e of SIDE_QUESTS) source(ref('codex',e.codexId),'side-quest:'+e.id,'fixed-if');
  for (const e of CONSTELLATIONS) source(ref('codex',constellationCodexId(e.id)),'lightConstellation:'+e.id,'fixed-if');
  for (const e of ENCOUNTERS) source(ref('codex',e.codexId),'encounter:'+e.id,'choice');
  for (const e of PRACTICE_TRIALS) source(ref('codex',e.codexId),'complete-trial:'+e.id,'fixed-if');
  for (const e of [...TOWER_CODEX_MILESTONES,...ABYSS_CODEX_MILESTONES]) source(ref('codex',e.id),'clear-floor:'+e.wave,'fixed-if');
  for (const e of LAWS) source(ref('codex',lawCodexId(e.id)),'comprehendLaw:'+e.id,'fixed-if');
  source(ref('codex',ASCENSION_CODEX_ID),'completeAscension','fixed-if');
  const materialId={stones:'spiritStones', spirit:'spirit', tokens:'immortalSeekTokens', 'star-shards':'starCoreShards', fragments:'fragments'} as const;
  for (const s of SYNTHESIS_RECIPES) {
    const output = s.output[0]==='reforge'?ref('resource','reforgeStones'):ref(s.output[0]==='core'?'star-core':s.output[0],s.output[1]);
    source(output,'synthesis:'+s.id,'fixed-if');
    for(const m of s.materials) {
      const input = m[0]==='blueprint'||m[0]==='herb' ? ref(m[0],m[1]) : ref('resource',materialId[m[0]]);
      convert(input,output,'synthesis:'+s.id,typeof m[1]==='number'?m[1]:m[2]);
    }
  }
  for(const r of byId.values()) { r.sources=dedup(r.sources); r.related=dedup(r.related); }
  built=true;
}
export function itemRoutes(r: ItemRef): CatalogRoute|null {
  build();const route=row(r);return route?{...route,sources:route.sources.map(s=>({...s})),related:route.related.map(e=>({...e,item:{...e.item}}))}:null;
}
export function codexFacts(i: ItemIdentity,s: {discoveredCodex:string[];realmIndex:number}) {
  if(i.kind!=='codex') return null;
  const c=CODEX_MAP[i.id],known=s.discoveredCodex.includes(i.id);
  return {known,passive:c.passiveModifier,synergies:CODEX_SYNERGIES.filter(g=>g.requiredCodexIds.includes(i.id)).map(g=>({id:g.id,
    missing:g.requiredCodexIds.filter(x=>!s.discoveredCodex.includes(x)),gate:g.minRealm??0})),physicalCopyGranted:false};
}
function groups(rows:readonly ItemIdentity[], field:'name'|'id') {
  const map=new Map<string,string[]>();
  for(const r of rows){const v=r[field];if(v)map.set(v,[...(map.get(v)??[]),keyOf(r)]);}
  return Object.fromEntries([...map].filter(([,v])=>v.length>1));
}
export function auditItemRoutes() {
  build(); const rows=listItemCatalog(); const counts:Partial<Record<K,number>>={};
  for(const r of rows) counts[r.kind]=(counts[r.kind]??0)+1;
  const origins=new Map<string,string[]>();
  for(const [group,products] of Object.entries({regular:BAZAAR_PRODUCTS,school:SCHOOL_CURATED_PRODUCTS,reservation:CURIO_RESERVATIONS,oddity:BLACK_MARKET_PRODUCTS}))
    for(const p of products) origins.set(p.id,[...(origins.get(p.id)??[]),group]);
  const edges=new Map<string,string[]>(); for(const [a,b] of edgePairs) edges.set(keyOf(a),[...(edges.get(keyOf(a))??[]),keyOf(b)]);
  // Full DFS on the production graph only. Bidirectional display/catalog links are intentionally not ingredients.
  const active=new Set<string>(),done=new Set<string>(),cycles:string[][]=[];
  function visit(k:string,path:string[]) {if(active.has(k)){cycles.push([...path.slice(path.indexOf(k)),k]);return;}if(done.has(k))return;
    active.add(k);for(const to of edges.get(k)??[])visit(to,[...path,k]);active.delete(k);done.add(k);}
  for(const k of edges.keys())visit(k,[]);
  return {total:rows.length,counts,canonicalDuplicates:rows.length-new Set(rows.map(keyOf)).size,
    sameRawId:groups(rows,'id'),sameName:groups(rows,'name'),skuAliases:Object.fromEntries([...origins].filter(([,from])=>from.length>1)),
    unverifiedSource:rows.filter(r=>!row(r)?.sources.length).map(keyOf),noDeclaredUse:rows.filter(r=>!r.uses.length).map(keyOf),
    transformationEdges:edgePairs.length,cycles};
}
