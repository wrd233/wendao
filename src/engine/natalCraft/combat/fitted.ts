import { Array_isArray, Number_isSafeInteger, Object_entries, Object_hasOwn, Object_values } from '../../../data/natalCraft/builtinRules';
import { K_branches, K_capacity, K_contract, K_filter, K_holder, K_includes, K_items, K_length, K_natalWeaponId, K_objectId, K_ownedRelics, K_payload, K_relicId, K_relicLifetime, K_sectTeaching, K_shape, K_slots, K_sources, K_species, K_triggers, V_boolean, V_crossing, V_filament, V_origin, V_string, V_thunder } from '../../../data/natalCraft/compactKeys';
// Hot entry: created once at battle setup. No workshop/ledger/replay/UI import.
// The compact saved plan is NOT itself an authorization to use the thing.
import type { GameState } from '../../../types/game'
import { body23 } from '../lifetime/core';
import { wornOriginals23 } from '../growth/battle'
import type { Lifetime23, Original23 } from '../lifetime/types'
import { CARRIERS, type Species } from './carriers'
import type { CraftBuild, Shape, ShapeIssue } from './shaping'

export const forgeOccupancy23=(a:Readonly<Shape>)=>1+Number(a[K_payload]===V_thunder)+a[K_branches]+Number(a.tether)+a.hold+Number(a.route===V_crossing||a.route==='fold')+Number(a.timing==='counterbeat')+Number(a.edge==='wedge')
export function forgeGeometry23(species:string,a:Readonly<Shape>,sources:readonly string[]):ShapeIssue|null {
  const carrier=Object_hasOwn(CARRIERS,species)?CARRIERS[species as Species]:null
  if(!carrier)return 'unknown-carrier'
  if(!a||!['native',V_thunder][K_includes](a[K_payload])||![V_origin,'crowd','threat','relay'][K_includes](a.aim)||
    ![0,1,2][K_includes](a.hold)||![0,1,2][K_includes](a[K_branches])||typeof a.tether!==V_boolean||
    (a.route!==undefined&&!['sealed',V_crossing,'fold'][K_includes](a.route))||
    (a.timing!==undefined&&!['steady','counterbeat'].includes(a.timing))||
    (a.edge!==undefined&&a.edge!=='wedge'))return 'invalid'
  if(!(carrier[K_triggers] as readonly string[])[K_includes](a.trigger))return a.trigger==='child-impact'?'self-trigger':'wrong-beat'
  if(a.aim==='relay' && !a.tether)return 'needs-tether'
  if(a.timing==='counterbeat'){
    if(!a.hold)return 'needs-hold'
    if(!['outward','return','impact','reservoir'].includes(a.trigger))return 'wrong-beat'
  }
  if(a[K_branches]>0&&!['bamboo',V_filament,'vessel'][K_includes](carrier.body)||
    (a.route===V_crossing||a.route==='fold')&&!['bamboo',V_filament][K_includes](carrier.body))return 'no-flex'
  if(!Array_isArray(sources)||sources.some(x=>typeof x!==V_string||!x.trim())||
    new Set(sources).size!==sources[K_length]||a[K_payload]==='native'&&sources[K_length])return 'bad-source'
  if(a[K_payload]===V_thunder&&!sources[K_length])return 'no-storm'
  return forgeOccupancy23(a)>carrier[K_capacity]?'no-room':null
}
export function forgeAuthority23(s:GameState,b:Lifetime23,o:Original23):string|null {
  if(!body23(o)||o.form!==o[K_species])return 'not-held-body'
  if(Object_entries(s[K_sectTeaching]).some(([id,t])=>t[K_relicId]===o[K_species]&&
    !b[K_items].some(other=>other.id!==o.id&&other[K_species]===o[K_species]&&other[K_holder]==='sect:'+id)))return 'loan-unresolved'
  if(!s[K_ownedRelics][K_includes](o[K_species]))return 'not-owned'
  if(!Number_isSafeInteger(o.used)||o.used<=0)return 'unused'
  if(b[K_contract]!==o.id||s[K_natalWeaponId]!==o[K_species])return 'unbound'
  // Share the real gear slot, equipped-list and active trial cap, rather than granting deep
  // shaping merely because a raw slot string happens to contain this ID.
  return Object_values(b[K_slots])[K_filter](k=>k===o.id)[K_length]===1&&
    wornOriginals23(s[K_relicLifetime]===b?s:{...s,[K_relicLifetime]:b}).some(x=>x.id===o.id)?null:'unworn'
}
export function buildFor23(o:Original23,shape:Shape,sources:readonly string[]):CraftBuild {
  return {schema:'isolated-tower-1',[K_objectId]:o.id,person:'self',[K_species]:o[K_species] as Species,[K_shape]:{...shape},
    [K_sources]:[...sources].sort(),signature:'fitted:'+o.id,cost:{},occupancy:forgeOccupancy23(shape)}
}
export function readFittedBuild(s:GameState):CraftBuild|undefined {
  const b=s[K_relicLifetime],o=b?.[K_contract]?b[K_items].find(x=>x.id===b[K_contract]):undefined
  const fitted=o?.installed
  if(!b||!o||!fitted||forgeAuthority23(s,b,o)||forgeGeometry23(o[K_species],fitted[K_shape],fitted[K_sources]))return
  const taken=new Set(o.scars[K_filter](x=>x.choice==='taken').map(x=>x.id))
  if(fitted[K_sources].some(id=>!taken.has(id)))return
  return buildFor23(o,fitted[K_shape],fitted[K_sources])
}
