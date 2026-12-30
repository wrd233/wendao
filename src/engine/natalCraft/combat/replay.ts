import type { GameState } from '../../../types/game'
import type { PowerMode } from '../../../utils/powerProfile'
import { makeHordeSetup,openInkFloor,type InkCarry,type InkResult,type TowerPlan } from '../../towerFusion'
import { ARENA_LIMIT,cleanArenaInput,createArena,inkResult,queueInput,stepArena,type ArenaHit,type ArenaState,type RecordedInput } from '../../towerInk'
import { relicTrail, type LivingChannel } from '../../towerInk/lifetime'
import { gather } from '../../towerInk/tide'
import { checkBuild,type CraftBuild } from './shaping'
import { newChannel,stepChannel,type Channel,type TrailEvent } from './trajectory'

export interface ReplayRequest {
  floor:number; plan:TowerPlan; tape?:readonly RecordedInput[]; carry?:InkCarry
  /** Fresh, successfully validated laboratory preview. Omit entirely for a production-equivalent control. */
  build?:CraftBuild
  /** Presentation sampling only. Never a simulation parameter. */
  profile?:PowerMode
}
export interface ReplayMetrics {
  damageByKind:Record<string,number>; hits:number; misses:number; criticals:number; breaks:number
  damageTaken:number; incomingHits:number; incomingAvoided:number; kills:number; firstKillTick:number|null
  lastKillTick:number|null; deadTicks:Record<number,number>; contactedEnemies:number
  peakEffects:number; peakFlights:number; peakEnemies:number; branchesDisplaced:number; interceptedThreats:number
  endHP:number; seconds:number
}
export interface ReplaySession {
  arena:ArenaState; channel:Channel; build?:CraftBuild; nextInput:number; tape:readonly RecordedInput[]
  key:string; deaths:Map<number,number>; peakEffects:number; peakEnemies:number; enterable:boolean
}
export function startReplay(s:GameState, request:ReplayRequest):ReplaySession {
  const {floor,plan,tape=[],carry,build}=request
  if(!Number.isSafeInteger(floor)||floor<1||floor>1000)throw RangeError('实验塔层需在现存千层舆图中')
  if(build)checkBuild(s,build)
  let lastTick=0
  if(tape.length>200_000)throw RangeError('输入过多')
  for(const e of tape){
    if(!Number.isInteger(e.tick)||e.tick<1||e.tick>ARENA_LIMIT||e.tick<lastTick)throw RangeError('输入时序不合法')
    cleanArenaInput(e.input) // A malformed command is not a legitimate unconsumed suffix.
    lastTick=e.tick
  }
  const shipped=makeHordeSetup(s,{...plan},floor,undefined,carry)
  const formal=build?.signature==='trial:'+build?.objectId || build?.signature==='fitted:'+build?.objectId
  // One fitted lane per duel. An explicit proposed replacement cannot stack with the existing real installation.
  const proposed:LivingChannel|undefined=build&&formal?{objectId:build.objectId,species:build.species,shape:build.shape,sources:build.sources}:undefined
  const setup=build?{...shipped,living:[...(proposed?[proposed]:[]),
    ...(shipped.living?.filter(x=>x.source)||[])]}:shipped
  const arena=createArena(setup)
  // Equality of the serialized header, not a collision-prone numerical digest. Excludes device preferences and clocks.
  const key=JSON.stringify({schema:1,setup,build:build??null,tape})
  return {arena,build:formal?undefined:build,channel:newChannel(),tape:structuredClone(tape),key,deaths:new Map(),
    nextInput:0,peakEffects:arena.effects.length,peakEnemies:arena.enemies.filter(e=>e.hp>0&&e.spawnTick===0).length,enterable:openInkFloor(s,floor)}
}
/** Exposes a caller-owned simulation cursor, NOT a live store / renderer or a loot-settlement authority. */
export function stepReplay(r:ReplaySession, ticks=1) {
  if(!Number.isSafeInteger(ticks)||ticks<0||ticks>ARENA_LIMIT)throw RangeError('步数超限')
  const a=r.arena
  for(let i=0;i<ticks&&a.status==='running';i++){
    const next=a.tick+1
    while(r.tape[r.nextInput]?.tick===next)queueInput(a,r.tape[r.nextInput++].input)
    const index=a.log.length
    stepArena(a)
    if(r.build){
      // Endpoint is explicitly after the base fixed step (including incoming damage); no promise of same-tick parry.
      stepChannel(a,r.channel,r.build,a.log.slice(index))
      if(a.status==='running' && a.enemies.every(e=>e.hp===0)){
        if(a.flow.waves>1)gather(a,true)
        a.status='win'
        stepChannel(a,r.channel,r.build,[])
      }
    }
    if(a.log.length>index){
      for(let j=index;j<a.log.length;j++){
        const h=a.log[j]
        if(h.target && h.actual>0 && a.enemies[h.target-1].hp===0 && !r.deaths.has(h.target))r.deaths.set(h.target,a.tick)
      }
    }
    r.peakEffects=Math.max(r.peakEffects,a.effects.length)
    let n=0
    for(const e of a.enemies)if(e.hp>0&&e.spawnTick<=a.tick)n++
    r.peakEnemies=Math.max(r.peakEnemies,n)
  }
  return r
}
export interface Checkpoint {schema:'tower-replay-1'; key:string; tick:number; consumed:number}
export const checkpoint=(r:ReplaySession):Checkpoint=>({schema:'tower-replay-1',key:r.key,tick:r.arena.tick,consumed:r.nextInput})
export function restoreReplay(s:GameState,request:ReplayRequest,c:Checkpoint){
  const r=startReplay(s,request)
  if(c.schema!=='tower-replay-1'||c.key!==r.key)throw Error('人物、敌手、炼法或录入已不同')
  stepReplay(r,c.tick)
  if(r.arena.tick!==c.tick||r.nextInput!==c.consumed)throw Error('断点越过终局或录入有异')
  return r
}
const round=(n:number)=>Math.round(n*1e4)/1e4
export function readMetrics(r:ReplaySession):ReplayMetrics {
  const a=r.arena,damageByKind:Record<string,number>={},seen=new Set<number>()
  let hits=0,misses=0,criticals=0,damageTaken=0,incomingHits=0,incomingAvoided=0
  for(const h of a.log) {
    if(h.target&&h.actual>0){hits++;if(h.critical)criticals++;seen.add(h.target);damageByKind[h.kind]=(damageByKind[h.kind]??0)+h.actual}
    // Enemy "避" is not a player's missed swing.
    if(!h.target&&!h.source&&h.phase==='空')misses++
    if(h.source && h.kind==='来'){damageTaken+=h.actual;incomingHits++}
    if(h.source && (h.kind==='避'||h.kind==='闪避'))incomingAvoided++
  }
  for(const k of Object.keys(damageByKind))damageByKind[k]=round(damageByKind[k])
  const dead=[...r.deaths.values()]
  return {damageByKind,hits,misses:misses+(a.living?.reduce((n,l)=>n+l.channel.log.filter(e=>e.phase==='miss').length,0)??0)+r.channel.log.filter(e=>e.phase==='miss').length,
    criticals,breaks:a.tally.breaks,damageTaken:round(damageTaken),incomingHits,incomingAvoided,
    kills:dead.length,firstKillTick:dead[0]??null,lastKillTick:dead.at(-1)??null,deadTicks:Object.fromEntries(r.deaths),
    contactedEnemies:seen.size,peakEffects:r.peakEffects,peakFlights:Math.max(r.channel.peak,a.livePeak??0),peakEnemies:r.peakEnemies,
    branchesDisplaced:r.channel.knots+(a.living?.reduce((n,l)=>n+l.channel.knots,0)??0),interceptedThreats:r.channel.defused+(a.living?.reduce((n,l)=>n+l.channel.defused,0)??0),endHP:a.player.hp,seconds:a.tick/120}
}
/** Sampling the sealed logical trace never feeds back into tick order, collision or targeting. */
export function traceView(events:readonly TrailEvent[],mode:PowerMode='rich'){
  const cap=mode==='rich'?16:mode==='eco'?8:3
  const stride=mode==='rich'?2:4
  const buckets=new Map<number,TrailEvent[]>()
  for(const event of events){
    if(mode==='still'&&event.phase==='pass')continue
    const tick=Math.ceil(event.tick/stride)*stride, bucket=buckets.get(tick)??[]
    if(bucket.length<cap)bucket.push(event)
    buckets.set(tick,bucket)
  }
  return {mode,cap,frames:Array.from(buckets,([tick,events])=>({tick,events:Object.freeze(events)}))}
}
export function finishReplay(r:ReplaySession, mode:PowerMode='rich'){
  if(r.arena.status==='running')throw Error('复演尚未结束')
  const result:InkResult=inkResult(r.arena)
  const log:readonly Readonly<ArenaHit>[]=Object.freeze(r.arena.log.map(h=>Object.freeze({...h})))
  const trace:readonly TrailEvent[]=Object.freeze(r.arena.living?.length?[...r.channel.log,...relicTrail(r.arena)].sort((a,b)=>a.tick-b.tick):[...r.channel.log])
  return {result,metrics:readMetrics(r),trace,log,view:traceView(trace,mode),unconsumedTail:r.tape.length-r.nextInput,
    contract:{mapSeed:812,medicineFingerprint:r.arena.setup.fingerprint,floor:r.arena.setup.floor,
      couldEnterFromThisV21:r.enterable,enemy:r.arena.setup.enemy.name,roster:r.arena.enemies.map(e=>({id:e.id,name:e.name,role:e.role,maxHp:e.maxHp})),
      form:r.arena.setup.form,stance:r.arena.setup.stance,auto:r.arena.setup.auto,
      carry:{momentum:r.arena.setup.carryMomentum??null,charge:r.arena.setup.carryCharge??null}}}
}
export function replayTower(s:GameState,request:ReplayRequest) {
  return finishReplay(stepReplay(startReplay(s,request),ARENA_LIMIT),request.profile)
}
