import type { SchoolId } from '../../data/schools';
import type { SceneSheet, WorldRoute } from '../layout/sceneRouting';

// Keep the shell's route resolver independent of the lazy quest/scene engines.
/** A disciple goes straight to their own hall, visitors see the gate. */
export function sheetForWorldVisit(route: WorldRoute, activeSchoolId: SchoolId | null): SceneSheet | null {
  if (route.system === 'school' && route.schoolId && route.schoolId !== activeSchoolId) {
    return `school:detail:${route.schoolId}`;
  }
  return 'sheet' in route ? route.sheet ?? null : null;
}
