// The renderer and actual hit tester must agree continuously, including all
// corners of every legal 2×2 footprint. No canvas required.
import assert from 'node:assert/strict';
import { cellCorners, cellPoint, formationLayout, hitCell, project, unproject }
  from '../../../src/components/panels/cave/formationProjection.ts';

const shapes = [[1280, 800], [390, 844], [320, 568], [844, 390], [1024, 768], [768, 1024]];
const tests = [];
for (const [width, height] of shapes) for (const size of [5, 6]) {
  const layout = formationLayout(width, height, size);
  let samples = 0, maxError = 0, footprints = 0, minEdge = Infinity;
  const delta = [-.499999, -.375, -.25, -.125, 0, .125, .25, .375, .499999];
  for (let i = 0; i < size * size; i++) {
    const x = i % size, y = Math.floor(i / size);
    const corners = cellCorners(layout, i);
    for (const [j, p] of corners.entries()) {
      const q = corners[(j + 1) % 4];
      assert(p.x > 0 && p.y > 0 && p.x < width && p.y < height);
      minEdge = Math.min(minEdge, Math.hypot(q.x - p.x, q.y - p.y));
    }
    for (const dx of delta) for (const dy of delta) {
      const u = x + dx, v = y + dy, p = project(layout, { x: u, y: v });
      const reverse = unproject(layout, p);
      const error = Math.hypot(u - reverse.x, v - reverse.y);
      assert(Number.isFinite(error) && error < 1e-6);
      maxError = Math.max(maxError, error);
      assert.equal(hitCell(layout, p), i);
      samples++;
    }
    if (x + 1 === size || y + 1 === size) continue;
    const block = cellCorners(layout, i, 2);
    for (const [j, index] of [i, i + 1, i + size + 1, i + size].entries())
      assert.deepEqual(block[j], cellCorners(layout, index)[j]);
    const center = unproject(layout, cellPoint(layout, i, 2));
    assert(Math.hypot(center.x - (x + .5), center.y - (y + .5)) < 1e-6);
    footprints++;
  }
  for (const i of [-.500001, size - .499999]) for (let j = 0; j < size; j++) {
    assert.equal(hitCell(layout, project(layout, { x: i, y: j })), null);
    assert.equal(hitCell(layout, project(layout, { x: j, y: i })), null);
  }
  tests.push({ width, height, size, samples, footprints, minEdge, maxError });
}
console.log(JSON.stringify({
  samples: tests.reduce((n, t) => n + t.samples, 0),
  footprints: tests.reduce((n, t) => n + t.footprints, 0),
  maxError: Math.max(...tests.map(t => t.maxError)), tests,
}, null, 2));
