// Only actual worn bodies project an aspect lane. This code reads the sealed arena, not the bag,
// forge sequence or an account clock. At most one pending mark per original; no child hits feed it.
import type { ArenaEnemy,ArenaHit,ArenaState,Point } from '../../towerInk/types'
import {distance,inRange,point,touches} from '../../towerInk/geometry'
import {isPrimaryPulse26} from '../../towerInk/exchange'
import {CARRIERS,type Species} from './carriers'
import type {Shape} from './shaping'
import type {Channel,ChannelBuild} from './trajectory'

export type AspectMark27=Point & { tick:number; id:number; wound?:number }
export interface FacetBeat27 {target:ArenaEnemy; from:Point; at:Point; why:string; matched:true; castAt?:number; wound?:number}
const close=(a:Point,b:Point,r:number)=>distance(a,b)<=r
export function aspectBeat27(s:ArenaState,c:Channel,b:ChannelBuild,hits:readonly ArenaHit[]):FacetBeat27|undefined {
 const p=s.player,t=s.tick,body=CARRIERS[b.species].body,second=b.aspect27===2
 if(c.mark27 && t-c.mark27.tick>240){delete c.mark27;c.expiredWindows=(c.expiredWindows??0)+1}
 let old=c.mark27
 const release=(e:ArenaEnemy|undefined,why:string,from:Point=p,at:Point=e??p):FacetBeat27|undefined=>{
  if(!e||e.hp<=0||e.spawnTick>t)return
  delete c.mark27
  return {target:e,from:point(from),at:point(at),why,matched:true}
 }
 const pin=(e:ArenaEnemy,at:Point=e)=>{old=c.mark27={...point(at),tick:t,id:e.id}}
 const ref=(id:number)=>s.enemies.find(e=>e.id===id&&e.hp>0&&e.spawnTick<=t)
 // Protect a saved art when the controller explicitly holds it. Natural facets do not consume rite rights.
 if(s.hold||p.charge<4)return
 if(body==='seal'&&old&&old.tick<t){
  if(second){
   const mark=old
   // In B the player may plant after a white telegraph appeared. The stake must still
   // be close to its caster and lock *that very cast*, not another instant on the same enemy.
   const h=s.hazards.find(h=>(h.start===t||s.setup.stance==='B'&&h.white&&h.start<mark.tick&&t<h.end)&&!h.barrage&&touches(h,p)&&close(mark,h.from,2.8))
   if(h){const ev=release(ref(h.source),h.start<t?'late-stamp28':'stake-cast',old);if(ev)return {...ev,castAt:h.start}}
  }else{
   const e=ref(old.id)
   if(e&&!close(old,e,.43)&&close(old,e,3.2))return release(e,'stake-tension',old)
   if(!e)old=c.mark27=undefined
  }
 }
 if(body==='vessel'&&old&&!second&&old.tick<t){
  // The first victim need no longer be alive. Trigger on another real occupant of the sealed site.
  const mark=old
  const e=s.enemies.find(e=>e.id!==mark.id&&e.hp>0&&e.spawnTick<=t&&close(mark,e,1.6))
  if(e)return release(e,'cache-entry',old,old)
 }
 if(!hits.length)return
 const primary=(h:ArenaHit)=>h.actual>0&&h.target&&h.kind.length===1&&'去回劈扫蛊爆霆余环束'.includes(h.kind)&&isPrimaryPulse26(h)
 // Ground and thread retain the genuine first collision even when the struck body fell. A second
 // distinct body swept in the same tick may finish ONE line; parallel hits do not produce a stack.
 if(!second&&(body==='filament'||body==='vessel'||body==='seal')){
  for(const h of hits)if(primary(h)){
   const x=s.enemies.find(e=>e.id===h.target)
   if(!x)continue
   if(old){
    if(body==='filament'&&x.hp>0&&x.id!==old.id&&close(old,x,6.4))return release(x,'crossed-spool',old)
   }else if(body==='seal'){
    // The shock can peg a live neighbour of a lethal contact; the peg still must stretch on a later tick.
    const carried=x.hp>0?x:s.enemies.find(e=>e.hp>0&&e.spawnTick<=t&&e.role!=='王'&&close(x,e,2.2))
    if(carried)pin(carried)
   }else pin(x)
  }
  return
 }
 const contact=hits.find(h=>primary(h)&&ref(h.target)),e=contact&&ref(contact.target)
 if(body==='robe'){
  // A cloth intercept cannot turn into a forged thunder or pay out after its owner dies.
  if(second&&old&&e&&old.tick<t){
   const wound=s.setup.stance==='B'&&p.hp<p.maxHp*.5?old.wound:undefined
   const ev=release(e,wound?'mend-seam28':'cloth-relay',old)
   if(ev)return {...ev,wound}
  }
  const h=hits.find(h=>h.kind==='来'&&h.source&&(second?h.actual>0:h.phase==='护'&&h.damage>h.actual))
  const who=h&&ref(h.source)
  if(who){if(!second)return release(who,'cloth-repulse');if(!old){pin(who,p);c.mark27!.wound=h!.actual}}
  return
 }
 if(!e)return
 if(body==='bamboo'){
  if(second?t-p.lastMove<24&&p.lastMove>0:t-p.lastMove>=32&&inRange(p,e,3.4))
   return release(e,second?'running-fold':'planted-node')
 }else if(body==='iron'){
  if(second?p.dashUntil>0&&t-p.dashUntil<=40&&inRange(p,e,3.6):
    t-p.lastMove>=36&&s.hazards.some(h=>h.source===e.id&&!h.barrage&&touches(h,p)))
   return release(e,second?'driven-shoulder':'braced-cast')
 }else if(body==='filament'){
  if(old&&old.tick<t&&e.id===old.id&&!close(old,p,.75))return release(e,'shifted-spool',old)
  if(!old||old.id!==e.id)pin(e,p)
 }else if(body==='vessel'){
  if(old&&old.tick<t&&old.id===e.id)return release(e,'cache-repeat',old)
  if(!old||old.id!==e.id)pin(e)
 }else if(body==='seal'&&!old)pin(e)
}

// Special bodies share the single ordinary innate lane and common finite flight budget. Trained stocks retain
// their existing time/radius/material traits. The two paths override only the part their geometry replaces.
export function aspectGeometry27(a:Shape,species:Species,aspect:1|2) {
 const body=CARRIERS[species].body,second=aspect===2
 if(body==='bamboo' || body==='filament') {
   if(second)a.route='fold'
   else if(body==='filament')a.route='crossing'
   else a.trigger='ward'
 }else if(body==='iron'&&!second){a.edge='wedge';a.trigger='ward'}
}
