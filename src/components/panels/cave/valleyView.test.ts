import { describe, expect, it } from 'vitest';
import { VALLEYS } from '../../../data/caveDao/valleys';
import { nearestRoad, padSize, project, unproject, valleyView } from './valleyView';

describe.each([[1280, 800], [390, 844], [320, 568], [844, 390]])('护山阵图 %i × %i', (w, h) => {
  const v = valleyView(w, h);
  it('五谷阵基各得一块独立指腹大小的热区，边角也不截断', () => {
    const size = padSize(v);
    expect(size).toBeGreaterThanOrEqual(44);
    for (const map of VALLEYS) {
      const screen = map.pads.map(p => project(v, p));
      for (const [index, p] of screen.entries()) {
        expect(Math.min(p.x, p.y, w - p.x, h - p.y)).toBeGreaterThanOrEqual(size / 2);
        for (const q of screen.slice(0, index)) {
          expect(Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y)), map.name).toBeGreaterThanOrEqual(size);
        }
        const original = unproject(v, p);
        expect(original.x).toBeCloseTo(map.pads[index].x, 9);
        expect(original.y).toBeCloseTo(map.pads[index].y, 9);
      }
    }
  });

  it('沿岔道及共同末段指哪落哪，集结点不吸附至离散顶点', () => {
    let error = 0;
    for (const map of VALLEYS) for (const path of map.paths) {
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1], b = path[i];
        const p = { x: .4 * a.x + .6 * b.x, y: .4 * a.y + .6 * b.y };
        const q = nearestRoad(v, map, project(v, p));
        error = Math.max(error, Math.hypot(q.x - p.x, q.y - p.y));
      }
    }
    expect(error).toBeLessThan(1e-8);
  });

  it('偏离路心时按屏上最短距离落旗，横竖屏皆然', () => {
    const map = VALLEYS[0];
    const a = project(v, map.paths[0][2]), b = project(v, map.paths[0][3]);
    const dx = b.x - a.x, dy = b.y - a.y;
    const aim = { x: (a.x + b.x) / 2 - .2 * dy, y: (a.y + b.y) / 2 + .2 * dx };
    const actual = project(v, nearestRoad(v, map, aim));
    expect(actual.x).toBeCloseTo((a.x + b.x) / 2, 9);
    expect(actual.y).toBeCloseTo((a.y + b.y) / 2, 9);
  });
});
