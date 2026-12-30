import type { GameState } from '../../../types/game'
import { MAX_ITEM_STARS, MAX_ITEM_REFINE } from '../../../data/gacha'
import { RELIC_MAP } from '../../../data/relicsAndTechniques'
import { gearCombat } from '../../gearSetEngine'
import { relicKey, resolveGearMechanisms } from '../../towerInk/attunement'
import { body23, readLifetime } from '../lifetime/core'
import { originalMaturity, wornOriginals23 } from './battle'
import { combineTemper26 } from './temper'
import { enhanceCapFor } from './training'
import type { GrowthCommand, GrowthReceipt, GrowthResult26 } from './index'

export type TargetTraining26 = {
 kind:'train-to'; objectId:string; axis:'enhance'|'star'|'refine'; to:number;
 /** Spend these finite old unassigned ranks only by express choice. */
 credits:'use-held'|'preserve';
 /** `own` permits growing for later. The other choices cancel the whole purchase if the
  * requested channel cannot change on this currently worn body in the present kit. */
 goal:'own'|'mechanism'|'temper'
}
export type TargetStep26 = {level:number;critJump?:0|1|2;method:string;stones:number;essence:number}

function valueOf(s:GameState,id:string,goal:TargetTraining26['goal']){
 const active=s.relicLifetime?s:{...s,relicLifetime:readLifetime(s)}
 const who=wornOriginals23(active).find(o=>o.id===id)
 if(!who)return null
 if(goal==='mechanism')return resolveGearMechanisms(s)[relicKey(who.species)!]
 const slot=RELIC_MAP[who.species].slot
 if(slot!=='weapon'&&slot!=='armor')return null
 const c=combineTemper26(gearCombat(active),originalMaturity(active))
 return slot==='armor'?c.retaliation:c.openingEcho
}

/** One price/one confirmation at the existing Store boundary. Never charge a failed prefix,
 * never borrow the donor's OWN rank or consume an unnamed physical duplicate. */
export function trainTo26(s:GameState,cmd:TargetTraining26,step:(s:GameState,c:GrowthCommand,target?:number)=>GrowthResult26):GrowthResult26{
 const reject=(reason:string)=>({ok:false,reason} as const)
 if(!['enhance','star','refine'].includes(cmd.axis)||!['preserve','use-held'].includes(cmd.credits)||
    !['own','temper','mechanism'].includes(cmd.goal)||!Number.isInteger(cmd.to))return reject('invalid-target')
 if('donor' in cmd)return reject('unexpected-donor')
 const book=readLifetime(s),o=book.items.find(x=>x.id===cmd.objectId)
 if(!o||!body23(o)||o.species!==o.form)return reject('not-your-current-body')
 const from=cmd.axis==='star'?o.stars:cmd.axis==='refine'?o.refine:o.enhance??0
 const cap=cmd.axis==='refine'?MAX_ITEM_REFINE:cmd.axis==='star'?MAX_ITEM_STARS:enhanceCapFor(o,s)
 if(cmd.to<=from||cmd.to>cap)return reject('invalid-target')
 const before=cmd.goal==='own'?from:valueOf(s,o.id,cmd.goal)
 if(before===null)return reject('not-an-active-channel')
 const beforeCredit=cmd.axis==='star'?book.legacyStars:cmd.axis==='refine'?book.legacyRefine:undefined
 let credits=cmd.credits==='use-held'?(beforeCredit?.[o.species]??0):0
 let live=s,patch:Partial<GameState>={}
 const steps:TargetStep26[]=[],cost:GrowthReceipt['cost']={stones:0,essence:0,herbs:{}}
 let level=from
 while(level<cmd.to){
  const kind=credits>0&&cmd.axis!=='enhance'?(cmd.axis==='star'?'allocate-star':'allocate-refine'):cmd.axis
  const r=step(live,{kind,objectId:o.id},cmd.to)
  if(!r.ok)return r
  if(kind==='allocate-star'||kind==='allocate-refine')credits--
  const {stones,essence}=r.receipt.cost
  const trained=r.patch.relicLifetime?.items.find(x=>x.id===o.id)
  level=kind==='enhance' && live.grandTowerScale===600 ? trained!.enhance! : level+1
  const {critJump}=r.receipt
  steps.push({level,method:kind,stones,essence,...(critJump!==undefined&&{critJump})});cost.stones+=stones;cost.essence+=essence
  patch={...patch,...r.patch};live={...s,...patch}
 }
 const after=cmd.goal==='own'?cmd.to:valueOf(live,o.id,cmd.goal)
 if(after===null||after<=before)return reject('channel-unchanged')
 return {ok:true,patch,receipt:{action:'train-to',target:o.id,species:o.species,before:from,after:cmd.to,cost,
   ...(steps[0]?.critJump!==undefined&&{critJump:steps.reduce<0|1|2>((max,x)=>(x.critJump??0)>max?x.critJump!:max,0)}),
   steps26:steps,channel26:{goal:cmd.goal,before,after}}}
}
