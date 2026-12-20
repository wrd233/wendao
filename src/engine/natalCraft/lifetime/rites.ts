import { Math_min } from '../../../data/natalCraft/builtinRules';
import { K_ascensionCount, K_ascensionTrial, K_companion23, K_filter, K_includes, K_items, K_length, K_objects, K_original23, K_refiningTrial, K_reincarnationCount, K_relicId, K_relicLifetime, K_species, K_target, K_tribulation, V_breakthrough, V_refinery } from '../../../data/natalCraft/compactKeys';
import type { GameState } from '../../../types/game'
import { body23, readLifetime, resolveOriginal } from './core'
import type { Rite23, Witness23 } from './types'
import { wornOriginals23 } from '../growth/battle'
import type { Lifetime23 } from './types'
const companions=(s:GameState,b:Lifetime23)=>wornOriginals23({...s,relicLifetime:b}).map(o=>o.id)

export function startRite23(s:GameState,kind:Rite23,target:string,relic?:string,exactId?:string){
 const b=readLifetime(s),seq=b.rites+1,life=s[K_reincarnationCount]+1
 const chosen=exactId?b[K_items].find(o=>o.id===exactId&&o[K_species]===relic):undefined
 const ids=relic?[chosen?.id??(!exactId?resolveOriginal(b,relic)?.id:undefined)]:companions(s,b)
 const objects=[...new Set(ids[K_filter]((id):id is string=>!!id&&b[K_items].some(o=>o.id===id&&body23(o))))]
 if(!objects[K_length])return {}
 const companion23:Witness23={kind,[K_target]: target,seq,life,[K_objects]: objects,id:[life,s[K_ascensionCount],kind,target,seq].join('/')}
 return {[K_companion23]: companion23}
}
export function finishRite23(s:GameState,w:Witness23|undefined,passed:boolean):Partial<GameState>{
 if(!w||!passed||s[K_reincarnationCount]+1!==w.life)return {}
 const b=readLifetime(s)
 if(w.seq!==b.rites+1||w.id!==[w.life,s[K_ascensionCount],w.kind,w[K_target],w.seq].join('/'))return {}
 const tr=w.kind===V_breakthrough?s[K_tribulation]:w.kind===V_refinery?s[K_refiningTrial]:s[K_ascensionTrial]
 if(!tr||tr[K_companion23]?.id!==w.id)return {}
 const live=w.kind===V_refinery?[s[K_refiningTrial]![K_original23]??resolveOriginal(b,s[K_refiningTrial]![K_relicId])?.id]:companions(s,b)
 for(const id of tr.companion23.objects){
  if(!w.objects.includes(id))continue
  const o=b[K_items].find(o=>o.id===id)
  if(!o||!body23(o)||!live[K_includes](id)||o.scars.some(x=>x.id===w.id))continue
  // Every issued choice occupies its place, even deferred, declined, undone
  // or unworn. A native old save can have more than nine: keep every right.
  if(o.scars.length<9)o.scars.push({id:w.id,kind:w.kind,[K_target]:w[K_target],life:w.life,choice:'open'})
  else{
   const book=o.afterNinth??={},row=book[w.kind]
   book[w.kind]=row?[row[0]+1,row[1],w.id]:[1,w.id,w.id]
  }
  o.used=Math_min(1_000_000,o.used+1)
 }
 return {[K_relicLifetime]:{...b,rites:w.seq,rev:b.rev+1}}
}
