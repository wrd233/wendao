import type { GameState } from '../../../types/game';
import { isSectRelicGifted } from '../../sectLegacyEngine';
import { matchesNativeLifetime } from './v21';
import { currentToken } from './token';
import { confirmChange, objectOf, previewChange, rejected } from './ledger';
import type { Ledger, Op, Quote, Update } from './types';

export interface Session {scope:string;who:string;epoch:number;}
export interface LiveQuote { session:Session; live:string; quote:Quote; }
export function previewLiveChange(l:Ledger,s:GameState,session:Session,key:string,op:Op):LiveQuote{
  const q=previewChange(l,session.who,key,op),o='object'in op?objectOf(l,op.object):null;
  if(session.scope!==l.header.scope || session.who!==l.header.hero || !Number.isSafeInteger(session.epoch) || !matchesNativeLifetime(l,s))q.reasons.push('wrong-session');
  if(s.tribulation||s.refiningTrial||s.ascensionTrial)q.reasons.push('native-rite-active');
  if(o && (s.pendingRelicRoll?.relicId===o.species || !s.ownedRelics.includes(o.species) || s.phantomRelicIds.includes(o.species) ||
    s.starterReplicaIds.includes(o.species)||isSectRelicGifted(s,o.species)))q.reasons.push('native-custody-or-work-changed');
  q.allowed=q.reasons.length===0;
  return {session:{...session},live:currentToken(s,o?.species),quote:q};
}
/** Re-read current Store + sidecar immediately before the host's atomic CAS.
 * Internal sandbox operations can use confirmChange; actual hosts should use this wrapper. */
export function confirmLiveChange(l:Ledger,s:GameState,session:Session,p:LiveQuote,deliberate:boolean,
  cas?:(before:Ledger,next:Ledger)=>boolean):Update{
  if(!deliberate||session.scope!==p.session.scope||session.who!==p.session.who||session.epoch!==p.session.epoch)
    return rejected(l,'obsolete-session');
  const previous=l.journal.find(e=>e.t==='choice'&&e.key===p.quote.key);
  if(previous)return confirmChange(l,p.quote,{...session,deliberate},cas);
  const now=previewLiveChange(l,s,session,p.quote.key,p.quote.op);
  if(now.live!==p.live||!p.quote.allowed||!now.quote.allowed)return rejected(l,'v21-context-or-rights-changed');
  return confirmChange(l,p.quote,{...session,deliberate},cas);
}
