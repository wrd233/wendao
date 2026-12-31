import type { GuardianId } from '../starGuardians'
import { LIVE } from './v15-live.raw'
export { LIVE }
export type Node = typeof LIVE.nodes[number]
export type Family = keyof typeof LIVE.familyLimits
export type Cell = typeof LIVE.cells[number]
export type Form = Cell['weaponFormId']
export type Kit = Cell['kitId']
export type Exam = typeof LIVE.exams[number]
export type Win = typeof LIVE.windows[number]
export type Question = Win['examId']
type Clock = Pick<Win,'openTick'|'closeTick'>
function unique<R,K>(xs:readonly R[], key:(r:R)=>K): ReadonlyMap<K,R> {
  const m=new Map<K,R>()
  for (const r of xs) { const k=key(r); if(m.has(k)) throw Error('duplicate table key: '+String(k)); m.set(k,r) }
  return m
}
const profiles = LIVE.nodes.map((n,i)=>({...n, operation:LIVE.nodeParameters[i]}))
const nodeMap = unique<typeof profiles[number],string>(profiles,n=>n.guardianId+':'+n.nodeKey)
const cellMap = unique<Cell,string>(LIVE.cells,c=>c.weaponFormId+':'+c.kitId)
const floorMap = unique<Exam,number>(LIVE.exams,e=>e.floor)
const routeMap = unique(LIVE.routes,r=>r.routeId)
const windowMap = unique(LIVE.windows,w=>w.examId)
export const lookupNode = (guardian:GuardianId,key:Node['nodeKey'])=>nodeMap.get(guardian+':'+key)
export const lookupCell = (form:Form,kit:Kit)=>cellMap.get(form+':'+kit)
export const lookupFloor = (floor:number)=>floorMap.get(floor)
export const lookupWindow = (q:Question)=>windowMap.get(q)
export function routesAfterBan(e:Exam, guardian:GuardianId|null, form:Form|null) {
  return e.routeIds.flatMap(id=>{
    const r=routeMap.get(id); if (!r || r.questionId!==e.questionId) return []
    if (r.requiresGu!==0 || r.requiresVenerable || r.requiresRepeatBreak) return []
    if (guardian && r.requiredGuardians.some(g=>g===guardian)) return []
    return r.weaponFormIds.some(f=>f!==form) ? [r] : []
  })
}
// Convert an offset once at threat birth, not on each input. Fail closed on overflow.
export function absoluteWindow(w:Clock,t0:number):readonly [number,number] {
  if (!Number.isSafeInteger(t0) || t0<0 || !Number.isSafeInteger(w.openTick)
      || !Number.isSafeInteger(w.closeTick) || w.openTick<0 || w.openTick>=w.closeTick
      || !Number.isSafeInteger(t0+w.closeTick)) throw RangeError('invalid threat clock')
  return [t0+w.openTick,t0+w.closeTick]
}
export function isOpen(tick:number,[a,b]:readonly [number,number]) {
  return Number.isSafeInteger(tick) && tick>=a && tick<b
}
