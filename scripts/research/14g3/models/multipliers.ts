// V15 candidates, not production. Browser-safe, no file reads / clocks / randomness.
import {domainBudgetFor} from '../../../../src/data/grandTowerContract'
import {domainBudget} from '../../../../src/engine/domainBudget'
import {hyperbolic} from '../../../../src/engine/mathCurves'

export type EnvelopeMode='I'|'II'
export type Four=readonly [number,number,number,number]
export interface FrontierInput {
  primary:number; weapon:number; optional:Four; condition:number; ehp?:number
  /** Optional signed debit from an actual tradeoff, NOT another positive reward. */
  penaltyLog?:number
}
export interface EnvelopeTune {capScale?:number;halfScale?:number}
export const quoteV13=(domain:number,primary:number,X:number,ehp=0)=>domainBudget(domain,primary,X,ehp)
export const envelopeDefaults={capScale:1,halfScale:1} as const
function ok(x:number,lo:number,hi:number,key:string){if(!Number.isFinite(x)||x<lo||x>hi)throw new RangeError(key);return x}
const h=(x:number,k:number)=>hyperbolic(x,k)
const j=(x:number,k:number)=>-Math.expm1(-.75*Math.log1p(x/k))
const ease=(t:number)=>t*t*(3-2*t)
export function smoothAllowance(pos:number,tune:EnvelopeTune={}){
  const x=Math.max(1,Math.min(13,ok(pos,0,1e9,'domainPos')))
  const l=domainBudgetFor(1).maxSpreadL,m=domainBudgetFor(4).maxSpreadL,n=domainBudgetFor(8).maxSpreadL
  // Hand-offs straddle the historical steps: rise over [2,5] and [6,9].
  const t=(x:number,a:number,b:number)=>ease(Math.max(0,Math.min(1,(x-a)/(b-a))))
  const L=l+(m-l)*t(x,2,5)+(n-m)*t(x,6,9)
  return 1+(L-1)*ok(tune.capScale??1,.1,4,'capScale')
}
export function quoteMultiplier(mode:EnvelopeMode,domainPos:number,input:FrontierInput,tune:EnvelopeTune={}){
  if(mode!=='I'&&mode!=='II')throw new RangeError('mode')
  const L=smoothAllowance(domainPos,tune),k=ok(tune.halfScale??1,.05,20,'halfScale')
  const p=Math.min(.6,ok(input.primary,0,1e12,'primary'))/.6
  const w=ok(input.weapon,0,1e12,'weapon'),c=ok(input.condition,0,1e12,'condition')
  if(input.optional.length!==4)throw new RangeError('optional length')
  const u=input.optional.map(v=>ok(v,0,1e12,'optional'))
  const e=ok(input.ehp??0,0,1e12,'ehp'),penalty=Math.exp(ok(input.penaltyLog??0,-700,0,'penaltyLog'))
  const A=L**.88-1,Z=L**.12-1
  const capped= mode==='I' ? (1+A*(.20*p+.32*h(w,.8*k)+.48*h(u.reduce((x,y)=>x+y,0),2.6*k)))*(1+Z*h(c,1.1*k))
    : Math.exp(Math.log(L)*(.20*p+.30*j(w,.8*k)+.12*j(c,1.1*k)+.38*u.reduce((s,v)=>s+.25*j(v,.65*k),0)))
  return {spread:capped*penalty,survival:1+(Math.sqrt(L)-1)*h(e,1.5*k),L}
}
export interface Claim {sourceId:string;owner:'primary'|'weapon'|'equipment'|'cultivation'|'world'|'guardian'|'condition';value:number}
export function compileClaims(receipts:readonly Claim[],ehp=0):FrontierInput {
  const owners=new Set(['primary','weapon','equipment','cultivation','world','guardian','condition'])
  let hasPrimary=false
  const ids=new Set<string>(),out={primary:0,weapon:0,optional:[0,0,0,0] as [number,number,number,number],condition:0,ehp,penaltyLog:0}
  const colon=['equipment','cultivation','world','guardian']
  for(const r of receipts){
    const colonAt=r.sourceId.indexOf(':'), eventId=r.sourceId.slice(colonAt+1).trim()
    if(colonAt<1||r.sourceId.slice(0,colonAt)!==r.owner||!eventId||ids.has(eventId)||!owners.has(r.owner))throw Error('missing/duplicate ID or owner mismatch: '+r.sourceId)
    ids.add(eventId);ok(r.value,-700,1e12,r.sourceId)
    if(r.owner==='primary'){if(hasPrimary||r.value<0)throw Error('invalid primary seat');hasPrimary=true}
    if(r.value<0)out.penaltyLog+=r.value
    else if(r.owner==='primary')out.primary=Math.max(out.primary,r.value) // never buy independent primary seats
    else if(r.owner==='weapon'||r.owner==='condition')out[r.owner]+=r.value
    else out.optional[colon.indexOf(r.owner)]+=r.value
  }
  return out
}
/** Only a keyed, immutable payout floor for a V21 grandfathered encounter and unchanged loadout. No floor for a new encounter. */
export function legacyFactor(candidate:number,oldFactor:number,sameEntitlement:boolean){
  const x=ok(candidate,0,1e30,'candidate'),y=ok(oldFactor,0,1e30,'oldFactor')
  return sameEntitlement?Math.max(x,y):x
}

/** V21 matching frontier entitlement only: preserve the earned anchor and transfer only remaining headroom.
 * An actual old-layer exception (e.g. 410x) must never be passed as a frontier floor. */
export function grandfatherFrontier(now:number,atReceipt:number,oldFront:number,cap:number,eligible:boolean){
  ok(now,0,1e20,'now');ok(atReceipt,0,1e20,'atReceipt');ok(oldFront,0,1e20,'oldFront');ok(cap,1,1e20,'cap')
  if(!eligible)return now
  if(oldFront>cap+1e-9 || atReceipt>cap+1e-9 || now>cap+1e-9)throw Error('incompatible entitlement and ceiling')
  if(oldFront<=atReceipt)return now
  if(!(atReceipt>0&&atReceipt<cap))throw Error('invalid migration anchor')
  return now<=atReceipt ? oldFront*now/atReceipt : oldFront+(cap-oldFront)*(now-atReceipt)/(cap-atReceipt)
}
