// Production in isolated browser contexts. No game imports, dev store, player data, or refreshed expectations.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { preview } from 'vite';
import { hash, now } from '../V8-13A/browser-profile.mjs';
import { connectGame } from '../V8-15B/browser-profile.mjs';
import { attachObservers } from './browser-observe.mjs';
import { muster, tower, campaign, power, economy, supply, rush } from './browser-sortie.mjs';
import { rehearsal, held } from './browser-lesson.mjs';

const phase = process.argv[2] ?? 'final';
assert(['round1', 'final'].includes(phase));
const cases = { muster, tower, campaign, rush, power, economy, supply, rehearsal, held };
const requested = process.argv.slice(3);
const lanes = requested.length ? requested : Object.keys(cases);
for (const lane of lanes) assert(Object.hasOwn(cases, lane));
const require = createRequire(import.meta.url);
const pw = process.env.PW_PATH || 'playwright';
const dist = resolve(process.env.V8_DIST || 'dist');
const assets = join(dist, 'assets');
const files = (await readdir(assets)).sort();
const chunks = files.filter(name => /^(?:Sect|WorldMap|WorldScroll|worldCampaign|sect|scene-sect)/i.test(name));
const dir = await mkdtemp(join(tmpdir(), 'v817-' + phase + '-'));
console.log('evidence', dir);
const report = {
  phase, lanes, node: process.version, playwright: require(pw+'/package.json').version, dateNow: now,
  html: hash(await readFile(join(dist, 'index.html'))), assets: hash(files.join('\n')),
  chunks: Object.fromEntries(await Promise.all(chunks.map(async name => [name,hash(await readFile(join(assets,name)))]))),
  profiles: [], errors: [], warnings: [],
};
const server = await preview({ configFile:false, publicDir:false, build:{outDir:dist},
  preview:{host:'127.0.0.1',port:0,strictPort:true,open:false} });
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
let browser;
try {
  browser = await require(pw).chromium.launch({executablePath:process.env.CHROME || undefined});
  report.chromium = browser.version();
  for (const lane of lanes) {
    console.log('begin', lane);
    await Promise.all([false,true].map(async phone => {
      const io = await connectGame({browser, origin, dir, report, phone}, lane);
      try {
        await attachObservers(io);
        await cases[lane](io);
        io.info.completed = true;
      } catch (error) {
        report.errors.push([io.info.label,lane,error.message.slice(0,440)]);
        console.error(io.info.label,lane,error.stack.slice(0,1600));
        await io.inspect().catch(() => {});
      } finally {
        await io.close();
      }
    }));
  }
  assert.deepEqual(report.errors, []);
  assert.equal(report.profiles.length,lanes.length * 2);
  const samples = report.profiles.flatMap(v => v.screens);
  const total = field => samples.reduce((n,v) => n + v[field],0);
  report.summary = {
    gestures:report.profiles.reduce((n,v) => n + v.gestures,0), contexts:report.profiles.length,
    captures:samples.length,hits:total('hits'),checked:total('checked'),
    min:Math.min(...samples.map(v => v.min).filter(Boolean)),
    issues:samples.filter(v => v.bad).map(v => v.name),
  };
  if (phase === 'final') {
    assert.equal(report.summary.checked,report.summary.hits);
    assert.deepEqual(report.summary.issues,[]);
    assert(report.summary.min >= 44);
  }
  report.completed = true;
  console.log('finished',JSON.stringify(report.summary));
} finally {
  await browser?.close();
  await server.close();
  await writeFile(join(dir,'browser-'+phase+'.json'),JSON.stringify(report,null,2)+'\n');
}
