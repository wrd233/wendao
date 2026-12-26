import { exactTransfer28 } from './transfer28'
import { seats28 } from './trail28'
import { rememberOriginal24 } from './journal'
import { noteMemory26 } from './memory26'
import { enhanceCapFor, enhanceCumulativeCost } from '../growth/training'
import type { EquipmentSlot } from '../../../data/gearSets'
import { RELIC_MAP } from '../../../data/relicsAndTechniques'
import type { GameState } from '../../../types/game'
import { equipRelicSlot } from '../../gearSetEngine'
import {validEpochInheritance} from '../../ascensionEngine'
import { reincarnationBagLimits } from '../../prestigeEngine'
import { actLives } from '../../chronicle/lives'
import { body23,inHand,projectLifetime,readLifetime,resolveOriginal } from './core'

export type LifeAction23={kind:'rename';id:string;name:string}|{kind:'equip';id:string;slot?:EquipmentSlot;inheritEnhance?:boolean}|
 {kind:'bind'|'switch'|'release'|'renew'|'lock'|'unlock'|'carry'|'uncarry'|'epoch'|'unepoch'|'unwear'|'return'|'reshape';id:string}|
 {kind:'gift'|'lend';id:string;to:string}|{kind:'take'|'defer'|'undo';id:string;rite:string}|{kind:'decline';id:string;rite:string;final?:true}
type Result={ok:false;reason:string}|{ok:true;patch:Partial<GameState>}
export const choiceCandidates23={bindRealm:2,stones:2,essence:1} as const
export function applyLifetime(s:GameState,a:LifeAction23):Result{
 const no=(reason:string):Result=>({ok:false,reason})
 if(s.tribulation||s.refiningTrial||s.ascensionTrial||s.pendingDestinyChoices.length)return no('busy')
 const b=readLifetime(s),o=resolveOriginal(b,a.id)
 if(!o)return no(b.items.filter(o=>inHand(o)&&o.species===a.id).length>1?'ambiguous-original':'missing-original')
 const priorSeats=(a.kind==='equip'||a.kind==='unwear')?{...b.slots}:null
 const k=o.species,active=Object.values(b.slots).includes(o.id)
 if(a.kind==='return'){
  if(o.owner!=='self'||!o.holder?.startsWith('pupil:')||!s.lives?.students.some(p=>'pupil:'+p.id===o.holder))return no('no-present-borrower')
  rememberOriginal24(o,s,'return',o.holder);o.holder='self';return {ok:true,patch:projectLifetime(s,b)}
 }
 if(!body23(o))return no('not-held-body')
 if((s.pendingRelicRoll?.relicId===k||s.lives?.plan.gift?.item===k)&&a.kind!=='rename')return no('pending-operation')
 let patch:Partial<GameState>={}
 const takeOff=()=>{for(const slot of Object.keys(b.slots) as EquipmentSlot[])if(b.slots[slot]===o.id)delete b.slots[slot]}
 switch(a.kind){
 case 'rename':{
   if(typeof a.name!=='string'||!a.name.trim()||a.name.trim()!==a.name||Array.from(a.name).length>20||/[\p{Cc}\p{Cf}<>]/u.test(a.name))return no('invalid-name')
   if(a.name===o.name)return no('unchanged');o.name=a.name;break
 }
 case 'equip':{
   const slot=a.slot??RELIC_MAP[k].slot
   if(b.slots[slot]===o.id)return no('unchanged')
   if(o.form!==k)return no('different-form')
   if(slot==='natal'&&s.realmIndex<6&&b.contract!==o.id)return no('fifth-seat-original')
   if(!equipRelicSlot({...s,relicLifetime:undefined},slot,k))return no('slot-or-trial')
   const displacedId=b.slots[slot]
   const displaced=displacedId?b.items.find(x=>x.id===displacedId):undefined
   if(a.inheritEnhance&&displaced&&displaced.id!==o.id&&(displaced.enhance??0)>(o.enhance??0)){
     const oldLv=displaced.enhance??0, curLv=o.enhance??0
     const targetCap=enhanceCapFor(o,s)
     const nextLv=Math.min(targetCap,oldLv)
     const refund=Math.max(0,enhanceCumulativeCost(oldLv)+enhanceCumulativeCost(curLv)-enhanceCumulativeCost(nextLv))
     if(refund>0&&!exactTransfer28(s.spiritStones,refund))return no('unrepresentable-payment')
     delete displaced.enhance
     o.enhance=nextLv
     if(refund>0)patch.spiritStones=s.spiritStones+refund
   }
   // Legacy combat accepts species in a seat. No aura or second presence from an extra copy of that species.
   for(const pos of Object.keys(b.slots) as EquipmentSlot[])if(b.items.some(x=>x.id===b.slots[pos]&&x.species===k))delete b.slots[pos]
   b.slots[slot]=o.id;(b.focus??={})[k]=o.id;break
 }
 case 'unwear':if(!active)return no('unworn');takeOff();break
 case 'bind':case 'renew':case 'switch':
   if(a.kind==='renew'&&!o.bonded)return no('never-bound')
   if(a.kind==='switch'&&!b.contract)return no('no-prior-oath')
   if(s.realmIndex<choiceCandidates23.bindRealm||!o.used)return no('realm-or-unproven-use')
   if(b.contract===o.id)return no('unchanged')
   for(const item of b.items)for(const scar of item.scars)delete scar.undo
   rememberOriginal24(o,s,'bind',a.kind);b.contract=o.id;o.bonded=true;break
 case 'release':if(b.contract!==o.id)return no('not-bound');b.contract=null;break
 case 'lock':case 'unlock':if(!!o.locked===(a.kind==='lock'))return no('unchanged')
   if(a.kind==='lock')o.locked=true;else delete o.locked;break
 case 'carry':{
   if(!s.inheritedRelicIds.includes(k)&&s.inheritedRelicIds.length>=reincarnationBagLimits(s).relics)return no('bag-limit')
   if(b.carry?.[k]===o.id&&s.inheritedRelicIds.includes(k))return no('unchanged')
   ;(b.carry??={})[k]=o.id;patch.inheritedRelicIds=[...new Set([...s.inheritedRelicIds,k])];break
 }
 case 'uncarry':
   if(!s.inheritedRelicIds.includes(k)||(b.carry?.[k]&&b.carry[k]!==o.id))return no('not-carried-selection')
   if(b.carry)delete b.carry[k];patch.inheritedRelicIds=s.inheritedRelicIds.filter(id=>id!==k);break
 case 'epoch':{
   const choice={kind:'relic' as const,id:k}
   if(!validEpochInheritance({...s,relicLifetime:b},choice,o.id))return no('epoch-eligibility')
   if(b.epochOriginal===o.id&&s.epochInheritance?.kind==='relic'&&s.epochInheritance.id===k)return no('unchanged')
   b.epochOriginal=o.id;patch.epochInheritance=choice;break
 }
 case 'unepoch':if(b.epochOriginal!==o.id||s.epochInheritance?.kind!=='relic'||s.epochInheritance.id!==k)return no('not-carried-selection');delete b.epochOriginal;patch.epochInheritance=null;break
 case 'gift':{
   const gift=actLives(s,{type:'gift',item:k,id:a.to,originalId:o.id})
   return gift?{ok:true,patch:gift}:no('recipient-or-reservation')
 }
 case 'lend':{
   // A named carry/epoch reservation protects that body, not every namesake.
   // An old unlabelled reservation is ambiguous, so do not lend around it.
   const bag=s.inheritedRelicIds.includes(k)&&(!b.carry?.[k]||b.carry[k]===o.id)
   const era=s.epochInheritance?.kind==='relic'&&s.epochInheritance.id===k&&(!b.epochOriginal||b.epochOriginal===o.id)
   if(!s.lives?.students.some(p=>p.id===a.to)||o.locked||bag||era||b.contract===o.id)return no('recipient-or-reservation')
   takeOff();o.holder='pupil:'+a.to;rememberOriginal24(o,s,'lend',o.holder);break
 }
 case 'reshape':{
   if(s.spiritStones<5||s.relicEssence<2)return no('materials')
   if(!exactTransfer28(s.spiritStones,-5)||!exactTransfer28(s.relicEssence,-2))return no('unrepresentable-payment')
   const form=o.form===k?'crucible':k
   takeOff();o.form=form;delete o.installed;patch={spiritStones:s.spiritStones-5,relicEssence:s.relicEssence-2};break
 }
 default:{
   if(!('rite' in a)||!['take','defer','decline','undo'].includes(a.kind))return no('unknown-action')
   const scar=o.scars.find(x=>x.id===a.rite)
   if(!scar)return no('no-witness')
   if(a.kind==='undo'){
     if(scar.undo!==b.rites||!['declined','taken'].includes(scar.choice)||o.installed?.sources.includes(scar.id))return no('sealed-or-installed')
     if(scar.choice==='taken'&&(!exactTransfer28(s.spiritStones,choiceCandidates23.stones)||!exactTransfer28(s.relicEssence,choiceCandidates23.essence)))return no('unrepresentable-payment')
     if(scar.choice==='taken')patch={spiritStones:s.spiritStones+choiceCandidates23.stones,relicEssence:s.relicEssence+choiceCandidates23.essence}
     scar.choice='open';delete scar.undo;break
   }
   if(scar.choice!=='open'&&scar.choice!=='later')return no('closed-choice')
   if(a.kind==='take'){
     if(o.form!==k||s.spiritStones<choiceCandidates23.stones||s.relicEssence<choiceCandidates23.essence)return no('materials-or-form')
     if(!exactTransfer28(s.spiritStones,-choiceCandidates23.stones)||!exactTransfer28(s.relicEssence,-choiceCandidates23.essence))return no('unrepresentable-payment')
     scar.choice='taken';noteMemory26(o,s,'lightning',{rite:scar.id});patch={spiritStones:s.spiritStones-choiceCandidates23.stones,relicEssence:s.relicEssence-choiceCandidates23.essence}
   }else if(a.kind==='defer'){if(scar.choice==='later')return no('unchanged');scar.choice='later'}
   else scar.choice='declined'
   if(a.kind==='decline'&&a.final===true)delete scar.undo;else scar.undo=b.rites
 }
 }
 return {ok:true,patch:{...projectLifetime(s,priorSeats?seats28(b,priorSeats,b.slots,s):b),...patch}}
}
