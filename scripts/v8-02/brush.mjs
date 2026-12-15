// Standalone CPU draw-submission probe, NOT a frame-rate claim. Run from the
// project root. Point V8_SOURCE at a clean eec2acd tree for the same input tape.
// No app, save, timers or test hook in production; all output goes to a new tmp.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build, preview } from 'vite';

const { chromium } = createRequire(import.meta.url)(process.env.PW_PATH || 'playwright');
const source = resolve(process.env.V8_SOURCE || '.', 'src');
const motion = existsSync(join(source, 'components/towerInk/motion.ts'));
const root = await mkdtemp(join(tmpdir(), 'wendao-brush-'));
console.log('Evidence:', root);
await writeFile(join(root, 'index.html'), `<!doctype html><meta charset="utf-8">
<meta name="viewport" content="width=device-width"><style>body{margin:0;background:#061414}</style>
<canvas></canvas><script type="module" src="/probe.js"></script>`);
await writeFile(join(root, 'probe.js'), `
import { createArena, inkResult, queueInput, runInkDuel, stepArena } from 'game/engine/towerInk';
import { createPainter } from 'game/components/towerInk/paint';
${motion ? "import { InkMotion } from 'game/components/towerInk/motion';" : 'const InkMotion = null;'}
const tape = new Map([
  [1, {type:'q'}], [278, {type:'guard'}], [310, {type:'move', x:1, y:0}],
  [328, {type:'dash'}], [355, {type:'move', x:0, y:0}], [390, {type:'art'}], [420, {type:'mode', mode:'auto'}],
]);
window.measure = (width, height) => {
  const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.querySelector('canvas');
  canvas.style.cssText = 'width:'+width+'px;height:'+height+'px';
  const painter = createPainter(canvas);
  painter.resize();
  const times = [], results = [], peak = { swords:0, effects:0, particles:0, labels:0 };
  let pressure;
  for (const form of ['sword','blade','thunder','gu','star']) {
    const setup = {
      floor:5, form, stance:'A', auto:false, fingerprint:'brush',
      player:{hp:1000, attack:100, defense:0, crit:0, critDamage:1.5, speed:1, dodge:0, lifesteal:0, shield:0, regen:0, cdr:0},
      enemy:{name:'玄鳞妖蟒', hp:5000, attack:40, defense:0, speed:1, boss:true, domainId:1, domain:'青林', phase:'遮'},
      pills:[], sect:0, momentum:0, revive:0, focus:false, ultimate:1,
    };
    const s = createArena(setup), motion = InkMotion && new InkMotion(s);
    painter.draw(s, quiet, motion, 0); // one-time mountain wash and glyph cache
    for (let tick = 1; tick <= 480; tick++) {
      if (tape.has(tick)) queueInput(s, tape.get(tick));
      stepArena(s);
      if (motion) motion.observe(s);
      if (tick % 2) continue;
      const start = performance.now();
      const used = painter.draw(s, quiet, motion, .5);
      times.push(performance.now() - start);
      for (const key of Object.keys(peak)) peak[key] = Math.max(peak[key], used[key]);
      if (form === 'sword' && tick === 276) pressure = structuredClone(s);
    }
    if (s.tick !== 480 || s.tally.counters !== 1 || s.tally.dashes !== 1) throw Error('input witness: ' + form);
    stepArena(s, 14400 - s.tick);
    const result = inkResult(s);
    if (JSON.stringify(result) !== JSON.stringify(runInkDuel(setup, result.tape))) throw Error('tape: ' + form);
    results.push([form, result, s.log]);
  }
  // No synthetic effects enter the measured frames or the replay comparison.
  for (let i = 0; i < 240; i++) {
    pressure.effects.push({kind:i % 4 ? '去' : '爆', start:260, end:300,
      from:{x:-1.6,y:0}, to:{x:3,y:0}, radius:1, q:false});
  }
  const stub = InkMotion && new InkMotion(pressure);
  const overload = painter.draw(pressure, quiet, stub, .5);
  times.sort((a,b) => a - b);
  const quantile = p => +times[Math.ceil(times.length * p) - 1].toFixed(3);
  return { width, height, quiet, frames:times.length, p50:quantile(.50), p95:quantile(.95),
    peak, overload, results };
};
`);
const base = { root, configFile: false, publicDir: false, logLevel: 'error' };
await build({ ...base, resolve: { alias: { game: source } } });
const server = await preview({ ...base, preview: {
  host: '127.0.0.1', port: 0, strictPort: true, open: false,
  headers: { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' },
} });
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--disable-dev-shm-usage'] });
  const report = { chromium: browser.version(), motion, profiles: [] };
  for (const [width, height, dpr, quiet] of [[1200,665,1,false], [360,668,2,false], [360,668,2,true]]) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: dpr,
      reducedMotion: quiet ? 'reduce' : 'no-preference' });
    await page.goto('http://127.0.0.1:' + server.httpServer.address().port);
    const { results, ...profile } = await page.evaluate(() => window.measure(innerWidth, innerHeight));
    const digest = createHash('sha256').update(JSON.stringify(results)).digest('hex');
    if (report.replay) assert.equal(digest, report.replay);
    report.replay = digest;
    assert.equal(profile.frames, 1200);
    assert.equal(profile.quiet, quiet);
    for (const budget of [profile.peak, profile.overload]) {
      assert(budget.swords <= 112 && budget.effects <= 40 && budget.labels <= 32);
      assert(budget.particles <= (quiet ? 0 : dpr === 2 ? 32 : 96));
    }
    assert.equal(profile.overload.swords, 112);
    assert.equal(profile.overload.effects, 40);
    assert.equal(profile.overload.particles, quiet ? 0 : dpr === 2 ? 32 : 96);
    report.profiles.push({ ...profile, dpr });
    await page.close();
  }
  const json = JSON.stringify(report, null, 2);
  await writeFile(join(root, 'brush.json'), json + '\n');
  console.log(json);
} finally {
  await browser?.close();
  await server.close();
}
