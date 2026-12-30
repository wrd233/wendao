import {type createLessonSession24, type LessonHandle24} from '../../engine/journeyGuidance/lessonSession';
import {startArenaEncounter} from './arena';

type Session=ReturnType<typeof createLessonSession24>;
/** Use in the scene in place of startArenaEncounter; presentation and payouts are
 * unchanged. Capture the credited receipt BEFORE the caller closes the real duel. */
export function openTaughtArena24(session:Session, lesson:LessonHandle24, id:Parameters<typeof startArenaEncounter>[0],
  host:Parameters<typeof startArenaEncounter>[1],pacts:Parameters<typeof startArenaEncounter>[2]=[]) {
  let complete:(()=>string)|null=null;
  let verdict:string='unstarted';
  const handle=startArenaEncounter(id,{...host,onEnd:(outcome,proof)=>{
    verdict=complete?.()??'not-observed';
    host.onEnd?.(outcome,proof);
  }},pacts);
  if(!handle)return null;
  complete=session.watchArena(lesson,id,handle);
  return {...handle,lessonResult:()=>verdict};
}
