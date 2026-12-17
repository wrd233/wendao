// Run from a checkout at the pinned baseline plus this feature. No output file
// is ever opened for writing. Geometry is measured in CSS, not backing pixels.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const base = '7439fdd3e7099cbaa8518e01f854e14d8f8d23c6';
const root = fileURLToPath(new URL('../../../', import.meta.url));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const frozen = [
  'data/sectRtsMaps', 'data/sectRts', 'data/sectRtsRelics', 'engine/sectRtsEngine',
  'engine/sectRtsBridge', 'engine/sectRtsTutorial', 'engine/saveEngine', 'types/game', 'utils/powerProfile',
].map(file => 'src/' + file + '.ts').concat(['package.json', 'package-lock.json']);
const checks = Object.fromEntries(frozen.map(path => {
  const old = execFileSync('git', ['show', base + ':' + path], { cwd: root, maxBuffer: 4194304 });
  const actual = readFileSync(root + path);
  assert(actual.equals(old), '非本轮文件发生变化：' + path);
  return [path, sha(actual)];
}));

// esbuild is already pinned by the application lock. Load the actual app
// functions without DOM, React, a temporary TS project or a second renderer.
const { outputFiles } = await build({
  write: false, bundle: true, platform: 'node', format: 'esm', absWorkingDir: root,
  stdin: {
    resolveDir: root, loader: 'ts', contents: [
      "export { RTS_MAP_IDS, rtsMap } from './src/data/sectRts';",
      "export { createSectRts, dispatchTroops, stepSectRts, RTS_STEP } from './src/engine/sectRtsEngine';",
      "export * from './src/components/sect/sectRtsDiorama';",
      "export { radialPositions } from './src/components/sect/sectLotusOrders';",
      "export { SectRtsFrames } from './src/components/sect/sectRtsPresentation';",
      "export { SectRtsStageClock } from './src/components/sect/sectRtsStageClock';",
      "export { setPowerMode, powerProfile } from './src/utils/powerProfile';",
    ].join('\n'),
  },
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const round = n => +n.toFixed(6);

function geometry(width, height) {
  const metrics = {
    width, height, maps: game.RTS_MAP_IDS.length, peaks: 0, hitChecks: 0,
    roads: 0, samples: 0, flowers: 0, petals: 0,
    minGap: Infinity, minEdge: Infinity, minRoadToOtherPeak: Infinity, minBend: Infinity,
    minPetalEdge: Infinity, minPetalGap: Infinity, maxInverseError: 0, maxRoadError: 0,
  };
  for (const id of game.RTS_MAP_IDS) {
    const board = game.dioramaBoard(width, height, id);
    const scale = game.nodeVisualScale(board);
    const map = game.rtsMap(id);
    const original = JSON.stringify(map);
    const nodes = Object.values(game.createSectRts(id, 'earth').nodes);
    const points = Object.fromEntries(nodes.map(n => [n.id, game.boardPoint(board, n)]));
    for (const node of nodes) {
      const p = points[node.id];
      metrics.peaks++;
      metrics.minEdge = Math.min(metrics.minEdge, p.x, p.y, width - p.x, height - p.y);
      metrics.maxInverseError = Math.max(metrics.maxInverseError, distance(node, game.boardToWorld(board, p)));
      const gap = Math.min(...nodes.filter(n => n !== node).map(n => distance(points[n.id], p)));
      metrics.minGap = Math.min(metrics.minGap, gap);
      assert(gap > Math.max(44, 70 * scale), id + ':' + node.id + ' 峰距不足');
      for (const [dx, dy] of [[0, 0], [22, 0], [-22, 0], [0, 22], [0, -22]]) {
        assert.equal(game.hitNode(nodes, board, { x: p.x + dx, y: p.y + dy })?.id, node.id, id);
        metrics.hitChecks++;
      }
      // Include the four-petal stress case even for sites that cannot build.
      for (let count = 1; count <= 4; count++) {
        const fan = game.radialPositions(board, node, nodes, count);
        assert.equal(fan.length, count);
        metrics.flowers++;
        for (const a of fan) {
          metrics.petals++;
          metrics.minPetalEdge = Math.min(metrics.minPetalEdge, a.x, a.y, width - a.x, height - a.y);
          for (const b of fan) if (a !== b) metrics.minPetalGap = Math.min(metrics.minPetalGap, distance(a, b));
        }
      }
    }
    const sites = { ...map.waypoints, ...Object.fromEntries(map.nodes.map(n => [n.id, n])) };
    for (const [u, v] of map.edges) {
      const a = sites[u], b = sites[v];
      const p = game.boardPoint(board, a), q = game.boardPoint(board, b);
      const nearby = nodes.filter(n => n.id !== u && n.id !== v).map(n => points[n.id]);
      let arc = 0, separation = Infinity;
      metrics.roads++;
      assert.deepEqual(game.roadPoint(board, a, b, 0), p);
      assert.deepEqual(game.roadPoint(board, a, b, 1), q);
      for (let sample = 0; sample <= 100; sample++) {
        const t = sample / 100;
        const r = game.roadPoint(board, a, b, t);
        const reverse = game.roadPoint(board, b, a, 1 - t);
        metrics.samples++;
        metrics.maxRoadError = Math.max(metrics.maxRoadError, distance(r, reverse));
        arc = Math.max(arc, Math.abs((r.x - p.x) * (q.y - p.y) - (r.y - p.y) * (q.x - p.x)) / distance(p, q));
        for (const site of nearby) separation = Math.min(separation, distance(site, r));
      }
      metrics.minBend = Math.min(metrics.minBend, arc);
      metrics.minRoadToOtherPeak = Math.min(metrics.minRoadToOtherPeak, separation);
      assert(separation > 32 * scale, id + ':' + u + '→' + v + ' 山道侵入旁峰');
    }
    assert.equal(JSON.stringify(map), original);
  }
  assert(metrics.maxInverseError < 1e-6 && metrics.maxRoadError < 1e-6);
  assert(metrics.minEdge > 22 && metrics.minBend > .25);
  assert(metrics.minPetalEdge >= 25 && metrics.minPetalGap >= 50);
  return Object.fromEntries(Object.entries(metrics).map(([key, value]) => [key, round(value)]));
}

function battle() {
  const b = game.createSectRts('jade_spring', 'water');
  assert(game.dispatchTroops(b, 'home', 'west', .75));
  return b;
}

// Inject a 120 Hz host; no wall-clock or synthetic claim about device fps.
// The Chromium harness also injects document.hidden plus visibilitychange.
function render(mode, speed, reference) {
  game.setPowerMode(mode);
  const profile = game.powerProfile();
  const b = battle(), clock = new game.SectRtsStageClock();
  const queue = new Map();
  let request = 0, paints = 0, frames = 0, hidden = false, now = 0;
  clock.reset(now, speed);
  const loop = new game.SectRtsFrames({
    requestAnimationFrame(fn) { queue.set(++request, fn); return request; },
    cancelAnimationFrame(id) { queue.delete(id); },
  }, {
    covered: () => hidden, wake: () => clock.rebase(now),
    frame(time, paint) { clock.advance(b, time); frames++; if (paint) paints++; },
  });
  const duration = 12000 / speed;
  loop.sync();
  for (let i = 0; i <= duration * .12; i++) {
    const batch = [...queue.values()];
    queue.clear();
    now = i * 1000 / 120;
    for (const fn of batch) fn(now);
  }
  hidden = true;
  loop.sync();
  assert.equal(queue.size, 0);
  const serialized = JSON.stringify(b);
  assert.equal(sha(serialized), sha(reference), mode + ' 战况不一致');
  assert.equal(paints, duration * profile.fps / 1000 + 1);
  return { mode, speed, dprCeiling: profile.dpr, wallMs: duration, frames, paints, hiddenPending: queue.size, stateSha256: sha(serialized) };
}

const reference = battle();
for (let i = 0; i < 600; i++) game.stepSectRts(reference, game.RTS_STEP);
const power = ['rich', 'eco', 'still'].flatMap(mode => [1, 1.5, .75].map(rate => render(mode, rate, JSON.stringify(reference))));
const boards = [geometry(1280, 800), geometry(390, 844)];
console.log(JSON.stringify({ base, node: process.version, checks, boards, power }, null, 2));
