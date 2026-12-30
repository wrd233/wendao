/** Read-only replay tools. No Store import or settlement capability. All clocks below are 120 Hz arena ticks. */
import { ARENA_LIMIT, createArena, inkResult, queueInput, stepArena } from '../towerInk';
import type { ArenaHazard, ArenaInput, ArenaState, Point, RecordedInput } from '../towerInk';
import type { InkSetup } from '../towerFusion';
import { bounded, clockwise, distance, offset, toward } from '../towerInk/geometry';

export type Tape25 = readonly RecordedInput[];
export type Cue25 = Pick<ArenaHazard,'start'|'end'|'source'|'shape'|'white'|'name'> & {
  point: Point; couldGuard: boolean; charged: boolean;
};
export type HitFrame25 = {
  tick:number; hp:number; shield:number; enemyHp:number; hits:number; taken:number; counters:number;
  casts:number; interrupts:number; mode:ArenaState['mode']; status:ArenaState['status'];
};
export type ManualKind25 = 'sidestep'|'guard'|'release-reserve';
export type Gesture25 = {kind: ManualKind25; tick:number; input:ArenaInput; cue:Cue25};
export const TOLERANCE25 = [-9,0,9] as const; // Independent trials ~75 ms earlier and later, not a promise for untested timings.
export const CLIP_LEAD25 = 42, CLIP_TAIL25 = 96;
export const YIELD_TICKS25 = 120;
export const MAX_TICKS25 = ARENA_LIMIT * 22;
export const MAX_INPUTS25 = 4096;
export const freezePoint25 = ({x,y}:Point) => ({x,y});

export function frame25(a:ArenaState,taken:number):HitFrame25 {
  return {tick:a.tick,hp:a.player.hp,shield:a.player.shield,enemyHp:a.enemies.reduce((n,e)=>n+e.hp,0),
    hits:a.player.blows,taken,counters:a.tally.counters,casts:a.tally.casts,interrupts:a.tally.interrupts,mode:a.mode,status:a.status};
}
export function feed25(a:ArenaState,tape:Tape25,at:number) {
  while (at<tape.length && tape[at].tick===a.tick+1) queueInput(a,tape[at++].input);
  return at;
}
export function applyGesture25(tape:Tape25,g:Gesture25,delta=0):RecordedInput[] {
  return [...tape,{tick:g.tick+delta,input:g.input}].sort((a,b)=>a.tick-b.tick);
}
function cue25(h:ArenaHazard,p:Point,guard:number,charge:number,artReady:number):Cue25 {
  const axis=h.shape==='line'?clockwise(toward(h.from,h.to)):toward(h.shape==='circle'?h.to:h.from,p);
  const left=bounded(offset(p,axis,2.2)), right=bounded(offset(p,axis,-2.2));
  return {start:h.start,end:h.end,source:h.source,shape:h.shape,white:h.white,name:h.name,
    point:distance(p,left)>=distance(p,right)?left:right, couldGuard:guard<=h.end-24,
    charged:charge>=100 && artReady<=h.end-24};
}
/** Take cues from visible locked threats which actually reached the player in this control.
 * No answers from a clock/floor table. Search is bounded even on a two-minute timeout. */
export async function playback25(setup:InkSetup,tape:Tape25,pulse:(ticks:number)=>Promise<void>,trace=false,mark?:number) {
  const a=createArena(setup), cues:Cue25[]=[], checkpoints:Record<number,HitFrame25>={};
  const shownAt=new WeakMap<ArenaHazard,Point>();
  let i=0,taken=0,last=0,peakLog=0,checkpoint:HitFrame25|undefined,sawManual=false,sawAssist=false;
  while(a.status==='running'){
    i=feed25(a,tape,i);
    const hazards=trace?a.hazards:undefined, p=a.player, px=p.x,py=p.y,guard=p.ready.guard,charge=p.charge,art=p.ready.art;
    const n=a.log.length,blows=p.blows;
    stepArena(a);
    if(a.mode==='manual')sawManual=true;else sawAssist=true;
    if(trace)for(const h of a.hazards)if(h.start===a.tick)shownAt.set(h,freezePoint25(a.player));
    if(p.blows>blows)for(let j=n;j<a.log.length;j++){
      const event=a.log[j];if(event.kind!=='来')continue;
      taken+=event.actual; // Health damage only. Shield and contact count are separate observations.
      const h=hazards?.find(x=>x.end===a.tick && x.source===event.source && !x.barrage && x.name===event.description);
      if(h && a.mode==='manual'){
        const c=cue25(h,shownAt.get(h)??{x:px,y:py},guard,charge,art);
        if(!cues.length||c.white&&c.couldGuard&&!cues.some(x=>x.white&&x.couldGuard)
          ||c.charged&&!cues.some(x=>x.charged))cues.push(c);
      }
    }
    if(a.tick===mark)checkpoint=frame25(a,taken);
    if(trace && cues.some(c=>c.end+CLIP_TAIL25===a.tick))checkpoints[a.tick]=frame25(a,taken);
    if(a.tick-last===YIELD_TICKS25){await pulse(a.tick-last);last=a.tick;}
  }
  if(a.tick>last)await pulse(a.tick-last);
  peakLog=a.log.length;
  const result=inkResult(a), terminal=frame25(a,taken);
  return {result,terminal,recordedMode:sawManual&&sawAssist?'mixed' as const:sawAssist?'assist' as const:'manual' as const,atMark:checkpoint??terminal,checkpoints,cues,unused:tape.length-i,peakLog};
}
export function gestures25(cues:readonly Cue25[]):Gesture25[] {
  const out:Gesture25[]=[];
  const add=(c:Cue25|undefined,kind:ManualKind25,lead:number,getInput:(x:Cue25)=>ArenaInput)=>{
    if(!c)return;
    const tick=c.end-lead;
    // Even the early input follows a visible cue by at least 150 ms.
    if(tick+TOLERANCE25[0]-c.start>=18)
      out.push({kind,tick,input:getInput(c),cue:c});
  };
  if(cues.length) add(cues[0],'sidestep',Math.min(59,Math.floor((cues[0].end-cues[0].start)*.59)),c=>({type:'point',...c.point}));
  add(cues.find(c=>c.white&&c.couldGuard),'guard',15,()=>({type:'guard'}));
  add(cues.find(c=>c.charged),'release-reserve',24,()=>({type:'art'}));
  return out;
}
export function improvement25(a:HitFrame25,b:HitFrame25){
  return {won:b.status==='win'&&a.status!=='win',fewerHits:a.hits-b.hits,lessDamage:a.taken-b.taken,
    survivedTicks:b.tick-a.tick,lessEnemyHp:a.enemyHp-b.enemyHp,moreHp:b.hp-a.hp};
}
export type Delta25 = ReturnType<typeof improvement25>;
export function useful25(d:Delta25,mode:'end'|'clip',enemyMaxHp:number){
  if(d.won)return true;
  // Never call an earlier death "fewer hits". For a short clip the comparison ends at the same tick
  // unless the game actually ended early. Avoid recommending simply fleeing and doing no damage.
  return d.survivedTicks>=0 && d.lessEnemyHp>=-.001 && (d.fewerHits>0 && (mode==='end'||d.moreHp>=0)
    ||d.lessEnemyHp>=Math.max(1,enemyMaxHp*.01)&&d.fewerHits>=0 ||d.survivedTicks>=60&&d.moreHp>=0);
}
