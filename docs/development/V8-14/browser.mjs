// Node 24, from the checkout root after npm run build. All writes are temporary.
// Playwright and Chromium may be installed outside the checkout (see POLISH_LOG).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { preview } from 'vite';
import { connect, hash, now } from '../V8-13A/browser-profile.mjs';
import { install, importVariant } from './browser-inspect.mjs';
import { lesson, firstBattle, advanced, cross, motion, seal } from './browser-play.mjs';

const phase = process.argv[2] || 'final';
const cases = { lesson, firstBattle, advanced, cross, motion };
const selected = process.argv.slice(3);
if (selected.includes('seal')) cases.seal = seal;
assert(['round1', 'final'].includes(phase));
for (const name of selected) assert(Object.hasOwn(cases, name));
const dir = await mkdtemp(join(tmpdir(), 'v814-' + phase + '-'));
console.log('evidence', dir);
const require = createRequire(import.meta.url);
const pw = process.env.PW_PATH || 'playwright';
const dist = resolve(process.env.V8_DIST || 'dist');
const files = (await readdir(join(dist, 'assets'))).sort();
const bundles = files.filter(name => /^Sword/.test(name));
const report = {
  phase, node: process.version, playwright: require(pw + '/package.json').version, dateNow: now,
  html: hash(await readFile(join(dist, 'index.html'))), assets: hash(files.join('\n')), bundles,
  bundleHashes: Object.fromEntries(await Promise.all(bundles.map(async f => [f, hash(await readFile(join(dist, 'assets', f)))]))),
  profiles: [], errors: [], warnings: [],
};
const server = await preview({ configFile: false, publicDir: false, build: { outDir: dist },
  preview: { host: '127.0.0.1', port: 0, strictPort: true, open: false } });
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
let browser;
try {
  const outfile = join(dir, 'reader.mjs');
  await require('esbuild').build({ stdin: { contents:
    "export { decide } from './src/engine/swordDeck/audit';" +
    "export { stepBattle, legalActions, cardInfo } from './src/engine/swordDeck';" +
    "export { startTutorial, stepTutorial, tutorialGuide } from './src/engine/swordDeck/tutorial';",
    resolveDir: process.cwd() }, platform: 'node', format: 'esm', bundle: true, outfile });
  const engine = await import(pathToFileURL(outfile).href);
  browser = await require(pw).chromium.launch({ executablePath: process.env.CHROME || undefined });
  report.chromium = browser.version();
  for (const name of selected.length ? selected : Object.keys(cases)) {
    console.log('begin', name);
    await Promise.all([false,true].map(async phone => {
      const io = await connect({ browser, origin, dir, report, phone });
      try {
        await install(io, name);
        const rank = name === 'cross' ? 4 : 7;
        await io.boot(rank);
        if (name === 'advanced') await importVariant(io, 6);
        if (name === 'cross') await importVariant(io, 5);
        if (name === 'motion') await importVariant(io, 0, 'still');
        await io.use(io.sword('open-tomb'));
        await cases[name](io, engine);
      } catch (e) {
        report.errors.push([io.info.label, name, e.message.slice(0, 260)]);
        console.error(io.info.label, name, e.stack.slice(0, 1500));
        await io.inspect().catch(() => {});
      } finally { await io.close(); }
    }));
  }
  assert.deepEqual(report.errors, []);
  report.completed = true;
} finally {
  await browser?.close();
  await server.close();
  await writeFile(join(dir, 'browser-' + phase + '.json'), JSON.stringify(report, null, 2) + '\n');
}
