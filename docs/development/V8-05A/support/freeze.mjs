// Reproducible single build per round. Vite only sees a fresh external
// directory. The report lists every byte served by Chromium.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readdir, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const phase = process.argv[2];
if (!['probe', 'round1', 'final'].includes(phase)) throw new Error('Choose probe, round1 or final');
const root = await mkdtemp(join(process.env.V8_TMP || tmpdir(), 'v805a-build-' + phase + '-'));
const target = join(root, 'dist');
console.log('V8_DIST=' + target);
const output = execFileSync('npm', ['run', 'build', '--', '--outDir', target, '--emptyOutDir'],
  { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
await writeFile(join(root, 'build.log'), output);
console.log(output.split('\n').slice(-8).join('\n'));
let largest = 0;
for (const file of await readdir(target, { recursive: true })) {
  if (/\.js$/.test(file)) largest = Math.max(largest, (await stat(join(target, file))).size);
}
if (!largest || largest > 500_000) throw new Error('Unexpected largest JS chunk: ' + largest);
console.log('Largest JS chunk:', largest, 'bytes');
process.env.V8_DIST = target;
const { manifest } = await import('./driver.mjs');
const hashes = await manifest();
await writeFile(join(root, 'build-sha256.txt'), hashes);
console.log(hashes.trim().split('\n').length, 'files · manifest', createHash('sha256').update(hashes).digest('hex'));
