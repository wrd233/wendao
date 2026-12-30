// Billing identity of one fitted behaviour. An operation ID authenticates a request,
// not a product. Only gameplay fields are admitted; native does not consume a storm.
import type { Shape } from './shaping'

export interface FittedShape23 {readonly shape: Readonly<Shape>; readonly sources:readonly string[]}
export function canonicalShape23(s:Readonly<Shape>):Shape {
  return {payload:s.payload,trigger:s.trigger,aim:s.aim,hold:s.hold,branches:s.branches,tether:s.tether,
    ...(s.route==='crossing'||s.route==='fold'?{route:s.route}:{}),
    ...(s.timing==='counterbeat'?{timing:s.timing}:{}),...(s.edge==='wedge'?{edge:s.edge}:{})}
}
export function forgeKey23(p:FittedShape23):string {
  const s=p.shape
  // Inputs must first pass shape validation; do not reduce repeated or unknown source IDs to real rights.
  return JSON.stringify([s.payload,s.trigger,s.aim,s.hold,s.branches,s.tether,s.route??'sealed',[...p.sources].sort(),...(s.timing==='counterbeat'?[s.timing]:[]),...(s.edge==='wedge'?[s.edge]:[])])
}
export const sameForge23=(a:FittedShape23,b:FittedShape23)=>forgeKey23(a)===forgeKey23(b)

// Equal-conductance witnessed charges remain different rights on this original. Allow an explicit
// rebind (so undo/retention follows the right history), without re-consuming an identical housing.
export function sameHousing24(a:FittedShape23,b:FittedShape23){
  return a.sources.length===b.sources.length && sameForge23(a,{shape:b.shape,sources:a.sources})
}
