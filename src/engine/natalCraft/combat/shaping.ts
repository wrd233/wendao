// Isolated experimental rules. This file neither awards materials nor writes a V21 game.
import { HERBS } from '../../../data/herbs'
import { RELIC_MAP } from '../../../data/relicsAndTechniques'
import type { GameState } from '../../../types/game'
import { holdsTrueRelic } from '../../equipmentCollection'
import { effectiveRelics, gearSlots } from '../../gearSetEngine'

import { CARRIERS, type Species } from './carriers'
import { forgeGeometry23,forgeOccupancy23,readFittedBuild } from './fitted'
import { sameForge23,sameHousing24 } from './forgeSemantic'
export { CARRIERS, type Species } from './carriers'
export type Trigger = 'outward'|'return'|'impact'|'reflection'|'reservoir'|'ward'|'child-impact'|'rebound'
export interface Shape {
  payload: 'native'|'thunder'
  trigger: Trigger
  aim: 'origin'|'crowd'|'threat'|'relay'
  /** Additional bodies, not a multiplier. Requires actual branch material; steering requires learned practice. */
  branches: 0|1|2
  tether: boolean
  /** Hold the entire pulse for a fixed endpoint, or conduct a finite fraction on an actual swept body. */
  route?: 'sealed'|'crossing'|'fold'
  /** Reserve one measured beat for a new incoming wind-up; a missed window dissipates. */
  timing?: 'steady'|'counterbeat'
  /** Divert a finite part of the strike from HP into the target's existing poise. Omitted in old plans. */
  edge?: 'wedge'
  hold: 0|1|2
}
/** Hand-off from the separate history ledger, not facts inferred from scars / inventory. */
export interface CarrierWitness {
  objectId: string; speciesId: string; form: string; owner: string; holder: string|null
  activeThunderSources: readonly string[]
}
export interface CraftBuild {
  readonly schema: 'isolated-tower-1'
  readonly objectId: string
  readonly person: string
  readonly species: Species
  readonly shape: Readonly<Shape>
  readonly sources: readonly string[]
  readonly signature: string
  readonly cost: Readonly<Record<string,number>>
  readonly occupancy: number
}
export type ShapeIssue = 'not-carried'|'unknown-carrier'|'wrong-form'|'unworn'|'no-storm'|'bad-source'|
  'material'|'unlearned'|'no-flex'|'no-room'|'wrong-beat'|'self-trigger'|'invalid'|'needs-tether'|'needs-hold'
export type Verdict = {ok:false; issues:ShapeIssue[]; required:Record<string,number>; capacity:number; occupancy:number}
  | {ok:true; build:CraftBuild; required:Record<string,number>; capacity:number; occupancy:number}

export function equippedOriginal(s:GameState, id:string) {
  if (!RELIC_MAP[id] || !holdsTrueRelic(s,id) || s.starterReplicaIds.includes(id) ||
    !effectiveRelics(s).includes(id) || Object.values(s.sectTeaching).some(t=>t.relicId===id)) return false
  return gearSlots(s,s.trials.completed).some(slot => s.equippedBySlot[slot]===id && (slot==='natal'||slot===RELIC_MAP[id].slot))
}
function stateSeal(s:GameState,id:string) {
  return JSON.stringify([id, s.equippedBySlot, s.reincarnationCount,s.ascensionCount,s.ownedRelics.includes(id),
    s.phantomRelicIds.includes(id),s.starterReplicaIds.includes(id),s.sectTeaching,s.realmIndex])
}
/**
 * Pure lower-level preview from already-resolved facts. Callers with a ledger should use
 * shapeFromLedger. No historical form, kill, borrowed stars, natal passive or natural thunder is accepted as a source.
 * Expected cost is a laboratory material budget only; the same output is reusable without a second debit.
 */
export function previewShape(s:GameState, item:CarrierWitness|null, person:string, methods:readonly string[], proposed:Shape,prior?:CraftBuild):Verdict {
  const issues:ShapeIssue[]=[]
  const fail=(issue:ShapeIssue)=>{if(!issues.includes(issue))issues.push(issue)}
  const spec=item && Object.hasOwn(CARRIERS,item.speciesId)? item.speciesId as Species:null
  const carrier=spec?CARRIERS[spec]:null
  if (!item || !item.objectId || !person || item.owner!==person || item.holder!==person) fail('not-carried')
  if (!carrier) fail('unknown-carrier')
  if(item && item.form!==item.speciesId)fail('wrong-form')
  if (item && !equippedOriginal(s,item.speciesId)) fail('unworn')
  const a=proposed,rights=item?.activeThunderSources??[]
  const sources=a?.payload==='thunder'?rights:[]
  if(!Array.isArray(rights)||rights.some(v=>typeof v!=='string'||!v.trim())||
    new Set(rights).size!==rights.length)fail('bad-source')
  // The laboratory, save validator and native battle share one structural admission rule.
  const fault=spec?forgeGeometry23(spec,a,sources):null
  if(fault)fail(fault)
  const required:Record<string,number>={}
  if(a?.tether && !methods.includes('silk-tether'))fail('unlearned')
  const reusable=!fault && a && prior && prior.objectId===item?.objectId && prior.species===spec &&
    Array.isArray(sources) && sameHousing24(prior,{shape:a,sources})
  if(!reusable){
    if(a?.branches===1 || a?.branches===2)required.green_spirit_grass=a.branches
    if(a?.tether===true)required.corrosive_vine=1
  }
  for(const [id,n] of Object.entries(required)) {
    const owned=s.herbs[id]??0
    if(!HERBS.some(h=>h.id===id&&h.element==='wood')|| !Number.isSafeInteger(owned)||owned<n) fail('material')
  }
  const occupancy=a&&fault!=='invalid'?forgeOccupancy23(a):0
  const capacity=carrier?.capacity??0
  if(issues.length||!item||!spec) return {ok:false,issues,required,capacity,occupancy}
  return {ok:true,capacity,occupancy,required,build:Object.freeze({
    schema:'isolated-tower-1' as const,objectId:item.objectId, person,species:spec,
    shape:Object.freeze({...a}),sources:Object.freeze([...sources].sort()),
    signature:stateSeal(s,spec),cost:Object.freeze({...required}),occupancy,
  })}
}
export function checkBuild(s:GameState,b:CraftBuild) {
  // Only the isolated replay endpoint accepts a named preview. A live tower setup *always*
  // reconstructs its own build from the held original, never from a caller's supplied build.
  if(b.signature==='fitted:'+b.objectId || b.signature==='trial:'+b.objectId) {
    const o=s.relicLifetime?.items.find(x=>x.id===b.objectId)
    if(!o||b.schema!=='isolated-tower-1'||b.person!=='self'||o.species!==b.species||o.owner!=='self'||o.holder!=='self'||
      o.phase!=='body'||o.form!==o.species||forgeGeometry23(b.species,b.shape,b.sources)||
      b.occupancy!==forgeOccupancy23(b.shape)||!b.sources.every(id=>o.scars.some(x=>x.id===id&&x.choice==='taken')))
      throw Error('原物或来源不明')
    if(b.signature.startsWith('fitted:')){
      const actual=readFittedBuild(s)
      if(!actual||actual.objectId!==b.objectId||!sameForge23(actual,b))throw Error('原物的持有或装配已改变，须重新试演')
    }
    return
  }
  if(b.schema!=='isolated-tower-1'||!Object.hasOwn(CARRIERS,b.species)||!equippedOriginal(s,b.species)||
    b.signature!==stateSeal(s,b.species)) throw Error('原物的持有或装配已改变，须重新试演')
  const a=b.shape, fault=forgeGeometry23(b.species,a,b.sources)
  if(!b.objectId||!b.person||fault==='no-storm'||fault==='bad-source')throw Error('原物或来源不明')
  if(fault)throw Error(fault==='no-room'?'超过器身承载':'炼法不相容')
  if(b.occupancy!==forgeOccupancy23(a))throw Error('超过器身承载')
}
