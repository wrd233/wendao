import { createLessonSession24, type LessonHandle24 } from '../../engine/journeyGuidance/lessonSession';
import { journey } from '../journeySession';
import { useWorldStore } from '../../store/worldStore';

export const lessons = createLessonSession24(useWorldStore.getState, journey);
export function mountLesson(id: LessonHandle24['id'], entity?: string, host?: LessonHandle24['system']) {
  const result = lessons.request(id, entity);
  if (!result.ok) return;
  const t = result.ticket;
  if (lessons.mount(t, { system: host ?? t.system, mounted: true, entity }) === 'ready') return t;
}
export function openPoint(id: string, perform: () => void) {
  const ticket = mountLesson('meridian', id);
  if (!ticket) return perform();
  lessons.observe(ticket, { verb: ticket.verb, entity: id }, perform);
}

export function inhaleOnce(perform: () => void) {
  const s = useWorldStore.getState();
  if (s.mainQuest.meditate === 'complete' || s.mainQuest.meditate === 'claimed') return perform();
  const ticket = mountLesson('breath');
  if (!ticket) return perform();
  lessons.observe(ticket, { verb: ticket.verb }, perform);
}
