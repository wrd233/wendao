import { stocks, type Stock } from '../../../data/natalCraft/lifetimeGrowth/templates'
import type { GameState } from '../../../types/game'
import type { Lifetime23 } from '../lifetime/types'

type Furnace=NonNullable<Lifetime23['smith']>
export function hashFurnace(seed:number,seq:number,label:string) {
 // Stable non-security mixer: no real-time, frame, view, request id or gameplay RNG consumption.
 let h=(Math.imul(seq+1,0x9e3779b1)^seed)>>>0
 for(const c of label)h=Math.imul(h^c.charCodeAt(0),16777619)
 h=Math.imul(h^(h>>>16),0x85ebca6b);h=Math.imul(h^(h>>>13),0xc2b2ae35)
 return (h^(h>>>16))>>>0
}
export function currentSmith(s:GameState,b:Lifetime23):Furnace {
 // First two permanently generated native leyline points; extensions add positions, never re-roll old ones.
 return b.smith??{seed:hashFurnace(0x231b,0,JSON.stringify(s.caveLeylines.slice(0,2).map(x=>[x.row,x.col,x.kind]))),n:0}
}
export function forgeRoll(f:Furnace,species:Stock,method:'plain'|'field'|'directed',target?:string){
 const r=hashFurnace(f.seed,f.n+1,species)%10000
 const opts:readonly string[]=stocks[species]
 const attempt=method==='directed'&&f.species===species&&f.target===target?(f.misses??0)+1:1
 let trait='ordinary'
 if(method==='directed'&&target&&(attempt>=12||r<2200))trait=target
 else if(method!=='plain') {
  // For bamboo rare twin 2%, naturally storm-struck 7%, swift 18%, stout 23%. Other families: 30% / 20%.
  const i=species==='relic_wooden_sword'?(r<200?3:r<900?2:r<2700?1:r<5000?0:-1):r<2000?1:r<5000?0:-1
  if(i>=0)trait=opts[i]
 }
 const state:Furnace={...f,n:f.n+1}
 // Other recipes pause the same pursuit; explicitly changing directed target starts that pursuit at one.
 if(method==='directed')Object.assign(state,{species,target,misses:trait===target?0:attempt})
 return {trait,state}
}
