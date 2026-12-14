import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, run, sha, withSnapshot } from './snapshot.mjs';

const PROBE = join(import.meta.dirname, 'probe.mjs');
const docs = join(ROOT, 'docs/development/G01');
const cases = join(docs, 'cases.json');
const keys = join(docs, 'keys.csv');
const text = path => readFileSync(path, 'utf8');

export async function regress(ctx, output) {
  console.error('[G01] isolated real-engine runs, rollback and negative control');
  const expected = text(cases);
  const master = JSON.parse(expected);
  const inventory = text(keys);
  async function sample(dir, expectedFile = cases, allowFailure = false) {
    mkdirSync(dir);
    return run(ctx, process.execPath, [PROBE, 'sample', dir, expectedFile, keys], { allowFailure });
  }

  // Re-read identical inputs in distinct processes. Timings and paths are never golden fields.
  await sample(output);
  const repeat = join(ctx.temp, 'repeat');
  await sample(repeat);
  const digest = path => sha(readFileSync(path));
  const actual = digest(join(output, 'cases.json'));
  assert.equal(digest(join(repeat, 'cases.json')), actual, 'Non-deterministic engine readback');
  assert.equal(digest(join(repeat, 'keys.csv')), digest(join(output, 'keys.csv')));

  // Change only our temporary expected file. The same probe must fail for this exact field.
  const needle = 'behavior.qi.tick100x100ms';
  master.behavior.qi.tick100x100ms += 1;
  const altered = join(ctx.temp, 'changed-expectation.json');
  writeFileSync(altered, JSON.stringify(master), { flag: 'wx' });
  const negative = await sample(join(ctx.temp, 'negative'), altered, true);
  const mismatch = negative.log.split('\n').find(line => line.startsWith('Error: Mismatch ' + needle + ':'));
  assert(negative.code === 1 && mismatch, 'Negative control failed to identify ' + needle + ': ' + negative.log.slice(-800));
  writeFileSync(altered, expected);
  const restored = join(ctx.temp, 'restored');
  await sample(restored, altered);
  assert.equal(digest(join(restored, 'cases.json')), actual);
  assert.equal(text(cases), expected, 'Read-only expectations changed');
  assert.equal(text(keys), inventory, 'Read-only key list changed');

  await run(ctx, process.execPath, [PROBE, 'restart', output]);
  const cold = JSON.parse(text(join(output, 'restart.json')));
  ctx.proof.regression = {
    cases: 'cases.json', inventory: 'keys.csv', cleanRuns: 2, identical: true,
    observedSHA256: actual, keysSHA256: digest(join(output, 'keys.csv')),
    comparison: { decimalToleranceAbs: 1e-8, integerExact: true },
    negative: { field: needle, delta: 1, exit: negative.code, mismatch, restoredExit: 0 },
    cold,
  };
  return text(join(output, 'fixtures/entrusted-v21.json'));
}

if (process.argv[1] && realpathSync(process.argv[1]) === import.meta.filename) {
  assert.equal(process.argv.length, 2, 'node tools/baseline/regress.mjs');
  const result = await withSnapshot(async ctx => {
    await regress(ctx, join(ctx.temp, 'actual'));
    return ctx.proof;
  });
  console.log(JSON.stringify({ status: 'regression-passed', ...result }, null, 2));
}
