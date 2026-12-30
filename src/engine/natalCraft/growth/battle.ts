import { K_completed, K_contract, K_equippedBySlot, K_equippedRelics, K_every, K_includes, K_innate, K_inscription, K_items, K_legendaryEffect, K_length, K_maxEquippedRelics, K_ownedRelics, K_realmIndex, K_relicLifetime, K_slots, K_species, K_trials, V_kill_shield, V_relic_earth_seal, V_relic_water_mirror, V_relic_wooden_sword, V_stone_rain, V_thunder_echo } from '../../../data/natalCraft/compactKeys';
// Hot path: only read when sealing an actual fight. No forge, prices, allocations of originals or Store imports.
import { RELIC_MAP } from '../../../data/relicsAndTechniques'
import type { GameState } from '../../../types/game'
import { gearSlots, isMainWeapon } from '../../gearSetEngine'
import { activePracticeTrial } from '../../trialEngine'
import { enhanceBonusFor, enhanceMultiplierFor } from './training'
import { temper25 } from './temper'
import { aspect27 } from '../../treasures27/aspect'
import { body23, readLifetime } from '../lifetime/core'
import type { Original23 } from '../lifetime/types'

const ORIGINAL_STAR_MULT = [1, 1, 1.35, 1.85, 2.55, 3.55] as const
export function originalStarMultiplier(stars = 1): number {
 const clamped = Math.max(1, Math.min(5, Math.floor(stars)))
 return ORIGINAL_STAR_MULT[clamped]
}

export type FreeLink='storm-redirect'|'wood-ward'|'ground-seal'
type Pair=readonly [string,string]
export interface GrowthBattle {
 carriers:{id:string;species:string;trait:string;aspect27?:1|2}[]
 links:FreeLink[]
 contributors:Partial<Record<FreeLink,Pair>>
}
function worn(s:GameState) {
 const b=s[K_relicLifetime]
 if(!b)return []
 const cap=activePracticeTrial(s)?.rules[K_maxEquippedRelics]??5
 const rows:Original23[]=[]
 for(const pos of gearSlots(s,s[K_trials][K_completed])){
  const oid=b[K_slots][pos],sp=s[K_equippedBySlot][pos]
  if(!sp||!oid||rows[K_length]>=cap||rows.some(x=>x.id===oid)||!s[K_equippedRelics][K_includes](sp)||!s[K_ownedRelics][K_includes](sp))continue
  const o=b[K_items].find(x=>x.id===oid),r=RELIC_MAP[sp]
  if(!o||!r||o[K_species]!==sp||!body23(o)||o.form!==sp||
    (pos==='natal'?s[K_realmIndex]<6&&b[K_contract]!==oid:r.slot!==pos))continue
  rows.push(o)
 }
 return rows
}
export {worn as wornOriginals23}
export function readGrowthBattle(s:GameState):GrowthBattle {
 const out:GrowthBattle={carriers:[],links:[],contributors:{}}
 if(!s[K_relicLifetime])return out
 const os=worn(s)
 out.carriers=os.map(o=>{
  const aspect=aspect27(o)
  return {id:o.id,species:o.species,trait:o.innate,...(aspect&&{aspect27:aspect})}
 })
 const pair=(key:FreeLink,send:(a:Original23)=>boolean,receive:(b:Original23)=>boolean)=>{
  for(const a of os)if(send(a))for(const b of os)if(a.id!==b.id&&receive(b)){
   out.links.push(key);out.contributors[key]=[a.id,b.id];return
  }
 }
 const effect=(o:Original23)=>RELIC_MAP[o[K_species]]?.[K_legendaryEffect]
 pair('storm-redirect',a=>a[K_innate]==='storm-knot'||a[K_inscription]?.id==='storm_etch'||effect(a)===V_thunder_echo,
  b=>b[K_innate]==='reach'||b[K_innate]==='far'||effect(b)==='chain'||b[K_species]===V_relic_water_mirror)
 pair('wood-ward',a=>a[K_innate]==='stout'||a[K_species]===V_relic_wooden_sword&&a.scars[K_length]>0&&a.scars[K_every](x=>x.choice!=='taken'),
  b=>b[K_innate]==='near'||b[K_inscription]?.id==='reflux_etch'||effect(b)===V_kill_shield||effect(b)==='pulse')
 pair('ground-seal',a=>a[K_innate]==='anvil'||a[K_innate]==='pin'||a[K_inscription]?.id==='piercing_etch',
  b=>b[K_innate]==='field'||effect(b)===V_stone_rain||b[K_species]===V_relic_earth_seal)
 return out
}
// Five real positions maximum, trained on the individual. Non-worn/loaned/donated items have no effect.
// A defensive vessel and an offensive edge do not multiply each other. Grade steps never replace provenance.
// Combat-only loan. A borrowed star must never advance the original's personal temper.
export const borrowedStars = Symbol('borrowedStars')
export type TrainedState = GameState & { [borrowedStars]?: Record<string, number> }
export function originalMaturity(s:TrainedState) {
 let edge=0,ward=0,opening=0,answer=0,starLayer=1,edgeSpeed=1
 if(s[K_relicLifetime])for(const o of worn(s)){
  const value=enhanceBonusFor(o.enhance??0)+(o.quality??0)*.14
  const slot=RELIC_MAP[o[K_species]].slot,personal=temper25(slot,o)
  const primary=slot==='weapon' && isMainWeapon(s,o.id)
  const starMult=originalStarMultiplier(Math.max(o.stars, s[borrowedStars]?.[o.id] ?? 1))
  if(primary){
   starLayer*=starMult
   // Early blades recover faster between waves. Retire the bonus as realm power takes over.
   const speedPerLevel = s.realmIndex < 2 ? .05 : s.realmIndex === 2 ? .025 : 0
   edgeSpeed = Math.max(edgeSpeed, 1 + speedPerLevel * Math.min(5, o.enhance ?? 0))
  }
  else if(starMult>1)starLayer*=1+.12*(starMult-1)
  if(slot==='armor'){ward+=Math.min(.85,.14*Math.log1p(value*2.2));answer=Math.max(answer,personal)}
  else {
   const enhMult=enhanceMultiplierFor(o.enhance??0)+(o.quality??0)*.14
   edge+=primary?enhMult-1:(enhMult-1)*.32
   opening=Math.max(opening,personal)
  }
 }
 return {edge,ward,opening,answer,starLayer,edgeSpeed}
}

// Enhancement joins quality and the other equipped edges additively, after attack soft caps.
export function weaponDamageRatio(state: GameState, id: string, target: number) {
 const equipped = state.relicLifetime ? state : { ...state, relicLifetime: readLifetime(state) }
 const weapon = worn(equipped).find(o => o.id === id && RELIC_MAP[o.species].slot === 'weapon')
 if (!weapon) return 1
 const delta = enhanceMultiplierFor(target) - enhanceMultiplierFor(weapon.enhance ?? 0)
 return 1 + delta * (isMainWeapon(equipped, id) ? 1 : .32) / (1 + originalMaturity(equipped).edge)
}
