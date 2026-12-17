// One command, immutable expectations, fresh export. --negative swaps ONE temporary expectation only.
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,copyFileSync,mkdtempSync,mkdirSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
import {root,h} from './economy-lab.mjs';
const expected=JSON.parse(readFileSync(new URL('fixtures/economy-expected.json',import.meta.url)));
if(process.argv.includes('--negative'))expected.firstLuStones++;
const out=mkdtempSync(join(tmpdir(),'wendao-economy-evidence-'));
const run=name=>JSON.parse(execFileSync(process.execPath,['docs/development/V8-22A/economy-'+name+'.mjs'],{cwd:root,encoding:'utf8',maxBuffer:5e6}));
const int=run('integration');
const artifacts=JSON.parse(readFileSync(join(int.out,'integration.json')));
for(const [i,mode] of artifacts.entries()){
  const find=label=>mode.marks.find(m=>m.label===label);
  const first=find('lu_qingsong-first'),ordinary=find('lu_qingsong-repeat');
  assert.equal(first.after.stones-first.before.stones,expected.firstLuStones,'integration.lu.first.spiritStones');
  assert.equal(first.after.queue.length,expected.oldQueueFirstWins[i],mode.policy+'.old-queue.first-win');
  assert.equal(ordinary.after.stones-ordinary.before.stones,expected.postRoundtripRematchStones,'ordinary-rematch');
  for(const [j,ex] of [[-2,expected.firstPactStones],[-1,expected.ordinaryPactStones]]){
    const m=mode.marks.at(j);assert.equal(m.after.stones-m.before.stones,ex,'lu.pact.stones');
  }
  assert(mode.sourceUnchanged && mode.invalidImportUnchanged && mode.oldCodeReopenedCandidateAndNoSecondBox);
  const dir=join(out,'save-replays',mode.policy);mkdirSync(dir,{recursive:true});
  for(const f of readdirSync(join(int.out,mode.policy)).filter(f=>f.endsWith('.json')))copyFileSync(join(int.out,mode.policy,f),join(dir,f));
}
copyFileSync(join(int.out,'integration.json'),join(out,'integration.json'));
const sim=run('sim'), report=JSON.parse(readFileSync(join(sim.out,'economy-simulation.json')));
assert.equal(report.baseline,expected.baseline);
assert.equal(report.original12000.fullResearchStreamSHA256,expected.researchBoxDigest,'21B.12000');
assert.equal(report.rawDigest,expected.pairedConditionalHistoryDigest,'economy.paired-histories');
const summary=profile=>report.comparisons.filter(x=>x.revision==='holdout'&&x.profile===profile);
assert.deepEqual(summary('golden').map(x=>x.firstUsableNewAtVictory.observed),expected.conditionalFirstUsableGolden,'gold.holdout');
assert.deepEqual(summary('golden').map(x=>x.firstMechanismAlternativeAtVictory.observed),expected.strictMechanismOfferGolden,'gold.holdout.attack-mechanism');
assert.deepEqual(summary('saturated').map(x=>x.firstUsableNewAtVictory.observed),expected.saturatedNewUsable,'saturated.holdout');
for(const f of ['economy-simulation.json','extra-trajectories.jsonl'])copyFileSync(join(sim.out,f),join(out,f));
const combat=run('combat'), view=JSON.parse(readFileSync(join(combat.out,'combat.json')));
const flip=view.counterBuilds.find(v=>v.floor===50&&v.id==='relic_ink_lantern');
assert(flip);assert.deepEqual([flip.before.ticks,flip.after.ticks],expected.towerTicksBeforeAndAfterLamp,'same-foe.lamp');
assert.equal(flip.before.reason,'slain');assert.equal(flip.after.reason,'won');
assert(view.raw.some(s=>s.mode==='auto'&&s.floor===5&&s.won));
assert(view.raw.some(s=>s.id==='relic_wooden_sword'&&s.floor===39&&s.mode==='move'&&s.won));
assert(view.summary.every(r=>r.forcedPerCombatHour===0),'banking old boxes does not require a choice');
copyFileSync(join(combat.out,'combat.json'),join(out,'combat.json'));
const index=entries=>Object.fromEntries(entries.map(n=>[n,h(readFileSync(join(out,n)))]));
const hashes=index(['integration.json','economy-simulation.json','extra-trajectories.jsonl','combat.json']);
writeFileSync(join(out,'INDEX.json'),JSON.stringify({source:'synthetic V21 only; no winner assumed in clocked combat',base:expected.baseline,sha256:hashes,
  reproduction:'node docs/development/V8-22A/economy-audit.mjs',statePath:'save-replays/{existing,direct,encounter}',historyCount:sim.conditionalHistories},null,2)+'\n');
console.log(JSON.stringify({out,conditionalHistories:sim.conditionalHistories,conditionalVictories:sim.conditionalVictories,
  freshBoxPanels:4*report.partitions.pairedScreen.count,originalBoxPanel:report.original12000.boxCount,
  clockedFights:combat.fights,matchedTurnarounds:combat.counterpairs,sha256:hashes}));
