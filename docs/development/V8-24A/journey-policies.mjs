// Fixed before running the candidate. Holdouts were not in the 23A calibration or holdout sets.
export const training = Object.freeze([2, 11, 17, 39, 61, 105, 217])
export const holdouts = Object.freeze([1949, 3571])
export const hours = Object.freeze([2, 12])
export const reference = Object.freeze({2:198271, 12:435763}) // published V8-23A; measured controls are separate
// A budget is a choice about attention, not an artificial cap on resources. A running battle/trial
// is allowed to finish before leaving. No automatic confirmation of an irreversible action.
export const policies = Object.freeze({
  novice:    { visits:32, moves:10, foregroundSec:60,  battleCap:2,   goal:'first-new-weapon-and-breakthrough' },
  casual:    { visits:18, moves:4,  foregroundSec:25,  battleCap:1,   goal:'low-touch-claim-and-grow' },
  active:    { visits:260,moves:null,foregroundSec:3600,battleCap:null,goal:'witnessed-ascension-via-fixed-blueprint' },
  collector: { visits:30, moves:16, foregroundSec:100, battleCap:3,   goal:'collect-unseen-originals-and-chapters' },
  expert:    { visits:34, moves:28, foregroundSec:125, battleCap:8,   goal:'highest-active-frontier-no-paid-reroll' },
  idle:      { visits:24, moves:0,  foregroundSec:0,   battleCap:0,   goal:'consent-once-then-no-return-input' },
})
export function quantile(a,q){
  const b=a.toSorted((x,y)=>x-y)
  return b.length?b[Math.ceil(q*b.length)-1]:null
}
/** First-ever *within this realm*, not farming the same node after it blinks. Include the terminal
 * tail even when no new decision arrives. A gap between observations is not a forced wait. */
export function realmGaps(points,end){
  const result={}
  const ordered=[...points.filter(p=>p.ms<=end.ms),{ms:end.ms,realm:end.realm,keys:[]}].sort((a,b)=>a.ms-b.ms)
  let prev
  for(const p of ordered){
    const id=String(p.realm)
    if(prev?.id!==id){
      if(prev)finish(prev,p.ms)
      prev={id,last:p.ms,start:p.ms,seen:new Set(),max:0}
    }
    if(p.keys.some(k=>!prev.seen.has(k))){
      prev.max=Math.max(prev.max,p.ms-prev.last);prev.last=p.ms
      for(const k of p.keys)prev.seen.add(k)
    }
  }
  if(prev)finish(prev,end.ms)
  function finish(p,to){
    result[p.id]={longestObservedSeconds:(Math.max(p.max,to-p.last))/1000,
      sampleStartMs:p.start,sampleEndMs:to,distinctDecisions:p.seen.size}
  }
  return result
}
