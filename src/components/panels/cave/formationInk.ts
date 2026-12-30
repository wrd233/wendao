import type { Point } from './formationProjection';

export type Brush = CanvasRenderingContext2D;
export type Pigment = CanvasGradient | string;
export const TAU = Math.PI * 2;
export const GILT = '#f8d68b', JADE = '#82f4cf', VERMILION = '#ff9279', INK = '#081a1d';
export const COLORS = {
  water: '#84dafa', wood: '#91edaf', fire: '#ff9366', earth: '#f0c279',
  metal: '#f9ebb3', none: '#d4abff',
};
export const elementGlyph = { water: '水', wood: '木', fire: '火', earth: '土', metal: '金', none: '虚' };
export const serif = '"Songti SC", "Noto Serif CJK SC", "Noto Serif SC", serif';

// Scenery has its own repeatable grain. Never consume the simulation stream.
export function grain(seed: number) {
  let n = seed;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}

export function gradient(c: Brush, start: number, end: number, ...colors: string[]) {
  const g = c.createLinearGradient(0, start, 0, end);
  colors.forEach((color, index) => g.addColorStop(index / (colors.length - 1), color));
  return g;
}

export function contour(c: Brush, points: readonly Point[], fill?: Pigment, edge?: Pigment, weight = 1) {
  c.beginPath();
  for (const p of points) c.lineTo(p.x, p.y);
  if (fill) {
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  }
  if (edge) {
    c.lineWidth = weight;
    c.strokeStyle = edge;
    c.stroke();
  }
}

export function line(c: Brush, a: Point, b: Point, stroke: Pigment, weight = 1) {
  c.beginPath();
  c.moveTo(a.x, a.y);
  c.lineTo(b.x, b.y);
  c.strokeStyle = stroke;
  c.lineWidth = weight;
  c.stroke();
}

export function shape(c: Brush, d: string, fill?: Pigment, stroke?: Pigment, weight = 1) {
  const p = new Path2D(d);
  if (fill) {
    c.fillStyle = fill;
    c.fill(p);
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = weight;
    c.stroke(p);
  }
}

export function oval(c: Brush, x: number, y: number, rx: number, ry: number, fill?: Pigment, edge?: Pigment, weight = 1, angle = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, TAU);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (edge) { c.strokeStyle = edge; c.lineWidth = weight; c.stroke(); }
}

export function wash(c: Brush, x: number, y: number, rx: number, ry: number, tone: string) {
  c.save();
  c.translate(x, y);
  c.scale(rx, ry);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, tone);
  g.addColorStop(1, tone.slice(0, 7) + '00');
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

// Eight trigrams in the order of the earlier heavens. Each line is either one
// continuous cut or two broken cuts. This is also the mouth of the beam.
export function trigrams(c: Brush, x: number, y: number, rx: number, ry: number, color: string) {
  c.save();
  c.translate(x, y);
  c.scale(rx / 100, ry / 100);
  c.fillStyle = color;
  for (const sign of [7, 3, 5, 1, 0, 4, 2, 6]) {
    for (let k = 0; k < 3; k++) {
      const v = -96 + k * 7;
      if (sign & (1 << k)) c.fillRect(-17, v, 34, 4);
      else { c.fillRect(-17, v, 14, 4); c.fillRect(3, v, 14, 4); }
    }
    c.rotate(TAU / 8);
  }
  c.restore();
}
