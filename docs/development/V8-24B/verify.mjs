import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const dir24 = 'docs/development/V8-24B';
const dir23 = 'docs/development/V8-23B';
const BASE = '4ca73f8ef74a70dbdc642601342ebc9c16c48a4a';
const OLD145 = '3cbc2d5ff30c38b6a8d94e6e6309d270fc37038451afb6198db8c6493afc0f39';
const args = process.argv.slice(2);
const env = { ...process.env, GOMAXPROCS: process.env.GOMAXPROCS ?? '2',
  VITEST_MAX_WORKERS: process.env.VITEST_MAX_WORKERS ?? '4' };
const run = (script, values) => spawnSync(process.execPath, [script, ...values],
  { cwd: root, env, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
if (args.length === 1 && args[0] === '--negative') {
  const r = run(dir24 + '/store-proof.mjs', ['--negative']);
  process.stdout.write(r.stdout ?? '');
  process.stderr.write(r.stderr ?? '');
  process.exit(r.status ?? 2);
}
function outside(path) {
  if (!isAbsolute(path ?? '')) return false;
  const fromRoot = relative(root, resolve(path));
  return fromRoot === '..' || fromRoot.startsWith('../');
}
const options = new Map();
for (let i = 0; i < args.length; i += 2) {
  assert(['--out', '--base-dist', '--candidate-dist'].includes(args[i]) && !options.has(args[i]) &&
    isAbsolute(args[i + 1] ?? ''), 'verify.mjs [--out /absolute/external-parent] [--base-dist /abs --candidate-dist /abs] | --negative');
  options.set(args[i], args[i + 1]);
}
assert(options.has('--base-dist') === options.has('--candidate-dist'), 'provide both independent distributions');
const out = options.get('--out');
if (out) {
  assert(outside(out), 'evidence parent must be outside repository');
  mkdirSync(out, { recursive: true });
}
const dir = mkdtempSync(join(out ?? tmpdir(), 'wendao-24b-'));
const detail = [];
function gate(label, script, values = [], required = 0, reason) {
  const runResult = run(script, values);
  if (runResult.error) throw runResult.error;
  const raw = runResult.stdout ?? '';
  const log = (raw + (runResult.stderr ?? '')).replace(/data:text\/javascript;base64,[A-Za-z0-9+/=]+/g, '<bundled-module>');
  writeFileSync(join(dir, label + '.log'), log);
  assert.equal(runResult.status, required, label + ': ' + log.slice(-3500));
  if (reason) assert(log.includes(reason), label + ': wrong rejection');
  detail.push({ label, status: required, ...(reason ? { reason } : {}) });
  return raw;
}
const json = (p) => JSON.parse(readFileSync(p, 'utf8'));
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
try {
  gate('real-store-receipts', dir24 + '/store-proof.mjs', ['--out', join(dir, 'store-proof.json')]);
  gate('wrong-payment-rejected', dir24 + '/store-proof.mjs', ['--negative'], 1, 'craft-debit-not-equal-to-durable-balances');
  gate('form-and-rites', dir24 + '/forge/audit.mjs', ['--out', join(dir, 'forge')]);
  gate('repeat-housing-rejected', dir24 + '/forge/audit.mjs', ['--negative'], 1, 'source-only rethread consumed housing twice');
  gate('reload-cooldown-boundary', dir24 + '/forge/guards.mjs', [join(dir, 'forge')]);
  gate('life-rights-512', dir24 + '/life/audit.mjs', [join(dir, 'life')]);
  gate('hall-duplicate-rejected', dir24 + '/life/audit.mjs', ['--negative'], 1, 'hall-duplicate-original-floor');
  const catalog = JSON.parse(gate('authored-catalog-roundtrip', dir23 + '/performance/verify-catalog.mjs'));
  assert(catalog.passed && catalog.tables === 17 && catalog.rows === 548);
  const independent = JSON.parse(gate('independent-catalog-sharing-and-undefined', dir24 + '/performance/rebuild-catalog.mjs'));
  assert(independent.passed && independent.fingerprint === catalog.masterValueFingerprint &&
    independent.shared === 21 && independent.absent === 86);
  gate('daily-economy-200-worlds', dir24 + '/economy/audit.mjs', ['--out', join(dir, 'economy')]);
  gate('same-species-redemption', dir24 + '/economy/redemption.mjs', ['--expect', 'restored']);
  gate('fake-economy-receipt-rejected', dir24 + '/economy/audit.mjs', ['--negative'], 1, 'debit-arithmetic');
  const combat = join(dir, 'combat');
  gate('formal-battles-145-plus-472', dir24 + '/combat/audit.mjs', [combat]);
  gate('independent-event-debits', dir24 + '/combat/verify.mjs', [combat]);
  gate('corrupted-hit-damage-rejected', dir24 + '/combat/verify.mjs', [combat, '--negative'], 1, 'evidence-hit-damage-mismatch');
  assert.equal(sha(join(combat, 'candidate', 'formal-145.json')), OLD145, '145 original results must remain byte-identical');
  const matrix = json(join(combat, 'current', 'matrix.json'));
  assert(matrix.length >= 300 && json(join(combat, 'current', 'failed.json')).length > 0, 'missing paired starts or raw failures');
  const frames = join(dir, 'frame-cost.json');
  gate('three-profile-identical-logical-frames', dir24 + '/performance/frame-cost.mjs',
    [frames, join(combat, 'candidate', 'trace-net.json')]);
  const dense = json(frames);
  assert.equal(dense.modes.length, 3);
  assert(dense.modes.every(x => x.sampledBodies >= 20 && x.maxEventsPerPaint <= x.viewCap), 'power fixture too sparse or over cap');
  assert.equal(new Set(dense.modes.map(x => x.logic)).size, 1);

  if (options.has('--base-dist')) {
    const distributions = [options.get('--base-dist'), options.get('--candidate-dist')];
    const result = JSON.parse(gate('all-three-cold', dir24 + '/performance/cold-gate.mjs', distributions));
    assert(result.hardPass);
    gate('brotli-increase-rejected', dir24 + '/performance/cold-gate.mjs',
      [...distributions, '--negative-wire'], 1, 'cold-increased:brotli');
  }
  gate('focused-vitest', 'node_modules/vitest/vitest.mjs', ['run', '--maxWorkers=1', 'src/engine/natalCraft',
    'src/store/natalCraft', 'src/engine/equipmentJourney/lifetime', 'src/engine/towerInk',
    'src/engine/refiningEngine.test.ts', 'src/engine/historicalSave.test.ts', 'src/store/towerActions.test.ts']);
  const report = { ok: true, base: BASE, legacy145SHA: OLD145, matrixRows: matrix.length,
    distCompared: options.has('--base-dist'), detail };
  writeFileSync(join(dir, 'verification.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ ...report, output: out ? dir : null }, null, 2));
} finally {
  if (!out) rmSync(dir, { recursive: true, force: true });
}
