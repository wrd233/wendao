// Independent Chromium audit of the opening dynamic canvas (not DOM / HUD
// placement, later transient captions or markings in the cached landscape).
// Reads real labels in CSS pixels, no V21 fixture, server or temporary bundle.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const require = createRequire(import.meta.url);
const pw = process.env.PW_PATH || 'playwright';
const { outputFiles } = await build({
  write: false, bundle: true, platform: 'browser', format: 'iife', globalName: 'diorama',
  absWorkingDir: root, stdin: {
    resolveDir: root, loader: 'ts',
    contents: [
      "export { RTS_MAP_IDS } from './src/data/sectRts';",
      "export { createSectRts } from './src/engine/sectRtsEngine';",
      "export { drawSectRts, dioramaBoard, displayedTroops } from './src/components/sect/sectRtsCanvas';",
    ].join('\n'),
  },
});

const browser = await require(pw).chromium.launch({ executablePath: process.env.CHROME || undefined });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 844 }, deviceScaleFactor: 1 });
  await page.setContent('<style>body{margin:0}</style><canvas></canvas>');
  await page.addScriptTag({ content: outputFiles[0].text });
  const measurements = await page.evaluate(async () => {
    await document.fonts.ready;
    const { RTS_MAP_IDS, createSectRts, drawSectRts, dioramaBoard, displayedTroops } = window.diorama;
    const canvas = document.querySelector('canvas');
    const c = canvas.getContext('2d');
    const labels = [];
    const draw = c.fillText.bind(c);
    c.fillText = (text, x, y, width) => {
      // Troop seals are painted inside nested translations and local scale.
      // Observe the browser transform rather than repeating the layout logic.
      const m = c.getTransform();
      const p = m.transformPoint({ x, y });
      const cssWidth = Math.min(width ?? Infinity, c.measureText(text).width) * Math.hypot(m.a, m.b);
      if (c.textAlign !== 'center' || c.textBaseline !== 'middle') throw new Error('需复查题签锚点：' + text);
      labels.push({ text, x: p.x, y: p.y, width: cssWidth });
      draw(text, x, y, width);
    };
    const failures = [];
    const dimensions = [[1280, 800], [390, 844], [320, 600], [844, 390]];
    const boards = dimensions.map(([width, height]) => {
      canvas.width = width; canvas.height = height;
      const stats = { width, height, layouts: 0, seals: 0, totalLabels: 0,
        garrisonMismatch: 0, outOfBounds: 0, digitCollisions: 0, closestAlignedGap: Infinity };
      for (const id of RTS_MAP_IDS) {
        const board = dioramaBoard(width, height, id);
        const r = createSectRts(id, 'metal');
        const motion = { now: 1620, ripples: new Map(), nodes: new WeakMap(), impact: null,
          sealWave: null, sovereignWave: null, reduced: false, eco: false };
        labels.length = 0;
        drawSectRts(c, board, r, null, null, .5, null, null, null, null, motion);
        const digits = labels.filter(item => /^\d+$/.test(item.text));
        const expected = Object.values(r.nodes).map(n => String(displayedTroops(n.troops))).sort();
        const actual = digits.map(v => v.text).sort();
        const fail = (kind, detail) => {
          stats[kind]++;
          if (failures.length < 8) failures.push({ id, width, height, kind, detail });
        };
        if (expected.join() !== actual.join()) fail('garrisonMismatch', { expected, actual });
        stats.layouts++; stats.seals += digits.length; stats.totalLabels += labels.length;
        for (const l of labels) {
          if (![l.x, l.y, l.width].every(Number.isFinite) || l.x - l.width / 2 < 0 ||
            l.x + l.width / 2 > width || l.y - 8 < 0 || l.y + 8 > height) fail('outOfBounds', l);
          for (const d of digits) {
            if (l === d || Math.abs(l.x - d.x) >= (l.width + d.width) / 2 + 3) continue;
            const gap = Math.abs(l.y - d.y);
            stats.closestAlignedGap = Math.min(stats.closestAlignedGap, gap);
            if (gap < 15) fail('digitCollisions', [l, d]);
          }
        }
      }
      stats.closestAlignedGap = +stats.closestAlignedGap.toFixed(3);
      return stats;
    });
    return { boards, failures };
  });
  const { boards, failures } = measurements;
  const result = {
    scope: '开战时动态层兵印与题签，不含地形注字、操作玉印及后续战况跳字',
    rule: '实绘文字宽度各向外合计留三像素，横向相交时中心纵距至少十五像素；上下边界留八像素',
    node: process.version, playwright: require(pw + '/package.json').version, chromium: browser.version(),
    boards, layouts: boards.reduce((n, v) => n + v.layouts, 0), seals: boards.reduce((n, v) => n + v.seals, 0),
    failures,
  };
  console.log(JSON.stringify(result, null, 2));
  assert.deepEqual(failures, []);
  assert.equal(result.layouts, 4 * 42);
  assert.equal(result.seals, 4 * 916);
} finally {
  await browser.close();
}
