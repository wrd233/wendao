import { Array_isArray, Object_assign, Object_entries, Object_hasOwn, Object_values } from '../../../data/natalCraft/builtinRules';
import { K_affixes, K_awardReceipts, K_carryWitness, K_contract, K_entries, K_equippedBySlot, K_equippedRelics, K_eventKey, K_every, K_filter, K_flatMap, K_floor, K_history, K_holder, K_includes, K_innate, K_inscription, K_items, K_length, K_lives, K_methods, K_natalWeaponId, K_ownedRelics, K_owner, K_phantomRelicIds, K_phase, K_refinement, K_relicId, K_relicLifetime, K_relicSpiritExp, K_sectTeaching, K_slice, K_slots, K_source, K_sourceId, K_species, K_spirit, K_stars, K_starterReplicaIds, K_startsWith, K_students, K_swordSpirit, V_absent, V_affixes, V_boundSwordSpirits, V_inscription, V_projection, V_relicAffixes, V_relicInscriptions, V_relicLockedAffix, V_relicRefineLevels, V_relicSpiritExp, V_relicStars, V_spirit, V_stars, V_string, V_swordSpirit, V_weaponForgeTier } from '../../../data/natalCraft/compactKeys';
import { rememberOriginal24 } from './journal'
import { admitted27, mark27 } from '../../treasures27/aspect'
import { EQUIPMENT_SLOTS } from '../../../data/gearSets'
import { RELIC_MAP } from '../../../data/relicsAndTechniques'
import type { GameState } from '../../../types/game'
import type { Lifetime23,Original23 } from './types'

const self='self'
export const owned23=(o:Original23)=>o[K_owner]===self&&o[K_phase]!==V_absent
export const inHand=(o:Original23)=>owned23(o)&&o[K_holder]===self
const kept23=(o:Original23)=>owned23(o)&&(o[K_holder]===self||o[K_holder]?.[K_startsWith]('sect:'))
export const body23=(o:Original23)=>inHand(o)&&o[K_phase]==='body'
export const wearable23=(o:Original23)=>inHand(o)&&o.form===o[K_species]
const own=(b:Lifetime23,k:string)=>b[K_items][K_filter](o=>o[K_species]===k&&inHand(o))
// undefined: no proved carry. null: more than one candidate, never pick a sibling.
export function awaitingOriginal24(b:Lifetime23|undefined,k:string) {
 let match:Original23|undefined
 for(const o of b?.items??[])if(o.species===k&&inHand(o)&&o.phase==='projection'&&o.carryWitness){
  if(match)return null
  match=o
 }
 return match
}
export const ambiguous23=(s:{relicLifetime?:Lifetime23},k:string)=>
 !!s[K_relicLifetime]&&own(s[K_relicLifetime],k)[K_length]>1
export function resolveOriginal(b:Lifetime23,id:string){
 const exact=b[K_items].find(o=>o.id===id); if(exact)return exact
 const options=own(b,id); return options[K_length]===1?options[0]:null
}
export function newOriginal(b:Lifetime23,species:string,source:string,innate='ordinary'):Original23 {
 return {id:'r'+(b.seq+1),[K_species]: species,[K_source]: source,[K_innate]: innate,form:species,[K_owner]:self,[K_holder]:self,[K_phase]:'body',used:0,[K_stars]:1,refine:0,forge:0,[K_spirit]:0,scars:[]}
}
// The same ordered projection serves legacy imports and outward species statistics.
const trainingFields = [[V_relicStars,V_stars,1],[V_relicRefineLevels,'refine',0],
 [V_relicSpiritExp,V_spirit,0],[V_weaponForgeTier,'forge',0],[V_relicInscriptions,V_inscription],
 [V_relicLockedAffix,'lockedAffix'],[V_boundSwordSpirits,V_swordSpirit],[V_relicAffixes,V_affixes]] as const
function withLegacy(s:GameState,o:Original23){
 if(o[K_phase]==='replica')return
 const row=o as unknown as Partial<Record<keyof Original23,unknown>>, k=o[K_species]
 for(const [field,key,defaultValue] of trainingFields){
  const value=s[field][k]
  row[key]=defaultValue===undefined?value:value??defaultValue
 }
}
function legacy(s:GameState,b:Lifetime23,k:string,initial:boolean){
 const o=newOriginal(b,k,'unknown')
 if(initial)o.id='old:'+k
 else b.seq++
 o[K_phase]=s[K_starterReplicaIds][K_includes](k)?'replica':s[K_phantomRelicIds][K_includes](k)?V_projection:'body'
 const student=Object_entries(s[K_sectTeaching]).find(([,v])=>v[K_relicId]===k)
 if(student)o[K_holder]='sect:'+student[0]
 const find=s[K_lives]?.finds?.[k];if(find)o[K_source]='tower:'+find[K_floor]+':year:'+find.year
 withLegacy(s,o);b[K_items].push(o);return o
}
function represented(b:Lifetime23,k:string){
 const a=own(b,k)
 return a.find(o=>Object_values(b[K_slots])[K_includes](o.id))??a.find(o=>o.id===b.focus?.[k])??(a[K_length]===1?a[0]:undefined)
}
/** A pure view. Unknown old history remains unknown. No save is created merely by opening a book. */
export function readLifetime(s:GameState):Lifetime23 {
 const initial=!s[K_relicLifetime]
 const b:Lifetime23=s[K_relicLifetime]?structuredClone(s[K_relicLifetime]):{v:1,seq:0,rites:0,rev:0,[K_items]:[],[K_slots]:{},[K_contract]:null,[K_methods]:[]}
 for(const k of new Set(s[K_ownedRelics])){
  if(!Object_hasOwn(RELIC_MAP,k))continue
  if(!b[K_items].some(o=>o[K_species]===k&&kept23(o)))legacy(s,b,k,initial)
  if(!initial){
   const live=own(b,k)
   if(live[K_length]===1)withLegacy(s,live[0])
   else {
    // Only real occupied seats earn idle warmth. A focus, history row, or unworn twin earns none.
    const worn=live.find(o=>EQUIPMENT_SLOTS.some(slot=>b[K_slots][slot]===o.id&&s[K_equippedBySlot][slot]===k))
    if(worn&&s[K_relicSpiritExp][k]!==undefined)worn[K_spirit]=s[K_relicSpiritExp][k]
   }
  }
 }
 if(!initial){
  // An old authorized sale/dissolution may still affect an unencumbered single. Never resurrect it.
  for(const o of b[K_items])if(inHand(o)&&!s[K_ownedRelics][K_includes](o[K_species])){
   o[K_holder]=null;o[K_phase]=V_absent;if(b[K_contract]===o.id)b[K_contract]=null
   if(b.focus?.[o[K_species]]===o.id)delete b.focus[o[K_species]]
   if(b.carry?.[o[K_species]]===o.id)delete b.carry[o[K_species]]
  }
 }
 // Loan through the existing sect-teaching action has its own authoritative holder. Never elect one of a group.
 for(const k of new Set(s[K_ownedRelics])){
  const rows=b[K_items][K_filter](o=>o[K_species]===k&&kept23(o))
  const to=Object_entries(s[K_sectTeaching]).find(([,v])=>v[K_relicId]===k)?.[0]
  if(rows[K_length]===1&&(to||rows[0][K_holder]?.[K_startsWith]('sect:')))rows[0][K_holder]=to?'sect:'+to:self
 }
 if(initial&&s[K_lives]){
  for(const p of [...s[K_lives][K_students],...s[K_lives][K_history][K_flatMap](h=>h[K_students])]){
   const g=p.gift;if(!g||!Object_hasOwn(RELIC_MAP,g.id))continue
   const o=newOriginal(b,g.id,'pupil-gift:'+g.uid);o.id='gift:'+g.uid
   o[K_owner]='pupil:'+p.id;o[K_holder]=s[K_lives][K_students].some(x=>x.id===p.id)?o[K_owner]:null;o[K_phase]=o[K_holder]?'body':V_absent
   Object_assign(o,{[K_stars]:g[K_stars],refine:g[K_refinement],forge:g.forge,[K_spirit]:g[K_spirit],...(g[K_inscription]&&{[K_inscription]:g[K_inscription]}),...(g[K_affixes]&&{[K_affixes]:g[K_affixes]}),...(g[K_swordSpirit]&&{[K_swordSpirit]:g[K_swordSpirit]})});b[K_items].push(o)
  }
 }
 for(const slot of EQUIPMENT_SLOTS){
  const k=s[K_equippedBySlot][slot],o=b[K_items].find(i=>i.id===b[K_slots][slot])
  if(k&&o?.[K_species]===k&&wearable23(o))continue
  delete b[K_slots][slot]
  if(k){const unique=resolveOriginal(b,k);if(unique&&wearable23(unique)&&!Object_values(b[K_slots])[K_includes](unique.id))b[K_slots][slot]=unique.id}
 }
 if(initial&&s[K_natalWeaponId])b[K_contract]=resolveOriginal(b,s[K_natalWeaponId])?.id??null
 // The old sword art kept a species flag. Only a single identifiable body may
 // inherit it: a different twin/gift/replica must not become a nine-guard blade.
 for(const k of s.swordTrials?.nineThunderRelics??[]){
  const rows=b.items.filter(o=>o.species===k)
  if(rows.some(o=>o.guardedNine)||b.unassignedNine?.includes(k))continue
  if(rows.length===1&&(rows[0].phase==='body'||rows[0].carryWitness&&rows[0].phase==='projection'))rows[0].guardedNine=true
  else if(Object.hasOwn(RELIC_MAP,k))(b.unassignedNine??=[]).push(k)
 }
 const oath=b[K_contract]&&b[K_items].find(o=>o.id===b[K_contract]);if(oath)oath.bonded=true
 return b
}
// Project only the exact represented object to the unchanged species-keyed sword
// battle/ladder API. The receipt on the original survives every change of seats.
function guardProjection(s:GameState,b:Lifetime23){
 const prior=s.swordTrials?.nineThunderRelics
 if(!prior)return
 const slots=Object.values(b.slots)
 const present=[...new Set(b.items.filter(o=>o.guardedNine).map(o=>o.species))].filter(k=>{
  const actual=b.items.find(o=>o.species===k&&slots.includes(o.id))??
    b.items.find(o=>o.species===k&&o.id===b.contract)??represented(b,k)
  return actual?.guardedNine&&wearable23(actual)&&(actual.phase==='body'||actual.carryWitness)
 })
 if(prior.length!==present.length||prior.some(k=>!present.includes(k)))return {...s.swordTrials,nineThunderRelics:present}
}
export function reconcileGuardView24(s:GameState):GameState{
 if(!s.relicLifetime||(!s.swordTrials?.nineThunderRelics?.length&&!s.relicLifetime.items.some(o=>o.guardedNine)))return s
 const b=readLifetime(s),trials=guardProjection(s,b)
 return trials?{...s,relicLifetime:b,swordTrials:trials}:s
}
export function projectLifetime(s:GameState,b:Lifetime23):Partial<GameState>{
 const still=new Set(b[K_items][K_filter](kept23).map(o=>o[K_species]))
 const allOfPhase=(phase:Original23['phase'])=>[...still][K_filter](k=>{
  const a=own(b,k);return a[K_length]>0&&a[K_every](o=>o[K_phase]===phase)
 })
 const by={...s[K_equippedBySlot]};for(const slot of EQUIPMENT_SLOTS)by[slot]=b[K_items].find(o=>o.id===b[K_slots][slot]&&wearable23(o))?.[K_species]??null
 const patch:Partial<GameState>={[K_relicLifetime]:{...b,rev:b.rev+1},[K_ownedRelics]:[...new Set([...s[K_ownedRelics][K_filter](k=>still.has(k)),...still])],[K_equippedBySlot]:by,[K_equippedRelics]:[...new Set(Object_values(by)[K_filter]((x):x is string=>!!x))],
   // An unworn oath remains in the compact record. Do not give its old species-keyed passive to a sibling in the active slot.
   [K_natalWeaponId]:b[K_items].find(o=>o.id===b[K_contract]&&wearable23(o)&&(o[K_phase]==='body'||o[K_phase]===V_projection&&o[K_carryWitness])&&!b[K_items].some(i=>i.id!==o.id&&i[K_species]===o[K_species]&&Object_values(b[K_slots])[K_includes](i.id)))?.[K_species]??null,
   [K_phantomRelicIds]:allOfPhase(V_projection),
   [K_starterReplicaIds]:[...s[K_starterReplicaIds][K_filter](k=>!Object_hasOwn(RELIC_MAP,k)),...allOfPhase('replica')]}
 const guards=guardProjection(s,b);if(guards)patch.swordTrials=guards
 const seats=new Map([...new Set([...s[K_ownedRelics],...still])].map(k=>[k,represented(b,k)]))
 for(const [field,key] of trainingFields){
  const table:Record<string,unknown>={...s[field]}
  for(const [k,o] of seats){
   if(o?.[K_phase]==='replica')continue // stored historical progress under a replica is not its own investment
   const value=o?.[key]
   if(value===undefined||(!value&&key!=='lockedAffix'&&!Object_hasOwn(table,k)))delete table[k];else table[k]=value
  }
  Object_assign(patch,{[field]:table})
 }
 return patch
}
export type Origin23 = Readonly<{source:'tower'|'sweep'|'arena';sourceId:string;eventKey:string}>
/** Called inside an existing award only. The origin never authorizes payment. */
export function noteAward23(before:GameState,patch:Partial<GameState>,ids:readonly string[],origin?:Origin23):Partial<GameState>{
 if(!ids[K_length]||!Array_isArray(before[K_ownedRelics])||!before[K_equippedBySlot]||!before[K_sectTeaching])return {}
 const b=readLifetime(before),after={...before,...patch}
 let changed=false
 for(const [i,k] of ids[K_entries]()){
  if(!Object_hasOwn(RELIC_MAP,k)||!after[K_ownedRelics][K_includes](k))continue
  const a=own(b,k)
  const waiting=awaitingOriginal24(b,k)
  if(waiting){
   waiting.phase='body';delete waiting.carryWitness
   rememberOriginal24(waiting,before,'redeem',origin?origin.source+':'+origin.sourceId+':'+origin.eventKey:'unknown')
   if(origin){
    const key=[origin[K_source],origin[K_sourceId],origin[K_eventKey]].join(':')
    if(key[K_length]<=160&&new TextEncoder().encode(key).byteLength<=160&&!b[K_awardReceipts]?.[K_includes](key))b[K_awardReceipts]=[...(b[K_awardReceipts]??[])[K_slice](-255),key]
   }
   changed=true;continue
  }
  if(a.some(o=>o[K_phase]==='body'))continue
  const old=a[K_length]===1?a[0]:undefined
  const source=origin&&['tower','arena','sweep'][K_includes](origin[K_source])&&typeof origin[K_sourceId]===V_string&&origin[K_sourceId][K_length]<=80&&typeof origin[K_eventKey]===V_string&&origin[K_eventKey][K_length]<=160?origin[K_source]+':'+origin[K_sourceId]+':'+origin[K_eventKey]+':'+i:'unknown'
  if(source!=='unknown'&&b[K_items].some(o=>o[K_source]===source))continue
  // A second escrow is paid for by the actual two-object award, never offered as general inventory.
  const pay=b.pledge28,box=b.custody28
  if(pay&&box&&!box.second&&box.original.id===pay.first&&b.items.length===512&&
     b.seq===pay.seq+1&&b.rev>=pay.rev&&b.rev<=pay.rev+1&&k+'|'+source===pay.keys[1]&&
     b.items.some(x=>x.id==='r'+b.seq&&x.species+'|'+x.source===pay.keys[0])){
   const i=b.items.findIndex(x=>x.id===pay.id),held=b.items[i]
   if(held&&held.owner==='self'&&(held.phase==='absent'||body23(held)&&b.items.some(x=>x!==held&&x.species===held.species&&body23(x)))&&
      !held.carryWitness&&b.contract!==held.id&&b.epochOriginal!==held.id&&!Object_values(b.slots).includes(held.id)&&
      !Object_values(b.carry??{}).includes(held.id)&&!before.inheritedRelicIds.includes(held.species)&&
      !before.trials.activeId&&!before.pendingRelicRoll&&!before.refiningTrial&&!before.lives?.plan.gift&&!Object_values(before.sectTeaching).some(x=>x.relicId===held.species)&&
      !b.items.some(x=>x.study26?.lessons.some(l=>l.originId===held.id))){
    b.items.splice(i,1);box.second={original:held,life:before.reincarnationCount+1,epoch:before.ascensionCount}
    if(b.focus?.[held.species]===held.id)delete b.focus[held.species]
    delete b.pledge28
   }
  }
  const o=newOriginal(b,k,source);b.seq++
  // The existing award source names the event; roll on family and generation, never array position,
  // lane, floor, or a minted ID. Redeeming a witnessed object above never reaches this point.
  if(origin?.source==='tower'&&source!=='unknown'&&admitted27(before,k,origin.sourceId,origin.eventKey)){
   const aspect=mark27(before,b,k);if(aspect)o.aspect27=aspect
  }
  rememberOriginal24(o,before,'acquire',source)
  if(old){old[K_phase]=V_absent;old[K_holder]=null
    for(const slot of EQUIPMENT_SLOTS)if(b[K_slots][slot]===old.id)b[K_slots][slot]=o.id
    if(b[K_contract]===old.id)b[K_contract]=null
  }
  withLegacy(after,o)
  b[K_items].push(o);changed=true
 }
 if(!changed)return {}
 const guards=guardProjection(after,b)
 return {[K_relicLifetime]:{...b,rev:b.rev+1},...(guards&&{swordTrials:guards})}
}
