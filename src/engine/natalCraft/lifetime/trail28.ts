// A small permanent record of four FIRST observations. No combat bonus or independent grant;
// old saves omit it. Moving a body to another occupied seat is not a period in storage.
import { historicalEnhanceCap } from '../growth/training'
import type {EquipmentSlot} from '../../../data/gearSets'
import type {GameState} from '../../../types/game'
import type {Original23,Lifetime23} from './types'
export type TrailEvent28 = 'benched'|'returned'|'setback'|'trained'
type Record28 = [life:number,epoch:number,evidence:string]
export type Trail28 = Partial<Record<TrailEvent28,Record28>>
type Moment = Pick<GameState,'reincarnationCount'|'ascensionCount'>

export function noteTrail28(o:Original23,s:Moment,k:TrailEvent28,evidence:string) {
 if(o.trail28?.[k] || (k==='returned'&&!o.trail28?.benched))return
 ;(o.trail28??={})[k]=[s.reincarnationCount+1,s.ascensionCount,evidence]
}

/** Never mutate a state currently published to another listener, including a named twin.
 * The common no-op does not clone the inventory. */
export function seats28(b:Lifetime23,older:Lifetime23['slots'],newer:Lifetime23['slots'],s:Moment) {
 const changes=new Map<string,[TrailEvent28,EquipmentSlot]>()
 const swap=(from:Lifetime23['slots'],to:Lifetime23['slots'],kind:'benched'|'returned')=>{
  for(const [slot,id] of Object.entries(from))if(id&&!Object.values(to).includes(id)) changes.set(id,[kind,slot as EquipmentSlot])
 }
 swap(older,newer,'benched');swap(newer,older,'returned')
 if(!changes.size)return b
 const items=b.items.map(o=>{
  const e=changes.get(o.id)
  if(!e||o.phase!=='body'||o.owner!=='self'||o.holder!=='self'||o.trail28?.[e[0]]||
    (e[0]==='returned'&&!o.trail28?.benched))return o
  const updated={...o,trail28:{...o.trail28}};noteTrail28(updated,s,...e);return updated
 })
 return {...b,items}
}

const slot=['weapon','artifact','armor','ornament','natal']
export function validTrail28(o:Original23,s:Moment & Pick<GameState,'grandTowerScale'>):boolean {
 const t=o.trail28
 if(t===undefined)return true
 if(!t||typeof t!=='object'||Array.isArray(t))return false
 for(const [k,v] of Object.entries(t)){
  if(!Array.isArray(v)||v.length!==3||!Number.isSafeInteger(v[0])||v[0]<1||v[0]>s.reincarnationCount+1||
     !Number.isSafeInteger(v[1])||v[1]<0||v[1]>s.ascensionCount||typeof v[2]!=='string')return false
  if(k==='benched'||k==='returned'){
   if(!slot.includes(v[2])||k==='returned'&&(!t.benched||t.benched[0]>v[0]||t.benched[1]>v[1]))return false
  }else if(k==='setback'){
   if(v[2]!=='tower:nonvictory'||!o.used)return false
  }else if(k==='trained'){
   const m=/^(enhance|star|refine|quality|consecrate):(0|[1-9]\d*):([1-9]\d*)$/.exec(v[2])
   if(!m||+m[3]!==+m[2]+1||+m[3]>({enhance:historicalEnhanceCap(s,o),star:5,refine:10,quality:3,consecrate:3} as Record<string,number>)[m[1]])return false
  }else return false
 }
 return true
}
