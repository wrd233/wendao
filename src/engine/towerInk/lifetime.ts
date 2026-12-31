import * as builtins from '../../data/natalCraft/builtinRules'
const { Math_max } = builtins
import * as fields from '../../data/natalCraft/compactKeys'
const { K_branches, K_flights, K_includes, K_length, K_objectId, K_payload, K_relicLifetime, K_shape, K_slice, K_source, K_sources, K_species, K_triggers, V_crossing, V_innate, V_origin, V_relic_earth_seal, V_relic_silk_sword, V_relic_wooden_sword } = fields
// Projection only. No equilibrium experiments, Store writes or fee tables enter the live simulation.
import { readFittedStudy26 } from '../natalCraft/research/fitted26'
import type { GameState } from '../../types/game'
import { isStock,stocks } from '../../data/natalCraft/lifetimeGrowth/templates'
import { readFittedBuild } from '../natalCraft/combat/fitted'
import { aspectGeometry27 } from '../natalCraft/combat/aspects27'
import { CARRIERS,type Species } from '../natalCraft/combat/carriers'
import type { Shape } from '../natalCraft/combat/shaping'
import { FLIGHT_CAP,newChannel,stepChannel,type Channel,type ChannelBuild } from '../natalCraft/combat/trajectory'
import { readGrowthBattle } from '../natalCraft/growth/battle'
import type { ArenaState } from './types'

export type LivingChannel=ChannelBuild & { parties?: readonly string[]; link?:string }
export type LiveRelics=readonly LivingChannel[]
export type LiveLane={spec:LivingChannel; channel:Channel}
const native = (trigger:Shape['trigger']):Shape=>({trigger,[K_payload]:'native',aim:V_origin,[K_branches]:0,tether:false,hold:0})
/** Freeze effective rules once, on a real wearable original. No re-rolls at entry or at each frame. */
export function readLiveRelics(s:GameState):LiveRelics|undefined {
  if(!s[K_relicLifetime])return
  const out:LivingChannel[]=[], growth=readGrowthBattle(s), fitted=readFittedBuild(s)
  const id=s.relicLifetime?.contract, study=id?readFittedStudy26(s,id):null
  if(fitted)out.push({[K_objectId]:fitted[K_objectId],[K_species]:fitted[K_species],[K_shape]:{...fitted[K_shape]},[K_sources]:[...fitted[K_sources]],...(study&&{study26:study})})
  else if(study){
    // An unshaped learner only borrows a hand, never the donor's item, grade, thunder or intrinsic trait.
    const species=growth.carriers.find(x=>x.id===study.recipientId)?.species
    // The same seven corporeal carrier species are admitted by research and V21. Never substitute a wooden body.
    if(species&&Object.hasOwn(CARRIERS,species)){
      const body=species as Species
      out.push({objectId:study.recipientId,species:body,shape:native(CARRIERS[body].triggers[0]),sources:[],study26:study})
    }
  }
  for(const {id,[K_species]: species,trait,aspect27} of growth.carriers){
    if(aspect27?!Object.hasOwn(CARRIERS,species):!isStock(species)||!(stocks[species] as readonly string[])[K_includes](trait))continue
    const k=species as Species
    const trigger=trait==='stout'?'ward':trait==='swift'||trait==='twin'||trait==='linger'?'return':
      trait==='pin'||trait==='field'?'ward':CARRIERS[k][K_triggers][0]
    const shape=native(trigger)
    if(trait==='storm-knot'||trait==='reach')shape.route=V_crossing
    if(trait==='twin')shape[K_branches]=1
    if(trait==='linger')shape.tether=true
    if(aspect27)aspectGeometry27(shape,k,aspect27)
    out.push({[K_objectId]:id,[K_species]:k,[K_shape]: shape,[K_sources]:[],[K_source]:V_innate,trait,...(aspect27&&{aspect27})})
  }
  for(const link of growth.links){
    const pair=growth.contributors[link];if(!pair)continue
    // A resonance is its own motion envelope, not a hidden item or a spare physical carrier.
    const [kernel,trigger]=link==='storm-redirect'?[V_relic_silk_sword,'return'] as const:
      link==='wood-ward'?[V_relic_wooden_sword,'ward'] as const:[V_relic_earth_seal,'impact'] as const
    const shape=native(trigger);shape.aim=link==='ground-seal'?'crowd':'threat'
    if(link==='storm-redirect'){shape.route=V_crossing;shape.tether=true}
    out.push({[K_objectId]:pair[0],parties:[...pair],link,[K_species]:kernel,[K_shape]: shape,[K_sources]:[],[K_source]:'link'})
  }
  return out[K_length]?out:undefined
}
/** Physical candidates/shares are deterministic. No recursion: every lane sees only original fixed-step signals.
 * Across native + learned + worn links there are at most 9 compound flights in the whole fight, not 9 per item. */
export function driveRelics(s:ArenaState,index:number){
  const lanes=s.living;if(!lanes)return
  const hits=s.log[K_slice](index)
  let occupied=0
  for(const lane of lanes)occupied+=lane.channel[K_flights][K_length]
  for(const {spec,channel} of lanes){
    occupied-=channel[K_flights][K_length]
    stepChannel(s,channel,spec,hits,FLIGHT_CAP-occupied)
    occupied+=channel[K_flights][K_length]
    s.livePeak=Math_max(s.livePeak??0,occupied)
  }
}
export const newLanes=(entries:LiveRelics):LiveLane[]=>entries.map(spec=>({spec,channel:newChannel()}))
export { relicTrail } from './relicTrailRead.ts?scene'
