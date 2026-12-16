import { createHash } from 'node:crypto';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

const sha = value => createHash('sha256').update(value).digest('hex');
const bytes = value => ({ raw: value.length, gzip: gzipSync(value, { level: 9 }).length });
const order = (a, b) => a < b ? -1 : a > b ? 1 : 0;
async function inventory(directory, relative = '') {
  const paths = [];
  for (const child of await readdir(join(directory, relative), { withFileTypes: true })) {
    const path = relative ? relative + '/' + child.name : child.name;
    if (child.isDirectory()) paths.push(...await inventory(directory, path));
    else if (child.isFile()) paths.push(path);
  }
  return paths.sort(order);
}
async function buildGraph(root, output) {
  const { build } = await import(pathToFileURL(join(root, 'node_modules/vite/dist/node/index.js')).href);
  const chunks = new Map();
  const warnings = [];
  await build({
    root, configFile: join(root, 'vite.config.ts'), logLevel: 'warn',
    customLogger: {
      hasWarned: false, info() {}, error(s) { console.error(s); }, clearScreen() {},
      warn(s) { warnings.push(s); }, warnOnce(s) { warnings.push(s); },
    },
    plugins: [{
      name: 'v812-observe-production-output',
      writeBundle: { order: 'post', handler(_, bundle) {
        for (const part of Object.values(bundle)) {
          if (part.type === 'chunk') chunks.set(part.fileName, part);
        }
      } },
    }],
    build: { outDir: output, emptyOutDir: false, reportCompressedSize: false },
  });
  const html = await readFile(join(output, 'index.html'));
  const paths = new Set();
  const rootTags = /<(?:script|link)\b[^>]*(?:src|href)="\/?([^"]+\.(?:js|css))"[^>]*>/g;
  for (const hit of html.toString('utf8').matchAll(rootTags)) paths.add(hit[1]);
  for (const file of paths) {
    const chunk = chunks.get(file);
    for (const path of chunk?.imports ?? []) paths.add(path);
    for (const path of chunk?.viteMetadata?.importedCss ?? []) paths.add(path);
  }
  if (![...paths].some(name => /^assets\/mount-/.test(name))) throw new Error('Writer-locked mount preload missing');
  const totals = { js: { raw: 0, gzip: 0 }, css: { raw: 0, gzip: 0 }, html: bytes(html) };
  const files = [];
  for (const file of [...paths].sort(order)) {
    const b = await readFile(join(output, file));
    const kind = file.endsWith('.js') ? 'js' : 'css';
    const sized = bytes(b);
    for (const count of ['raw', 'gzip']) totals[kind][count] += sized[count];
    files.push({ file, ...sized });
  }
  const internetCloud = /\/src\/cloud\/(?!recovery\.ts(?:\?|$))/;
  const browserForbidden = /(?:\/node_modules\/@netlify\/|\/netlify\/functions\/|\/src\/cloud\/(?:server|protocolServer|localMiddleware)(?:[/.]))/;
  const violations = [];
  const cloudEager = [];
  const cloudDeferred = [];
  const pwaEager = [];
  const sizes = [];
  for (const [file, chunk] of chunks) {
    const ids = Object.keys(chunk.modules);
    if (ids.some(id => browserForbidden.test(id))) violations.push(file);
    if (paths.has(file) && ids.some(id => /\/src\/pwa\/index\.ts(?:\?|$)/.test(id))) pwaEager.push(file);
    if (ids.some(id => internetCloud.test(id))) (paths.has(file) ? cloudEager : cloudDeferred).push(file);
    sizes.push({ file, raw: (await readFile(join(output, file))).length });
  }
  const latest = sizes.sort((a, b) => b.raw - a.raw || order(a.file, b.file));
  const generated = await inventory(output);
  let worker = null;
  if (generated.includes('sw.js')) {
    const source = await readFile(join(output, 'sw.js'), 'utf8');
    const plan = JSON.parse(/^const edition = (\{[^\n]+\});$/m.exec(source)?.[1] ?? 'null');
    if (!plan || !/^[a-f0-9]{24}$/.test(plan.revision) || !Array.isArray(plan.shell) ||
        !Array.isArray(plan.assets) || !plan.shell.includes(plan.entry) ||
        plan.shell.some(file => !plan.assets.includes(file) || !generated.includes(file)) ||
        [...paths].some(file => !plan.shell.includes(file))) throw new Error('Invalid production offline shell');
    worker = { revision: plan.revision, shell: plan.shell.length, listedAssets: plan.assets.length };
  }
  const manifest = [];
  for (const path of generated) manifest.push(sha(await readFile(join(output, path))) + '  ' + path + '\n');
  return {
    totals, files, chunks: chunks.size, cloudEager, cloudDeferred, pwaEager, violations, worker,
    largestJs: latest[0], overLimit: latest.filter(x => x.raw > 500_000), warnings,
    htmlSha256: sha(html), distFiles: manifest.length, distManifestSha256: sha(manifest.join('')),
  };
}

if (process.argv.length !== 3) throw new Error('Usage: node docs/development/V8-12/build-audit.mjs /path/to/fixed-base-worktree');
const candidatePath = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const temp = await mkdtemp(join(tmpdir(), 'wendao-v812-graph-'));
try {
  const baseline = await buildGraph(resolve(process.argv[2]), join(temp, 'baseline'));
  const candidate = await buildGraph(candidatePath, join(temp, 'candidate'));
  const delta = Object.fromEntries(['js', 'css', 'html'].map(kind => [
    kind, Object.fromEntries(['raw', 'gzip'].map(metric => [metric, candidate.totals[kind][metric] - baseline.totals[kind][metric]])),
  ]));
  const raw = delta.js.raw + delta.css.raw;
  const passed = raw <= 0 && candidate.cloudDeferred.length > 0 &&
    !candidate.cloudEager.length && !candidate.pwaEager.length && candidate.worker !== null &&
    !candidate.violations.length && !candidate.overLimit.length &&
    !candidate.warnings.some(s => s.includes('larger than 500 kB'));
  console.log(JSON.stringify({ base: '4d8ecad68bc60f7aae824bf13afe51b7e1588f7f', node: process.version, baseline, candidate, delta, staticJsCssRawDelta: raw, passed }, null, 2));
  if (!passed) process.exitCode = 1;
} finally {
  await rm(temp, { recursive: true, force: true });
}
