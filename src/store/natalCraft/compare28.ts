import { realmStonePrice, IMMORTAL_REALM_INDEX } from '../../data/realms'
import { confirmForge23, quoteForge23 } from '../../engine/natalCraft/combat/formalForge'
import { compareOriginalTrial23, originalOpeningKey23, trialOpening23, type OriginalTrialInput23 } from '../../engine/equipmentJourney/lifetime/trial'
import { applyLifetime } from '../../engine/natalCraft/lifetime/actions'
import { readLifetime } from '../../engine/natalCraft/lifetime/core'
import { applyStudy26, readStudy26, STUDY_PRICE26 } from '../../engine/natalCraft/research/study26'
import { openInkFloor } from '../../engine/towerFusion'
import { readTreasureChoices27, type TreasurePick27 } from '../../engine/treasures27/choice'
import type { GameState } from '../../types/game'
import type { OriginalAction23 } from './index'

type State = GameState & {saveStatus?:string}
const modes = ['keep','equip','borrow'] as const
export type Arm28 = typeof modes[number]
export function reserve28(s: GameState) {
  return s.realmIndex >= IMMORTAL_REALM_INDEX ? 0 : realmStonePrice(s.realmIndex + 1)
}
export function towerInput28(s: GameState, floor: number): OriginalTrialInput23 {
  const {form,stance,auto} = s.towerInk
  return {floor,plan:{form,stance,auto},recordEvents25:true}
}
export function readComparison28(s: State, pick: TreasurePick27, floor: number) {
  const native = readTreasureChoices27(s,pick)
  const reserveStones = reserve28(s)
  const open = openInkFloor(s,floor)
  return modes.map(arm=>{
    const choice = native[arm]
    const price = choice.ok ? choice.price
      : arm==='borrow' && 'price' in choice && choice.price ? STUDY_PRICE26 : {stones:0,essence:0}
    const spendPastReserve = Math.max(0,Math.min(s.spiritStones,reserveStones) - Math.max(0,s.spiritStones-price.stones))
    return {arm,eligible:choice.ok,reason:choice.ok ? undefined : choice.reason,open,
      cost:price.stones,essence:price.essence,reserveStones,spendPastReserve,
      action:choice.ok?choice.action:null,
      sourceWorn:choice.ok?choice.sourceWorn:undefined,keeperWorn:choice.ok?choice.keeperWorn:undefined,
      displaced:choice.ok?choice.displacedOriginals.join(','):undefined,
      lessonOrigin:choice.ok?choice.lessonOrigin??undefined:undefined}
  })
}

const no = (reason:string)=>({ok:false,reason} as const)
export function comparisonKey28(s:GameState,input:OriginalTrialInput23){
  if (!openInkFloor(s,input.floor)) return null
  return originalOpeningKey23(s,trialOpening23(s,input))
}

export function projectComparison28(s:State,p:TreasurePick27){
  const choices=readTreasureChoices27(s,p)
  // The old, unmodified loadout is the control. Costs are a use of the SAME
  // opening budget, not conjured money or artificially equalized equipment.
  const apply=(action:OriginalAction23|null)=>{
    if(!action)return {ok:true,patch:{}} as const
    if(action.type==='study') return applyStudy26(s,action.action)
    if(action.type==='life') return applyLifetime(s,action.action)
    return no('invalid-choice')
  }
  const view = (arm:Arm28)=>{
    const c=choices[arm]
    if(!c.ok)return no(c.reason)
    const next=apply(c.action)
    return next.ok?{ok:true,state:{...s,...next.patch},price:c.price} as const:no(next.reason)
  }
  return {keep:view('keep'),equip:view('equip'),borrow:view('borrow')}
}

export function tryComparison28(s:State,p:TreasurePick27,input:OriginalTrialInput23){
  const states=projectComparison28(s,p)
  if(!states.keep.ok)return states.keep
  const ctx={...input,recordEvents25:true}
  const execute=(arm:Arm28)=>{
    const state=states[arm]
    if(!state.ok) return state
    return compareOriginalTrial23(s,state.state,ctx)
  }
  const equip=execute('equip'), borrow=execute('borrow')
  const keep=equip.ok?equip : borrow.ok?borrow : execute('keep')
  if(!keep.ok)return keep
  const withEvidence=(out:typeof keep, side:'before'|'after')=>{
    const hit=out[side]
    return {won:hit.result.won,ticks:hit.facts.ticks,hits:hit.facts.hits,damage:hit.facts.damage,
      damageTaken:hit.facts.damageTaken,intercepted:hit.facts.intercepted,parried:hit.facts.parried,
      defeated:hit.facts.defeated,unusedInputs:hit.unusedInputs}
  }
  return {ok:true,authority:'unpaid-tower-rehearsal',
    keep:withEvidence(keep,'before'),
    equip:equip.ok?withEvidence(equip,'after'):null,
    borrow:borrow.ok?withEvidence(borrow,'after'):null,
    equipReason:equip.ok?undefined:equip.reason,borrowReason:borrow.ok?undefined:borrow.reason,
    comparisonHasUnusedInputs:!keep.matchesSubmittedTape||(equip.ok&&!equip.matchesSubmittedTape)||(borrow.ok&&!borrow.matchesSubmittedTape),
    floor:input.floor,archival:{keep,equip,borrow}} as const
}

export function comparisonUndo28(s:GameState, p:TreasurePick27, arm:'equip'|'borrow'):OriginalAction23|undefined {
  if (arm==='borrow') {
    const before=readStudy26(s,p.keeperId)?.fitted
    return {type:'study',action:before?{kind:'fit',key:before,objectId:p.keeperId}:{kind:'unfit',objectId:p.keeperId}}
  }
  const choice=readTreasureChoices27(s,p).equip
  if (!choice.ok||!choice.action) return undefined
  if (choice.action.type!=='life') return undefined
  const before=readLifetime(s).slots
  const prior=before[choice.targetSlot]
  const reverse=prior
    ? {kind:'equip',id:prior,slot:choice.targetSlot} as const
    : {kind:'unwear',id:p.sourceId} as const
  const moved=applyLifetime(s,choice.action.action)
  if(!moved.ok)return undefined
  const forward={...s,...moved.patch}
  const restored=applyLifetime(forward,reverse)
  if(!restored.ok)return undefined
  const restoredSeats=readLifetime({...forward,...restored.patch}).slots
  const seatKey=(seats:typeof before)=>JSON.stringify(Object.entries(seats).sort(([a],[b])=>a.localeCompare(b)))
  // Example: putting an already-worn natal weapon in another seat may displace
  // two real originals. A one-action reversal cannot claim to restore both.
  if(seatKey(restoredSeats)!==seatKey(before))return undefined
  return {type:'life',action:reverse}
}

/** Same-roster triplet with a fully described self-forged arm. Uses the actual
 * forge rule, validates the exact keeper and recipient, and never issues a live ticket. */
export function tryShapedComparison28(s:State,p:TreasurePick27,input:OriginalTrialInput23,
  design:Extract<OriginalAction23,{type:'forge'}>) {
  if(design.id!==p.keeperId) return no('invalid-keeper')
  const equipped=projectComparison28(s,p)
  if(!equipped.equip.ok)return equipped.equip
  const quote=quoteForge23(s,p.keeperId,design.shape,'comparison-28',design.sourceIds??[])
  if(!quote.ok)return no(quote.reason??'forge-not-ready')
  const forged=confirmForge23(s,quote,true)
  if(!forged.ok)return forged
  const ctx={...input,recordEvents25:true}
  const source=compareOriginalTrial23(s,equipped.equip.state,ctx)
  if(!source.ok)return source
  const shape=compareOriginalTrial23(s,{...s,...forged.patch},ctx)
  if(!shape.ok)return shape
  const sameControl=JSON.stringify([source.before.result,source.before.facts])===JSON.stringify([shape.before.result,shape.before.facts])
  if(!sameControl)return no('different-control')
  return {ok:true,authority:'unpaid-tower-rehearsal',
    objectId:p.keeperId,sourceId:p.sourceId,trial:{source,shape},
    budget:{start:{stones:s.spiritStones,essence:s.relicEssence,herbs:{...s.herbs}},
      spent:{source:{...equipped.equip.price,herbs:{}},shape:{stones:0,essence:0,herbs:{...quote.cost}}}},
    comparisonHasUnusedInputs:!source.matchesSubmittedTape||!shape.matchesSubmittedTape} as const
}
