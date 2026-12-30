import { createArena, inkResult, queueInput, stepArena, type ArenaHazard, type ArenaInput, type ArenaState, type RecordedInput } from '../towerInk';
import { primary, touches } from '../towerInk/geometry';
import type { InkSetup } from '../towerFusion';
import { feed25, frame25, type Cue25, type Tape25 } from './battlePlayback25';

export type ResponseTiming26 = -9 | 0 | 9;
export type Response26 = {
  tick: number; input: Extract<ArenaInput,{type:'dash'|'guard'|'q'|'art'}>;
  cue: Cue25; charge: number; visibleTicks: number;
};
export const MAX_RESPONSES26=8;

/** An explanatory drill, not an input helper for the live arena. Uses only an already visible
 * tell, the actual footprint and resources. Nothing here has a ticket, reward or save handle. */
function choose(a:ArenaState,shift:ResponseTiming26,seen:ReadonlySet<ArenaHazard>,last:number){
  const tick=a.tick+1, p=a.player;
  if(a.mode!=='manual'||tick-last<24)return null;
  for(const h of a.hazards){
    if(seen.has(h)||h.barrage||a.tick-h.start<18||!touches(h,p)||h.end<tick)continue;
    const charged=p.charge>=100&&p.ready.art<=tick&&primary(a)!==undefined;
    const type=charged&&tick>=h.end-35+shift?'art':!charged&&p.ready.dash<=tick&&tick>=h.end-13+shift?'dash':null;
    if(type){
      const cue:Cue25={start:h.start,end:h.end,source:h.source,name:h.name,shape:h.shape,white:h.white,
        point:{x:p.x,y:p.y},couldGuard:p.ready.guard<=tick,charged};
      const mark:Response26={tick,input:{type},cue,charge:p.charge,visibleTicks:a.tick-h.start};
      return {h,mark};
    }
  }
  return null;
}

export async function readDrill26(setup:InkSetup,tape:Tape25,shift:ResponseTiming26,
  pulse:(ticks:number)=>Promise<void>,maxResponses=MAX_RESPONSES26){
  if(!Number.isSafeInteger(maxResponses)||maxResponses<0||maxResponses>MAX_RESPONSES26)throw new RangeError('battle26.response-budget');
  const a=createArena(setup), seen=new Set<ArenaHazard>(), responses:Response26[]=[];
  let at=0,last=-24,taken=0,checkpoint=0;
  while(a.status==='running'){
    at=feed25(a,tape,at);
    if(responses.length<maxResponses){
      const r=choose(a,shift,seen,last);
      if(r){
        queueInput(a,r.mark.input);seen.add(r.h);responses.push(r.mark);last=r.mark.tick;
      }
    }
    const n=a.log.length;stepArena(a);
    for(let j=n;j<a.log.length;j++)if(a.log[j].kind==='来')taken+=a.log[j].actual;
    if(a.tick-checkpoint===120){await pulse(120);checkpoint=a.tick;}
  }
  if(a.tick>checkpoint)await pulse(a.tick-checkpoint);
  return {timing:shift,terminal:frame25(a,taken),result:inkResult(a),responses};
}
export const appliedTape26=(tape:Tape25,extra:readonly RecordedInput[],end:number)=>
  [...tape,...extra].filter(e=>e.tick<=end).sort((a,b)=>a.tick-b.tick);
