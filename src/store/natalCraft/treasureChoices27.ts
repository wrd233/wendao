/** Optional lazy adapter for a controller's detail sheet. The protected existing writer
 * owns all consent, prices, cancellations, epoch invalidation and settlement receipts. */
import {useWorldStore} from '../worldStore'
import {hasIssuedTower23} from '../towerActions'
import {isBattleActive} from '../../engine/combat/battleActivity'
import {readTreasureChoices27,type TreasureArm27,type TreasurePick27} from '../../engine/treasures27/choice'
import type {EquipmentSlot} from '../../data/gearSets'
import {readLifetime} from '../../engine/natalCraft/lifetime/core'
import {applyLifetime,type LifeAction23} from '../../engine/natalCraft/lifetime/actions'
import {readStudy26,applyStudy26,type StudyCommand26} from '../../engine/natalCraft/research/study26'
import {readOriginalDebit24,type OriginalTicket23} from './index'
import {previewOriginalAction23} from './index'

export function quoteTreasureChoice27(p:TreasurePick27,arm:TreasureArm27){
  const state=useWorldStore.getState()
  if(isBattleActive()||hasIssuedTower23(state))return {ok:false,reason:'battle-active'} as const
  const choice=readTreasureChoices27(state,p)[arm]
  if(!choice?.ok)return choice??{ok:false,reason:'invalid-choice'} as const
  if(!choice.action)return {ok:true,choice,ticket:null,requiresWrite:false} as const
  const q=previewOriginalAction23(choice.action)
  if(!q.ok)return q
  history.set(q.ticket,{arm,keeper:p.keeperId,epoch:state.saveEpoch,seats:readLifetime(state).slots,
    fit:arm==='borrow'?readStudy26(state,p.keeperId)?.fitted??null:null})
  return {ok:true,choice,ticket:q.ticket,requiresWrite:true} as const
}

/** This undo planner never creates a refund or restores a JSON snapshot. Only offer a
 * reversed seat/hand after the exact Store acknowledged the preceding action in this epoch. */


interface Before27 {
 arm:TreasureArm27; keeper:string; epoch:number
 seats:Partial<Record<EquipmentSlot,string>>
 fit:NonNullable<ReturnType<typeof readStudy26>>['fitted']
}
const history=new WeakMap<OriginalTicket23,Before27>()
export function readTreasureUndo27(ticket:OriginalTicket23){
 const s=useWorldStore.getState(),from=history.get(ticket),d=readOriginalDebit24(ticket)
 if(!from||!d||s.saveEpoch!==from.epoch)return {ok:false,reason:'unconfirmed-or-different-save'} as const
 if(s.saveStatus!=='ready'||s.relicLifetime?.rev!==d.revisionAfter||isBattleActive()||hasIssuedTower23(s))
   return {ok:false,reason:'state-changed'} as const
 const steps:({type:'life';action:LifeAction23}|{type:'study';action:StudyCommand26})[]=[]
 if(from.arm==='borrow'){
   const action:StudyCommand26=from.fit?{kind:'fit',objectId:from.keeper,key:from.fit}:
     {kind:'unfit',objectId:from.keeper}
   const r=applyStudy26(s,action)
   if(!r.ok)return {ok:false,reason:r.reason} as const
   steps.push({type:'study',action})
 }else{
   const b=readLifetime(s)
   let test:typeof s=s
   const step=(a:LifeAction23)=>{
     const r=applyLifetime(test,a)
     if(!r.ok)return false
     test={...test,...r.patch};steps.push({type:'life',action:a});return true
   }
   for(const [pos,id] of Object.entries(b.slots)){
     if(!from.seats[pos as EquipmentSlot]&&!step({kind:'unwear',id}))return {ok:false,reason:'previous-seat-unavailable'} as const
   }
   for(const [pos,id] of Object.entries(from.seats)){
     const slot=pos as EquipmentSlot
     if(readLifetime(test).slots[slot]!==id&&!step({kind:'equip',slot,id}))return {ok:false,reason:'previous-original-unavailable'} as const
   }
   const restored=readLifetime(test).slots
   if([...new Set([...Object.keys(restored),...Object.keys(from.seats)])].some(k=>restored[k as EquipmentSlot]!==from.seats[k as EquipmentSlot]))
      return {ok:false,reason:'cannot-restore-exact-seats'} as const
 }
 // A multi-seat swap is not an atomic undo. Quote each new command immediately before consent.
 return {ok:true,steps,requiresFreshQuotes:true,actor:from.keeper,
   restores:from.arm==='borrow'?'previous-hand-only':'exact-previous-seats',
   paidLessonRetained:from.arm==='borrow',refund:{stones:0,essence:0}} as const
}
