/** Load on demand for a requested relic, not at boot. This module never issues rewards,
 * opens a letter, selects a choice, rolls a battle, or changes a tracked target. */
import { ARENA_MASTERS, ARENA_UNLOCK_REALM } from '../../data/arena';
import { RELICS, RELIC_MAP } from '../../data/relicsAndTechniques';
import { isStock, ore } from '../../data/natalCraft/lifetimeGrowth/templates';
import type { GameState } from '../../types/game';
import { requiresCrownPact } from '../arenaRules';
import { readArenaItemSource } from '../battleRewards/arenaSources';
import { readArenaRelicChance27 } from '../battleRewards/encounter23';
import { readMaterialRoutes25 } from '../battleRewards/sources25';
import { getItemAvailability } from '../itemAvailability';
import { applyLifetime } from '../natalCraft/lifetime/actions';
import { readLifetime } from '../natalCraft/lifetime/core';
import { sourceKey26 } from '../natalCraft/research/fitted26';
import { resolveGearMechanisms } from '../towerInk/attunement';
import { readArenaRoutes27 } from './arenaRoutes';
import { drawDistribution27 } from './catalogOdds';
import { supplyCatalog27 } from './catalogSupply';
import { towerCatalog27 } from './catalogTower';
import type { CatalogContext27, RelicRoute27 } from './catalogTypes';
export type { CatalogContext27, RelicRoute27, OfferState27 } from './catalogTypes';

function readCatalogEntry(s:GameState,k:string,ctx:CatalogContext27,odds:ReadonlyMap<string,number>){
  const r=RELIC_MAP[k],book=readLifetime(s),tower=towerCatalog27(s,k);
  const sources:RelicRoute27[]=[...tower.rows,...supplyCatalog27(s,k,ctx,odds)];
  const arena=readArenaItemSource('relic',k)!;
  for(const m of ARENA_MASTERS){
    const fixed=arena.fixedMasters.includes(m.id);
    if(!fixed&&!arena.stage)continue;
    const pacts=requiresCrownPact(m.id)?['realm_sync' as const]:[];
    const offer=readArenaRelicChance27(s,m.id,k,pacts);
    const state=offer.kind==='fixed'?'available':offer.kind==='none'?'closed':'opportunity';
    sources.push({channel:fixed?'arena-fixed':'arena-linked',action:'startArenaEncounter',state,
      stage:'realm '+ARENA_UNLOCK_REALM+' plus native '+m.tier+' tier gate',enemy:m.id,probability:offer.probability,basis:offer.reason+(offer.kind==='weighted'?': public weight, not prediction of seeded result':''),
      limit:'full native victory entitlement; a signed repeat material deal is not a repeat original; crown pact if required',
      destination:offer.kind==='choice'?'visible choice only; no new original until explicitly selected':
        fixed?'native prize, duplicate conversion or carry redemption':'winnable original only after genuine eligible full victory',
      gate:{pacts,kind:offer.kind,numerator:offer.numerator,denominator:offer.denominator,
        earliestFrontier:fixed?null:arena.stage?.eligibleTowerFrontier,upperOnly:!fixed&&arena.stage?.upperOnly}});
  }
  const towerMechanisms=new Set<string>();
  resolveGearMechanisms(s,(key,source,id)=>{if(source==='relic'&&id===k)towerMechanisms.add(key);});
  const originals=book.items.filter(o=>o.species===k).map(o=>{
    const seat=Object.entries(book.slots).find(([,id])=>id===o.id)?.[0]??null;
    const selfBody=o.phase==='body'&&o.owner==='self'&&o.holder==='self';
    const equip=applyLifetime(s,{kind:'equip',id:o.id,slot:r.slot});
    return {id:o.id,species:k,owner:o.owner,holder:o.holder,phase:o.phase,source:o.source,form:o.form,seat,
      selfBody,pendingSameOriginal:o.carryWitness===true&&o.phase==='projection',
      nativeEquipNow:equip.ok,alreadyInNativeSeat:seat===r.slot,blocked:equip.ok?null:equip.reason,
      towerMechanismWitness:seat&&selfBody?[...towerMechanisms]:[]};
  });
  for(const o of originals){
    if(o.phase==='body'&&o.holder?.startsWith('pupil:')){
      const returned=applyLifetime(s,{kind:'return',id:o.id});
      sources.push({channel:'lineage-return',action:'previewOriginalAction23 / commitOriginalAction23',stage:'a living current pupil holds this named item',
        state:returned.ok?'available':'held',probability:returned.ok?1:0,basis:returned.ok?'recorded loan; same teacher-owned ID':returned.reason,
        limit:'return outstanding loan only; gifts are not retractable',destination:'same ID back from named holder; never a new reward',
        gate:{objectId:o.id,owner:o.owner,holder:o.holder}});
    }
    if(o.pendingSameOriginal)sources.push({channel:'carry-redemption',action:'native next admitted receipt for same species',stage:'witnessed prior-life carry',
      state:'opportunity',probability:null,basis:'next independent admitted source still required; multiple pending bodies are ambiguous',
      limit:'only one identified prior body can be rematerialized; no tier or reward reroll',destination:'same carried ID',gate:{objectId:o.id}});
  }
  const holding=originals.some(o=>o.selfBody)?'held-body':originals.some(o=>o.phase==='body'&&o.holder!==null)?'held-elsewhere':
    originals.some(o=>o.pendingSameOriginal)?'awaiting-same-original':originals.some(o=>o.phase==='replica'||o.phase==='projection')?'representation-only':'no-current-body';
  // Native serialization accepts 512 physical rows. A source that would append
  // another row is not a successful, restorable acquisition, even if an older
  // pure calculator could still produce such a patch. Duplicate and carry
  // redemption do not append a row. Do not sell/reclaim an object for the user.
  const appendBlocked=book.items.length>=512&&!originals.some(o=>o.selfBody)&&
    originals.filter(o=>o.pendingSameOriginal&&o.holder==='self'&&o.owner==='self').length!==1;
  if(appendBlocked)for(const route of sources){
    if(route.channel==='lineage-return'||route.channel==='carry-redemption')continue;
    if(['available','opportunity','recoverable'].includes(route.state)){
      route.gate={...route.gate,sourceStatus:route.state,blocked:'original-capacity',capacityLimit:512};
      route.state='closed';route.probability=0;
    }
  }
  const knownInCodex=s.discoveredCodex.includes(r.codexId),historical=s.historicalRelics.includes(k);
  const access=holding==='held-body'
    ? originals.some(o=>o.selfBody&&(o.nativeEquipNow||o.towerMechanismWitness.length>0))?'available-body':'held-but-unavailable'
    :holding==='held-elsewhere'?'held-but-unavailable':holding==='awaiting-same-original'?'carry-pending':
      holding==='representation-only'?'representation-only':historical?'historic-only':knownInCodex?'rumour-only':'undiscovered';
  const material=isStock(k)?ore[k]:null;
  const seed=material?getItemAvailability(s,'seed',material):null;
  const plot=seed?.use.find(x=>x.mode==='sequence'&&x.action==='plant');
  const farm=seed?{safeNow:!!plot?.ready&&!seed.cropReplaced,cost:seed.needed.seedStones??null,
    cropReplaced:seed.cropReplaced??null,blockers:seed.blockers}:null;
  return {species:k,studyHand:sourceKey26(k),slot:r.slot,knownInCodex,historical,access,
    holding,originals,recovery:tower.recovery,sources,material,materialSources:material?readMaterialRoutes25(s,material):null,
    arenaMaterials:material?readArenaRoutes27(s,material):[],farm,
    nonSources:['codex-read','teaching-and-study','formation-loan','trial-preview','unconfirmed-reward','ordinary-monster-kill','inherited-projection'] as const};
}
export function readRelicSources27(s:GameState,species:string,ctx:CatalogContext27={}){
  return Object.hasOwn(RELIC_MAP,species)?readCatalogEntry(s,species,ctx,drawDistribution27(s)):null;
}
/** Deliberately an explicit offline/report request, not a render-loop subscription. */
export function readRelicCatalog27(s:GameState,ctx:CatalogContext27={}){
  const odds=drawDistribution27(s);
  return RELICS.map(r=>readCatalogEntry(s,r.id,ctx,odds));
}
