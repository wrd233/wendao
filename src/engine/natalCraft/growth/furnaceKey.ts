export function hashFurnace(seed:number,seq:number,label:string) {
 // Stable non-security mixer: no real-time, frame, view, request id or gameplay RNG consumption.
 let h=(Math.imul(seq+1,0x9e3779b1)^seed)>>>0
 for(const c of label)h=Math.imul(h^c.charCodeAt(0),16777619)
 h=Math.imul(h^(h>>>16),0x85ebca6b);h=Math.imul(h^(h>>>13),0xc2b2ae35)
 return (h^(h>>>16))>>>0
}
