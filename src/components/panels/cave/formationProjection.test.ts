import { describe, expect, it } from 'vitest';
import { cellCorners, cellPoint, formationLayout, hitCell, project, roadPoint, unproject } from './formationProjection';

describe('五方阵台 · 远近透视与落指共用一张底稿', () => {
  for (const [width, height] of [[1280, 800], [390, 844], [320, 568], [844, 390]]) {
    for (const size of [5, 6]) {
      it(`${width} × ${height} 的 ${size} 方阵，格心、边隙与多格奇观互逆`, () => {
        const layout = formationLayout(width, height, size);
        let maxError = 0;
        for (let i = 0; i < size ** 2; i++) {
          const col = i % size, row = Math.floor(i / size);
          expect(hitCell(layout, cellPoint(layout, i))).toBe(i);
          for (const u of [-.499, -.245, 0, .3, .499]) {
            for (const v of [-.499, -.125, 0, .4, .499]) {
              const sample = { x: col + u, y: row + v };
              const screen = project(layout, sample);
              const back = unproject(layout, screen);
              maxError = Math.max(maxError, Math.hypot(back.x - sample.x, back.y - sample.y));
              expect(hitCell(layout, screen)).toBe(i);
            }
          }
          if (col < size - 1 && row < size - 1) {
            const corners = cellCorners(layout, i, 2);
            expect(corners[2]).toEqual(cellCorners(layout, i + size + 1)[2]);
            expect(cellPoint(layout, i, 2)).toEqual(project(layout, { x: col + .5, y: row + .5 }));
          }
        }
        expect(maxError).toBeLessThan(1e-6);
        for (const q of [-.501, size - .499]) {
          expect(hitCell(layout, project(layout, { x: q, y: 1 }))).toBeNull();
          expect(hitCell(layout, project(layout, { x: 1, y: q }))).toBeNull();
        }
        expect(hitCell(layout, { x: Number.NaN, y: 0 })).toBeNull();
        for (const dx of [-1.24, 1.24]) {
          const { x } = roadPoint(layout, { x: dx, y: 0 });
          expect(x).toBeGreaterThan(0);
          expect(x).toBeLessThan(width);
        }
      });
    }
  }
});
