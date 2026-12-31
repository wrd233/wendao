
import type { Candidate } from './combatArbiter'
import { active, clockwise, delta, distance, dot, inLane, nearest, offset, point, sweptDistance, touches, toward } from './geometry'
import { arm, body, clearPath, enemyUid, nativeRoot, tactics, target, type Profile } from './tactics'
import type { ArenaEnemy, ArenaGuardian, ArenaHazard, ArenaState, Point, Shot } from './types'

type Entity = Point & { hp:number, uid:string }
type Apply = Candidate['apply']
const entity = (pos:Point,uid:string,hp=1):Entity=>({...point(pos),hp,uid})
const foe = (e:ArenaEnemy)=>entity(e,enemyUid(e),e.hp)
const living = (g:ArenaGuardian)=>g.alive && g.hp>0
const slide = (a:Point,b:Point,len:number)=>offset(a,toward(a,b),Math.min(len,distance(a,b)))
function params(n:Profile,d:number) {
  const o=n.operation
  const values:Record<string,string|number|boolean>={}
  if(o.kind==='variant') {
    const coupled:Record<string,string|number|boolean>=o.coupledParameters
    if(d > Number(coupled.ifDistanceOverWorld ?? -1) && d <= Number(coupled.ifDistanceAtMostWorld ?? Infinity))
      Object.assign(values,coupled,{[o.parameter]:o.to})
  }
  return { number:(name:string,base:number)=>Number(values[name]??base), is:(key:string,value:string)=>values[key]===value }
}

function action(s:ArenaState,g:ArenaGuardian,n:Profile,targets:Entity[],apply:Apply,cost=1,duration=0):Candidate {
  const {tick}=s
  const p=params(n,targets.length?distance(g,targets[0]):0)
  const grace=p.number('aimBufferTicks',p.number('orderBufferTicks',p.number('inputGraceTicks',0)))
  const d=tactics(s)
  return { priority:'guardian', node:n, actor:body(s,g.id,g.hp),cost,releaseTick:tick+duration,
    targets:targets.map(t=>target(s,t.uid,t.hp,g,t)), close:tick+1,
    eligible:living(g) && (g.holdUntil??0)<=tick && (g.plantedUntil??0)<=tick &&
      (!d.intent || d.intent!==n.primitiveId || d.orderTick===undefined || tick-d.orderTick<=grace),
    apply:emit=>{
      g.lastCastTick=tick
      if(cost>1) g.plantedUntil=tick+cost
      apply(emit)
    } }
}
function resolve(s:ArenaState,root:string|null,choices:Candidate[]) {
  const d=tactics(s)
  if(root) return d.arbiter.resolve(root,s.tick,s.flow.wave,choices,d.kit,d.intent)
}

export function attackOptions(s:ArenaState,root:string,e:ArenaEnemy,broken:boolean,overflow:number,budget:number,
  deal:(enemy:ArenaEnemy,amount:number)=>void) {
  const {tick,player}=s, d=tactics(s)
  const axis=toward(player,e), side=clockwise(axis)
  const choices:Candidate[]=[]
  for(const g of s.guardians??[]) {
    const n=d.nodes.get(g.id)
    if(!n || !living(g) || n.rootTrigger!=='nativeAttack') continue
    const p=params(n,distance(g,e))
    const type=n.observationType
    switch(g.id) {
      case 'feng_jiuge': {
        const pending=s.guardians!.filter(a=>a!==g && living(a) && a.cdSkill>=24 && a.cdSkill<=72 &&
          (a.holdUntil??0)<=tick && distance(g,a)<=n.maxRangeWorld && clearPath(s,g,a) &&
          (!p.is('receiverSelector','focusAdjacent') || distance(a,e)<=1.8) &&
          (!p.is('receiverSelector','rearHalfPlane') || dot(delta(player,a),axis)<0) &&
          (!p.is('receiverSelector','rearHalfPlane') && !p.is('receiverSelector','focusAdjacent') ?
            dot(toward(g,a),toward(g,e))>=Math.cos(p.number('aimConeDegrees',90)*Math.PI/180) : true))
          .sort((a,b)=>distance(g,a)-distance(g,b)||a.id.localeCompare(b.id))[0]
        if(!pending) break
        const q=params(n,distance(g,pending))
        choices.push(action(s,g,n,[entity(pending,pending.id,pending.hp)],emit=>{
          const before=tick+pending.cdSkill
          pending.cdSkill=Math.max(1,pending.cdSkill-q.number('advanceTicks',24))
          emit({type,before,after:tick+pending.cdSkill,unit:'tick'})
        },q.number('selfPauseTicks',18)))
        break
      }
      case 'bo_qing': {
        if(!broken || e.openUntil<=tick) break
        const pos=offset(e,p.is('aimOffsetMode','alongTangent')?side:axis,
          p.number('aimOffsetWorld',0))
        if(!clearPath(s,g,pos)) break
        const until=Math.min(tick+p.number('anchorMaxTicks',n.windowTicks),e.openUntil)
        choices.push(action(s,g,n,[foe(e)],emit=>{
          d.seam={pos,until,host:e,snap:p.number('aimSnapWorld',.18)}
          const generation=e.openUntil
          arm(s,{kit:'K3',root,until,anchor:point(e),host:e,partUID:'shell/'+e.id+'/'+generation,
            valid:()=>e.hp>0&&e.poise===0&&e.openUntil===generation})
          emit({type,before:0,after:1,unit:'anchor',partUID:'shell/'+e.id+'/'+generation})
        },p.number('reaimCostTicks',1)))
        break
      }
      case 'wu_yong': {
        const requested=player.aim
        const center=requested && distance(requested,e)<=p.number('aimSnapWorld',.2)?requested:offset(e,axis,.1)
        const anchor=offset(center,axis,p.number('anchorOffsetWorld',0)*(p.is('anchorMode','rearRelease')?-1:1))
        if(!clearPath(s,g,anchor)) break
        const moved=nearest(anchor,active(s)).filter(m=>m.role!=='王' && !m.summoned && !m.raidKind &&
          distance(m,anchor)>.01 && distance(g,m)<=n.maxRangeWorld && clearPath(s,g,m) && clearPath(s,m,anchor))
          .slice(p.number('exemptNearest',0),n.maxTargets)
        if(moved.length<2) break
        choices.push(action(s,g,n,moved.map(foe),emit=>{
          for(const m of moved) {
            const before=distance(m,anchor)
            Object.assign(m,slide(m,anchor,params(n,distance(g,m)).number('pullWorld',1.2)))
            emit({type,before,after:distance(m,anchor),unit:'worldUnit',targetUID:enemyUid(m)})
          }
          arm(s,{kit:'K1',root,until:tick+n.windowTicks,anchor,members:moved,
            valid:()=>moved.filter(m=>m.hp>0&&distance(m,anchor)<=1.6).length>=2})
        }))
        break
      }
      case 'hei_loulan': {
        if(!broken || e.openUntil<=tick) break
        const guard=nearest(e,active(s)).find(m=>m!==e && m.role!=='王' && !m.raidKind && inLane(m,player,e,.6))
        if(!guard) break
        const q=params(n,distance(g,guard))
        const lateral=dot(delta(player,guard),side)
        const sign=q.is('pushVector','leftOfLane')?-1:q.is('pushVector','rightOfLane')?1:Math.sign(lateral)||1
        const dest=offset(guard,side,sign*q.number('pushWorld',1))
        if(!clearPath(s,guard,dest) || inLane(dest,player,e,.35)) break
        choices.push(action(s,g,n,[foe(guard)],emit=>{
          Object.assign(guard,dest)
          const gen=e.openUntil
          arm(s,{kit:'K3',root,until:gen,anchor:point(e),host:e,partUID:'shell/'+e.id+'/'+gen,
            valid:()=>e.hp>0&&e.poise===0&&e.openUntil===gen})
          emit({type,before:Math.abs(lateral),after:Math.abs(dot(delta(player,guard),side)),unit:'worldUnit'})
        }))
        break
      }
      case 'dongfang_changfan': {
        const orb=s.pickups?.find(o=>o.kind==='star_orb'&&o.until>tick&&o.power>0&&distance(o,player)<=.65)
        if(!orb) break
        const recipient=s.guardians!.filter(m=>m!==g&&living(m)&&m.energy<100&&distance(g,m)<=n.maxRangeWorld&&
          (!p.is('receiverFilter','behindPlayer')||dot(delta(player,m),axis)<0)&&
          (!p.is('receiverFilter','aimSide')||dot(delta(player,m),axis)>0)&&
          (!p.is('receiverFilter','nearestCastTarget')||[...d.casts.keys()].some(c=>distance(c,m)<=2.8)))
          .sort((a,b)=>distance(a,e)-distance(b,e)||a.id.localeCompare(b.id))[0]
        if(!recipient) break
        choices.push(action(s,g,n,[entity(recipient,recipient.id,recipient.hp)],emit=>{
          const amount=Math.min(18,orb.power*18,100-recipient.energy)
          s.pickups!.splice(s.pickups!.indexOf(orb),1)
          recipient.energy+=amount
          const pause=params(n,distance(g,recipient)).number('recipientStationaryTicks',0)
          if(pause) recipient.plantedUntil=tick+pause
          arm(s,{kit:'K2',root,until:tick+n.windowTicks,anchor:point(orb),valid:()=>living(recipient)})
          emit({type,before:0,after:amount,unit:'energyFromExistingPickup',partUID:'orb/'+orb.id})
        }))
        break
      }
      case 'xing_su': {
        const grid=s.zones?.find(z=>z.kind==='star_chess'&&z.ownerId===g.id&&z.until>tick)
        if(!grid) break
        const members=nearest(grid,active(s)).filter(m=>m.role!=='王'&&distance(m,grid)<=grid.radius).slice(0,3)
        if(!members.length) break
        const q=params(n,distance(g,grid))
        const aim=player.aim&&distance(player.aim,e)<=q.number('aimSnapWorld',.2)?player.aim:e
        const dest=slide(grid,aim,q.number('gridStepWorld',1.2))
        if(!clearPath(s,grid,dest)||!distance(dest,grid)) break
        choices.push(action(s,g,n,members.map(foe),emit=>{
          const coord=dest.x!==grid.x?'x':'y',before=grid[coord]
          Object.assign(grid,dest)
          grid.cells=members.map((_,i)=>offset(grid,q.is('gridShape','crossLane')?side:axis,
            q.is('gridShape','offsetPair')?(i%2?-.8:.8):q.is('gridShape','singleFile')?(i-1)*.6:0))
          emit({type,before,after:grid[coord],unit:'worldUnit',partUID:'grid/'+grid.id})
        },q.number('stationaryTicks',1)))
        break
      }
      case 'you_hun': {
        if(overflow<=0 || e.role==='王' || !s.zones?.some(z=>z.kind==='black_hole'&&z.ownerId===g.id&&z.until>tick&&distance(z,e)<=z.radius)) break
        const other=nearest(e,active(s)).find(m=>m!==e && m.role!=='王' && distance(e,m)<=n.maxRangeWorld &&
          clearPath(s,e,m) && (!p.is('spillSide','leftCluster')||dot(delta(e,m),side)<0) &&
          (!p.is('spillSide','behindAim')||dot(delta(e,m),axis)<0) &&
          dot(toward(e,m),axis)>=Math.cos(p.number('searchHalfAngleDegrees',p.is('spillSide','onAttackAxis')?30:180)*Math.PI/180))
        if(!other) break
        choices.push(action(s,g,n,[foe(other)],emit=>{
          const amount=Math.min(overflow,budget*params(n,distance(g,other)).number('ceilingOfOriginalPacket',.25))
          deal(other,amount)
          emit({type,before:0,after:amount,unit:'packetDamage'})
        }))
      }
    }
  }
  return choices
}

export function defendPlayer(s:ArenaState,source:ArenaEnemy,loss:number,onRoot?:(root:string)=>void) {
  if(s.raid || !s.setup.grandStage || loss<s.player.maxHp*.25) return loss
  const g=s.guardians?.find(m=>living(m)&&m.id==='lu_weiyin')
  if(!g) return loss
  const d=tactics(s),n=d.nodes.get(g.id)!
  const wall=s.obstacles?.find(w=>{
    const p=params(n,distance(g,w))
    const side=dot(delta(s.player,w),clockwise(toward(s.player,source)))
    return w.kind==='earth_wall' && w.ownerId===g.id && w.hp>=p.number('minWallDurability',1) && w.until>s.tick &&
      inLane(w,s.player,source,w.radius+p.number('lineHalfWidthWorld',.3)) &&
      (!p.is('wallSelector','leftWall')||side<0) && (!p.is('wallSelector','rightWall')||side>0) &&
      (!p.is('wallSelector','frontAnchor')||distance(w,offset(s.player,toward(s.player,source),.6))<=w.radius+.3)
  })
  if(!wall) return loss
  const uid='wall/'+wall.id
  const root=nativeRoot(s,'hit',enemyUid(source),source.hp,[uid,'player'])!
  onRoot?.(root)
  resolve(s,root,[action(s,g,n,[entity(wall,uid,wall.hp)],emit=>{
    const before=loss
    loss/=2
    wall.hp--
    const direction=toward(wall,s.player)
    arm(s,{kit:'K5',root,anchor:point(wall),until:wall.until,valid:()=>wall.hp>0&&dot(delta(wall,s.player),direction)>0})
    if(!wall.hp) s.obstacles=s.obstacles!.filter(w=>w!==wall)
    emit({type:n.observationType,before,after:loss,unit:'hp',partUID:uid})
  })])
  return loss
}

export function guardianHit(s:ArenaState,victim:ArenaGuardian,loss:number,source:ArenaEnemy) {
  if(loss<victim.hp || !living(victim)) return false
  const d=tactics(s), {tick}=s
  const lamp='lamp/'+victim.id+'/'+tick
  const root=nativeRoot(s,'hit',enemyUid(source),source.hp,[victim.id,lamp])!
  if(victim.id==='chu_du') {
    const n=d.nodes.get(victim.id)!
    const p=params(n,distance(victim,s.player))
    const until=tick+p.number('holdTicks',120)
    if(tick-s.stageStartTick>=p.number('stanceWarmupTicks',18)&&distance(victim,s.player)<=n.maxRangeWorld&&
      resolve(s,root,[action(s,victim,n,[entity(victim,victim.id,victim.hp)],emit=>{
        victim.hp=1
        victim.holdUntil=until
        const back=toward(source,victim)
        const dest=offset(victim,p.is('exitRoute','sideStep')?clockwise(back):back,p.number('exitDistanceWorld',0))
        d.pending.push({due:until,apply:()=>{if(clearPath(s,victim,dest)) Object.assign(victim,dest)}})
        arm(s,{kit:'K4',root,anchor:point(victim),until,valid:()=>living(victim)&&victim.holdUntil===until})
        emit({type:n.observationType,before:0,after:1,unit:'hp'})
      },until-tick,until-tick)])) return true
  }
  Object.assign(victim,{alive:false,hp:0,shield:0,lanternTick:tick,reviveProgress:0})
  const chen=s.guardians?.find(m=>living(m)&&m.id==='chen_yi')
  if(chen && clearPath(s,victim,s.player)) {
    const n=d.nodes.get(chen.id)!, p=params(n,distance(chen,victim))
    const along=toward(victim,s.player)
    const dest=offset(slide(victim,s.player,p.number('pullWorld',1.2)),clockwise(along),
      (p.is('landingSide','playerLeft')?-1:1)*p.number('perpendicularOffsetWorld',0))
    if(clearPath(s,victim,dest) && distance(dest,s.player)<distance(victim,s.player))
      resolve(s,root,[action(s,chen,n,[entity(victim,lamp)],emit=>{
        Object.assign(victim,dest)
        victim.reviveProgress=Math.min(215,p.number('maxReviveProgressGrant',54))
        chen.cdSkill=Math.max(1,chen.cdSkill)
        arm(s,{kit:'K4',root,anchor:dest,until:tick+120,valid:()=>!victim.alive&&victim.lanternTick===tick})
        emit({type:n.observationType,before:0,after:victim.reviveProgress,unit:'progress',partUID:lamp})
      })])
  }
  return true
}

const shots = new WeakMap<Shot,{root:string,uid:string,phase:string}>()
export function bindProjectile(shot:Shot,root:string,uid:string,phase:string) {
  shots.set(shot,{root,uid,phase})
}
export function crossProjectile(s:ArenaState,shot:Shot,from:Point,source:ArenaEnemy) {
  if(!s.setup.grandStage || !s.guardians?.length || shot.until<=s.tick || shot.blockable===false) return false
  const {player,tick}=s,d=tactics(s)
  let ticket=shots.get(shot)
  if(!ticket) {
    const uid='shot/'+ ++s.nextZoneId
    const root=nativeRoot(s,'projectile',enemyUid(source),source.hp,[uid],tick,shot.until)
    if(!root) return false
    ticket={root,uid,phase:d.phase}
    shots.set(shot,ticket)
  }
  if(ticket.phase!==d.phase) return false
  const {root,uid}=ticket,choices:Candidate[]=[]
  let removed=false
  for(const g of s.guardians) {
    const n=d.nodes.get(g.id)
    if(!n || n.rootTrigger!=='nativeProjectile' || !living(g)) continue
    const p=params(n,distance(g,shot)), type=n.observationType
    const axis=toward(g,player),contact=point(shot),targets=[entity(shot,uid)]
    if(g.id==='hong_lian') {
      const mark=d.footprint
      if(!mark || distance(player,shot)<=.43 || distance(player,shot)>.72+p.number('aimSnapWorld',.18) ||
        tick>=player.dashUntil || tick-mark.tick>p.number('footprintMemoryTicks',144)) continue
      const dest=offset(player,delta(player,mark),p.number('returnFraction',1))
      if(!clearPath(s,player,dest) || !distance(dest,player) || s.hazards.some(h=>h.end>=tick&&touches(h,dest)) ||
        s.shots.some(b=>distance(b,dest)<=.43)) continue
      choices.push(action(s,g,n,targets,emit=>{
        const coord=dest.x!==player.x?'x':'y',before=player[coord]
        Object.assign(player,dest)
        d.footprint=undefined
        emit({type,before,after:player[coord],unit:'worldUnit'})
      }))
    } else if(g.id==='bai_ningbing') {
      const start=offset(g,clockwise(axis),(p.is('frostOffset','leftRail')?-1:1)*p.number('perpendicularOffsetWorld',0))
      if(sweptDistance(from,shot,start,offset(start,axis,n.maxRangeWorld))>p.number('railHalfWidthWorld',.3)) continue
      const pause=p.number('pauseTicks',48)
      choices.push(action(s,g,n,targets,emit=>{
        shot.frozenUntil=tick+pause
        arm(s,{kit:'K5',root,anchor:contact,until:Math.min(shot.until,shot.frozenUntil),
          valid:()=>s.shots.includes(shot)&&distance(player,contact)<=n.maxRangeWorld})
        emit({type,before:0,after:pause,unit:'tick'})
      },1,pause))
    } else if(sweptDistance(from,shot,g,player)<=p.number('laneHalfWidthWorld',.38)) {
      if(g.id==='long_gong') {
        const dest=offset(shot,p.is('landingSide','nearMuzzle')?toward(shot,source):axis,p.number('offsetWorld',0))
        if(!clearPath(s,g,dest)) continue
        choices.push(action(s,g,n,targets,emit=>{
          Object.assign(g,dest)
          removed=true
          g.blockedShots++
          arm(s,{kit:'K6',root,anchor:contact,emitter:source,until:tick+n.windowTicks,valid:()=>source.hp>0})
          emit({type,before:1,after:0,unit:'shot'})
        },p.number('selfPlantTicks',30)))
      } else if(g.id==='qihai_laozu') {
        const core=d.core, due=tick+24
        if(!core || core.until<=due || core.enemy.hp<=0) continue
        const route=p.is('returnVia','playerWaypoint')?point(player):
          p.is('returnVia','reverseSource')?offset(shot,toward(shot,source),.5):
          p.is('returnVia','nearPillar')?s.obstacles?.filter(o=>o.kind==='pillar')
            .map(o=>offset(o,toward(o,shot),o.radius+.1)).find(q=>inLane(q,shot,core.enemy,.6)):contact
        if(!route || !clearPath(s,shot,route)||!clearPath(s,route,core.enemy)) continue
        const arrival=point(core.enemy)
        choices.push(action(s,g,n,targets,emit=>{
          removed=true
          g.blockedShots++
          d.pending.push({due,apply:()=>{
            const ok=d.core===core && core.enemy.hp>0 && distance(core.enemy,arrival)<=(s.exam?.questionId==="Q8"?.45:core.enemy.radius) &&
              clearPath(s,route,arrival) && core.until>s.tick
            if(ok) {
              core.received++
              arm(s,{kit:'K6',root,anchor:arrival,host:core.enemy,partUID:core.uid,emitter:source,line:contact,
                until:core.until,valid:()=>d.core===core&&core.enemy.hp>0})
            }
            emit({type,before:0,after:Number(ok),unit:'delivery',targetUID:enemyUid(core.enemy),
              partUID:core.uid,rejection:ok?undefined:'TARGET_CHANGED'},s.tick)
          }})
        },1,24))
      }
    }
  }
  resolve(s,root,choices)
  if(removed)shot.blocked=true
  return removed
}

export function interruptOption(s:ArenaState,enemy:ArenaEnemy,uid:string,end:number,root:string,cancel:()=>void) {
  const g=s.guardians?.find(m=>living(m)&&m.id==='zi_shan')
  if(!g || enemy.hp<=0 || (enemy.stunUntil??0)>s.tick) return
  const d=tactics(s), n=d.nodes.get(g.id)!,p=params(n,distance(g,enemy)),left=end-s.tick
  const y=dot(delta(s.player,enemy),clockwise(s.player.facing))
  if(left<1 || left>p.number('nearCastMaxRemainingTicks',48) ||
    (p.is('sourceFilter','leftCast')&&y>=0)||(p.is('sourceFilter','rightCast')&&y<=0)) return
  return action(s,g,n,[foe(enemy)],emit=>{
    cancel()
    enemy.stunUntil=s.tick+36
    g.cdSkill+=g.skillCooldown
    s.tally.interrupts++
    d.casts.delete(enemy)
    arm(s,{kit:'K2',root,anchor:point(enemy),until:s.tick+n.windowTicks,valid:()=>enemy.hp>0})
    emit({type:n.observationType,before:1,after:0,unit:'cast',castUID:uid})
  },p.number('stationaryTicks',1),36)
}

const casts=new WeakMap<ArenaHazard,string>()
export function trackCasts(s:ArenaState) {
  const d=tactics(s)
  for(const [e,c] of d.casts) if(!e.hp||c.until<=s.tick)d.casts.delete(e)
  for(const h of s.hazards) {
    if(!h.white || h.end<=s.tick) continue
    const enemy=s.enemies.find(m=>m.id===h.source&&m.hp>0)
    if(!enemy) continue
    let root=casts.get(h)
    if(!root) {
      root=nativeRoot(s,'cast',enemyUid(enemy),enemy.hp,[enemyUid(enemy)],s.tick,h.end)??undefined
      if(!root) continue
      casts.set(h,root)
    }
    const uid='cast/'+enemy.id+'/'+h.start+'/'+h.sequence
    d.casts.set(enemy,{uid,until:h.end})
    const c=interruptOption(s,enemy,uid,h.end,root,()=>{s.hazards=s.hazards.filter(m=>m!==h)})
    if(c) resolve(s,root,[c])
  }
}
