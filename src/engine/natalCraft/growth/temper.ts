// A hand-finished edge answers the opening blow; a fitted shell answers a hit.
// The existing hit engines already implement these non-recursive events.
// A borrowed slot rank is never craftsmanship on the physical original.
import type { Original23 } from '../lifetime/types'
import type { RelicSlot } from '../../../data/gearSets'
export function temper25(slot:RelicSlot,o:Pick<Original23,'enhance'|'refine'|'stars'>) {
 const h=o.enhance??0
 if((slot!=='weapon'&&slot!=='armor')||h<3)return 0
 const base=.08+.02*(Math.min(h,5)-3)
 const extra=h>5?.002*Math.min(h-5,95)+.001*Math.max(0,h-100):0
 return Number((base+extra+.01*(o.stars-1)+.008*(o.stars===5?o.refine:0)).toFixed(6))
}

/** The exact tower/duel gear aggregation. Mutates only a fresh gearCombat output. */
export function combineTemper26<T extends {openingEcho:number;retaliation:number}>(gear:T,body:{opening:number;answer:number}):T {
 gear.openingEcho=Math.max(gear.openingEcho,body.opening)
 gear.retaliation=Math.max(gear.retaliation,body.answer)
 return gear
}
