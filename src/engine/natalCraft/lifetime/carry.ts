import { rememberOriginal24 } from './journal'
import { worldSeed27 } from '../../treasures27/aspect'
import { noteMemory26 } from './memory26'
import { K_ascensionCount, K_carryWitness, K_contract, K_epochOriginal, K_filter, K_history, K_holder, K_includes, K_items, K_length, K_lives, K_originalId, K_ownedRelics, K_owner, K_phantomRelicIds, K_phase, K_reincarnationCount, K_relicLifetime, K_slice, K_slots, K_species, K_startsWith, K_students, V_absent, V_ascension, V_projection } from '../../../data/natalCraft/compactKeys';
import type { GameState } from '../../../types/game'
import { readLifetime,resolveOriginal,projectLifetime } from './core'
/** Boundaries do not mint history or move a pupil's property. Unknown projection has no promise of physical identity. */
export function crossLife23(s:GameState,next:GameState,chosen:readonly string[],kind:'rebirth'|'ascension'='rebirth'):GameState{
 if(!s[K_relicLifetime]&&!chosen[K_length]&&!s[K_lives]?.plan.gift)return next
 const b=readLifetime(s),saved=chosen.map(k=>(kind===V_ascension?b[K_epochOriginal]:b.carry?.[k])??resolveOriginal(b,k)?.id)[K_filter](Boolean)
 b.worldSeed27??=worldSeed27(s)
 const departing=next[K_lives]?.[K_history].at(-1)
 const gifts=departing?.[K_students][K_filter](p=>p.gift?.onDeparture&&departing.life===s[K_reincarnationCount]+1)??[]
 const signed=new Map<string,string>(),ids=new Set<string>();for(const o of b[K_items]){
  if(o[K_owner]!=='self'||o[K_phase]===V_absent)continue
  const g=gifts.find(p=>p.gift?.id===o[K_species]&&(!p.gift[K_originalId]?resolveOriginal(b,o[K_species])?.id===o.id:p.gift[K_originalId]===o.id))
  if(g?.gift&&!saved[K_includes](o.id)){o[K_owner]=o[K_holder]='pupil:'+g.id;o[K_phase]='body';rememberOriginal24(o,s,'gift',g.gift.uid);signed.set(g.gift.uid,o.id)}
  else if(saved[K_includes](o.id)&&o[K_holder]==='self'){
   o[K_phase]=next[K_phantomRelicIds][K_includes](o[K_species])?V_projection:'body'
   if(kind===V_ascension)noteMemory26(o,s,'ascent',{toEpoch:s[K_ascensionCount]+1})
   if(o[K_phase]===V_projection)noteMemory26(o,s,'parting',{kind:V_projection})
   o[K_carryWitness]=true;ids.add(o[K_species])
   for(const x of o.scars)delete x.undo
   continue
  }else if(o[K_holder]!== 'self'&&o[K_holder]?.[K_startsWith]('pupil:'))continue // a recorded loan is not a carried body
  else{if(o.used||o.bonded)noteMemory26(o,s,'parting',{kind:'lost'});o[K_holder]=null;o[K_phase]=V_absent}
  if(b[K_contract]===o.id)b[K_contract]=null
 }
 b[K_slots]={};b.focus={};b.carry={};delete b[K_epochOriginal];b.rev++
 const inherited=next[K_ownedRelics][K_filter](k=>ids.has(k)||!chosen[K_includes](k))
 let lives=next[K_lives]
 if(lives&&departing&&signed.size){
  const students=departing[K_students].map(p=>p.gift&&signed.has(p.gift.uid)?{...p,gift:{...p.gift,[K_originalId]:signed.get(p.gift.uid)}}:p)
  lives={...lives,[K_history]:[...lives[K_history][K_slice](0,-1),{...departing,[K_students]: students}]}
 }
 const clean={...next,[K_lives]: lives,[K_ownedRelics]:inherited,[K_relicLifetime]:b}
 // Old starter grant / replica belongs to this life, not the archived original.
 const kept=new Map(b[K_items][K_filter](o=>saved[K_includes](o.id)).map(o=>[o.id,o]))
 const restored=readLifetime(clean)
 // The old inheritance kernel projected traits by *species*. A different worn twin must not donate stars/spirit to the named bag item.
 restored[K_items]=restored[K_items].map(o=>kept.get(o.id)??o)
 return {...clean,...projectLifetime(clean,restored)}
}
