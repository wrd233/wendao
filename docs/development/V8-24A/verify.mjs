// Independent engineering smoke checks; only write to a new OS temp directory.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { closeSync, mkdirSync, mkdtempSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../..');
const base = '4ca73f8ef74a70dbdc642601342ebc9c16c48a4a';
const docs = relative(root, here);
const args = process.argv.slice(2);
assert(args.length === 0 || (args.length === 2 && args[0] === '--base-dist'),
  'Usage: node docs/development/V8-24A/verify.mjs [--base-dist /path/to/base/dist]');
assert.equal(process.versions.node.split('.')[0], '24', 'Node 24 is required');
const evidence = mkdtempSync(join(tmpdir(), 'wendao-v824-verify-'));
mkdirSync(join(evidence, 'samples'));
console.log('Evidence: ' + evidence);
const checks = [];
function run(name, command, args, reason) {
  const log = join(evidence, name + '.log');
  const fd = openSync(log, 'wx');
  const start = performance.now();
  try {
    process.stdout.write(name + ' … ');
    const result = spawnSync(command, args, {
      cwd: root, stdio: ['ignore', fd, fd],
      env: {...process.env, V824_VERIFY_EVIDENCE: join(evidence, 'samples')},
    });
    checks.push({name, status: result.status, signal: result.signal, expectedRejection: reason ?? null,
      elapsedMs: Math.round(performance.now() - start)});
    if (result.error) throw result.error;
    assert.equal(result.status, reason ? 1 : 0, name + ': inspect ' + log);
    if (reason) assert.ok(readFileSync(log, 'utf8').includes(reason), name + ': wrong failure reason: ' + log);
    console.log(reason ? 'rejected as expected' : 'pass');
  } finally {
    closeSync(fd);
  }
}
const node = (name, script, args = [], reason) => run(name, process.execPath, [script, ...args], reason);
try {
  run('base-ancestry', 'git', ['merge-base', '--is-ancestor', base, 'HEAD']);
  run('diff-whitespace', 'git', ['diff', '--check', base]);
  const packagePath = process.env.PACK;
  if (packagePath) run('attachment-whitelist', 'python3', [resolve(packagePath, 'check-scope.py')]);
  else console.log('Attachment scope matrix not checked: set PACK to the extracted task package.');
  // Long-form policy runs and Chromium are separate so a quick replay only
  // writes bounded synthetic samples. All negative controls must really fail.
  run('cross-domain', 'npm', ['run', 'test', '--',
    'src/engine/journeyGuidance', 'src/engine/firstJourney', 'src/engine/returnLedger',
    'src/engine/battleRewards', 'src/engine/lootReceipt.test.ts',
    'src/engine/attentionEngine.test.ts', 'src/engine/nextAction.test.ts']);
  node('guidance-routes', docs + '/guidance-audit.mjs', ['--routes-only']);
  node('reject-wrong-route', docs + '/guidance-audit.mjs', ['--wrong-route'], 'guidance.route.first_meridian.anchor');
  node('unlock-parity', docs + '/unlock-parity.mjs');
  node('return-window', docs + '/return-audit.mjs', ['--out',join(evidence,'samples','return.json')]);
  node('reject-old-box-credit', docs + '/return-audit.mjs', ['--inject','old-box'], 'return.choice.addedDuringAbsence');
  node('reject-offline-double-credit', docs + '/return-audit.mjs', ['--inject','offline-double'], 'return.duplicate.window');
  node('battle-witnesses-and-sources', docs + '/battle-audit.mjs', ['--out',join(evidence,'samples','battle')]);
  node('reject-unsupported-victory-recommendation', docs + '/battle-audit.mjs',
    ['--out',join(evidence,'samples','battle-negative'),'--negative'], 'battle.recommendation.same-enemy.actual-win');
  node('material-budget', docs + '/economy-audit.mjs', ['--out-parent',join(evidence,'samples')]);
  node('journey-quick', docs + '/journey-audit.mjs', ['--quick','--out-parent',join(evidence,'samples')]);
  if (args.length) node('same-machine-cold-closure', 'docs/development/V8-22B/qa/audit-cold.mjs', [resolve(args[1]), 'dist']);
  else console.log('Cold gate not run: first build both checkouts and pass --base-dist.');
} finally {
  writeFileSync(join(evidence, 'commands.json'), JSON.stringify({
    base, runtime: process.version, workingDirectory: docs,
    sameMachineColdAudited: args.length === 2, checks,
  }, null, 2) + '\n', {flag: 'wx'});
}
