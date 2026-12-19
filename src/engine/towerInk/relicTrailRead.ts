import type { ArenaState } from './types'
/** Read-only event feed; event.root is local to the lane. Presentation may sample it without mutating the simulation. */
export function relicTrail(s:ArenaState,since=0) {
  return s.living?.flatMap(({spec,channel},lane)=>channel.log.filter(e=>e.tick>=since)
    .map(event=>({...event,lane,source:spec.source??'forge',...(spec.parties&&{parties:[...spec.parties]})})))
    .sort((a,b)=>a.tick-b.tick||a.lane-b.lane)??[]
}
