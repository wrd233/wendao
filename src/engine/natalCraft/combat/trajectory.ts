import { strike } from '../../towerInk/exchange'
import { active, bounded, distance, inRange, nearest, point, touches, toward } from '../../towerInk/geometry'
import type { ArenaEnemy,ArenaHit,ArenaState,Point } from '../../towerInk/types'
import { CARRIERS, type CraftBuild } from './shaping'

export const FLIGHT_CAP=9
export type TracePhase='launch'|'pass'|'hit'|'miss'|'end'
export interface TrailEvent {
  readonly tick:number; readonly root:number; readonly strand:number; readonly objectId:string
  readonly phase:TracePhase; readonly mechanism:string; readonly target:number|null
  readonly from:Readonly<Point>; readonly via:Readonly<Point>; readonly to:Readonly<Point>
  readonly at:Readonly<Point>; readonly enemyAt?:Readonly<Point>; readonly amount:number; readonly why:string
}
interface Flight {
  id:number; root:number; bend:number; target:number|null; start:number; arrives:number
  from:Point; via:Point; to:Point; radius:number; pct:number; poise:number; mechanism:string; crossed?:number
}
export interface Channel {
  flights:Flight[]; log:TrailEvent[]; counter:number; last:number; reservoir:number
  peak:number; overflow:number; lastSeen:number; knots:number; defused:number
}
export const newChannel=():Channel=>({flights:[],log:[],counter:0,last:-10000,reservoir:0,peak:0,overflow:0,lastSeen:-1,knots:0,defused:0})
const freezePoint=(p:Point):Readonly<Point>=>Object.freeze(point(p))
export function bezier(from:Point,via:Point,to:Point,t:number):Point {
  const a=1-t
  return {x:a*a*from.x+2*a*t*via.x+t*t*to.x,y:a*a*from.y+2*a*t*via.y+t*t*to.y}
}
function emit(c:Channel,s:ArenaState,b:CraftBuild,f:Flight,phase:TracePhase,why:string,at:Point,enemy?:ArenaEnemy,amount=0) {
  c.log.push(Object.freeze({tick:s.tick,root:f.root,strand:f.id,objectId:b.objectId,phase,
    mechanism:f.mechanism,target:f.target,from:freezePoint(f.from),via:freezePoint(f.via),to:freezePoint(f.to),
    at:freezePoint(at),...(enemy&&{enemyAt:freezePoint(enemy)}),amount,why}))
}
const outbound=new Set(['去']), returning=new Set(['回']), impact=new Set(['劈','扫','束'])
const impactRoot=new Set(['去','回','劈','扫','蛊','爆','霆','余','环','束'])
type InputBeat={target?:ArenaEnemy; from:Point; at:Point; why:string; matched:boolean}
function beat(s:ArenaState, c:Channel,b:CraftBuild, hits:readonly ArenaHit[]):InputBeat|undefined {
  const {trigger}=b.shape
  const ref=(id:number)=>s.enemies.find(e=>e.id===id)
  if(trigger==='reflection') {
    // Incoming, newly locked threat: memory of its source, not an arbitrary nearby body.
    const h=s.hazards.find(h=>h.start===s.tick && !h.barrage && touches(h,s.player))
    if(h) return {target:ref(h.source),from:point(s.player),at:point(h.from),why:'locked-incoming',matched:true}
  } else if(trigger==='ward') {
    const h=s.hazards.filter(h=>!h.barrage && h.end-s.tick>=5 && h.end-s.tick<=60 && touches(h,s.player))
      .sort((a,d)=>a.end-d.end||a.source-d.source)[0]
    if(h) return {target:ref(h.source),from:point(s.player),at:point(s.player),why:'guard-threat',matched:true}
  } else {
    const kinds=trigger==='outward'?outbound:trigger==='return'?returning:trigger==='impact'?impact:impactRoot
    const beat=hits.find(h=>kinds.has(h.kind) && h.target && h.actual>0)??hits.find(h=>kinds.has(h.kind)&&h.phase==='空')
    if(!beat) return
    if(trigger==='reservoir') {
      if(!beat.target||!beat.actual||c.lastSeen===s.tick)return
      c.lastSeen=s.tick
      if(++c.reservoir<2+b.shape.hold)return
      c.reservoir=0
    }
    const target=ref(beat.target)
    // The actual blade return trace is an engine cue with frozen endpoints.
    const cue=s.effects.find(e=>e.start===s.tick && !e.windup && e.kind===beat.kind)
    return {target,from:trigger==='return'&&cue?point(cue.from):point(s.player),
      at:target?point(target):cue?point(cue.to):point(beat),why:'native-'+beat.kind,matched:!!target}
  }
}
function choose(s:ArenaState,b:CraftBuild, ev:InputBeat) {
  const living=active(s)
  const aim=b.shape.aim
  if(aim==='origin')return ev.target
  if(aim==='threat'){
    const h=s.hazards.filter(h=>!h.barrage&&touches(h,s.player)).sort((a,d)=>a.end-d.end||a.source-d.source)[0]
    if(h)return living.find(e=>e.id===h.source)
    return nearest(s.player,living)[0]
  }
  const ordered=nearest(ev.at,living)
  // Crowds are selected from actual bodies, with reach and a stable tie break.
  return ordered.map(e=>({e,n:living.filter(o=>distance(o,e)<=2.65).length})).sort((a,d)=>d.n-a.n)[0]?.e
}
const names={bamboo:'竹折',iron:'玄铁复响',filament:'丝牵',mirror:'鉴返',vessel:'葫藏',seal:'镇印'} as const
function launch(s:ArenaState,c:Channel,b:CraftBuild,ev:InputBeat){
  const a=b.shape,spec=CARRIERS[b.species]
  if(s.tick-c.last<spec.cd+a.hold*30)return
  c.last=s.tick
  const root=++c.counter,first=choose(s,b,ev)
  const beside=first&&a.branches?nearest(first,active(s)).filter(e=>e.id!==first.id&&inRange(first,e,a.tether?4.7:2.8)).slice(0,a.branches):[]
  const targets=[first,...beside]
  // Finite common conductive mass shared across branches. Nine independent storm choices cannot multiply damage by nine.
  const pct=(a.payload==='thunder'?92+28*Math.tanh((b.sources.length-1)/4):53)*
    (a.hold===0?1:a.hold===1?1.22:1.46)*(spec.body==='iron'?1.25:spec.body==='vessel'?1.42:1)
  const span=spec.body==='vessel'?36:spec.body==='mirror'?14:spec.body==='seal'?8:spec.body==='iron'?27:spec.body==='filament'?11:18
  const pathSign=spec.body==='bamboo'?1:spec.body==='filament'?-1:0
  for(const [i,target] of targets.entries()){
    const from=i&&first?point(first):ev.from
    const to=target?point(target):point(ev.at)
    const u=toward(from,to)
    const offset=pathSign*(i?-.8:1.55)
    const via={x:(from.x+to.x)*.5-u.y*offset,y:(from.y+to.y)*.5+u.x*offset}
    const n=1+beside.length
    const share=n===1?1:i===0?.57:.43/(n-1)
    const f:Flight={id:i,root,target:target?.id??null,bend:i,from:point(from),via,to,
      start:s.tick,arrives:s.tick+span+i*9+a.hold*47,radius:spec.reach,
      pct:pct*share,poise:(a.payload==='native'?(spec.body==='iron'||spec.body==='seal'?3.5:2.35):.45)*share,
      mechanism:names[spec.body]+(a.payload==='thunder'?'留雷':'原性')}
    emit(c,s,b,f,'launch',ev.why,f.from,target)
    if(!target||!ev.matched&&a.aim==='origin'){
      emit(c,s,b,f,'miss',!target?'no-verified-target':'native-missed',f.to,target)
      emit(c,s,b,f,'end','no-flight',f.to);continue
    }
    if(c.flights.length>=FLIGHT_CAP){ c.overflow++;emit(c,s,b,f,'end','flight-cap',from);continue}
    c.flights.push(f)
  }
  c.peak=Math.max(c.peak,c.flights.length)
}
// A physical sweep uses the same quadratic path published to the read-only viewer. A body between two
// consecutive recorded positions counts; empty space or a previously crossed body cannot mint a hit.
function cross(s:ArenaState,c:Channel,b:CraftBuild,f:Flight) {
  if(b.shape.route!=='crossing'||f.crossed!==undefined)return
  const duration=f.arrives-f.start,t=(s.tick-f.start)/duration
  const from=bezier(f.from,f.via,f.to,Math.max(0,t-1/duration)),to=bezier(f.from,f.via,f.to,Math.min(1,t))
  const dx=to.x-from.x,dy=to.y-from.y,n=dx*dx+dy*dy
  const candidates=active(s).filter(e=>e.id!==f.target).map(e=>{
    const u=n?Math.max(0,Math.min(1,((e.x-from.x)*dx+(e.y-from.y)*dy)/n)):0
    const at={x:from.x+u*dx,y:from.y+u*dy}
    return {e,u,at,d:distance(e,at)}
  }).filter(x=>x.d<=x.e.radius+.19).sort((a,b)=>a.u-b.u||a.d-b.d||a.e.id-b.e.id)
  const first=candidates[0];if(!first)return
  const hit=strike(s,first.e,{kind:f.mechanism,percent:f.pct*.3,poise:f.poise*.3,at:first.at,derived:true})
  if(!hit)return
  f.crossed=first.e.id;f.pct*=.7;f.poise*=.7
  emit(c,s,b,{...f,target:first.e.id},'hit','crossed-trajectory',first.at,first.e,hit.actual)
}
function contact(s:ArenaState,c:Channel,b:CraftBuild,f:Flight){
  const target=s.enemies.find(e=>e.id===f.target)
  const body=CARRIERS[b.species].body
  // A learned tether attenuates lateral error, never resurrects or follows another body for free.
  const anchor=target&&b.shape.tether?
    {x:f.to.x+Math.min(.64,Math.max(-.64,target.x-f.to.x)),y:f.to.y+Math.min(.64,Math.max(-.64,target.y-f.to.y))}:f.to
  if(body==='vessel'){
    // A stored blast opens at its sealed position even after its original mark leaves/dies.
    // Fixed total energy is split across the actual neighbouring bodies; no free fan multiplier.
    const nearby=nearest(anchor,active(s).filter(e=>inRange(anchor,e,f.radius))).slice(0,3)
    if(!nearby.length)emit(c,s,b,f,'miss','empty-reservoir-area',anchor,target)
    for(const [index,e] of nearby.entries()){
      const coeff=nearby.length===1?1:nearby.length===2?[.64,.36][index]:[.54,.29,.17][index]
      const h=strike(s,e,{kind:f.mechanism,percent:f.pct*coeff,poise:f.poise*coeff,at:anchor,derived:true})
      if(h)emit(c,s,b,{...f,target:e.id},'hit',e.id===f.target?'released-at-seal':'inside-sealed-area',anchor,e,h.actual)
    }
    emit(c,s,b,f,'end','vessel-spent',anchor);return
  }
  const reason=!target?'no-target':target.hp<=0?'target-died':s.tick<target.spawnTick?'not-spawned':
    !inRange(anchor,target,f.radius)?'left-impact-area':null
  if(reason)emit(c,s,b,f,'miss',reason,anchor,target)
  else if(target){
    // Real HP, poise, ward, kill bookkeeping and finite gear reactions in the shipped engine.
    const hit=strike(s,target,{kind:f.mechanism,percent:f.pct,poise:f.poise,at:anchor,derived:true})
    if(hit)emit(c,s,b,f,'hit',hit.broken?'broke-poise':'real-strike',anchor,target,hit.actual)
    if(target.hp>0 && body==='iron' && target.role!=='王' && distance(target,s.player)<=3.6){
      const direction=toward(s.player,target)
      Object.assign(target,bounded({x:target.x+1.38*direction.x,y:target.y+1.38*direction.y}))
      c.knots++
    }
    if(target.hp>0 && b.shape.payload==='native'){
      if((body==='bamboo'||body==='filament'||body==='seal') && target.role!=='王'){
        const k=body==='filament'||b.shape.tether?-.72:1.12
        const d=toward(s.player,target)
        Object.assign(target,bounded({x:target.x+k*d.x,y:target.y+k*d.y}))
        c.knots++
      }
      if(b.shape.trigger==='ward'){
        const h=s.hazards.find(h=>h.source===target.id && (h.white||target.role!=='王') && !h.barrage &&
          h.end-s.tick<=60 && touches(h,s.player))
        if(h){s.hazards=s.hazards.filter(hh=>hh!==h);c.defused++;emit(c,s,b,f,'pass','intercepted-locked-threat',h.to,target)}
      }
    }
  }
  emit(c,s,b,f,'end','discharged',anchor,target)
}
/** The hook runs AFTER one real 120 Hz step, only while both sides are alive. No posthumous rescue/hit. */
export function stepChannel(s:ArenaState,c:Channel,b:CraftBuild,hits:readonly ArenaHit[]){
  if(s.status!=='running'){
    for(const f of c.flights)emit(c,s,b,f,'end','arena-closed',point(s.player))
    c.flights=[];return
  }
  const kept:Flight[]=[]
  for(const f of c.flights){
    cross(s,c,b,f)
    if(s.tick===f.arrives){contact(s,c,b,f);continue}
    if(s.tick===f.start+Math.floor((f.arrives-f.start)/2)){
      const at=bezier(f.from,f.via,f.to,.5)
      emit(c,s,b,f,'pass','in-transit',at)
    }
    kept.push(f)
  }
  c.flights=kept
  if(s.enemies.every(e=>!e.hp))return
  const ev=beat(s,c,b,hits)
  if(ev)launch(s,c,b,ev)
}
