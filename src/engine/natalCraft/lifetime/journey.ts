import type { GameState } from '../../../types/game'
import { readLifetime } from './core'

/** Cold, read-only fact projection. Do not infer an acquisition, win or oath date from
 * item count, a wearing slot, growth level, elapsed wall time or another original. */
export function readOriginalJourney24(s:GameState,id:string){
  const b=readLifetime(s),o=b.items.find(item=>item.id===id)
  if(!o)return null
  const signed=[...s.lives?.students??[],...s.lives?.history.flatMap(h=>h.students)??[]].find(p=>
    p.gift?.id===o.species && (p.gift.originalId??'gift:'+p.gift.uid)===id)
  return {id:o.id,species:o.species,owner:o.owner,holder:o.holder,phase:o.phase,
    source:o.source==='unknown'||o.source.startsWith('pupil-gift:')?null:o.source,
    signedGift:signed?.gift?{receipt:signed.gift.uid,recipient:signed.id,year:signed.gift.year}:null,
    guardedNine:o.guardedNine===true,unassignedNine:b.unassignedNine?.includes(o.species)??false,
    events:(o.journal??[]).map(([kind,life,epoch,evidence])=>({kind,life,epoch,evidence})),
    rites:o.scars.map(c=>({...c})),uses:o.used}
}
