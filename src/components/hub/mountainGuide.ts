import { journey } from '../journeySession';
import { storyChaptersView } from '../../engine/questEngine';
import { useWorldStore } from '../../store/worldStore';
export { journey };
export { destination, titleFor, detailFor, guideFor } from '../nextStep';

export function readHome(query:NonNullable<Parameters<typeof journey.read>[0]>) {
  const home=journey.read(query);
  if(query.source!=='home'||query.tracking!=='main')return home;
  const chapter=storyChaptersView(useWorldStore.getState())[0];
  const missing=chapter.steps.filter(step=>!step.completed);
  if(chapter.won||missing.length!==1||missing[0].id!=='meditate')return home;
  return {...home,primary:journey.read({source:'chapter',target:{kind:'chapter',id:chapter.id},opening:query.opening}).primary};
}
