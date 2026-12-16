import type { MeridianAct } from '../../engine/meridianDao/records';

// Only the titles sit on the shelf; the spoken score travels with the theatre.
export const meridianShelf = [
  { act: 1, title: '寒潭一缕', opens: '寒潭初寂', place: '初折' },
  { act: 2, title: '第八日，有人来救', opens: '遗迹七日', place: '二折' },
  { act: 3, title: '寒潭入周天', opens: '寒潭入周天', place: '终折' },
] as const satisfies ReadonlyArray<{ act: MeridianAct; title: string; opens: string; place: string }>;
