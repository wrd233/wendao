// Independent verification after npm ci. No project data or expected values are overwritten.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { closeSync, openSync } from 'node:fs';
import { mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises';
import { isAbsolute, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

assert.equal(process.versions.node.split('.')[0], '24', 'Node 24 and the original npm lock are required');
const docs = 'docs/development/V8-23A/';
const args = process.argv.slice(2);
const baseDist = args.length === 0 ? null : resolve(args[0]);
assert(args.length <= 1 && (args[0] === undefined || !args[0].startsWith('-')), 'usage: node docs/development/V8-23A/verify.mjs [baseline-dist]');
const out = await mkdtemp(join(tmpdir(), 'wendao-v823-verify-'));
assert(isAbsolute(out));
console.log('Evidence: ' + out);
const results = [];
function execute(name, exe, args, expectedError) {
  const path = join(out, name + '.log');
  const fd = openSync(path, 'wx');
  const start = performance.now();
  let child;
  try {
    child = spawnSync(exe, args, { stdio: ['ignore', fd, fd] });
  } finally { closeSync(fd); }
  if (child.error) throw child.error;
  const result = { name, code: child.status, ms: Math.round(performance.now() - start), expectedError };
  results.push(result);
  return { path, code: child.status };
}
async function run(name, file, args = [], expectedError, exe = process.execPath) {
  process.stdout.write(name + ' ... ');
  const { path, code } = execute(name, exe, [file, ...args], expectedError);
  if (expectedError) {
    assert.equal(code, 1, name + ': mutant should reject');
    assert((await readFile(path, 'utf8')).includes(expectedError), name + ': wrong failure reason; ' + path);
  } else assert.equal(code, 0, name + ' failed; ' + path);
  console.log(expectedError ? 'expected rejection' : 'pass');
}

try {
  await run('scope', docs + 'verify-scope.mjs');
  await run('startup-tables', docs + 'data-audit.mjs');
  await run('clone', docs + 'clone-audit.mjs');
  await run('clone-negative', docs + 'clone-audit.mjs', ['--negative'], 'clone.first-assignment.early-credit');
  const prior = process.env.V823_BASE_CHECKOUT ? resolve(process.env.V823_BASE_CHECKOUT) : null;
  await run('routes-and-seven-daos', docs + 'guidance-audit.mjs');
  await run('routes-negative', docs + 'guidance-audit.mjs', ['--negative'], 'guidance.real-action-landing');
  await run('tower', docs + 'tower-audit.mjs', prior ? [prior] : []);
  await run('tower-negative', docs + 'tower-audit.mjs', ['--negative'], 'tower.first19.total');
  await run('return', docs + 'return-audit.mjs', ['--out', join(out, 'return.json'), ...(prior ? ['--baseline', prior] : [])]);
  await run('return-negative', docs + 'return-audit.mjs', ['--negative'], 'receipt.garden.used');
  await run('arena', docs + 'arena-audit.mjs');
  if (prior) await run('arena-baseline', docs + 'arena-audit.mjs', ['--old-checkout', prior]);
  await run('arena-negative', docs + 'arena-audit.mjs', ['--negative'], 'arena.lu.first.new-box');
  await run('origin', docs + 'origin.mjs', ['--write', join(out, 'origin-23.json')]);
  await run('origin-negative', docs + 'origin.mjs', ['--write', join(out, 'invalid-origin.json'), '--negative'], 'origin.row[0].native-grant-delta');
  await run('journey', docs + 'journey-audit.mjs');
  await run('journey-negative', docs + 'journey-audit.mjs', ['--negative'], 'journey.ascension.verifiedEquipped');
  const chapters = (await readdir('src/data/tiandaoArcs')).filter(name => name.endsWith('.json')).sort().map(name => 'src/data/tiandaoArcs/' + name);
  await run('tiandao', 'tiandao/validate.mjs', chapters);
  await run('meridian', 'src/engine/meridianDao/audit.ts');
  await run('projection', 'docs/development/V8-13A/projection-audit.mjs');
  await run('types', 'run', ['typecheck'], undefined, 'npm');
  await run('vitest', 'run', ['test'], undefined, 'npm');
  await run('production-build', 'run', ['build'], undefined, 'npm');
  if (baseDist) await run('cold', 'docs/development/V8-22B/qa/audit-cold.mjs', [baseDist, 'dist']);
  else console.log('Cold comparison requires an independently built baseline; pass it as the optional argument.');
  console.log('Engineering checks finished. Run the per-domain and Chromium commands in handoff.md to produce scenario evidence.');
} finally {
  await writeFile(join(out, 'commands.json'), JSON.stringify({ node: process.version, baseDistCompared: !!baseDist, results }, null, 2) + '\n', { flag: 'wx' });
}
