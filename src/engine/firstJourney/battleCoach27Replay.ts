import { createArena, queueInput, stepArena, type ArenaState, type Point, type RecordedInput } from '../towerInk';
import { active, bounded, clockwise, distance, nearest, offset, point, touches, toward, unit } from '../towerInk/geometry';
import { relicTrail } from '../towerInk/relicTrailRead';
import type { InkSetup } from '../towerFusion';
import { feed25, frame25, improvement25, useful25, type Tape25 } from './battlePlayback25';

type Observed = {kind:'telegraph'|'shot'|'reach'; source:number; observed:number; until:number;
  from:Point; to:Point; forecast:ArenaState['forecast']};
export type Trial27 = 'unchanged'|'stand'|'move'|'mistimed'|'hands-off';
type Pulse = (ticks:number)=>Promise<void>;

// Only facts visible at this tick. In a silent fight an unissued cast is never a cue.
function observable(a:ArenaState):Observed|null {
  if(a.tick<24 || a.mode!=='manual')return null;
  const p=a.player, h=a.hazards.find(x=>!x.barrage && a.tick-x.start>=18 && x.end-a.tick>=18 && touches(x,p));
  const sh=a.shots.find(s=>distance(p,s)<2.4 && (p.x-s.x)*s.vx+(p.y-s.y)*s.vy>0);
  const e=!h&&!sh?nearest(p,active(a))[0]:undefined;
  if(!h&&!sh&&(!e||distance(e,p)>3.0))return null;
  const direction=h?(h.shape==='line'?clockwise(toward(h.from,h.to)):toward(h.shape==='circle'?h.to:h.from,p)):
    sh?clockwise(unit({x:sh.vx,y:sh.vy})):clockwise(toward(e!,p));
  const left=bounded(offset(p,direction,2.1)),right=bounded(offset(p,direction,-2.1));
  const dest=h&&h.shape!=='line'?left:distance(p,left)>=distance(p,right)?left:right;
  return {kind:h?'telegraph':sh?'shot':'reach',source:h?.source??sh?.source??e!.id,observed:a.tick,
    until:h?.end??a.tick+48,from:point(p),to:dest,forecast:{...a.forecast}};
}
export function stanceLoss27(before:{hits:number;damage:number;poise:number},after:typeof before){
  return after.hits<before.hits||after.damage+1e-6<before.damage||after.poise+1e-6<before.poise;
}
async function run(setup:InkSetup,tape:Tape25,kind:Trial27,cue:Observed|null,pulse:Pulse,shift=0) {
  const a=createArena(setup);let observed=cue,extra:RecordedInput|null=null,i=0,last=0,taken=0;
  while(a.status==='running'){
    if(kind!=='hands-off')i=feed25(a,tape,i);
    if(!observed && kind==='unchanged')observed=observable(a);
    if(cue&&!extra&&(kind==='stand'||kind==='move'||kind==='mistimed')){
      const due=kind==='mistimed'?cue.until+18:cue.observed+11+shift;
      if(a.tick+1===due && a.mode==='manual' && !a.inputs.slice(a.cursor).some(x=>x.tick===due&&x.input.type==='mode'&&x.input.mode==='auto')){
        extra={tick:due,input:kind==='stand'?{type:'move',x:0,y:0}:{type:'point',...cue.to}};
        queueInput(a,extra.input);
      }
    }
    const n=a.log.length;stepArena(a);
    for(let j=n;j<a.log.length;j++)if(a.log[j].kind==='来')taken+=a.log[j].actual;
    if(a.tick-last===120){await pulse(a.tick-last);last=a.tick;}
  }
  if(a.tick>last)await pulse(a.tick-last);
  // No setup/result/ticket returned to the consumer; these are measured observations only.
  const iron=observed?relicTrail(a,observed.observed).filter(e=>e.phase==='hit' && e.study26?.key==='iron-set' && (e.amount??0)>0)
    .map(e=>({tick:e.tick,damage:e.amount??0,poise:e.pressure25?.poise??0})):[];
  return {kind,cue:observed,extra,terminal:frame25(a,taken),iron};
}
type Run=Awaited<ReturnType<typeof run>>;
function summarize(r:Run,commonEnd:number) {
  const iron=r.iron.filter(e=>e.tick<=commonEnd);
  return {kind:r.kind,issued:r.extra,terminal:r.terminal,matchedUntil:commonEnd,
    standingContacts:{hits:iron.length,damage:iron.reduce((n,e)=>n+e.damage,0),poise:iron.reduce((n,e)=>n+e.poise,0)}};
}

/** Five paired native replays and (only for a promising action) early/late confirmation. On demand. */
export async function compareWitnessedTapes27(setup:InkSetup,tape:Tape25,pulse:Pulse){
  const ref=await run(setup,tape,'unchanged',null,pulse),cue=ref.cue;
  const stand=await run(setup,tape,'stand',cue,pulse),move=await run(setup,tape,'move',cue,pulse),
    wrong=await run(setup,tape,'mistimed',cue,pulse),idle=await run(setup,[],'hands-off',cue,pulse);
  const sharedBout=Math.min(...[ref,stand,move,wrong].map(r=>r.terminal.tick));
  const commonEnd=Math.min(sharedBout,cue?cue.until+180:0);
  const expose=(trial:Run)=>({...summarize(trial,Math.min(commonEnd,trial.terminal.tick)),
    matchedBoutUntil:Math.min(sharedBout,trial.terminal.tick),boutContacts:summarize(trial,Math.min(sharedBout,trial.terminal.tick)).standingContacts});
  const [r,s,m,w,i]=[ref,stand,move,wrong,idle].map(expose);
  const fitted=(setup.living??[]).flatMap(l=>l.study26?[{objectId:l.objectId,key:l.study26.key,sourceId:l.study26.originId}]:[]);
  const standing=fitted.some(l=>l.key==='iron-set');
  // Compare at the exact same end tick. Later trajectory loss cannot be hidden by an early clip
  // or by counting hits after one participant is already dead.
  const guard=(trial:Run)=>standing && [ref,stand].some(other=>{
    const cap=Math.min(other.terminal.tick,trial.terminal.tick);
    return [Math.min(cap,cue?cue.until+180:0),cap].some(end=>
      stanceLoss27(summarize(other,end).standingContacts,summarize(trial,end).standingContacts));
  });
  const against=(previous:ReturnType<typeof summarize>,next:ReturnType<typeof summarize>)=>useful25(improvement25(previous.terminal,next.terminal),'end',setup.enemy.hp);
  const rows={unchanged:r,stand:s,move:m,mistimed:w,'hands-off':i};
  // If doing nothing already wins, don't prescribe inputs, spending or even a timing claim.
  const outcome=async()=>{
    if(!cue)return {primary:null,reason:'no-visible-window' as const,timing:[]};
    if(r.terminal.status==='win'||i.terminal.status==='win')return {primary:null,reason:'no-additional-action-needed' as const,timing:[]};
    // Extra movement must beat both just standing and the same gesture delivered late.
    for(const [kind,candidate] of [['stand',s],['move',m]] as const){
      if(!candidate.issued||guard(kind==='stand'?stand:move)||!against(r,candidate)||!against(i,candidate)||
        kind==='move'&&(!s.issued||!w.issued||!against(s,candidate)||!against(w,candidate)))continue;
      const timing=[];
      for(const shift of [-9,9]){
        const v=await run(setup,tape,kind,cue,pulse,shift);
        // Compare physical contacts only over ticks actually reached in both arms.
        const end=Math.min(commonEnd,v.terminal.tick);
        const measured=summarize(v,end);
        if(!measured.issued || !against(r,measured)||!against(i,measured)||
          candidate.terminal.status==='win'&&measured.terminal.status!=='win'||
          kind==='move'&&(!against(s,measured)||!against(w,measured))||
          guard(v))break;
        timing.push({shift,...measured});
      }
      if(timing.length===2)return {primary:{kind,claim:candidate.terminal.status==='win'?'paired-win' as const:'paired-improvement' as const,
        input:candidate.issued},reason:null,timing};
    }
    return {primary:null,reason:guard(move)?'would-lose-standing-contact' as const:'no-reliable-gain' as const,timing:[]};
  };
  return {avoidMovingForStanding:guard(move), floor:setup.floor,enemy:setup.enemy.name,fingerprint:setup.fingerprint,fitted,cue,rows,...await outcome()};
}
