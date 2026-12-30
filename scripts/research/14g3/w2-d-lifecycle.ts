// W2-D entry: current-source metadata + deterministic profile pairs (stdout = JSON).
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {REINCARNATION_ARTIFACTS, ARTIFACT_UPGRADE_CRYSTAL_COST, MAX_ARTIFACT_STARS} from '../../../src/data/playerLoopContract'
import {GRAND_ABYSS_START} from '../../../src/data/grandTowerContract'
import {runLifecycle,PROFILES,artifactComparison,type Profile} from './models/lifecycle'
const git=(...a:string[])=>execFileSync('git',a,{encoding:'utf8'}).trim()
const pin='14891402409462bacffde61cc5507634e59dd128',tree=git('rev-parse','HEAD:src')
const sourceCommit=tree===git('rev-parse',pin+':src')?pin:git('rev-parse','HEAD')
const seeds=[17,42,73], profiles=Object.keys(PROFILES) as Profile[]
const sandbox=profiles.flatMap(p=>[runLifecycle(p,'v13',17,0),...[0,.5,1,1.5].map(x=>runLifecycle(p,'v15',17,x))])
const replicates=profiles.flatMap(p=>seeds.slice(1).flatMap(seed=>[runLifecycle(p,'v13',seed,0),runLifecycle(p,'v15',seed,1)]))
for(const p of profiles){
 const x=sandbox.find(row=>row.profile===p&&row.mode==='v13')!,y=sandbox.find(row=>row.profile===p&&row.mode==='v15'&&row.smoothScale===0)!
 assert.deepEqual(x.lives,y.lives);assert.deepEqual(x.economy,y.economy);assert.deepEqual(x.terminal,y.terminal)
}
for(const row of [...sandbox,...replicates]){
 assert.equal(row.economy.accountingDiff,0)
 const x=row.terminal;if(x.fullStarsDay!==null)assert.equal(x.stars,REINCARNATION_ARTIFACTS.length*MAX_ARTIFACT_STARS)
 if(x.ascendedDay!==null)assert(x.abyssStage>=GRAND_ABYSS_START)
}
const failures={
 unfunded:runLifecycle('low','v15',17,1,{days:120,raidBars:0}),
 noDps:runLifecycle('regular','v15',17,1,{days:120,powerFactor:.11}),
 noMirrorProof:runLifecycle('regular','v15',17,1,{clearMirrorTrial:false}),
 noGuards:runLifecycle('regular','v15',17,1,{allowGuard:false}),
}
assert(failures.unfunded.terminal.fullStarsDay===null&&failures.unfunded.terminal.completedTurns===0)
assert.equal(failures.noDps.terminal.reason,'encounter-timeout')
assert.equal(failures.noMirrorProof.terminal.reason,'mirror-trial-not-proved')
assert.equal(failures.noGuards.terminal.reason,'nine-bolts-failed')
console.log(JSON.stringify({sourceCommit,sourceTree:tree,profiles:PROFILES,seeds,paidOnly:ARTIFACT_UPGRADE_CRYSTAL_COST.reduce((x,y)=>x+y)*REINCARNATION_ARTIFACTS.length,sandbox,replicates,failures,artifactMarginal:artifactComparison()},null,2))
