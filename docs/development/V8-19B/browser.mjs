// Run from the repo root, against production files. No dev server, store injection,
// fake combat frames, or browser profile from a player. Output is always fresh.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { preview } from 'vite';
import { hash, now } from '../V8-13A/browser-profile.mjs';
import { openCave } from '../V8-18B/browser-fixture.mjs';

async function baseline(io) {
  const { observe } = await import('../V8-18B/browser-observe.mjs');
  await observe(io);
  await io.snap('entry');
  await io.use('[data-cave-entry]');
  await io.at('[data-formation][data-lesson-step="1"]').waitFor();
  await io.snap('lesson');
  await io.use('[data-action=skip-lesson]');
  await io.at('[data-formation][data-lesson-step="0"]').waitFor();
  const initial = await io.state();
  assert.equal(initial.phase, 'arrange');
  io.step('prebuilt', { size: initial.size, towers: initial.points.filter(Boolean).length, hearts: initial.hp });
  await io.snap('opening');
  await io.use('[data-action=start]');
  await io.page.waitForFunction(() => +document.querySelector('[data-formation]').dataset.tick >= 58);
  await io.snap('combat', 0);
}

const phase = process.argv[2] || 'final';
assert(['baseline', 'round1', 'final', 'probe'].includes(phase));
const cases = phase === 'baseline' ? { baseline } : (await import('./browser-play.mjs')).cases;
const lanes = process.argv.length > 3 ? process.argv.slice(3) : Object.keys(cases);
for (const lane of lanes) assert(Object.hasOwn(cases, lane), lane);
const require = createRequire(import.meta.url);
const pw = process.env.PW_PATH || 'playwright';
const dist = resolve(process.env.V8_DIST || 'dist');
const assets = join(dist, 'assets');
const files = (await readdir(assets)).sort();
const chunks = files.filter(name => /^(?:CavePanel|LivingFormation|scene-cave|InkAvgTheatre|Valley|Campaign|CaveDefense|Mountain|Formation|Guard|Defense|Kingdom)/.test(name));
assert(chunks.some(name => name.startsWith('CavePanel-')), 'Build the candidate first');
const dir = await mkdtemp(join(process.env.V8_EVIDENCE || tmpdir(), 'wendao-valley-' + phase + '-'));
const report = {
  phase, lanes, node: process.version, playwright: require(pw + '/package.json').version, dateNow: now,
  html: hash(await readFile(join(dist, 'index.html'))), assets: hash(files.join('\n')),
  chunks: Object.fromEntries(await Promise.all(chunks.map(async name => [name, hash(await readFile(join(assets, name)))]))),
  profiles: [], errors: [], warnings: [],
};
console.log('evidence', dir);
const server = await preview({ configFile: false, publicDir: false, build: { outDir: dist },
  preview: { host: '127.0.0.1', port: Number(process.env.V8_PORT || 0), strictPort: true, open: false } });
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
let browser;
const save = () => writeFile(join(dir, 'browser-' + phase + '.json'), JSON.stringify(report, null, 2) + '\n');
try {
  browser = await require(pw).chromium.launch({ executablePath: process.env.CHROME || undefined });
  report.chromium = browser.version();
  for (const lane of lanes) {
    const play = async phone => {
      const mature = lane !== 'entry';
      const mode = lane === 'entry' ? 'still' : phone ? 'eco' : 'rich';
      const io = await openCave({ browser, origin, dir, report, phone }, lane, mature, mode);
      try {
        await io.profile();
        await cases[lane](io);
        io.info.complete = true;
      } catch (e) {
        report.errors.push([io.info.label, lane, e.message.slice(0, 660)]);
        console.error(io.info.label, lane, e.stack.slice(0, 2000));
        await io.inspect().catch(() => {});
        console.error(await io.state?.().catch(() => null));
      } finally {
        await io.close();
      }
    };
    if (process.env.V8_SCREEN) await play(process.env.V8_SCREEN === 'phone');
    else if (process.env.V8_SERIAL) { await play(false); await play(true); }
    else await Promise.all([play(false), play(true)]);
    await save();
    assert.deepEqual(report.errors, []);
  }
  const images = report.profiles.flatMap(p => p.screens);
  const total = key => images.reduce((n, img) => n + (img[key] ?? 0), 0);
  report.summary = {
    gestures: report.profiles.reduce((n, p) => n + p.gestures, 0),
    screenshots: images.length, hits: total('hits'), checked: total('checked'), pads: total('pads'),
    shortest: Math.min(...images.map(s => s.min).filter(Boolean)),
    issues: images.filter(s => s.problems).map(s => s.name),
  };
  console.log(JSON.stringify(report.summary));
  if (phase === 'final') assert.deepEqual(report.summary.issues, []);
  report.complete = true;
} finally {
  await browser?.close();
  await server.close();
  await save();
}
