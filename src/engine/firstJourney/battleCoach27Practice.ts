import { cleanArenaInput, createArena, queueInput, stepArena, type ArenaInput, type RecordedInput } from '../towerInk';
import { point } from '../towerInk/geometry';
import type { InkSetup } from '../towerFusion';
import { feed25, type Tape25 } from './battlePlayback25';

/** A cue may be an approaching enemy or an already flying shot, not necessarily a boss telegraph.
 * Preserve the actual visible forecast; do not manufacture a hazard merely to draw this clip. */
export async function makeHuntClip27(setup:InkSetup,tape:Tape25,observed:number,until:number,
  valid:()=>boolean,pulse:(ticks:number)=>Promise<void>) {
  const start=Math.max(0,observed-42), end=until+96,initial=createArena(structuredClone(setup));let cursor=0,charged=0;
  while(initial.tick<start&&initial.status==='running'){
    cursor=feed25(initial,tape,cursor);stepArena(initial);
    if(initial.tick-charged===120){await pulse(120);charged=initial.tick;}
  }
  if(initial.tick>charged)await pulse(initial.tick-charged);
  if(initial.status!=='running'||!valid())return null;
  let a:ReturnType<typeof createArena>|null=structuredClone(initial),at=cursor,inputs:RecordedInput[]=[],closed=false;
  const guard=()=>{if(!closed&&!valid())a=null;return a;};
  const view=()=>{
    const v=guard();if(!v)return {status:closed?'closed' as const:'stale' as const};
    return {status:v.tick===end||v.status!=='running'?'complete' as const:'playing' as const,start,end,tick:v.tick,
      forecast:{...v.forecast},player:{...point(v.player),hp:v.player.hp,shield:v.player.shield,charge:v.player.charge},
      bodies:v.enemies.filter(e=>e.hp>0&&e.spawnTick<=v.tick).map(e=>({...point(e),id:e.id,hp:e.hp})),
      telegraphs:v.hazards.map(h=>({source:h.source,shape:h.shape,from:point(h.from),to:point(h.to),radius:h.radius,start:h.start,end:h.end})),
      shots:v.shots.map(sh=>({...point(sh),vx:sh.vx,vy:sh.vy,source:sh.source})),inputs:structuredClone(inputs)};
  };
  return {view,input(input:ArenaInput){
    const v=guard();if(!v||v.status!=='running'||v.tick>=end||inputs.length>=128||input.type==='mode')return false;
    try{inputs.push({tick:v.tick+1,input:cleanArenaInput(input)});return true;}catch{return false;}
  },step(ticks=1){
    if(!Number.isSafeInteger(ticks)||ticks<0||ticks>720)throw new RangeError('practice.step.ticks');
    const v=guard();if(v)for(let n=0;n<ticks&&v.tick<end&&v.status==='running';n++){
      at=feed25(v,tape,at);for(const x of inputs)if(x.tick===v.tick+1)queueInput(v,x.input);stepArena(v);
    }
    return view();
  },replay(){if(guard()){a=structuredClone(initial);at=cursor;inputs=[];}return view();},
  close(){closed=true;a=null;inputs=[];return view();}};
}
