import { RELICS, RELIC_MAP } from '../../../data/relicsAndTechniques'
import type { EquipmentSlot } from '../../../data/gearSets'
import type { GameState } from '../../../types/game'
import type { OriginalAction23 } from '../../../store/natalCraft'
import { getItemIdentity } from '../../itemCatalog'
import { openInkFloor, type TowerPlan } from '../../towerFusion'
import { isTowerPlan } from '../../towerInkState'
import { relicKey } from '../../towerInk/attunement'
import { applyGrowth } from '../../natalCraft/growth'
import { applyLifetime } from '../../natalCraft/lifetime/actions'
import { body23, readLifetime } from '../../natalCraft/lifetime/core'
import { readStudy26 } from '../../natalCraft/research/study26'

/** Static catalogue pathways are possible sources, never receipts or future drop forecasts.
 * Neither this module nor the experimental sorter is on the initial render/battle step. */
export function readRelicLandscape26() {
  return RELICS.map(r => {
    const item = getItemIdentity('relic', r.id)
    return {
      species:r.id, slot:r.slot, rarity:r.rarity, family:r.archetype,
      special:r.legendaryEffect??null, gearSet:r.gearSet??null,
      potentialMechanism:relicKey(r.id)??null,
      possibleSources:item?.sources??[], availability:item?.sourceGate??null,
      // Candidates only: no assertion of strict upgrade or another body's power.
      alternatives:RELICS.filter(o=>o.id!==r.id&&o.slot===r.slot&&
        (o.archetype===r.archetype||!!r.gearSet&&o.gearSet===r.gearSet)).map(o=>o.id),
    }
  })
}
type Hint = Readonly<{
  kind:'try'|'equip'|'reserve'|'bind'|'study'|'reclaim'
  objectId:string
  request:OriginalAction23
  floor?:number
  wallet?:{stones?:number;essence?:number}
}>
type Options = { floor?:number;plan?:TowerPlan;slot?:EquipmentSlot;learnerId?:string; battleActive?:boolean }

/** Each action is an option, not approval; ask the current Store to quote again before confirmation.
 * Exact namesake UID, prospective slot and optional source stay distinct. */
export function readOriginalDecisions26(s:GameState & {saveStatus?:string}, objectId:string, options:Options={}) {
  const b=readLifetime(s),o=b.items.find(i=>i.id===objectId)
  if(!o)return null
  const spec=RELIC_MAP[o.species], occupied=Object.values(b.slots).includes(o.id)
  const same=b.items.filter(i=>i.species===o.species&&body23(i))
  const offer:Hint[]=[]
  const fresh=s.relicLifetime?.items.find(i=>i.id===o.id)
  const unavailable=options.battleActive||(s.saveStatus!==undefined&&s.saveStatus!=='ready')||!!s.tribulation||!!s.refiningTrial||
    !!s.ascensionTrial||!!s.tribulationResult||!!s.refiningResult||!!s.ascensionResult||!!s.pendingDestinyChoices.length
  const item=getItemIdentity('relic',o.species)
  if(body23(o)&&!unavailable) {
    const fit={type:'life',action:{kind:'equip',id:o.id,slot:options.slot??spec.slot}} as const
    if(applyLifetime(s,fit.action).ok){
      offer.push({kind:'equip',objectId:o.id,request:fit})
      if(options.floor!==undefined&&options.plan&&isTowerPlan(options.plan)&&openInkFloor(s,options.floor))
        offer.push({kind:'try',objectId:o.id,request:fit,floor:options.floor})
    }
    for(const [kind,command] of [['reserve','lock'],['bind','bind']] as const) {
      if(kind==='reserve'&&occupied)continue
      const a={kind:command,id:o.id}
      if(applyLifetime(s,a).ok)offer.push({kind,objectId:o.id,request:{type:'life',action:a}})
    }
    const spare={kind:'reclaim',objectId:o.id} as const
    const result=applyGrowth(s,spare)
    if(result.ok)offer.push({kind:'reclaim',objectId:o.id,request:{type:'growth',action:spare},wallet:{essence:result.receipt.essenceReturned}})
    if(options.learnerId) {
      const study=readStudy26(s,options.learnerId,o.id)?.source
      if(study?.canLearn)offer.push({kind:'study',objectId:o.id,request:{type:'study',
        action:{kind:'learn',objectId:options.learnerId,sourceId:o.id,fit:true}},
        wallet:{stones:-study.price.stones,essence:-study.price.essence}})
    }
  }
  return {
    objectId:o.id,species:o.species,owner:o.owner,holder:o.holder,phase:o.phase,
    source:fresh?.source&&fresh.source!=='unknown' ? fresh.source : null,
    possibleSources:item?.sources??[], worn:occupied,contract:b.contract===o.id,
    sameKind:same.map(i=>({id:i.id,used:i.used,stars:i.stars,edge:i.refine,
      enhance:i.enhance??0,quality:i.quality??0,legacyUnknown:i.source==='unknown',worn:Object.values(b.slots).includes(i.id)})),
    investment:{stars:o.stars,refine:o.refine,forge:o.forge,spirit:o.spirit,quality:o.quality??0,
      enhance:o.enhance??0,spentUnrecorded:true},
    offers:offer,
  }
}
