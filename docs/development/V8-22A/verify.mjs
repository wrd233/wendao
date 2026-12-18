// Owner's single entry point after npm ci. Run on Node 24 from a clean independent checkout.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

assert.equal(process.versions.node.split('.')[0], '24');
assert(process.argv.length<=3,'usage: node docs/development/V8-22A/verify.mjs [absolute-baseline-dist]');
const out=await mkdtemp(join(tmpdir(),'wendao-v8-22a-check-'));
console.log('Evidence: '+out);
const node=process.execPath, docs='docs/development/V8-22A/';
async function run(name,exe,args,expectedError) {
  process.stdout.write(name+' ... ');
  const path=join(out,name+'.log');
  const log=createWriteStream(path,{flags:'wx'});
  const code=await new Promise((ok,reject)=>{
    const child=spawn(exe,args,{stdio:['ignore','pipe','pipe']});
    child.once('error',reject);
    for(const stream of [child.stdout,child.stderr])stream.pipe(log,{end:false});
    child.once('close',status=>log.end(()=>ok(status)));
  });
  if(expectedError) {
    assert.equal(code,1,name+' must reject a mutated run');
    assert((await readFile(path,'utf8')).includes(expectedError),name+' failed for the wrong reason, see '+path);
  } else assert.equal(code,0,name+' failed, see '+path);
  console.log(expectedError?'expected rejection':'pass');
}
const chapters=(await readdir('src/data/tiandaoArcs')).filter(n=>n.endsWith('.json')).sort().map(n=>'src/data/tiandaoArcs/'+n);
await run('scope',node,[docs+'verify-scope.mjs']);
await run('types','npm',['run','typecheck']);
await run('vitest','npm',['run','test']);
await run('tiandao',node,['tiandao/validate.mjs',...chapters]);
await run('meridian',node,['src/engine/meridianDao/audit.ts']);
await run('projection',node,['docs/development/V8-13A/projection-audit.mjs']);
if (process.argv[2]) {
  await run('production-build','npm',['run','build']);
  await run('cold',node,['docs/development/V8-21A/audit-cold.mjs',resolve(process.argv[2]),'dist']);
} else await run('production-build','npm',['run','build']);
await run('routes',node,[docs+'routes-audit.mjs']);
await run('clone-counterfactual',node,[docs+'routes-audit.mjs','--clone-fix']);
for(const [name,field] of [['drop-intent','held.intent'],['repay','duplicate.fixed'],
  ['forge-victory','receipt.is-not-victory']])
  await run('routes-negative-'+name,node,[docs+'routes-audit.mjs','--negative='+name],field);
await run('disclosure',node,[docs+'disclosure-audit.mjs']);
for(const [name,field] of [['forget-explicit','explicit.pursuit-not-opening'],
  ['infer-practice','intro.receipt-not-skill'],['reuse-visit','save.epoch-cutoff']])
  await run('disclosure-negative-'+name,node,[docs+'disclosure-audit.mjs','--mutant='+name],field);
await run('return',node,[docs+'return-audit.mjs']);
await run('return-negative',node,[docs+'return-audit.mjs','--negative'],'eight-hours.stones');
await run('diagnosis',node,[docs+'diagnosis-audit.mjs']);
await run('diagnosis-negative',node,[docs+'diagnosis-audit.mjs','--negative'],'protect.keepOriginalLetter');
await run('economy',node,[docs+'economy-audit.mjs']);
await run('economy-negative',node,[docs+'economy-audit.mjs','--negative'],'integration.lu.first.spiritStones');
await run('journey',node,[docs+'journey-suite.mjs','--out',join(out,'journey-data')]);
await writeFile(join(out,'complete.json'),JSON.stringify({node:process.version,passed:true,coldCompared:!!process.argv[2]})+'\n',{flag:'wx'});
console.log('All required engineering checks passed. Browser replay commands: '+docs+'BROWSER.md');
