import type { WorldLandmark } from './worldProjection';

type Viewport = Pick<HTMLElement, 'scrollWidth' | 'scrollHeight' | 'clientWidth' | 'clientHeight'>;
type Point = Pick<WorldLandmark, 'x' | 'y'>;
export type ScrollMark = { id: string; left: number; top: number; width: number; height: number };

/** Scale world coordinates, not the touch targets. Clamp at the edge to keep
 * the mountain painting continuous even when tapping one of the outer gates. */
export function worldPan(view: Viewport, point: Point) {
  const axis = (fraction: number, paper: number, extent: number) =>
    Math.max(0, Math.min(paper - extent, paper * fraction - extent / 2));
  return {
    left: axis(point.x / 1200, view.scrollWidth, view.clientWidth),
    top: axis(point.y / 660, view.scrollHeight, view.clientHeight),
  };
}

/** If our letter was read or a frontier changed, don't restore a dead corner. */
export function restorePan(view: Viewport, point: WorldLandmark, mark?: ScrollMark) {
  return mark && mark.id === point.id && mark.width === view.clientWidth && mark.height === view.clientHeight
    ? { left: mark.left, top: mark.top } : worldPan(view, point);
}

export function adjacent(group: WorldLandmark[], current: WorldLandmark, step: -1 | 1) {
  return group[(group.indexOf(current) + group.length + step) % group.length];
}
