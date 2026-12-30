// Import on entering the hunt/arena. Only this explicit pre-bout choice can
// authorize an exchange. The ordinary arena entry keeps its full purse.
import type { MasterId } from '../../data/arena';
import { readArenaMaterial27 } from '../../engine/hunt27/arenaRoutes';
import { openRanked27, type ArenaStage27 } from '../../engine/hunt27/arenaBout';
import { useWorldStore } from '../worldStore';

export function startArenaMaterial27(id:MasterId, expectedMaterial:string,
  host:ArenaStage27 & {receipts:true}={receipts:true}) {
  const get=useWorldStore.getState, q=readArenaMaterial27(get(),id);
  if (host.receipts!==true || !q?.ready || q.material!==expectedMaterial) return null;
  return openRanked27(get,id,host,q.pacts,q.material);
}

// A UI showing costs in a separate view should keep the actual ticket. Do not
// re-authorize a changed price, pact, supply, life or breakthrough trade-off.
export type ArenaTradeTicket27=Readonly<{masterId:MasterId;material:string;cost:number;gross:number;stock:number;
  pacts:readonly string[];first:boolean;displacesBreakthrough:boolean}>;
const tickets=new WeakMap<ArenaTradeTicket27,number>();
export function inspectArenaMaterial27(id:MasterId):ArenaTradeTicket27|null {
  const s=useWorldStore.getState(), q=readArenaMaterial27(s,id);
  if(s.saveStatus!=='ready'||!q?.ready)return null;
  const ticket=Object.freeze({masterId:id,material:q.material,cost:q.stones,gross:q.gross,stock:q.stock,
    pacts:Object.freeze(q.pacts.slice()),first:q.first,displacesBreakthrough:q.breakthroughBudget.displaced});
  tickets.set(ticket,s.saveEpoch);return ticket;
}
export function confirmArenaMaterial27(ticket:ArenaTradeTicket27,host:ArenaStage27 & {receipts:true}={receipts:true}) {
  const s=useWorldStore.getState();
  if(tickets.get(ticket)!==s.saveEpoch)return null;
  tickets.delete(ticket);
  const q=readArenaMaterial27(s,ticket.masterId);
  if(!q?.ready||q.material!==ticket.material||q.stones!==ticket.cost||q.gross!==ticket.gross||
    q.stock!==ticket.stock||q.first!==ticket.first||q.pacts.length!==ticket.pacts.length||
    !q.pacts.every((p,i)=>p===ticket.pacts[i])||q.breakthroughBudget.displaced!==ticket.displacesBreakthrough)return null;
  return startArenaMaterial27(q.masterId,q.material,host);
}
