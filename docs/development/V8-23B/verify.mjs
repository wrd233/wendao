import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { isAbsolute, relative, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const branchRoot = 'docs/development/V8-23B';
const arg = process.argv.slice(2);
const cli = (name, values) => spawnSync(process.execPath, [name, ...values], { cwd: root,
  encoding: 'utf8', maxBuffer: 24 * 1024 * 1024 });
if (arg[0] === '--negative') {
  const bad = cli(branchRoot + '/forging/verify.mjs', ['--negative']);
  process.stdout.write(bad.stdout ?? '');
  process.stderr.write(bad.stderr ?? '');
  process.exit(bad.status ?? 2);
}
if (arg.length && (arg[0] !== '--out' || !isAbsolute(arg[1] ?? '') || !relative(root, resolve(arg[1])).startsWith('..')))
  throw Error('verify.mjs [--out <new absolute external parent> | --negative]');
const temporary = arg.length === 0;
if (!temporary) mkdirSync(arg[1], { recursive: true });
const dir = mkdtempSync(join(temporary ? tmpdir() : arg[1], 'wendao-23b-'));
const detail = [];
function gate(label, script, args = [], required = 0, rejection) {
  const r = cli(script, args);
  const raw = r.stdout ?? '', stderr = r.stderr ?? '';
  writeFileSync(join(dir, label + '.log'), raw + (stderr ? '\n' + stderr : ''));
  detail.push({ label, status: r.status, expected: required });
  assert.equal(r.status, required, `${label}: ${(stderr || raw).slice(-2600)}`);
  if (rejection) assert((raw + stderr).includes(rejection), label + ': wrong rejection reason');
  return raw;
}
try {
  gate('scoped-vitest', './node_modules/vitest/vitest.mjs', ['run', 'src/engine/natalCraft', 'src/store/natalCraft',
    'src/engine/equipmentJourney/lifetime', 'src/store/towerActions.test.ts', 'src/engine/itemProvenance', 'src/engine/towerInk/lifetime.test.ts']);
  gate('original-ownership-and-nine-rites', branchRoot + '/lifetime/audit.mjs', [join(dir, 'lifetime')]);
  gate('growth-budget-and-synergy', branchRoot + '/growth/audit.mjs', ['--out', join(dir, 'growth')]);
  gate('full-145-and-rematches', branchRoot + '/combat/audit.mjs', [join(dir, 'combat')]);
  gate('innate-and-robe', branchRoot + '/combat/carriers.mjs', [join(dir, 'combat')]);
  gate('independent-and-matched-hit-traces', branchRoot + '/combat/verify-traces.mjs', [join(dir, 'combat')]);
  gate('all-old-new-and-visible-art', branchRoot + '/art/verify.mjs');
  gate('authored-catalog-roundtrip', branchRoot + '/performance/verify-catalog.mjs');
  const routes = JSON.parse(gate('all-569-item-routes', 'docs/development/V8-22B/items/audit.mjs'));
  assert.equal(routes.audit.total, 569);
  const receipts = JSON.parse(gate('receipts-and-40-boundaries', 'docs/development/V8-22B/receipts/audit.mjs',
    ['--demo', '--export', join(dir, 'receipts')]));
  assert(receipts.ok && receipts.boundaries >= 40);
  gate('forging-materials', branchRoot + '/forging/verify.mjs', ['--out', join(dir, 'forging')]);
  gate('corrupted-double-charge-rejected', branchRoot + '/forging/verify.mjs', ['--negative'], 1, 'Negative control: equivalent forge charged the same herbs twice');
  const source = join(dir,'origin-23.json');
  gate('same-format-three-sources', branchRoot + '/origin.mjs', ['--write-example',source,join(dir,'outer-transactions.json')]);
  gate('independent-receiving-script', branchRoot + '/origin.mjs', ['--read',source]);
  gate('false-grant-rejected', branchRoot + '/origin.mjs', ['--negative',source], 1, '原有字段 ownedRelics 无法对账');
  console.log(JSON.stringify({ ok:true, baseline:'ba7ad3c705db2a4af04114c78490096149667cf3',
    scopedChecks:detail, output:temporary?null:dir },null,2));
} finally {
  if (temporary) rmSync(dir,{ recursive:true, force:true });
}
