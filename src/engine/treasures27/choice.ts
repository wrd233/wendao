/** On-demand workshop/inspection entry; never import from the simulation tick or startup. */
import type { GameState } from '../../types/game'
import type { EquipmentSlot } from '../../data/gearSets'
import { RELIC_MAP } from '../../data/relicsAndTechniques'
import type { OriginalAction23 } from '../../store/natalCraft'
import { compareOriginalTrial23, type OriginalTrialInput23 } from '../equipmentJourney/lifetime/trial'
import { applyLifetime } from '../natalCraft/lifetime/actions'
import { body23, readLifetime } from '../natalCraft/lifetime/core'
import { readOriginalJourney24 } from '../natalCraft/lifetime/journey'
import { applyGrowth, sacrificeBarriers } from '../natalCraft/growth'
import { applyStudy26, forecastStudy26, readStudy26, STUDY_PRICE26 } from '../natalCraft/research/study26'
import { sourceKey26 } from '../natalCraft/research/fitted26'
import { aspect27 } from './aspect'
import { wornOriginals23 } from '../natalCraft/growth/battle'

export type TreasureArm27 = 'keep' | 'equip' | 'borrow'
export interface TreasurePick27 { sourceId: string; keeperId: string; slot?: EquipmentSlot }
type Command = Extract<OriginalAction23,{type:'life'|'study'}>
const fail = (reason:string) => ({ok:false,reason} as const)
const zero = () => ({stones:0,essence:0})
const expiry = ['new-save','inventory-or-slot-change','different-lesson','wallet-change','rites-or-live-battle','different-encounter-or-input'] as const
type Owner = GameState & {saveStatus?:string}
function project(s:Owner,p:TreasurePick27,arm:TreasureArm27) {
  const b=readLifetime(s),body=b.items.find(o=>o.id===p.sourceId),keeper=b.items.find(o=>o.id===p.keeperId)
  // Reclaiming an eligible plain smith donor can remove its physical row entirely.
  // Its paid lesson alone survives; it is not a right to wear or duplicate that body.
  const past=keeper?.study26?.lessons.find(l=>l.originId===p.sourceId&&l.recipientId===keeper.id)
  const source=body??(past&&{id:past.originId,species:past.originSpecies,source:past.originSource})
  if (!source || !keeper) return fail('missing-exact-original')
  if (source.id===keeper.id) return fail('same-original')
  if (s.saveStatus!==undefined && s.saveStatus!=='ready') return fail('save-not-ready')
  if (s.tribulation || s.refiningTrial || s.ascensionTrial || s.tribulationResult || s.refiningResult ||
    s.ascensionResult || s.pendingDestinyChoices.length) return fail('pending-operation')
  const held=!!body && body23(body) && body.form===body.species && s.ownedRelics.includes(body.species)
  if (!body23(keeper)||keeper.form!==keeper.species || !s.ownedRelics.includes(keeper.species) ||
    !wornOriginals23({...s,relicLifetime:b}).some(i=>i.id===keeper.id)) return fail('keeper-not-worn')
  let next:Command|null=null, cost=zero()
  const nativeSlot=RELIC_MAP[source.species].slot, slot=p.slot??nativeSlot
  const prior=b.slots[slot]??null, study=readStudy26(s,keeper.id,source.id)
  const key=sourceKey26(source.species)
  const inherited=study?.learned.find(l=>l.key===key)
  // Do not substitute today's namesake for whoever supplied this already-paid lesson.
  let lessonOrigin:string|null=null
  if (arm==='equip') {
    if(!held)return fail('source-not-held')
    if (prior!==source.id) next={type:'life',action:{kind:'equip',id:source.id,slot}}
  } else if (arm==='borrow') {
    if(!key || keeper.species===source.species) return fail('no-distinct-representative-hand')
    if(inherited){
      lessonOrigin=inherited.originId
      if(study?.fitted!==key)next={type:'study',action:{kind:'fit',key,objectId:keeper.id}}
      else if(!study.active) return fail('hand-not-active')
    } else {
      if(!held)return fail('source-not-held')
      next={type:'study',action:{kind:'learn',objectId:keeper.id,sourceId:source.id,fit:true}}
      cost={...STUDY_PRICE26};lessonOrigin=source.id
    }
  } else if (arm!=='keep') return fail('invalid-choice')
  const rule=next?.type==='life'? applyLifetime(s,next.action): next?.type==='study'?applyStudy26(s,next.action):null
  if(rule && !rule.ok)return arm==='borrow'&&['materials','unrepresentable-payment'].includes(rule.reason)
    ?{...fail(rule.reason),price:cost,actualDebit:null,next:'free-observation'} as const:fail(rule.reason)
  const after=rule?.ok?{...s,...rule.patch}:s
  const occupied=rule?.ok?readLifetime(after).slots:b.slots, removed=Object.values(b.slots).filter(uid=>!Object.values(occupied).includes(uid))
  const learnedBefore=study?.active?.key??null
  const learnedAfter=readStudy26(after,keeper.id)?.active?.key??null
  return {ok:true,after,view:{arm,sourceId:source.id,keeperId:keeper.id,sourceSpecies:source.species,
    sourceSlot:nativeSlot,targetSlot:slot,sourceEvidence:source.source==='unknown'?null:source.source,
    innate:body?.innate??null,aspect:body?aspect27(body):null,sourceRetained:held,sourceConsumed:false,sourceWorn:Object.values(occupied).includes(source.id),
    keeperWorn:Object.values(occupied).includes(keeper.id),slots:{...occupied},displacedOriginals:removed,displacedHand:learnedBefore!==learnedAfter?learnedBefore:null,
    lessonOrigin,lessonSpecies:arm==='borrow'?source.species:null,price:cost,actualDebit:null,
    action:next,expiresOn:expiry,requiresFreshStoreTicket:!!next}} as const
}
/** State facts only: no hidden loot roll, cost debit, expiry extension, settlement or write. */
export function readTreasureChoices27(s:Owner,p:TreasurePick27){
  const one=(kind:TreasureArm27)=>{const r=project(s,p,kind);return r.ok?{ok:true,...r.view} as const:r}
  return {keep:one('keep'),equip:one('equip'),borrow:one('borrow')}
}
/** Replay the real fixed-step simulation on the exact same enemy, plan and supplied tape.
 * Result/contacts are observations, not a live receipt or an endorsement that an item is better. */
export function tryTreasureChoice27(s:Owner,p:TreasurePick27,arm:TreasureArm27,input:OriginalTrialInput23){
  const r=project(s,p,arm)
  const ctx={...input,recordEvents25:true}
  let measured:ReturnType<typeof compareOriginalTrial23>
  if(!r.ok){
    if(arm!=='borrow'||!['materials','unrepresentable-payment'].includes(r.reason))return r
    const poor=forecastStudy26(s,p.keeperId,p.sourceId,ctx)
    if(!('result' in poor))return poor
    measured=poor.result
  }else measured=compareOriginalTrial23(s,r.after,ctx)
  if(!measured.ok)return measured
  const {before,after}=measured
  const outcomeChanged=before.result.won!==after.result.won
  return {ok:true,authority:'unpaid-tower-rehearsal',confirmable:r.ok,withheld:r.ok?null:r.reason,
    sourceId:p.sourceId,keeperId:p.keeperId,arm,actualDebit:null,
    // A stopped tape and an alive tail are not equivalent observations for claims about player controls.
    outcomeClaim:!measured.matchesSubmittedTape?'input-tail-not-exercised':!outcomeChanged?'no-win-loss-reversal':
      after.result.won?'wins-this-encounter':'loses-this-encounter',
    trial:measured} as const
}
/** These are fresh action descriptors for the existing protected Store, never an automatic sale. */
export function readOriginalProtection27(s:Owner,id:string){
  const b=readLifetime(s),o=b.items.find(x=>x.id===id)
  if(!o)return fail('missing-exact-original')
  if(s.saveStatus!==undefined&&s.saveStatus!=='ready')return fail('save-not-ready')
  const toggle={kind:o.locked?'unlock':'lock',id} as const
  const reserve=applyLifetime(s,toggle), dispose=applyGrowth(s,{kind:'reclaim',objectId:id})
  return {ok:true,id,locked:!!o.locked,lockAction:reserve.ok?{type:'life',action:toggle} as const:null,
    lockReason:reserve.ok?null:reserve.reason,
    reclaim:dispose.ok?{allowed:true,returns:dispose.receipt.essenceReturned??0,
      losesOriginal:id,reversible:false,action:{type:'growth',action:{kind:'reclaim',objectId:id}}} as const:
      {allowed:false,reason:dispose.reason,barriers:sacrificeBarriers(s,b,o)} as const,
    history:readOriginalJourney24(s,id),expiresOn:expiry}
}
