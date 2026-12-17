import type { GameState } from '../../types/game';
import { sectDisclosure } from '../sect/sectRtsPresentation';
import type { WorldLandmark, projectWorld } from './worldProjection';

export { hasSectRtsTutorialMark } from '../sect/sectRtsPresentation';

type Atlas = ReturnType<typeof projectWorld>;

/** Only choose where the scroll opens. A school known before founding, an
 * older character's home and every explicit visit retain their real gates. */
export function campaign(state: GameState, { landmarks, news }: Atlas) {
  const { tier, founded } = sectDisclosure(state);
  const home = landmarks.find(p => p.kind === 'home')!;
  const urgent = news.tone === 'red' || news.id === 'clone:letters';
  const marching = landmarks.find(p => p.route.system === 'sect' && p.route.sheet === 'sect:expedition');
  const frontier = landmarks.find(p => p.kind === 'vein' && p.tone === 'gold');
  const recruit = founded && !state.sect.disciples.length;
  const activeSchool = landmarks.find(p => p.route.system === 'school' && p.route.schoolId === state.activeSchoolId);
  const school = landmarks.filter(p => p.kind === 'school' && p.tone === 'gold')
    .sort((a, b) => b.priority - a.priority)[0];
  const first = !founded || recruit ? home : frontier ?? home;
  const focus = urgent || home.locked ? news : marching ??
    (tier === 1 ? first : tier === 2 ? school ?? frontier ?? news : frontier ?? news);
  return { tier, focus, recruit, school, activeSchool };
}

/** A named seal for the active thread, a quiet crest for distant hills.
 * Filters explicitly requested by the player always reveal every name. */
export function quietSeal(point: WorldLandmark, { tier, focus, school, activeSchool }: ReturnType<typeof campaign>) {
  if (point.tone === 'red' || point.id === focus.id || point.id === 'clone:letters' || point.kind === 'home') return false;
  if (point.locked) return true;
  if (point.kind === 'school') {
    if (point.id === activeSchool?.id) return false;
    return tier === 1 || (tier === 2 ? point.id !== school?.id : point.tone !== 'gold');
  }
  if (point.kind === 'vein') return tier === 1 || point.tone === 'ink';
  return point.kind === 'clone' && point.tone !== 'jade';
}
