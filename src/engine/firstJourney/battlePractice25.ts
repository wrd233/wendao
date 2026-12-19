import type { RecoveryEpisode } from '../journeyGuidance/recovery';
import type { ArenaInput, ArenaState, RecordedInput } from '../towerInk';
import { createArena, queueInput, stepArena } from '../towerInk';
import { CLIP_LEAD25, CLIP_TAIL25, feed25, frame25, freezePoint25, type Cue25, type Tape25 } from './battlePlayback25';

/** The host gets drawing primitives, contacts and inputs only. No mutable arena, InkSetup,
 * InkResult, pending formal ticket, recorder hook, Store, wallet, clock or save writer. */
export async function preparePractice25(ep:RecoveryEpisode,tape:Tape25,cue:Cue25,
  valid:()=>boolean,pulse:(n:number)=>Promise<void>){
  const start=Math.max(0,cue.start-CLIP_LEAD25),end=cue.end+CLIP_TAIL25;
  // No authorization leaks through the scene's setup reference.
  const origin=createArena(structuredClone(ep.setup));
  let offset=0,last=0,taken=0;
  const advance=(state:ArenaState)=>{
    const before=state.log.length;stepArena(state);
    for(let i=before;i<state.log.length;i++)if(state.log[i].kind==='来')taken+=state.log[i].actual;
  };
  while(origin.tick<start && origin.status==='running'){
    offset=feed25(origin,tape,offset);advance(origin);
    if(origin.tick-last===120){await pulse(origin.tick-last);last=origin.tick;}
  }
  if(origin.tick>last)await pulse(origin.tick-last);
  if(origin.status!=='running'||!valid())return null;
  // Earlier logs never participate in future physics beyond the length inside individual engine
  // calls. Keep the original intact as a rewind point; a clone preserves its Sets and arrays.
  const initialTaken=taken,initialOffset=offset;
  let initial:ArenaState|null=origin,live:ArenaState|null=structuredClone(origin), stale=false,closed=false;
  let extra:RecordedInput[]=[];
  const guard=()=>{
    if(!stale&&!closed&&!valid()){stale=true;initial=live=null;extra=[];}
    return live;
  };
  const view=()=>{
    const a=guard();
    if(!a)return {status:stale?'stale' as const:'closed' as const};
    return {status:a.tick===end||a.status!=='running'?'complete' as const:'playing' as const,start,end,
      observed:frame25(a,taken), player:freezePoint25(a.player),charge:a.player.charge,
      bodies:a.enemies.filter(e=>e.hp>0&&e.spawnTick<=a.tick).map(e=>({id:e.id,...freezePoint25(e),hp:e.hp})),
      dangers:a.hazards.map(h=>({source:h.source,shape:h.shape,start:h.start,end:h.end,white:h.white,
        radius:h.radius,from:freezePoint25(h.from),to:freezePoint25(h.to)})),
      inputs:extra.map(e=>({tick:e.tick,input:{...e.input}}))};
  };
  return {
    view,
    input(input:ArenaInput){
      const a=guard();
      if(!a||a.status!=='running'||a.tick>=end||extra.length>=128||input.type==='mode')return false;
      // Record only upon a real host input. A suggested gesture is never automatically queued.
      // Validate using the engine itself when the input is submitted; the original tape will
      // play first on the same tick, just as in the comparison simulator.
      try {
        const prev=a.inputs.length;queueInput(a,input);
        const clean=a.inputs.splice(prev,1)[0];extra.push(clean);return true;
      }catch{return false;}
    },
    step(ticks=1){
      const a=guard();if(!a)return view();
      if(!Number.isSafeInteger(ticks)||ticks<0||ticks>720)throw new RangeError('practice.step.ticks');
      for(let i=0;i<ticks&&a.tick<end&&a.status==='running';i++){
        offset=feed25(a,tape,offset);
        for(const e of extra)if(e.tick===a.tick+1)queueInput(a,e.input);
        advance(a);
      }return view();
    },
    // Original prefix and future tape are restored; previous practice inputs are not retained.
    replay(){if(guard()&&initial){live=structuredClone(initial);taken=initialTaken;offset=initialOffset;extra=[];}return view();},
    close(){closed=true;live=initial=null;extra=[];return view();},
  };
}
