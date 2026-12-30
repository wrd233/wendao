import type { Point, Valley } from '../../../engine/caveDao/defenseTypes';

// The map has one physical space (1000 × 750). Project it once into CSS pixels;
// dpr only ever affects rasterization. In portrait the pass runs top to bottom.
export interface ValleyView {
  width: number;
  height: number;
  portrait: boolean;
  sx: number;
  sy: number;
  left: number;
  top: number;
  unit: number;
}

export function valleyView(width: number, height: number): ValleyView {
  width = Math.max(1, width);
  height = Math.max(1, height);
  const portrait = width < height;
  // Reclaim only the outer margin on small phones. Keep every 44px pad
  // clear at 320 × 568 and 844 × 390 without scaling the touch targets.
  const top = Math.min(height * .17, portrait ? 96 : 91);
  const minField = portrait ? 409 : 294;
  const bottom = Math.min(height * .135, portrait ? 91 : 87, Math.max(0, height - top - minField));
  const left = portrait ? Math.min(width * .023, Math.max(0, (width - 320) / 2)) : width * .041;
  const sx = (width - left * 2) / (portrait ? 750 : 1000);
  const sy = (height - top - bottom) / (portrait ? 1000 : 750);
  const unit = Math.max(.52, Math.min(1.5, sx * 1.25, sy * 1.36));
  return { width, height, portrait, left, top, sx, sy, unit };
}

export function project(v: ValleyView, p: Point): Point {
  return {
    x: v.left + (v.portrait ? p.y : p.x) * v.sx,
    y: v.top + (v.portrait ? p.x : p.y) * v.sy,
  };
}

export function unproject(v: ValleyView, p: Point): Point {
  const x = (p.x - v.left) / v.sx, y = (p.y - v.top) / v.sy;
  return v.portrait ? { x: y, y: x } : { x, y };
}

export function padSize(v: ValleyView) {
  return v.portrait ? 44 : Math.max(44, 48 * v.unit);
}

// Compare in screen space, not in the stretched game's coordinate system.
// The returned point lies on an actual simulation segment, not a nearby sample.
export function nearestRoad(v: ValleyView, valley: Valley, point: Point): Point {
  let best = Infinity;
  let result = valley.paths[0][0];
  for (const path of valley.paths) {
    for (let i = 1; i < path.length; i++) {
      const a = project(v, path[i - 1]), b = project(v, path[i]);
      const dx = b.x - a.x, dy = b.y - a.y;
      const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      const x = a.x + t * dx, y = a.y + t * dy;
      const dist = (point.x - x) ** 2 + (point.y - y) ** 2;
      if (dist < best) { result = unproject(v, { x, y }); best = dist; }
    }
  }
  return result;
}
