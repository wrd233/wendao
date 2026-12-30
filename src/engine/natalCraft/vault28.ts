/** Lazy, explicit custody decisions. No score, automatic sorting by value, reserve mint or
 * second warehouse. The selected UID (not the species or a displayed row index) is the command. */
import type { GameState } from '../../types/game'
import { body23, projectLifetime, readLifetime } from './lifetime/core'
import {readHuntCapacity27} from '../battleRewards/recovery27'
import {eligibleMissedFourth,excludedTowerRelics,towerFrontierLoot} from '../battleRewards/tower'
import {awardOrigin23,collectWithOrigin} from '../battleRewards/origin23'
import type { Lifetime23, Original23, VaultSeal28 } from './lifetime/types'
import { validLifetime23 } from './lifetime/validate'
import { isStock } from '../../data/natalCraft/lifetimeGrowth/templates'

export type VaultOp28 = 'protect' | 'unprotect' | 'release' | 'keep' | 'undo'
const PAID = 384, PHYSICAL = 512
const physical = (s:GameState, o:Original23) => body23(o) && o.form === o.species && s.ownedRelics.includes(o.species)
const signature = (o:Original23) => JSON.stringify([o.species,o.innate,o.aspect27??0,o.form])
const manufactured = (b:Lifetime23,o:Original23) => {
 const m=/^smith:(plain|field|directed):([1-9]\d{0,9})(?::[12]:(?:[1-9]|1[0-2]))?$/.exec(o.source)
 return !!m && isStock(o.species) && Number(m[2])<=(b.smith?.n??0) &&
  /^r[1-9]\d*$/.test(o.id) && Number(o.id.slice(1))<=b.seq &&
  o.journal?.some(r=>r[0]==='acquire' && r[3]===o.source)===true
}
function sleeves(b:Lifetime23):VaultSeal28[]{
 const c=b.custody28
 return c?[{original:c.original,life:c.life,epoch:c.epoch},...(c.second?[c.second]:[])]:[]
}
function saveSleeves(b:Lifetime23,rows:VaultSeal28[]){
 if(!rows.length)delete b.custody28
 else b.custody28={...rows[0],...(rows[1]&&{second:rows[1]})}
}
function stored(s:GameState,c:VaultSeal28){
 // Like all uncarried bodies, a seal is never a free new-life inheritance. Old clients
 // may round-trip optional fields untouched; derive expiry from the actual life on every read.
 return c.life===s.reincarnationCount+1&&c.epoch===s.ascensionCount?c.original:
  {...c.original,phase:'absent' as const,holder:null}
}
const natural=(o:Original23)=>/^tower:([1-9]\d{0,3}):(\d+):(\d+):tower:\1:(?:frontier|king|entrusted|missed-fourth|legacy-echo|legacy-due|recover27-[a-z0-9_]+):\d+$/.test(o.source)
// Only the public, deterministic frontier entitlement qualifies. Never inspect a hidden hall/boss roll.
function quotedPair28(s:GameState,floor:number):[string,string]|undefined{
 const q=readHuntCapacity27(s,floor)
 if(q.free!==1||q.required!==2||q.reserved||q.canAccept||floor===23||s.ascensionCount&&floor>=100&&floor%5===0)return
 let draft=s
 const seq=s.relicLifetime!.seq,grant=(ids:string[],batch:string)=>{
  draft={...draft,...collectWithOrigin(draft,ids,awardOrigin23(draft,'tower',String(floor),batch))}
 }
 if(floor===5){if(eligibleMissedFourth(s))grant(['relic_silk_sword'],'missed-fourth')
  if(!s.towerManualFirstClears.includes(5)&&!excludedTowerRelics(draft).has('relic_iron_cleaver')&&
    (!draft.lives?.finds?.relic_iron_cleaver||draft.phantomRelicIds.includes('relic_iron_cleaver')))grant(['relic_iron_cleaver'],'king')}
 grant(towerFrontierLoot(draft,floor,excludedTowerRelics(draft)).items,'frontier')
 const rows=draft.relicLifetime!.items.filter(o=>o.id==='r'+(seq+1)||o.id==='r'+(seq+2))
 return rows.length===2?[rows[0].species+'|'+rows[0].source,rows[1].species+'|'+rows[1].source]:undefined
}
function inspect(s:GameState,b:Lifetime23){
 const seats=new Set(Object.values(b.slots)), carry=new Set(Object.values(b.carry??{}))
 const donors=new Set(b.items.flatMap(x=>x.study26?.lessons.map(l=>l.originId)??[]))
 const copies=new Map<string,string[]>()
 for(const o of b.items)if(physical(s,o)){const k=signature(o),a=copies.get(k);if(a)a.push(o.id);else copies.set(k,[o.id])}
 const deposits=sleeves(b).map(x=>stored(s,x)),deposit=deposits[0],all=deposit?[...b.items,...deposits]:b.items
 // The occasional two-object victory must be all-or-nothing (e.g. missed fourth + crown).
 // A second place exists only for the actual two-body frontier parcel when one original is
 // already sealed and its one free slot is insufficient. Hidden rolls are not sampled.
 const floor=s.bestTowerWave+1
 const clause=b.pledge28, pair=!clause&&deposits.length===1&&b.items.length===PHYSICAL-1?quotedPair28(s,floor):undefined
 const custodyMode=!deposit?'seal':clause?'await-actual-parcel':pair?'pledge-two-original-parcel':'return-named-and-swap'
 return all.map(o=>{
  const sealed=deposits.some(x=>x.id===o.id),pledged=clause?.id===o.id
  const barriers:string[]=[],live=physical(s,o),empty=o.phase==='absent'&&o.owner==='self'&&o.holder===null
  const alike=copies.get(signature(o)), replacement=alike?.find(id=>id!==o.id)??null
  const reservedSpecies=(target:string|undefined)=>target===undefined||target===o.id
  const acquired=o.journal?.find(x=>x[0]==='acquire')
  const priorLife=!!acquired&&(acquired[1]!==s.reincarnationCount+1||acquired[2]!==s.ascensionCount)
  if(o.owner!=='self')barriers.push('not-owner')
  if(!live&&!empty)barriers.push(o.holder&&o.holder!=='self'?'awaiting-return':'not-held-body')
  if(seats.has(o.id))barriers.push('worn')
  if(o.id===b.contract||o.bonded)barriers.push('bond')
  if(o.locked)barriers.push('locked')
  if(o.name||o.guardedNine||o.scars.length||o.installed||o.used||o.trail28||o.memory26||o.study26||o.journal?.some(row=>row[0]!=='acquire'))barriers.push('keepsake')
  if(o.form!==o.species||o.stars!==1||o.refine||o.forge||o.spirit||o.enhance||o.quality||o.inscription||o.affixes||o.lockedAffix!==undefined||o.swordSpirit)barriers.push('invested')
  if(o.carryWitness||carry.has(o.id)||o.id===b.epochOriginal||
    s.inheritedRelicIds.includes(o.species)&&reservedSpecies(b.carry?.[o.species])||
    s.epochInheritance?.kind==='relic'&&s.epochInheritance.id===o.species&&reservedSpecies(b.epochOriginal))barriers.push('heirloom')
  if(s.trials.activeId||s.pendingRelicRoll?.relicId===o.species||s.refiningTrial?.relicId===o.species||
    s.lives?.plan.gift?.item===o.species||Object.values(s.sectTeaching).some(x=>x.relicId===o.species))barriers.push('reserved')
  if(donors.has(o.id))barriers.push('study-source')
  // A retired tower original still proves a unique, replay-sensitive origin. Never discard
  // a first, unknown, lent or gifted body just because somebody made a lookalike in a furnace.
  const factory=manufactured(b,o),tower=natural(o),genuineOld=priorLife&&tower&&acquired?.[3]===o.source
  if(!factory)barriers.push('unique-or-unknown-source')
  if(live&&!replacement)barriers.push('last-of-variant')
  if(empty&&!priorLife)barriers.push('recent-or-unknown-absence')
  const safety=barriers.filter(x=>!['locked','invested','keepsake','unique-or-unknown-source'].includes(x))
  const meaningful=!!(o.scars.length||o.installed||o.study26||o.bonded||o.guardedNine||o.carryWitness)
  // Unprotect is a separate explicit choice for an otherwise memorable/used original. Last living
  // copy, next-life rights, taught identity, present-world first issue and contracts never qualify.
  const retireEligible=!sealed&&!meaningful&&!safety.length&&
   (factory||genuineOld)&&(barriers.includes('keepsake')||barriers.includes('invested')||!factory)&&
   (empty||!!replacement)&&(factory||!!b.items.find(x=>x.id!==o.id&&natural(x)&&x.species===o.species&&
     signature(x)===signature(o)&&x.owner==='self'&&(empty||physical(s,x))))
  const permit=b.retire28
  const armed=!!(retireEligible&&!o.locked&&permit?.id===o.id&&permit.rev===b.rev&&
   permit.life===s.reincarnationCount+1&&permit.epoch===s.ascensionCount)
  if(armed)barriers.length=0
  const returns=!armed&&live?2:0,delta=s.relicEssence+returns
  if(returns&&(!Number.isSafeInteger(s.relicEssence)||!Number.isSafeInteger(delta)||delta-s.relicEssence!==returns))barriers.push('unrepresentable-return')
  const selectable=!sealed&&o.owner==='self'&&(live||empty)
  const sameBody=b.items.find(x=>x.id!==o.id&&x.species===o.species&&physical(s,x))
  const canKeep=!clause&&selectable&&(b.items.length>=PAID||!!deposit)&&!seats.has(o.id)&&b.contract!==o.id&&
   !o.carryWitness&&!carry.has(o.id)&&b.epochOriginal!==o.id&&!donors.has(o.id)&&
   !barriers.includes('reserved')&&!barriers.includes('heirloom')&&(empty||!!sameBody)
  if(sealed||pledged)barriers.unshift(sealed?'in-custody':'pledged')
  const releaseMode=sealed?'custody':armed||retireEligible?'retire-without-payment':empty?'empty-counterfoil':'salvage'
  return {id:o.id,species:o.species,aspect:o.aspect27??0,origin:o.source,innate:o.innate,
   phase:o.phase,owner:o.owner,holder:o.holder,used:o.used,locked:!!o.locked,protected:barriers.length!==0,
   canProtect:selectable&&!o.locked,canUnprotect:selectable&&(!!o.locked||retireEligible&&!armed),barriers,
   reason:barriers[0]??(armed?'retirement-armed':empty?'empty-counterfoil':'replaceable-spare'),
   sealed,pledged,canKeep,canUndo:pledged||sealed&&b.items.length<PHYSICAL,retireEligible,retireArmed:armed,releaseMode,
   custodyMode,parcelFloor:clause?.floor??(pair?floor:null),previousDeposit:pair||clause?null:deposit?.id??null,losesOnRebirth:live,
   name:o.name,stars:o.stars,refinement:o.refine,enhancement:o.enhance??0,spirit:o.spirit,journalEntries:o.journal?.length??0,thunderRights:o.scars.length,replacement,returns:barriers.length?0:returns}
 })
}
export function readVault28(s:GameState){
 const b=readLifetime(s),items=inspect(s,b),used=b.items.length,releasable=items.filter(o=>!o.protected).length
 return {capacity:PAID,hardCapacity:PHYSICAL,used,remaining:Math.max(0,PAID-used),awardRemaining:Math.max(0,PHYSICAL-used),
  releasable,protectedCount:used-releasable,pledgedId:b.pledge28?.id??null,sealedId:b.custody28?.original.id??null,secondSealId:b.custody28?.second?.original.id??null,
  exit:used<PAID?'room':releasable?'choose-exact-spare':used<PHYSICAL?'natural-award-reserve':!b.custody28&&items.some(x=>x.canKeep)?'seal-one-or-retain-claim':'retain-unpaid-claim',items}
}
export function applyVault28(s:GameState,id:string,op:VaultOp28):{ok:true,patch:Partial<GameState>,objectId:string,returns:number}|{ok:false,reason:string}{
 const no=(reason:string)=>({ok:false as const,reason})
 if(!['protect','unprotect','release','keep','undo'].includes(op))return no('unknown-vault-action')
 if(s.pendingDestinyChoices.length||s.tribulation||s.refiningTrial||s.ascensionTrial||s.tribulationResult||s.refiningResult||s.ascensionResult)return no('busy')
 if(!validLifetime23(s))return no('invalid-original-book')
 const b=readLifetime(s),satchel=sleeves(b),held=satchel.find(x=>x.original.id===id),deposit=held&&stored(s,held),o=b.items.find(x=>x.id===id)??deposit
 if(!o)return no('missing-exact-original')
 const info=inspect(s,b).find(x=>x.id===id)!
 let returns=0
 if(op==='keep'){
  if(!info.canKeep)return no('cannot-seal-original')
  if(info.custodyMode==='pledge-two-original-parcel'){
   const floor=info.parcelFloor!,keys=quotedPair28(s,floor)
   if(!keys)return no('changed-parcel')
   b.pledge28={id,first:satchel[0].original.id,rev:b.rev+1,seq:b.seq,floor,keys}
  }else{
   b.items=b.items.filter(x=>x.id!==id);if(b.focus?.[o.species]===id)delete b.focus[o.species]
   if(info.custodyMode==='return-named-and-swap')b.items.push(stored(s,satchel.shift()!))
   satchel.push({original:o,life:s.reincarnationCount+1,epoch:s.ascensionCount});saveSleeves(b,satchel)
  }
  delete b.retire28
 }else if(op==='undo'){
  if(!info.pledged){
   if(!info.sealed||!deposit)return no('not-in-custody')
   if(!info.canUndo)return no('return-needs-space-or-swap')
   b.items.push(deposit);saveSleeves(b,satchel.filter(x=>x.original.id!==id))
  }
  delete b.pledge28;delete b.retire28
 }else if(op==='release'){
  if(info.protected)return no(info.reason)
  b.items=b.items.filter(x=>x.id!==id)
  if(b.focus?.[o.species]===id)delete b.focus[o.species]
  returns=info.returns;delete b.retire28;delete b.pledge28
 }else{
  if(!(op==='protect'?info.canProtect:info.canUnprotect))return no((op==='protect')===!!o.locked?'unchanged':'not-owned-body')
  delete b.retire28
  delete b.pledge28
  if(op==='protect')o.locked=true;else if(o.locked)delete o.locked;else b.retire28={id,rev:b.rev+1,life:s.reincarnationCount+1,epoch:s.ascensionCount}
 }
 const patch={...projectLifetime(s,b),...(returns&&{relicEssence:s.relicEssence+returns})}
 if(!validLifetime23({...s,...patch}))return no('invalid-original-book')
 return {ok:true,patch,objectId:id,returns}
}
