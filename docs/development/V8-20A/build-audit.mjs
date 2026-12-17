// Rebuild the pinned tree and candidate with the same lockfile installation.
// Based on V8-17's Rollup probes; follow static imports, never lazy routes.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, readdir, stat, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync, constants } from 'node:zlib';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
async function filesUnder(outDir, prefix = '') {
  const files = [];
  for (const entry of await readdir(join(outDir, prefix), { withFileTypes: true })) {
    const path = prefix + entry.name;
    if (entry.isDirectory()) files.push(...await filesUnder(outDir, path + '/'));
    else if (entry.isFile()) files.push(path);
  }
  return files.sort();
}
const auditOne = async (root, outDir, touched) => {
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
      name: 'v820a-audit-graph',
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
  const slice = /\/src\/(?:components\/panels\/(?:GearPanel|WeaponHall|BuildChanges|TalentsPanel|LawsPanel|MeridianPanel|star\/|meridian\/)|engine\/cultivationDisclosure\.ts)/;
  // Keep query strings: ?url exports only a route hint, not the scene rules.
  const sourceName = id => id.slice(id.indexOf('/src/') + 1);
  const modules = part => Object.keys(part.modules).filter(id => id.includes('/src/'));
  const eager = [...graph].filter(([file]) => paths.has(file)).flatMap(([, part]) => modules(part));
  const eagerCultivation = [...new Set(eager.filter(id => slice.test(id)).map(sourceName))].sort();
  const lazyCultivation = [...graph].filter(([file, part]) => !paths.has(file) && modules(part).some(id => slice.test(id)))
    .map(([file]) => file).sort();
  const touchedEager = [...new Set(eager.map(sourceName).filter(id =>
    touched.has(id.split('?')[0])) )].sort();
  const chunks = await Promise.all([...graph.keys()].map(async (file) => ({ file, raw: (await stat(join(outDir, file))).size })));
  chunks.sort((a, b) => b.raw - a.raw || a.file.localeCompare(b.file, 'en'));
  const dist = await filesUnder(outDir);
  const manifest = [];
  for (const f of dist) manifest.push(sha(await readFile(join(outDir, f))) + '  ' + f + '\n');
  return {
    htmlSha256: sha(html), distManifestSha256: sha(manifest.join('')), distFiles: dist.length,
    initial: { js: { raw: total('js', 'raw'), gzip: total('js', 'gzip') }, css: { raw: total('css', 'raw'), gzip: total('css', 'gzip') }, html: Buffer.byteLength(html), htmlGzip: gzipSync(html, { level: constants.Z_BEST_COMPRESSION }).length, files: list },
    eagerCultivation, lazyCultivation, touchedEager, largestJs: chunks[0], over500k: chunks.filter(({ raw }) => raw > 500_000), warnings,
  };
};

const root = resolve(import.meta.dirname, '../../..');
const pinnedBase = 'e3e0b2ba61b1450a9144c4093c91240fef9ef2a3';
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
assert(['', '--files-only'].includes(process.argv[2] ?? '') && process.argv.length < 4,
  'node docs/development/V8-20A/build-audit.mjs [--files-only]');
git('merge-base', '--is-ancestor', pinnedBase, 'HEAD');
const paths = [...new Set([
  ...git('diff', '--name-only', '--no-renames', '-z', pinnedBase).split('\0'),
  ...git('ls-files', '--others', '--exclude-standard', '-z').split('\0'),
].filter(Boolean))].sort();
const allowed = /^(?:src\/(?:data\/(?:glossary|daoLadder)\.ts|engine\/(?:glossaryEngine|cultivationDisclosure)(?:\.test)?\.ts|components\/(?:glossary\/.+|hub\/HubMountain\.tsx|layout\/(?:DaoLadderSheet|SingularityEntry|GoalCompass)\.tsx|modals\/(?:QuestScrollSheet|DaoClueRow|SceneIntroSheet)\.tsx|panels\/(?:(?:GearPanel|WeaponHall|BuildChanges|TalentsPanel|LawsPanel|MeridianPanel)\.tsx|gearFlow\.css|(?:star|meridian)\/.+))|styles\/scene-(?:gear|talents|laws|meridian)\.css)|docs\/development\/V8-20A\/.+)$/;
const violations = paths.filter(file => !allowed.test(file));
assert.deepEqual(violations, [], 'Files outside V8-20A: ' + violations.join(', '));
const source = paths.filter(file => file.startsWith('src/'));
const ticket = { pinnedBase, node: process.version, violations, source };
if (process.argv[2] === '--files-only') {
  console.log(JSON.stringify({ ...ticket, paths }, null, 2));
} else {
  const scratch = await mkdtemp(join(tmpdir(), 'v820a-closure-'));
  try {
    // No checkout, fetch, package installation, ref change or write to the baseline.
    const archive = join(scratch, 'base.tar');
    const baseRoot = join(scratch, 'pinned');
    await mkdir(baseRoot);
    git('archive', '--format=tar', '--output=' + archive, pinnedBase);
    execFileSync('tar', ['-xf', archive, '-C', baseRoot]);
    await symlink(join(root, 'node_modules'), join(baseRoot, 'node_modules'), 'dir');
    const touched = new Set(source);
    const base = await auditOne(baseRoot, join(scratch, 'base'), touched);
    const candidate = await auditOne(root, join(scratch, 'candidate'), touched);
    const a = base.initial, b = candidate.initial;
    const delta = {
      jsRaw: b.js.raw - a.js.raw, cssRaw: b.css.raw - a.css.raw, htmlRaw: b.html - a.html,
      jsGzip: b.js.gzip - a.js.gzip, cssGzip: b.css.gzip - a.css.gzip, htmlGzip: b.htmlGzip - a.htmlGzip,
    };
    delta.totalGzip = delta.jsGzip + delta.cssGzip + delta.htmlGzip;
    const newEager = candidate.eagerCultivation.filter(id => !base.eagerCultivation.includes(id));
    delta.totalRaw = delta.jsRaw + delta.cssRaw + delta.htmlRaw;
    const passed = !newEager.length && candidate.lazyCultivation.length > 0
      && !candidate.over500k.length && !candidate.warnings.length
      && delta.totalRaw <= 1024 && delta.totalGzip <= 1024;
    console.log(JSON.stringify({ ...ticket, base, candidate, delta, newEager, passed }, null, 2));
    if (!passed) process.exitCode = 1;
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}
