import type { GameState } from '../../../types/game'
import { readLifetime } from './core'
import { validMemory26 } from './memoryFacts26.ts?scene'
import type { Rite23 } from './types'

/** Cold, read-only fact projection. Do not infer an acquisition, win or oath date from
 * item count, a wearing slot, growth level, elapsed wall time or another original. */
export function readOriginalJourney24(s:GameState,id:string){
  const b=readLifetime(s),o=b.items.find(item=>item.id===id)
  if(!o)return null
  const signed=[...s.lives?.students??[],...s.lives?.history.flatMap(h=>h.students)??[]].find(p=>
    p.gift?.id===o.species && (p.gift.originalId??'gift:'+p.gift.uid)===id)
  const byKind:Record<Rite23,number>={breakthrough:0,refinery:0,ascension:0}
  const ends:string[]=[],seq=(s:string)=>Number(s.split('/').at(-1))
  for(const scar of o.scars){byKind[scar.kind]++;ends.push(scar.id)}
  for(const [k,row] of Object.entries(o.afterNinth??{})){
    byKind[k as Rite23]+=row[0];ends.push(row[1],row[2])
  }
  ends.sort((a,b)=>seq(a)-seq(b))
  const slain=o.journal?.find(x=>x[0]==='kill'),at=slain?.[3].split(':')
  const amount=(key:string)=>o.scars.filter(x=>x.choice===key).length
  const proven=validMemory26(o,s)?o.memory26:undefined
  return {firstHandForge:proven?.forge??null,firstRescue:proven?.rescue??null,firstVoluntaryRefinement:proven?.lightning?{...proven.lightning,
    choiceNow:o.scars.find(x=>x.id===proven.lightning!.rite)?.choice??null}:null,
    firstCarriedAscent:proven?.ascent??null,firstParting:proven?.parting??null,
    rescueUnknown:proven?.rescue?null:'no-verified-lethal-interception',
    firstKill:slain&&at?{life:slain[1],epoch:slain[2],floor:+at[1],tick:+at[2],target:+at[3]}:null,
    rights:{issued:o.scars.length,remaining:Math.max(0,9-o.scars.length),legacyExcess:Math.max(0,o.scars.length-9),
      open:amount('open'),deferred:amount('later'),declined:amount('declined'),taken:amount('taken'),installed:o.installed?.sources.length??0},
    encounterFacts:{count:Object.values(byKind).reduce((a,b)=>a+b,0),byKind,first:ends[0]??null,last:ends.at(-1)??null},
    id:o.id,species:o.species,owner:o.owner,holder:o.holder,phase:o.phase,
    source:o.source==='unknown'||o.source.startsWith('pupil-gift:')?null:o.source,
    signedGift:signed?.gift?{receipt:signed.gift.uid,recipient:signed.id,year:signed.gift.year}:null,
    guardedNine:o.guardedNine===true,unassignedNine:b.unassignedNine?.includes(o.species)??false,
    events:(o.journal??[]).map(([kind,life,epoch,evidence])=>({kind,life,epoch,evidence})),
    rites:o.scars.map(c=>({...c})),uses:o.used}
}
