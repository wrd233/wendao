// Node 24. Build two independent entries with the project's real production
// configuration. The probe file never appears in the game graph or its dist.
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build, preview, version } from 'vite';
import { battles } from './battles.mjs';

const root = resolve(import.meta.dirname, '../../../../..');
const temp = await mkdtemp(join(tmpdir(), 'wendao-boot-'));
const dist = join(temp, 'app');
const options = { root, logLevel: 'warn' };
const expected = ['data/sectRts.ts', 'data/towerBestiary.ts', 'engine/combat/combatForm.ts',
  'engine/combat/runRules.ts', 'engine/sectRtsBridge.ts'];

function inspect(output) {
  const files = new Map(output.map(item => [item.fileName, item]));
  const html = files.get('index.html').source;
  const json = html.match(/<script id="scene-hints" type="application\/json">([^<]*)<\/script>/)?.[1];
  assert(json, 'Missing inert scene hints');
  const hints = JSON.parse(json);
  const eager = [...html.matchAll(/<link rel="(?:modulepreload|preload)"[^>]*href="\/([^"]+)"/g)].map(m => m[1]);
  const chunks = output.filter(item => item.type === 'chunk');
  const entry = chunks.find(c => c.isEntry);
  assert(entry && !entry.imports.length, 'The lock entry must remain stand-alone');
  const gate = chunks.find(c => c.moduleIds.some(id => id.endsWith('/src/mount.tsx')));
  assert(gate && entry.dynamicImports.includes(gate.fileName), 'Mount must be locked and dynamically imported');
  const startup = new Set([gate.fileName]);
  for (const name of startup) {
    const c = files.get(name);
    if (c.type !== 'chunk') continue;
    for (const file of c.imports) if (file !== entry.fileName) startup.add(file);
    for (const css of c.viteMetadata.importedCss) startup.add(css);
  }
  assert.deepEqual(new Set(eager), startup, 'Preload exactly the static closure');
  const scenes = [];
  for (const chunk of chunks) {
    assert(Buffer.byteLength(chunk.code) <= 500000, 'Oversize: ' + chunk.name);
    for (const id of chunk.moduleIds.filter(x => x.endsWith('?scene'))) {
      assert(!startup.has(chunk.fileName) && !chunk.isEntry, 'Lazy rules entered the startup graph');
      scenes.push(id.split('/src/').at(-1).replace(/\?scene$/, ''));
    }
  }
  assert.deepEqual(scenes.sort(), expected, 'Only audited pure rule files may have scene views');
  for (const route of ['gear','combat','cave','alchemy','meridian','world','book','intro']) {
    assert(hints[route]?.length, 'No priority hints for ' + route);
    for (const url of hints[route]) {
      assert(url.startsWith('/assets/') && files.has(url.slice(1)) && !startup.has(url.slice(1)) &&
        url.slice(1) !== entry.fileName && /\.(js|css)$/.test(url), 'Unexpected priority hint: ' + url);
    }
  }
  return {
    eager: [...startup].map(name => files.get(name).type === 'chunk' ? files.get(name).name : 'CSS'),
    jsByScene: Object.fromEntries(Object.entries(hints).map(([k,v]) => [k,v.filter(x => x.endsWith('.js')).length])),
    hintsGzip: gzipSync(json).length, scenes,
  };
}

try {
  const { output } = await build({ ...options, build: { outDir: dist, emptyOutDir: false } });
  const graph = inspect(output);
  const parity = join(temp, 'parity');
  await build({ ...options, build: {
    outDir: parity, copyPublicDir: false, emptyOutDir: false,
    rollupOptions: {
      input: join(import.meta.dirname, 'exports.mjs'), external: ['node:assert/strict'],
      preserveEntrySignatures: 'strict', output: { entryFileNames: 'probe.mjs' },
    },
  }});
  const { default: tests } = await import(pathToFileURL(join(parity, 'probe.mjs')).href);
  const server = await preview({ ...options, configFile: false, build: { outDir: dist },
    preview: { host: '127.0.0.1', port: 0, open: false } });
  try {
    const played = await battles('http://127.0.0.1:' + server.httpServer.address().port);
    console.log(JSON.stringify({ node: process.version, vite: version, graph, tests, played }, null, 2));
  } finally { await server.close(); }
} finally { await rm(temp, { recursive: true, force: true }); }
