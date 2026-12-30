import { LESSON_PEAKS, LESSON_ROADS, type LessonPage, type LessonPeak } from '../data/sectRtsTutorial';
import {
  castCommanderSkill, createSectRts, dispatchTroops, RTS_STEP, stepSectRts,
  type RtsBattle,
} from './sectRtsEngine';

export type LessonSource = Exclude<LessonPeak, 'enemy'>;
export interface SectLesson {
  readonly battle: RtsBattle;
  page: LessonPage;
  firstWing: LessonSource | null;
}

export function createSectLesson(): SectLesson {
  // Borrow only the underlying plain river terrain and normal water command.
  // The isolated army never goes through a launch or settlement store action.
  const battle = createSectRts('jade_spring', 'water', 'turtle', 0, null, undefined, { player: 1, enemy: 1 });
  const { home, west, enemy } = battle.nodes;
  battle.nodes = {
    home: { ...home, ...LESSON_PEAKS.home },
    center: { ...west, ...LESSON_PEAKS.center, id: 'center' },
    enemy: { ...enemy, ...LESSON_PEAKS.enemy },
  };
  // All three paths are direct. Derive their lengths from the same engraving
  // used by the renderer, without editing shared map or routing tables.
  const graph = battle.routeGraph;
  graph.points = Object.fromEntries(Object.entries(LESSON_PEAKS).map(([id, { x, y }]) => [id, { x, y }]));
  graph.neighbors = { home: [], center: [], enemy: [] };
  battle.groundRoutes = { home: { home: 0 }, center: { center: 0 }, enemy: { enemy: 0 } };
  for (const [a, b] of LESSON_ROADS) {
    const length = Math.hypot(graph.points[a].x - graph.points[b].x, graph.points[a].y - graph.points[b].y);
    graph.neighbors[a].push({ to: b, length });
    graph.neighbors[b].push({ to: a, length });
    battle.groundRoutes[a][b] = battle.groundRoutes[b][a] = length;
  }
  battle.sides.player.faith = 110;
  battle.nextDecision = Infinity; // the opposing order has a scripted trigger below
  return { battle, page: 'home', firstWing: null };
}

const reading = { home: 'center', center: 'enemy', enemy: 'dispatch' } as const;
export function readLessonPeak(lesson: SectLesson, peak: LessonPeak) {
  if (lesson.page !== peak) return false;
  lesson.page = reading[peak];
  return true;
}

export const lessonMarching = (page: LessonPage): boolean =>
  page === 'capture' || page === 'counter' || page === 'repel' || page === 'siege';

export function lessonSources({ page, firstWing }: SectLesson): LessonSource[] {
  if (page === 'dispatch') return ['home'];
  if (page !== 'surround') return [];
  if (firstWing) return [firstWing === 'center' ? 'home' : 'center'];
  return ['home', 'center'];
}

export const lessonTarget = (lesson: SectLesson) => lesson.page === 'dispatch' ? 'center' : 'enemy';
export const lessonRatio = (lesson: SectLesson) => lesson.page === 'dispatch' ? 0.5 : 0.75;

export function issueLessonOrder(lesson: SectLesson, from: LessonSource, to: LessonPeak) {
  if (to !== lessonTarget(lesson) || !lessonSources(lesson).includes(from)) return false;
  if (!dispatchTroops(lesson.battle, from, to, lessonRatio(lesson))) return false;
  if (lesson.page === 'dispatch') lesson.page = 'capture';
  else if (lesson.firstWing) lesson.page = 'siege';
  else lesson.firstWing = from; // no time passes while the second order is being drawn
  return true;
}

export function invokeLessonSkill(lesson: SectLesson) {
  if (lesson.page !== 'skill' || !castCommanderSkill(lesson.battle, 'major')) return false;
  lesson.page = 'repel';
  return true;
}

// Only the decision points pause. Captures, enemy losses, simultaneous arrivals
// and the final result must all be delivered by the live simulation.
export function stepSectLesson(lesson: SectLesson) {
  const { battle, page } = lesson;
  if (!lessonMarching(page)) return;
  stepSectRts(battle, RTS_STEP);
  if (battle.result) {
    lesson.page = battle.result === 'player' && page === 'siege' ? 'victory' : 'retry';
    return;
  }
  const center = battle.nodes.center;
  if (page === 'capture' && center.owner === 'player' && battle.time - center.lastCaptureTime >= 1.3) {
    lesson.page = dispatchTroops(battle, 'enemy', 'center', .75, 'enemy') ? 'counter' : 'retry';
  } else if (page === 'counter' && !battle.orders.length && battle.armies.some(a => a.side === 'enemy' && a.progress >= .48)) {
    lesson.page = 'skill';
  } else if (page === 'repel' && !battle.armies.length && !battle.orders.length && battle.time - center.lastHitAt >= .6) {
    lesson.page = center.owner === 'player' ? 'surround' : 'retry';
  }
}
