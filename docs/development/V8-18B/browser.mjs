// Run against a production build in a local-only preview. Capture into a
// fresh location: running the audit never replaces the evidence committed here.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { preview } from 'vite';
import { hash, now } from '../V8-13A/browser-profile.mjs';
import { openCave } from './browser-fixture.mjs';
import { observe } from './browser-observe.mjs';
import { campaign, beginner } from './browser-play.mjs';

const phase = process.argv[2] ?? 'final';
assert(['round1', 'final'].includes(phase));
const cases = { campaign, beginner };
const lanes = process.argv.length > 3 ? process.argv.slice(3) : Object.keys(cases);
for (const lane of lanes) assert(Object.hasOwn(cases, lane));
const require = createRequire(import.meta.url);
const pw = process.env.PW_PATH || 'playwright';
const dist = resolve(process.env.V8_DIST || 'dist');
const assets = join(dist, 'assets');
const files = (await readdir(assets)).sort();
const chunks = files.filter(name => /^(?:CavePanel|LivingFormation|scene-cave|InkAvgTheatre)-/.test(name));
assert(chunks.some(name => name.startsWith('LivingFormation-')), 'Build the candidate first');
const dir = await mkdtemp(join(process.env.V8_EVIDENCE || tmpdir(), 'wendao-qa-' + phase + '-'));
const report = {
  phase, lanes, node: process.version, playwright: require(pw + '/package.json').version, dateNow: now,
  html: hash(await readFile(join(dist, 'index.html'))), assets: hash(files.join('\n')),
  chunks: Object.fromEntries(await Promise.all(chunks.map(async name => [name, hash(await readFile(join(assets, name)))]))),
  profiles: [], errors: [], warnings: [],
};
console.log('evidence', dir);
const server = await preview({ configFile: false, publicDir: false, build: { outDir: dist },
  preview: { host: '127.0.0.1', port: 0, strictPort: true, open: false } });
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
let browser;
const save = () => writeFile(join(dir, 'browser-' + phase + '.json'), JSON.stringify(report, null, 2) + '\n');
try {
  browser = await require(pw).chromium.launch({ executablePath: process.env.CHROME || undefined });
  report.chromium = browser.version();
  for (const lane of lanes) {
    const play = async phone => {
      const mature = lane === 'campaign';
      const mode = mature ? (phone ? 'eco' : 'rich') : (phone ? 'rich' : 'still');
      const io = await openCave({ browser, origin, dir, report, phone }, lane, mature, mode);
      try {
        await io.profile();
        await observe(io);
        await cases[lane](io);
        io.info.ink = await io.page.evaluate(() => window.__caveInk);
        assert.equal(io.info.ink.hiddenPaints, 0);
        assert.deepEqual(io.info.ink.text, []);
        assert.deepEqual(io.info.ink.excess, []);
        io.info.complete = true;
      } catch (e) {
        report.errors.push([io.info.label, lane, e.message.slice(0, 640)]);
        console.error(io.info.label, lane, e.stack.slice(0, 1500));
        await io.inspect().catch(() => {});
        console.error(await io.state?.().catch(() => null));
      } finally {
        await io.close();
      }
    };
    if (process.env.V8_SERIAL === "1" || process.env.V8_SERIAL === lane) { await play(false); await play(true); }
    else await Promise.all([play(false), play(true)]);
    await save();
    assert.deepEqual(report.errors, []);
  }
  const images = report.profiles.flatMap(p => p.screens);
  const total = key => images.reduce((n, img) => n + img[key], 0);
  report.summary = {
    gestures: report.profiles.reduce((n, p) => n + p.gestures, 0),
    screenshots: images.length, hits: total('hits'), checked: total('checked'), cells: total('cells'),
    shortest: Math.min(...images.map(s => s.min).filter(Boolean)),
    shortestCell: Math.min(...images.map(s => s.minCell).filter(Boolean)),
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
