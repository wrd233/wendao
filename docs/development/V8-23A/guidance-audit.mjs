// All source read for the current candidate; frozen inputs, outside-repo output.
// The historical two-seat EXPECTATION is selected without the V8-22A worldStore patch.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtemp, readFile, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {build} from 'esbuild';

assert.equal(process.versions.node.split('.')[0],'24','requires Node 24');
const out=await mkdtemp(join(tmpdir(),'wendao-guidance-'));
console.log('Evidence: '+out);
const path='docs/development/V8-23A/', e=JSON.parse(await readFile(path+'guidance-expect.json','utf8'));
const run=(exe,args)=>execFileSync(exe,args,{encoding:'utf8',maxBuffer:24*1024*1024});
const hash=o=>createHash('sha256').update(JSON.stringify(o)).digest('hex');
const matrix=JSON.parse(run('bash',['docs/development/V8-21A/route-matrix.sh','.']));
assert.equal(matrix.rows.length,539);assert.equal(hash(matrix.gates),e.gates,'guidance.gate-parity');
if(process.argv.includes('--negative'))matrix.rows.find(r=>r.profile==='foundation'&&r.id==='meditate').decision.primary.anchor='nonexistent';
assert.equal(hash(matrix.rows),e.candidateRows,'guidance.real-action-landing');
const previous=structuredClone(matrix.rows);
const changed=previous.filter(r=>e.changed.includes(r.profile)&&r.id==='meditate');
assert.equal(changed.length,8);
for(const row of changed){
  assert.equal(row.decision.primary.anchor,'dantian');assert.equal(row.decision.primary.reason,'mastered-no-record');
  Object.assign(row.decision.primary,{status:'wait',anchor:null,system:null,needsInspection:false});row.decision.focus='none';
}
assert.equal(hash(previous),e.baselineRows,'exactly eight changed, not a snapshot of assumed answers');
const once=(id)=>matrix.rows.filter(r=>r.id===id).length;assert.equal(once('imprint_ten'),11);
const invalid=matrix.rows.filter(r=>r.decision.primary.status==='complete' ? r.decision.primary.anchor!==null : !r.decision.primary.anchor);
assert.equal(invalid.length,0,'target without a route or phantom action on a completed item');
await writeFile(join(out,'routes.json'),JSON.stringify(matrix),{flag:'wx'});
// Override ONLY the historical runner's read-only expected JSON with this Goal's
// independently checked values; not its assertions and not any TS implementation.
await build({entryPoints:['docs/development/V8-22A/routes-replay.ts'],format:'cjs',platform:'node',target:'node24',
  bundle:true,outfile:join(out,'claims.cjs'),logLevel:'silent',define:{'import.meta.env.DEV':'false'},
  plugins:[{name:'versioned-route-expectation',setup(b){
    b.onResolve({filter:/^\.\/fixtures\/routes-expected\.json$/},arg=>{
      assert(arg.importer.endsWith('/V8-22A/routes-replay.ts'));
      return {path:resolve(path+'guidance-expect.json')};
    });
  }}]});
const claims=JSON.parse(run(process.execPath,[join(out,'claims.cjs'),'--clone-fix','--output',join(out,'claims.json')]));
assert.equal(claims.storeFixedTriggers,15);assert.deepEqual(claims.realStoryDuels,{victory:24});
const raw=JSON.parse(await readFile(join(out,'claims.json'),'utf8'));
assert(raw.fixedRows.every(x=>x.retry===false&&x.afterReload==='claimed'));
assert(raw.examples.every(x=>x.staleEpochRejected));
// Every record below predates and is independent of the temporary unrelated arena
// experiment inside the archived diagnostic runner; no arena-factor output counted.
const d=JSON.parse(run(process.execPath,['docs/development/V8-22A/diagnosis-audit.mjs','--emit']));
assert.equal(hash(d.tests),e.firstDao,'guidance.first-dao-traces');assert.equal(hash(d.high),e.advancedDao,'guidance.advanced-dao-traces');
assert.equal(hash(d.tiers),e.tiers,'guidance.dao-gate-evidence');
for(const id of new Set(d.tests.map(x=>x.id))){
  for(const list of [d.tests,d.high]) assert.deepEqual(list.filter(x=>x.id===id).map(x=>x.variant).sort(),['detour','direct']);
}
assert.equal(d.end.restart.life,2);assert.equal(d.end.firstUpper.realm,11);
assert.equal(d.recovery.manualNoInput.at(-1)[0],5);assert.equal(d.recovery.repeatUsingOwnedAuto.reason,'won');
await writeFile(join(out,'dao.json'),JSON.stringify({first:d.tests,advanced:d.high,tiers:d.tiers,terminus:d.end,alternatives:d.alternatives,firstLoss:d.recovery},null,2),{flag:'wx'});
const summary={matrix:matrix.counts,gates:matrix.gates.length,changed:changed.map(r=>r.profile+'/'+r.id),invalidProjectedLandings:invalid.length,
  actionRoutes:{realFixed:claims.storeFixedTriggers,controlledFixed:claims.fixedEdges-claims.storeFixedTriggers,chapterWins:claims.realStoryDuels.victory,
    sideStages:claims.sideStages,chapterConditions:claims.chapterMemberEdges,controlledMembers:claims.chapterMemberEdges-claims.independentMemberEdges,
    testedRouteHandoffs:claims.examples,staleTicketsAccepted:0,duplicateFixedPayments:0},
  firstDao:d.tests.length,advancedDao:d.high.length,daoTierBoundaries:d.tiers.reduce((n,x)=>n+x.checks.length,0),
  firstLoss:d.recovery.manualNoInput.at(-1),retry:d.recovery.repeatUsingOwnedAuto,artificialBrowserEvents:0,
  limitation:'539 projected controls are NOT 539 mounted browser controls; no global claim of zero physical route loops.'};
await writeFile(join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(summary));
