import { Math_floor, Math_max, Math_min, Object_assign, Object_freeze } from '../../../data/natalCraft/builtinRules';
import { K_actual, K_branches, K_derived, K_effects, K_enemies, K_entries, K_every, K_filament, K_filter, K_flights, K_hazards, K_includes, K_length, K_objectId, K_payload, K_phase, K_player, K_poise, K_radius, K_shape, K_slice, K_source, K_sources, K_spawnTick, K_species, K_start, K_status, K_target, V_crossing, V_filament, V_innate, V_origin, V_thunder } from '../../../data/natalCraft/compactKeys';
import { gainCharge, impact, isPrimaryPulse26 } from '../../towerInk/exchange'
import { active, bounded, clamp, delta, distance, dot, inRange, nearest, offset, point, touches, toward } from '../../towerInk/geometry'
import type { ArenaEnemy,ArenaHit,ArenaState,Point } from '../../towerInk/types'
import { aspectBeat27,type AspectMark27 } from './aspects27'
import { CARRIERS } from './carriers'
import type { CraftBuild } from './shaping'
import type { readFittedStudy26 } from '../research/fitted26'

// The production snapshot contains no prices, recipe drafts or V21 save. An innate action is not a forged source.
export type ChannelBuild=Pick<CraftBuild,'species'|'shape'|'objectId'|'sources'> & {
  aspect27?:1|2; trait?:string; source?:'innate'|'link';link?:string
  study26?:NonNullable<ReturnType<typeof readFittedStudy26>>
}

export const FLIGHT_CAP=9
export type TracePhase='launch'|'pass'|'hit'|'miss'|'end'
export interface TrailEvent {
  readonly tick:number; readonly root:number; readonly strand:number; readonly objectId:string
  readonly phase:TracePhase; readonly mechanism:string; readonly target:number|null
  readonly from:Readonly<Point>; readonly via:Readonly<Point>; readonly to:Readonly<Point>
  readonly at:Readonly<Point>; readonly enemyAt?:Readonly<Point>; readonly amount:number; readonly why:string
  /** Actual pressure and opening of this wedge contact, separate from its HP debit. A spent swing can read zero. */
  readonly pressure25?: Readonly<{poise:number;broken:boolean}>
  /** Provenance only; the channel's receiver owns its impact, not the historical donor. */
  readonly study26?:ChannelBuild['study26']
}
interface Flight {
  id:number; root:number; bend:number; target:number|null; start:number; arrives:number
  from:Point; via:Point; to:Point; radius:number; pct:number; poise:number; mechanism:string; crossed?:number; returning?:boolean; answersThreat?:boolean;castAt?:number;wound?:number
}
export interface Channel {
  mark27?:AspectMark27; flights:Flight[]; log:TrailEvent[]; counter:number; last:number; reservoir:number
  peak:number; overflow:number; lastSeen:number; knots:number; defused:number; armedAt?:number; armedTarget26?:number; expiredWindows?:number
  /** Direct terminal HP debit by this individual channel, not a shared resonance or its party winning. */
  firstKill25?: readonly [tick:number,target:number]
}
export const newChannel=():Channel=>({[K_flights]:[],log:[],counter:0,last:-10000,reservoir:0,peak:0,overflow:0,lastSeen:-1,knots:0,defused:0})
const freezePoint=(p:Point):Readonly<Point>=>Object_freeze(point(p))
export function bezier(from:Point,via:Point,to:Point,t:number):Point {
  const a=1-t, start=a*a, curve=2*a*t, end=t*t
  return {x:start*from.x+curve*via.x+end*to.x,y:start*from.y+curve*via.y+end*to.y}
}
function emit(c:Channel,s:ArenaState,b:ChannelBuild,f:Flight,phase:TracePhase,why:string,at:Point,enemy?:ArenaEnemy,amount=0,impact?:ArenaHit) {
  // impact() only accepts a live body. A posthumous miss, team victory or joint resonance cannot mint this.
  if(impact && impact.actual>0 && enemy?.hp===0 && b.source!=='link') c.firstKill25??=[s.tick,enemy.id]
  c.log.push(Object_freeze({tick:s.tick,root:f.root,strand:f.id,[K_objectId]:b[K_objectId],[K_phase]: phase, ...(b.study26&&{study26:b.study26}),
    mechanism:f.mechanism,[K_target]:f[K_target],from:freezePoint(f.from),via:freezePoint(f.via),to:freezePoint(f.to),
    at:freezePoint(at),...(enemy&&{enemyAt:freezePoint(enemy)}),amount,why,
    ...(impact&&(b.shape.edge==='wedge'||b.study26?.key==='iron-set'||pinsCast(b))?{pressure25:Object_freeze({poise:impact.poise,broken:impact.broken})}:{})}))
}
type InputBeat={target?:ArenaEnemy; from:Point; at:Point; why:string; matched:boolean; release?:number;castAt?:number;wound?:number}
function earliest(s:ArenaState,lo=-Infinity,hi=Infinity) {
  return s[K_hazards][K_filter](h=>!h.barrage&&h.end-s.tick>=lo&&h.end-s.tick<=hi&&touches(h,s[K_player]))
    .sort((a,b)=>a.end-b.end||a[K_source]-b[K_source])[0]
}
function beat(s:ArenaState,c:Channel,b:ChannelBuild,hits:readonly ArenaHit[]):InputBeat|undefined {
  const {hold}=b.shape,hero=s[K_player]
  const ref=(id:number)=>s[K_enemies].find(e=>e.id===id)
  const packet=(target:ArenaEnemy|undefined,at:Point,why:string,matched=true,from:Point=hero):InputBeat=>
    ({[K_target]: target,from:point(from),at:point(at),why,matched})
  const study=b.study26?.key
  // Studies reuse the native carrier opening. They narrow/replace its evidence, not a second attack loop.
  const trigger=study==='seal-pin'?'reflection':study==='gourd-cache'?'reservoir':
    (study==='mirror-turn'||study==='robe-answer')?'rebound':b.shape.trigger
  // The near mirror needs a real close contact; the still mirror commits to a particular
  // warning from afar. Both occupy the body's one innate lane, never the borrowed hand.
  if(b.aspect27 && b.species==='relic_water_mirror'){
    if(b.aspect27===1){
      for(const hit of hits){
        const incoming=hit.kind==='来'&&hit.actual>0||hit.kind==='闪避'
        if(!incoming&&!(hit.actual>0&&(hit.kind==='极闪'||hit.kind==='化解')))continue
        const e=ref(incoming?hit.source:hit.target)
        if(e&&e.hp>0&&inRange(hero,e,3.25))return packet(e,e,'close-counter27')
      }
    }else if(s.tick-hero.lastMove>=18){
      // Already flying, approaching, within one guard's reach. Turn one bolt instead of
      // returning damage. It spends the true guard and the mirror's ordinary cadence.
      if(s.setup.stance==='B'&&hero.guardUntil>s.tick&&!s.hold&&ready(s,c,b)){
        const i=s.shots.findIndex(v=>{
          const caster=ref(v.source)
          // Same next position and contact radius used by receive(); never take a guard for
          // an expired projectile, a dead caster, or a close-looking shot travelling past.
          return hero.hp>0&&v.until>s.tick+1&&caster&&caster.hp>0&&caster.spawnTick<=s.tick&&distance(caster,hero)>=3.25&&
            distance({x:v.x+v.vx,y:v.y+v.vy},hero)<=.43
        })
        if(i>=0){const [v]=s.shots.splice(i,1);hero.guardUntil=s.tick;c.last=s.tick
          const here=point(v), trace:Flight={id:0,root:++c.counter,bend:0,target:v.source,start:s.tick,arrives:s.tick,from:here,via:here,to:here,pct:0,poise:0,radius:0,mechanism:'鉴返'}
          emit(c,s,b,trace,'pass','turned-bolt28',here,ref(v.source));return}
      }
      const h=s.hazards.find(h=>h.start===s.tick&&!h.barrage&&distance(hero,h.from)>=3.25&&touches(h,hero))
      const e=h&&ref(h.source)
      if(h&&e&&e.hp>0)return {...packet(e,e,'held-cast27'),release:Math.max(s.tick+1,h.end-6)}
    }
    return
  }
  if(study==='iron-set'&&s.tick-hero.lastMove<24)return
  if(trigger==='rebound') {
    const h=hits.find(h=>study==='mirror-turn'?h.intercept26?.objectId===b.objectId:
      h.kind==='来'&&h.source>0&&h.damage>0&&(study==='robe-answer'?h.phase==='护'&&h.damage>h.actual:h.actual>0||h.phase==='护'))
    if(h){const e=ref(h.source);return packet(e,e??h,study==='mirror-turn'?'reflected-contact':study==='robe-answer'?'shield-paid-answer':'absorbed-live-impact',!!e)}
  } else if(trigger==='reflection') {
    const h=s[K_hazards].find(h=>h[K_start]===s.tick&&!h.barrage&&touches(h,hero))
    if(h){const caster=ref(h.source);return study==='seal-pin'?packet(caster,caster??h.from,'cast-sealed-at-windup',!!caster):packet(caster,h.from,'locked-incoming')}
  } else if(trigger==='ward') {
    const h=earliest(s,5,60)
    if(h)return packet(ref(h[K_source]),hero,'guard-threat')
  } else {
    const kinds=trigger==='outward'?'去':trigger==='return'?'回':trigger==='impact'?'劈扫束':'去回劈扫蛊爆霆余环束'
    const native=(h:ArenaHit)=>h.kind[K_length]===1&&kinds[K_includes](h.kind)&&(study!=='gourd-cache'||isPrimaryPulse26(h))
    const hit=hits.find(h=>native(h)&&h[K_target]&&h[K_actual]>0)??hits.find(h=>native(h)&&h[K_phase]==='空')
    if(!hit)return
    if(trigger==='reservoir'){
      if(!hit[K_target]||!hit[K_actual]||c.lastSeen===s.tick)return
      c.lastSeen=s.tick
      if(++c.reservoir<(study==='gourd-cache'?2:b.trait==='spray'?1:b.trait==='still'?4:2)+hold)return
      c.reservoir=0
    }
    const target=ref(hit[K_target]),cue=s[K_effects].find(e=>e[K_start]===s.tick&&!e.windup&&e.kind===hit.kind)
    return packet(target,target??cue?.to??hit,study==='gourd-cache'?'cached-real-contacts':'native-'+hit.kind,!!target,trigger==='return'&&cue?cue.from:hero)
  }
}
const pinsCast = (b:ChannelBuild) => b.study26?.key==='seal-pin'||b.aspect27===2&&b.species==='relic_earth_seal'
function choose(s:ArenaState,b:ChannelBuild, ev:InputBeat) {
  const living=active(s)
  const aim=pinsCast(b)?'origin':b[K_shape].aim
  if(aim===V_origin)return ev[K_target]
  if(aim==='relay'){
    // Needs a real starting body and a *different* present body within the learned strand's reach.
    const pivot=ev.target
    return pivot&&ev.matched&&pivot.hp>0 ? nearest(pivot,living.filter(e=>e.id!==pivot.id&&inRange(pivot,e,4.7)))[0] : undefined
  }
  if(aim==='threat'){
    const h=earliest(s)
    if(h)return living.find(e=>e.id===h[K_source])
    return nearest(s[K_player],living)[0]
  }
  const ordered=nearest(ev.at,living)
  // Crowds are selected from actual bodies, with reach and a stable tie break.
  return ordered.map(e=>({e,n:living[K_filter](o=>distance(o,e)<=2.65)[K_length]})).sort((a,d)=>d.n-a.n)[0]?.e
}
const names={bamboo:'竹折',iron:'玄铁复响',[K_filament]:'丝牵',mirror:'鉴返',vessel:'葫藏',seal:'镇印',robe:'衣纹'} as const
function ready(s:ArenaState,c:Channel,b:ChannelBuild){
  const t=b.trait,cadence=t==='swift'||t==='near'?-.20:t==='field'||t==='anvil'?.18:0
  return s.tick-c.last>=CARRIERS[b.species].cd*(1+cadence)+b.shape.hold*30
}
function launch(s:ArenaState,c:Channel,b:ChannelBuild,ev:InputBeat,room:number){
  const a=b[K_shape],{body,reach}=CARRIERS[b[K_species]],t=b.trait
  if(!ready(s,c,b))return
  c.last=s.tick
  const root=++c.counter,first=choose(s,b,ev)
  if(b.aspect27&&body!=='mirror'&&first&&room>c.flights.length)gainCharge(s,-4)
  const beside=first&&a[K_branches]&&!pinsCast(b)?nearest(first,active(s))[K_filter](e=>e.id!==first.id&&inRange(first,e,a.tether?4.7:2.8))[K_slice](0,a[K_branches]):[]
  const targets=[first,...beside]
  // Finite common conductive mass shared across branches. Nine independent storm choices cannot multiply damage by nine.
  const pct=(b[K_source]===V_innate?(b.aspect27&&body!=='mirror'?.82:.32):b[K_source]==='link'?.45:1)*(a[K_payload]===V_thunder?92+28*Math.tanh((b[K_sources][K_length]-1)/4):53)*
    (a.hold===0?1:a.hold===1?1.22:1.46)*(body==='iron'?1.25:body==='vessel'?1.42:1)
  const span=({swift:8,stout:14,'storm-knot':16,twin:19,linger:28,reach:9,anvil:52,lunge:10,near:7,far:29,still:47,spray:13,pin:5,field:30}[t??'']) ??
    (body==='vessel'?36:body==='mirror'?14:body==='seal'?8:body==='iron'?27:body===V_filament?11:18)
  const radius=reach*(({far:1.65,near:.76,field:1.7,pin:.62,reach:1.45,lunge:1.55,still:1.45,spray:.85}[t??''])??1)
  const pathSign=body==='bamboo'?1:body===V_filament?-1:0
  for(const [i,target] of targets[K_entries]()){
    const from=i&&first?point(first):ev.from
    const to=b.aspect27===1&&body==='vessel'&&!i?ev.at:target?point(target):point(ev.at)
    const u=toward(from,to)
    const curve=pathSign*(i?-.8:1.55)
    const via={x:(from.x+to.x)*.5-u.y*curve,y:(from.y+to.y)*.5+u.x*curve}
    const n=1+beside[K_length]
    const share=n===1?1:i===0?.57:.43/(n-1)
    // The hold was already banked before the warning. Do not wait another hold after release.
    const delay=a.timing==='counterbeat'?0:a.hold*47
    const f:Flight={id:i,root,[K_target]:target?.id??null,bend:i,from:point(from),via,to,
      [K_start]:s.tick,arrives:s.tick+span+i*9+delay,[K_radius]: radius,
      pct:pct*share,[K_poise]:(a[K_payload]==='native'?(body==='iron'||body==='seal'?3.5:2.35):.45)*share,
      mechanism:b.link==='storm-redirect'?'共鸣回引':b.link==='wood-ward'?'共鸣护持':b.link==='ground-seal'?'共鸣落印':names[body]+(b[K_source]===V_innate?'先天':a[K_payload]===V_thunder?'留雷':'原性')}
    // Allocate mass BEFORE splitting for a crossing/fold or a vessel's extra victims. A narrower tip
    // spends 40% of this strand's ordinary HP coefficient for pressure, even on an already-open body.
    // The native impact rule caps it at remaining poise; this cannot prolong a current opening.
    if(b.study26?.key==='iron-set'){f.arrives+=21; f.pct*=.76; f.poise+=2.7*share; f.radius*=.75}
    if(pinsCast(b)){f.radius*=.72;f.poise+=2.4*share}
    if(ev.release){f.arrives=ev.release;f.answersThreat=true}
    if(ev.castAt!==undefined)f.castAt=ev.castAt
    if(ev.wound)f.wound=ev.wound
    // A real, aimed drive in B exchanges its ordinary travel/damage for pressure at the
    // contacted body's feet. Dash recovery outside this narrow window retains the old throw.
    if(ev.why==='driven-shoulder'&&s.setup.stance==='B'&&s.tick<=s.player.dashUntil&&target&&inRange(s.player,target,2)){
      f.arrives=s.tick+2;f.pct*=.55;f.poise+=4;emit(c,s,b,f,'pass','shoulder-set28',f.from,target)
    }
    if(a.edge==='wedge'){const spent=f.pct*.4; f.pct-=spent; f.poise+=spent/7; f.radius*=.78}
    if(a.timing==='counterbeat'&&i===0&&target&&target.id===ev.target?.id)f.answersThreat=true
    emit(c,s,b,f,'launch',ev.why,f.from,target)
    if(!target||!ev.matched&&a.aim===V_origin){
      emit(c,s,b,f,'miss',!target?(a.aim==='relay'?'no-neighbour':'no-verified-target'):'native-missed',f.to,target)
      emit(c,s,b,f,'end','no-flight',f.to);continue
    }
    if(c[K_flights][K_length]>=room){ c.overflow++;emit(c,s,b,f,'end','flight-cap',from);continue}
    c[K_flights].push(f)
  }
  c.peak=Math_max(c.peak,c[K_flights][K_length])
}
// A physical sweep uses the same quadratic path published to the read-only viewer. A body between two
// consecutive recorded positions counts; empty space or a previously crossed body cannot mint a hit.
function collide(s:ArenaState,e:ArenaEnemy,f:Flight,at:Point,share=1) {
  return impact(s, e, f.mechanism, f.pct*share, f[K_poise]*share, {at, [K_derived]: true})
}
function cross(s:ArenaState,c:Channel,b:ChannelBuild,f:Flight) {
  if(pinsCast(b)||(!f.returning&&b[K_shape].route!==V_crossing)||f.crossed!==undefined)return
  const duration=f.arrives-f[K_start],t=(s.tick-f[K_start])/duration
  const from=bezier(f.from,f.via,f.to,Math_max(0,t-1/duration)),to=bezier(f.from,f.via,f.to,Math_min(1,t))
  const v=delta(from,to),n=dot(v,v)
  const candidates=active(s)[K_filter](e=>e.id!==f[K_target]).map(e=>{
    const u=n?Math_max(0,Math_min(1,dot(delta(from,e),v)/n)):0
    const at=offset(from,v,u)
    return {e,u,at,d:distance(e,at)}
  })[K_filter](x=>x.d<=x.e[K_radius]+.19).sort((a,b)=>a.u-b.u||a.d-b.d||a.e.id-b.e.id)
  const first=candidates[0];if(!first)return
  const hit=collide(s,first.e,f,first.at,f.returning?1:.3)
  if(!hit)return
  f.crossed=first.e.id
  if(!f.returning){f.pct*=.7;f[K_poise]*=.7}
  emit(c,s,b,{...f,[K_target]:first.e.id},'hit',f.returning?'folded-sweep':'crossed-trajectory',first.at,first.e,hit[K_actual],hit)
}
function contact(s:ArenaState,c:Channel,b:ChannelBuild,f:Flight,continues=false){
  const target=s[K_enemies].find(e=>e.id===f[K_target])
  const body=CARRIERS[b[K_species]].body
  // A learned tether attenuates lateral error, never resurrects or follows another body for free.
  const anchor=target&&b[K_shape].tether?
    {x:f.to.x+clamp(target.x-f.to.x,.64),y:f.to.y+clamp(target.y-f.to.y,.64)}:f.to
  if((pinsCast(b)||b.aspect27===2&&b.species==='relic_water_mirror')&&
    (!s.hazards.some(h=>h.source===f.target&&h.start===(f.castAt??f.start)&&h.end>s.tick)||
    b.aspect27===2&&body==='mirror'&&s.player.lastMove>=f.start)){
    emit(c,s,b,f,'miss','sealed-window-closed',anchor,target);emit(c,s,b,f,'end','seal-spent',anchor);return anchor
  }
  if(body==='vessel'&&!pinsCast(b)||b.study26?.key==='gourd-cache'){
    // A stored blast opens at its sealed position even after its original mark leaves/dies.
    // Fixed total energy is split across the actual neighbouring bodies; no free fan multiplier.
    const cached=b.study26?.key==='gourd-cache'
    // Only a dead sealed victim can pass its unspent capsule to a live body actually at
    // the site. A living victim that dodged still causes a miss.
    const spill=b.aspect27===2&&s.setup.stance==='B'&&target?.hp===0?nearest(anchor,active(s).filter(e=>inRange(anchor,e,f.radius*.8)))[0]:undefined
    const nearby=b.aspect27===2?(target&&target.hp>0&&inRange(anchor,target,f.radius)?[target]:spill?[spill]:[]):
      nearest(anchor,active(s)[K_filter](e=>inRange(anchor,e,cached?f.radius+.72:f.radius)))[K_slice](0,cached?2:3)
    if(!nearby[K_length])emit(c,s,b,f,'miss','empty-reservoir-area',anchor,target)
    for(const [index,e] of nearby[K_entries]()){
      const coeff=nearby[K_length]===1?1:nearby[K_length]===2?[.64,.36][index]:[.54,.29,.17][index]
      const h=collide(s,e,f,anchor,coeff)
      if(h)emit(c,s,b,{...f,[K_target]:e.id},'hit',e.id===f[K_target]?'released-at-seal':e===spill?'inherited-vial28':'inside-sealed-area',anchor,e,h[K_actual],h)
    }
    emit(c,s,b,f,'end','vessel-spent',anchor);return anchor
  }
  const reason=!target?'no-target':target.hp<=0?'target-died':s.tick<target[K_spawnTick]?'not-spawned':
    !inRange(anchor,target,f[K_radius])?'left-impact-area':null
  if(reason)emit(c,s,b,f,'miss',reason,anchor,target)
  else if(target){
    // Real HP, poise, ward, kill bookkeeping and finite gear reactions in the shipped engine.
    // A wounded robe may mend itself only after the exact live return really hits.
    // It forgoes half of the outgoing impact, gains no HP, and cannot outgrow the
    // actual wound, actual returned contact, or a tenth of the wearer's max HP.
    const hit=collide(s,target,f,anchor,f.wound ? .5 : 1)
    if(f.wound&&hit&&s.player.hp>0){const gain=Math.min(f.wound,hit.actual,Math.max(0,s.player.maxHp*.1-s.player.shield))
      if(gain>0){s.player.shield+=gain;emit(c,s,b,f,'pass','wound-ward28',s.player,target,gain)}
    }
    if(hit)emit(c,s,b,f,'hit',hit.broken?'broke-poise':'real-strike',anchor,target,hit[K_actual],hit)
    const native=b[K_shape][K_payload]==='native'
    if(target.hp>0&&target.role!=='王'){
      const push=b.aspect27===1&&body==='mirror'?2.35:body==='iron'&&distance(target,s[K_player])<=3.6?1.38:
        native&&['bamboo',V_filament,'seal'][K_includes](body)?(body===V_filament||b[K_shape].tether?-.72:1.12):0
      if(b.aspect27===1&&body==='seal'){
        // A real spring stake reels only a surviving, non-king body toward its paid anchor.
        Object_assign(target,bounded(offset(target,toward(target,f.from),Math.min(1.55,distance(target,f.from)))));c.knots++
        emit(c,s,b,f,'pass','stake-reel',target,target)
      }else if(b.aspect27===1&&body==='robe'){
        Object_assign(target,bounded(offset(target,toward(s.player,target),1.65)));c.knots++
        emit(c,s,b,f,'pass','cloth-push',target,target)
      }else if(push){Object_assign(target,bounded(offset(target,toward(s[K_player],target),push)));c.knots++}
    }
    const locked=f.answersThreat||pinsCast(b)
    if(target.hp>0&&(locked||native&&b[K_shape].trigger==='ward')){
        // One prepared main strand may spoil its *own*, still open, parryable telegraph;
        // it cannot cancel another enemy's attack, an unavoidable barrage or the boss's red cast.
        const h=s[K_hazards].find(h=>(!locked||h.start===(f.castAt??f.start))&&h[K_source]===target.id && (h.white||target.role!=='王') && !h.barrage &&
          (locked?h.end>=s.tick:h.end-s.tick<=60) && touches(h,s[K_player]))
        if(h){s[K_hazards]=s[K_hazards][K_filter](hh=>hh!==h);c.defused++;emit(c,s,b,f,'pass','intercepted-locked-threat',h.to,target)}
    }
  }
  if(!continues)emit(c,s,b,f,'end','discharged',anchor,target)
  return anchor
}
// Same physical strand, no child trigger. The crease spends 55% on the sealed endpoint,
// then its other 45% may contact one separate body on a mirrored sweep back to the launch
// position. Both portions burn on a miss; no homing to an empty point or refund.
function foldBack(s:ArenaState,c:Channel,b:ChannelBuild,f:Flight):Flight {
  const turn=contact(s,c,b,{...f,pct:f.pct*.55,poise:f.poise*.55},true)
  const back={...f,returning:true,from:turn,to:f.from,
    via:{x:f.from.x+turn.x-f.via.x,y:f.from.y+turn.y-f.via.y},
    start:s.tick,arrives:s.tick+Math.max(1,f.arrives-f.start-(b.shape.timing==='counterbeat'?0:b.shape.hold*47)),pct:f.pct*.45,poise:f.poise*.45}
  const recalled=b.study26?.key==='silk-recall'||b.aspect27===2&&(b.species==='relic_wooden_sword'||b.species==='relic_silk_sword')
  if(recalled){
    // The turn is sealed once. Movement after the turn cannot home in on a moving enemy.
    const hand=s.player
    back.to={x:f.from.x+clamp(hand.x-f.from.x,2.4),y:f.from.y+clamp(hand.y-f.from.y,2.4)}
    back.via={x:(back.to.x+turn.x)*.5+(turn.y-back.to.y)*.22,y:(back.to.y+turn.y)*.5-(turn.x-back.to.x)*.22}
  }
  emit(c,s,b,back,'pass',recalled?'recall-to-moving-grip':'fold-at-seal',back.from)
  return back
}
// Store one verified native contact, not a queue. Only a later newly opened threat touching
// the player releases it. While armed, further hits do not refresh the clock or build energy.
function counterbeat(s:ArenaState,c:Channel,b:ChannelBuild,hits:readonly ArenaHit[]):InputBeat|undefined {
  const k=b.study26?.key, locked=k==='seal-pin'||k==='mirror-turn'||k==='robe-answer'
  if(c.armedAt!==undefined){
    if(s.tick<=c.armedAt)return
    if(s.tick-c.armedAt>54+b.shape.hold*36){
      delete c.armedAt;c.expiredWindows=(c.expiredWindows??0)+1;return
    }
    const h=s.hazards.find(h=>h.start===s.tick&&!h.barrage&&touches(h,s.player)&&(!locked||h.source===c.armedTarget26))
    const target=h&&s.enemies.find(e=>e.id===h.source&&e.hp>0&&e.spawnTick<=s.tick)
    if(target){delete c.armedAt;return {target,from:point(s.player),at:point(target),why:'stored-beat-met-threat',matched:true}}
  }else if((hits.length||k==='seal-pin')&&ready(s,c,b)){
    // A stored counter must answer the actual caster that charged it, not an unrelated later attacker.
    const ev=beat(s,c,b,locked?hits:hits.filter(h=>h.actual>0&&h.target>0))
    if(ev?.matched&&ev.target&&ev.target.hp>0){c.armedAt=s.tick;if(locked)c.armedTarget26=ev.target.id}
  }
}
/** The hook runs AFTER one real 120 Hz step, only while both sides are alive. No posthumous rescue/hit. */
export function stepChannel(s:ArenaState,c:Channel,b:ChannelBuild,hits:readonly ArenaHit[],room=FLIGHT_CAP){
  if(s[K_status]!=='running'){
    for(const f of c[K_flights])emit(c,s,b,f,'end','arena-closed',point(s[K_player]))
    c[K_flights]=[];delete c.armedAt;return
  }
  const kept:Flight[]=[]
  for(const f of c[K_flights]){
    if(f.returning&&f.crossed===undefined&&b.aspect27===2&&b.species==='relic_silk_sword'&&s.setup.stance==='B'&&s.shots.length){
      const hand=bezier(f.from,f.via,f.to,(s.tick-f.start)/(f.arrives-f.start))
      const i=s.shots.findIndex(shot=>shot.until>s.tick&&s.enemies.some(e=>e.id===shot.source&&e.hp>0&&e.spawnTick<=s.tick)&&distance(hand,shot)<.55)
      if(i>=0){s.shots.splice(i,1);emit(c,s,b,f,'end','silk-sheared-bolt28',hand);continue}
    }
    cross(s,c,b,f)
    if(s.tick===f.arrives){
      if(f.returning)emit(c,s,b,f,'end',f.crossed===undefined?'empty-return':'fold-spent',f.to)
      else if(!pinsCast(b)&&(b.shape.route==='fold'||b.study26?.key==='silk-recall'))kept.push(foldBack(s,c,b,f))
      else contact(s,c,b,f)
      continue
    }
    if(s.tick===f[K_start]+Math_floor((f.arrives-f[K_start])/2)){
      const at=bezier(f.from,f.via,f.to,.5)
      emit(c,s,b,f,'pass','in-transit',at)
    }
    kept.push(f)
  }
  c[K_flights]=kept
  if(s[K_enemies][K_every](e=>!e.hp))return
  const ev=b.aspect27&&b.species!=='relic_water_mirror'?
    (ready(s,c,b)?aspectBeat27(s,c,b,hits):undefined):b.shape.timing==='counterbeat'?counterbeat(s,c,b,hits):beat(s,c,b,hits)
  if(ev)launch(s,c,b,ev,room)
}
