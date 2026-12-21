import { noteTrail28 } from './trail28'
import { readFittedBuild } from '../combat/fitted'
import { rememberOriginal24 } from './journal'
import { noteMemory26, type RescueWitness26 } from './memory26'
import { Math_min, Object_values } from '../../../data/natalCraft/builtinRules';
import { K_archetype, K_ascensionCount, K_combatMastery, K_daoEvidence, K_equippedTechniques, K_includes, K_items, K_length, K_mainTechniqueId, K_methods, K_reincarnationCount, K_relicLifetime, K_relicSpiritExp, K_slots, K_species, K_spirit, V_relic_silk_sword, V_sword } from '../../../data/natalCraft/compactKeys';
import type { GameState } from '../../../types/game'
import { TECHNIQUE_MAP } from '../../../data/relicsAndTechniques'
import { body23, readLifetime } from './core'

/** Irrefutable participation is the verified tower settlement, not an inventory row or a trial preview. */
export function recordBattleUse(before:GameState,after:GameState,originalIds:readonly string[],wonFloor?:number,firstKills?:ReadonlyMap<string,string>,rescue?:{floor:number;witness:RescueWitness26},actualHit=true):Partial<GameState>{
 if(before[K_reincarnationCount]!==after[K_reincarnationCount]||before[K_ascensionCount]!==after[K_ascensionCount]||!originalIds[K_length])return {}
 const b=readLifetime(after),old=readLifetime(before)
 let changed=false
 const fitted=firstKills&&before.relicLifetime?.contract?readFittedBuild(before):undefined
 const heat={...after[K_relicSpiritExp]}
 for(const id of new Set(originalIds)){
  const o=b[K_items].find(i=>i.id===id)
  if(!o||!body23(o)||!old[K_items].some(i=>i.id===id&&body23(i))||!Object_values(old[K_slots])[K_includes](id))continue
  if(rescue?.witness.objectId===id&&!o.memory26?.rescue){
   const {objectId:_,...fact}=rescue.witness
   noteMemory26(o,before,'rescue',{...fact,floor:rescue.floor});changed=true
  }
  if(!actualHit)continue
  if(firstKills&&wonFloor===undefined)noteTrail28(o,before,'setback','tower:nonvictory')
  // A rehearsal is never passed here. An installed source is refundable again
  // after removing it only if the paid hand did not actually fight with it.
  if(fitted?.objectId===id)for(const r of o.scars)if(fitted.sources.includes(r.id))delete r.undo
  if(wonFloor!==undefined)rememberOriginal24(o,before,'win','tower:'+wonFloor)
  const first=firstKills?.get(id);if(first)rememberOriginal24(o,before,'kill',first)
  o.used=Math_min(1_000_000,o.used+1);changed=true
  if(o[K_spirit]<2500)o[K_spirit]=Math_min(2500,o[K_spirit]+1)
  if(Object_values(b[K_slots])[K_includes](o.id))heat[o[K_species]]=o[K_spirit]
  const t=before[K_mainTechniqueId]
  if(o[K_species]===V_relic_silk_sword&&t&&TECHNIQUE_MAP[t]?.[K_archetype]===V_sword&&before[K_equippedTechniques][K_includes](t)&&
   (after[K_daoEvidence][K_combatMastery]?.[t]??0)>(before[K_daoEvidence][K_combatMastery]?.[t]??0)&&!b[K_methods][K_includes]('silk-tether'))b[K_methods].push('silk-tether')
 }
 return changed?{[K_relicLifetime]:{...b,rev:b.rev+1},[K_relicSpiritExp]:heat}:{}
}
/** Separate post-mastery phase: never increments the object's use count or pays another reward. */
export function recordBattlePractice(before:GameState,after:GameState,originalIds:readonly string[]):Partial<GameState>{
 const t=before[K_mainTechniqueId]
 if(!t||TECHNIQUE_MAP[t]?.[K_archetype]!==V_sword||!before[K_equippedTechniques][K_includes](t)||
   (after[K_daoEvidence][K_combatMastery]?.[t]??0)<=(before[K_daoEvidence][K_combatMastery]?.[t]??0)||
   before[K_reincarnationCount]!==after[K_reincarnationCount]||before[K_ascensionCount]!==after[K_ascensionCount])return {}
 const b=readLifetime(after),was=readLifetime(before)
 if(b[K_methods][K_includes]('silk-tether')||!originalIds.some(id=>Object_values(was[K_slots])[K_includes](id)&&
   b[K_items].some(o=>o.id===id&&o[K_species]===V_relic_silk_sword&&body23(o))))return {}
 b[K_methods].push('silk-tether');return {[K_relicLifetime]:{...b,rev:b.rev+1}}
}
