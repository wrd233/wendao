import { mkdtemp, readFile, stat, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync, constants } from 'node:zlib';

const auditOne = async (root, outDir) => {
  const { build } = await import(pathToFileURL(join(root, 'node_modules/vite/dist/node/index.js')).href);
  const graph = new Map();
  const warnings = [];
  await build({
    root,
    configFile: join(root, 'vite.config.ts'),
    logLevel: 'warn',
    customLogger: {
      hasWarned: false, info() {}, error(message) { console.error(message); },
      warn(message) { warnings.push(message.replace(/\u001b\[[\d;]*m/g, '')); },
      warnOnce(message) { this.warn(message); }, clearScreen() {}, hasErrorLogged() { return false; },
    },
    plugins: [{
      name: 'v811-audit-graph',
      writeBundle: {
        order: 'post',
        handler(_, bundle) {
          for (const [file, output] of Object.entries(bundle)) {
            if (output.type === 'chunk') graph.set(file, output);
          }
        },
      },
    }],
    build: { outDir, emptyOutDir: false, reportCompressedSize: false },
  });
  const html = await readFile(join(outDir, 'index.html'), 'utf8');
  const paths = new Set(
    [...html.matchAll(/(?:<script\b[^>]* src|<link\b[^>]* href)="\/?([^"]+\.(?:js|css))"/g)].map((match) => match[1]),
  );
  // The entry HTML also preloads the writer-gated mount, so both entry
  // surfaces are already in the root set. We never follow a dynamic import.
  for (const file of paths) {
    const part = graph.get(file);
    for (const child of part?.imports ?? []) paths.add(child);
    for (const css of part?.viteMetadata?.importedCss ?? []) paths.add(css);
  }
  if (![...paths].some((file) => /(?:^|\/)mount-/.test(file))) throw Error('mount preloads missing');
  const list = [];
  for (const file of [...paths].sort()) {
    const bytes = await readFile(join(outDir, file));
    list.push({ file, raw: bytes.length, gzip: gzipSync(bytes, { level: constants.Z_BEST_COMPRESSION }).length });
  }
  const classify = (file) => file.endsWith('.js') ? 'js' : 'css';
  const total = (ext, metric) => list.filter((x) => classify(x.file) === ext).reduce((n, x) => n + x[metric], 0);
  const slice = /\/src\/(?:engine|data|components)\/(?:meridianDao|panels\/meridian)\//;
  const importsMeridian = (part) => Object.keys(part.modules).some((module) => slice.test(module));
  const eagerMeridian = [...graph].filter(([file, part]) => paths.has(file) && importsMeridian(part)).map(([file]) => file);
  const lazyMeridian = [...graph].filter(([file, part]) => !paths.has(file) && importsMeridian(part)).map(([file]) => file);
  const chunks = await Promise.all([...graph.keys()].map(async (file) => ({ file, raw: (await stat(join(outDir, file))).size })));
  chunks.sort((a, b) => b.raw - a.raw || a.file.localeCompare(b.file, 'en'));
  return {
    initial: { js: { raw: total('js', 'raw'), gzip: total('js', 'gzip') }, css: { raw: total('css', 'raw'), gzip: total('css', 'gzip') }, html: Buffer.byteLength(html), files: list },
    eagerMeridian, lazyMeridian, largestJs: chunks[0], over500k: chunks.filter(({ raw }) => raw > 500_000), warnings,
  };
};

if (process.argv.length !== 3) throw Error('node docs/development/V8-11/build-audit.mjs /path/to/pinned-base-checkout');
const temporary = await mkdtemp(join(tmpdir(), 'v811-build-audit-'));
try {
  const base = await auditOne(resolve(process.argv[2]), join(temporary, 'base'));
  const candidate = await auditOne(resolve(dirname(fileURLToPath(import.meta.url)), '../../..'), join(temporary, 'candidate'));
  const jsDelta = candidate.initial.js.raw - base.initial.js.raw;
  const cssDelta = candidate.initial.css.raw - base.initial.css.raw;
  const delta = { jsRaw: jsDelta, cssRaw: cssDelta, jsGzip: candidate.initial.js.gzip - base.initial.js.gzip,
    cssGzip: candidate.initial.css.gzip - base.initial.css.gzip, htmlRaw: candidate.initial.html - base.initial.html };
  // First-screen weight is the raw sum of HTML and its static CSS/JS;
  // disclose component deltas. In particular Rollup's lazy URL table may
  // shift even when deferred gameplay modules are absent entirely.
  delta.totalRaw = delta.htmlRaw + jsDelta + cssDelta;
  console.log(JSON.stringify({ node: process.version, base, candidate, delta }, null, 2));
  if (candidate.eagerMeridian.length || !candidate.lazyMeridian.length || candidate.over500k.length ||
      candidate.warnings.some(w => w.includes('larger than 500 kB')) || delta.totalRaw > 0) process.exitCode = 1;
} finally {
  await rm(temporary, { recursive: true, force: true });
}
