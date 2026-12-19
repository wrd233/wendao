// A hand-finished edge answers the opening blow; a fitted shell answers a hit.
// The existing hit engines already implement these non-recursive events.
// A borrowed slot rank is never craftsmanship on the physical original.
import type { Original23 } from '../lifetime/types'
import type { RelicSlot } from '../../../data/gearSets'
export function temper25(slot:RelicSlot,o:Pick<Original23,'enhance'|'refine'|'stars'>) {
 const h=o.enhance??0
 if((slot!=='weapon'&&slot!=='armor')||h<3)return 0
 return .08+.02*(h-3)+.01*(o.stars-1)+.008*(o.stars===5?o.refine:0)
}
