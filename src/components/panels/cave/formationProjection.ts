// Coordinates are CSS pixels relative to the stage, independent of the backing
// bitmap and the device pixel ratio. Integer x and y identify cell centres.
export interface Point { x: number; y: number }

export interface FormationLayout {
  width: number;
  height: number;
  size: number;
  cx: number;
  cy: number;
  cellWidth: number;
  cellHeight: number;
  perspective: number;
  roadX: number;
  roadY: number;
}

export function formationLayout(width: number, height: number, size: number): FormationLayout {
  const aspect = width / Math.max(1, height);
  // On a phone lift the camera to trade foreshortening for usable back-row cells.
  // On a short desktop leave space for both the ridge above and the hand below.
  const tilt = Math.max(.64, Math.min(.99, 1.15 - .32 * aspect));
  const span = Math.min(width * .765, height * .495 / tilt);
  return {
    width, height, size, cx: width * .5, cy: height * .43,
    cellWidth: span / size, cellHeight: span * tilt / size,
    perspective: .095 / size,
    roadX: Math.min(width * .453, span * .813),
    roadY: Math.min(height * .327, span * tilt * .714),
  };
}

export function project(l: FormationLayout, point: Point): Point {
  const mid = (l.size - 1) * .5;
  const v = point.y - mid;
  const depth = 1 / (1 - v * l.perspective);
  return { x: l.cx + (point.x - mid) * l.cellWidth * depth, y: l.cy + v * l.cellHeight * depth };
}

export function unproject(l: FormationLayout, point: Point): Point {
  const mid = (l.size - 1) * .5;
  const h = (point.y - l.cy) / l.cellHeight;
  const depth = 1 + h * l.perspective;
  return { x: (point.x - l.cx) / (l.cellWidth * depth) + mid, y: h / depth + mid };
}

export function hitCell(l: FormationLayout, point: Point): number | null {
  const raw = unproject(l, point);
  const col = Math.floor(raw.x + .5), row = Math.floor(raw.y + .5);
  return col >= 0 && col < l.size && row >= 0 && row < l.size ? col + row * l.size : null;
}

export function cellPoint(l: FormationLayout, index: number, span = 1): Point {
  const half = (span - 1) / 2;
  return project(l, { x: index % l.size + half, y: Math.floor(index / l.size) + half });
}

export function cellCorners(l: FormationLayout, index: number, span = 1, inset = 0): Point[] {
  const x = index % l.size - .5 + inset, y = Math.floor(index / l.size) - .5 + inset;
  const d = span - inset * 2;
  return [
    project(l, { x, y }), project(l, { x: x + d, y }),
    project(l, { x: x + d, y: y + d }), project(l, { x, y: y + d }),
  ];
}

// Convert the engine's common circular path into a rounded mountain circuit.
// The entrance gradient compresses outside the ring on narrow screens so that
// even the first enemy is targetable and visible at the beginning of the pass.
export function roadPoint(l: FormationLayout, point: Point): Point {
  const { x, y } = point;
  const radius = Math.hypot(x, y);
  if (!radius) return { x: l.cx, y: l.cy };
  const rounded = radius / (x ** 6 + y ** 6) ** (1 / 6);
  // Tuck the gate spurs inside the horizon without changing circuit progress.
  const outer = Math.max(0, radius - 1.048) / .192;
  const xRoom = Math.max(0, Math.min(.118, (l.width / 2 - 24) / l.roadX - 1.048));
  const yRoom = Math.max(0, Math.min(.115, (l.cy - 73) / l.roadY - 1.048));
  const horizontal = 1 - outer * (.192 - xRoom) / radius;
  const vertical = 1 - outer * (.192 - yRoom) / radius;
  return { x: l.cx + l.roadX * x * rounded * horizontal, y: l.cy + l.roadY * y * rounded * vertical };
}
