import { choosePetal, lotusPetals, lotusPositions } from './sectLotusOrders';
import { boardPoint, type BoardSize } from './sectRtsDiorama';
import type { LessonGate, LessonPeak } from '../../data/sectRtsTutorial';
import { createSectRts, RTS_STEP, setRally } from '../../engine/sectRtsEngine';
import {
  createSectLesson, invokeLessonSkill, issueLessonOrder, lessonMarching, lessonSources, lessonTarget,
  stepSectLesson, type LessonSource, type SectLesson,
} from '../../engine/sectRtsTutorial';

// The campaign and the original three-peak rehearsal share no mutable objects.
// Borrow the engraving and scripted enemy order, but seat two matched third-tier
// commanders so the regular engine, not a UI exemption, authorizes reinforcements.
export interface GuidedLesson extends SectLesson { gate: LessonGate | null }
export function createGuidedLesson(): GuidedLesson {
  const { battle: setup, page, firstWing } = createSectLesson();
  const battle = createSectRts(setup.mapId, 'water', setup.ai, 0, null, undefined, { player: 3, enemy: 3 });
  battle.sides.player.faith = setup.sides.player.faith;
  battle.nodes = setup.nodes;
  battle.routeGraph = setup.routeGraph;
  battle.groundRoutes = setup.groundRoutes;
  battle.nextDecision = setup.nextDecision;
  return { battle, page, firstWing, gate: null };
}

export const guideMoving = (lesson: GuidedLesson) => !lesson.gate && lessonMarching(lesson.page);
export const guideSources = (lesson: GuidedLesson) => lesson.gate ? [] : lessonSources(lesson);
export const guidePeak = ({ gate }: GuidedLesson) =>
  gate === 'openRally' || gate === 'openUpgrade' ? 'home' : gate === 'rallyTarget' ? 'center' : null;

export function advanceGuide(lesson: GuidedLesson) {
  if (!guideMoving(lesson)) return;
  stepSectLesson(lesson);
  const { battle, page } = lesson;
  const { home, center } = battle.nodes;
  // Don't freeze a half-faded “易主” on the new petal. The inscription
  // expires at 1.1 s, the scripted counter starts at 1.3 s.
  if (page === 'capture' && center.owner === 'player' && !home.rallyTo && battle.time - center.lastCaptureTime >= 1.12) {
    lesson.gate = 'openRally';
  } else if (page === 'skill') lesson.gate = 'openUpgrade';
}

// Integrate every fixed step regardless of paint cadence. A suspended decision
// never borrows unspent milliseconds from just before the player's input.
export function lessonFrame(lesson: GuidedLesson, deltaMs: number, carryMs: number) {
  if (!guideMoving(lesson)) return 0;
  let bank = carryMs + Math.min(160, Math.max(0, deltaMs));
  while (bank >= RTS_STEP * 1000) {
    bank -= RTS_STEP * 1000;
    advanceGuide(lesson);
    if (!guideMoving(lesson)) return 0;
  }
  return bank;
}

export function tapLessonPeak(lesson: GuidedLesson, id: LessonPeak) {
  if (guidePeak(lesson) !== id) return false;
  if (lesson.gate === 'rallyTarget') {
    if (!setRally(lesson.battle, 'home', id)) return false;
    lesson.gate = null;
  } else lesson.gate = lesson.gate === 'openRally' ? 'rally' : 'upgrade';
  return true;
}

export function closeLessonLotus(lesson: GuidedLesson) {
  if (lesson.gate === 'rally' || lesson.gate === 'rallyTarget') lesson.gate = 'openRally';
  if (lesson.gate === 'upgrade') lesson.gate = 'openUpgrade';
}

export function chooseLessonPetal(lesson: GuidedLesson, id: string) {
  if (lesson.gate !== id) return false;
  const result = choosePetal(lesson.battle, lesson.battle.nodes.home, id);
  if (result === 'target') lesson.gate = 'rallyTarget';
  else if (result === 'issued') lesson.gate = null;
  else return false;
  return true;
}

export function castLessonWave(lesson: GuidedLesson) {
  return !lesson.gate && invokeLessonSkill(lesson);
}

export function guideLotus({ battle, gate }: GuidedLesson, board: BoardSize) {
  if (gate !== 'upgrade' && gate !== 'rally') return null;
  const { home, center, enemy } = battle.nodes;
  const site = boardPoint(board, home);
  const petals = lotusPetals(battle, home).map(petal =>
    ({ ...petal, disabled: petal.disabled || petal.id !== gate }));
  const positions = lotusPositions(board, site, [boardPoint(board, center), boardPoint(board, enemy)], petals.length, true);
  return { center: site, positions, petals };
}

// Preserve the two-tap alternative. Both routes pass through the same order
// checks and no time may elapse between the first wing and the second.
export function dispatchLessonSweep(lesson: GuidedLesson, origins: ReadonlySet<string>, target: LessonPeak) {
  if (target !== lessonTarget(lesson)) return [];
  const allowed = guideSources(lesson);
  const sent: LessonSource[] = [];
  for (const id of origins) {
    const from = allowed.find(source => source === id);
    if (from && issueLessonOrder(lesson, from, target)) sent.push(from);
  }
  return sent;
}
