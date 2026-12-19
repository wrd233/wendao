// Default is read-only and checks the native reproducible path, not a screenshot fixture.
// Explicit --evidence rechecks recorded results. It never regenerates or overwrites them.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../../', import.meta.url));
const zone = 'docs/development/V8-25B/';
const argv = process.argv.slice(2);
if (argv.includes('--negative') && argv.length !== 1) throw Error('use --negative by itself');
const cli = new Map();
if (!argv.includes('--negative')) {
  for (let i = 0; i < argv.length; i += 2) {
    assert(['--evidence','--base-dist','--candidate-dist'].includes(argv[i]) && !cli.has(argv[i]));
    assert(isAbsolute(argv[i + 1] ?? ''), 'physical absolute evidence or distribution path required');
    cli.set(argv[i], realpathSync(argv[i+1]));
  }
}
assert.equal(cli.has('--base-dist'),cli.has('--candidate-dist'),'supply both independently built distributions');
const base = '2aa5b7a2642f356beebad39e4a5ac1768a948130';
let facts = [];
function call(label, file, args=[], options={}) {
  const result = spawnSync(process.execPath, [file, ...args], {
    cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
    env: {...process.env, GOMAXPROCS:process.env.GOMAXPROCS??'2', ...options.env},
  });
  if(result.error) throw result.error;
  const log = ((result.stdout ?? '') + (result.stderr ?? '')).replace(/data:text\/javascript;base64,[a-zA-Z0-9+/=]+/g,'<bundled-module>');
  assert.equal(result.status,options.code??0,label+'\n'+log.slice(-6000));
  if (options.cause) assert(log.includes(options.cause), label + ' rejected for the wrong reason');
  facts.push({label,status:result.status,...(options.cause&&{negative:options.cause})});
  return {log,stdout:result.stdout};
}
if (argv.includes('--negative')) {
  const x=call('wrong original',zone+'identity-witness.mjs',['--negative'],{code:1,cause:'wrong-participating-original'});
  console.error(x.log.trim());
  process.exit(1);
}
call('F5 real Store identity, release and verified award',zone+'identity-witness.mjs');
call('negative rejects assigning use to the wrong original',zone+'identity-witness.mjs',['--negative'],{code:1,cause:'wrong-participating-original'});
call('native appearance and same opponent event contracts',zone+'api/verify.mjs');
call('compact native life receipts',zone+'life/verify.mjs');
call('compact paired experimental receipt',zone+'matrix/check-record.mjs');
call('compact two-round Chromium results',zone+'browser/verify.mjs');
call('all 407 shared key names and values',zone+'perf/vocabulary.mjs');
call('all 17 canonical catalogue tables','docs/development/V8-24B/performance/rebuild-catalog.mjs');
const ev=cli.get('--evidence');
if (ev) {
  const d=relative(root,resolve(ev));
  assert(d==='..'||d.startsWith('../'),'raw evidence must be outside the repository');
  call('actual two-round Chromium input and watches',zone+'browser/verify.mjs',[],{env:{V825_BROWSER_EVIDENCE:join(ev,'browser')}});
  call('actual eight-direction hit and break ablations',zone+'battle/verify.mjs',[join(ev,'battle')]);
  call('bad poise claim is rejected',zone+'battle/verify.mjs',[join(ev,'battle'),'--negative'],{code:1,cause:'false-pressure-witness'});
  call('original lifetime, 512 choice paths and 100 lives',zone+'life/verify.mjs',[join(ev,'life')]);
  call('life audit rejects rewritten recipient',zone+'life/verify.mjs',[join(ev,'life'),'--negative'],{code:1,cause:'F5-use-not-earned-by-sealed-original'});
  call('paid growth and old equipment trade-offs',zone+'growth/verify.mjs',['--evidence',join(ev,'growth')]);
  call('growth audit rejects altered debit',zone+'growth/verify.mjs',['--evidence',join(ev,'growth'),'--negative'],{code:1,cause:'growth-debit-not-durable'});
  call('sealed paired fixed and held-out boundary',zone+'matrix/verify.mjs',[join(ev,'matrix')]);
  call('raw V21 and real signed battle event proof',zone+'api/verify.mjs',[join(ev,'api')]);
}
if (cli.has('--base-dist')) {
  const proof=call('unchanged synchronous requests, no growth and no 500k chunk',
    'docs/development/V8-22B/qa/audit-cold.mjs',[cli.get('--base-dist'),cli.get('--candidate-dist')]);
  const j=JSON.parse(proof.stdout);
  assert(j.rawPass&&j.chunkPass&&j.candidate.files.length===j.baseline.files.length);
  facts.push({label:'release sizes',base:[j.baseline.bytes,j.baseline.gzip,j.baseline.brotli],
    candidate:[j.candidate.bytes,j.candidate.gzip,j.candidate.brotli], requests:j.candidate.files.length,
    largestJS:j.candidate.maxJS.bytes,delta:j.delta});
}
console.log(JSON.stringify({ok:true,base,rawEvidenceCompared:!!ev,check:facts},null,2));
