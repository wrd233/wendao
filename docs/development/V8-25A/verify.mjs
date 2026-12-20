// Read-only integrated acceptance. Raw archives can be checked by their module's CLI;
// compact JSON is not represented as a rerun of Chromium or the full life simulation.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { spawnSync,execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const here=fileURLToPath(new URL('.',import.meta.url))
const root=fileURLToPath(new URL('../../..',import.meta.url))
const read=file=>JSON.parse(readFileSync(here+file,'utf8'))
const base='2aa5b7a2642f356beebad39e4a5ac1768a948130'
const tree='84ba2e6c6645c14bf892b8e5c2cb36ebc4824e6a'
const hash=file=>createHash('sha256').update(readFileSync(file)).digest('hex')
const git=(...a)=>execFileSync('git',a,{cwd:root,encoding:'utf8'}).trim()
const summary=read('verification.json')
const economy=read('economy-results.json')
function test(ok,field){assert(ok,'V8-25A.'+field)}
function run(name,...args){
  const r=spawnSync(process.execPath,[here+name,...args],{cwd:root,encoding:'utf8'})
  if(r.error)throw r.error
  assert.equal(r.status,0,name+'\n'+r.stderr)
  if(r.stdout.trim())console.log(r.stdout.trim())
}
test(+process.versions.node.split('.')[0]===24,'node24')
test(summary.base===base&&git('rev-parse',base+'^{tree}')===tree,'base.tree')
git('merge-base','--is-ancestor',base,'HEAD')
for (const f of ['saveSession','worldStore']) test(hash(root+'/src/store/'+f+'.ts')===summary.runtime[f],'source.'+f)
test(summary.baseline.testFiles===240&&summary.baseline.tests===2264,'base.expected-tests')
test(summary.cold.files===10&&summary.cold.raw.after<=summary.cold.raw.before,'cold.raw-no-growth')
test(summary.cold.maxJs<=500000&&summary.cold.oversized===0,'cold.max-chunk')
test(summary.hour.length===9,'hour.paired')
for(const {mode,before,after} of summary.hour){
  test(after.awayMs+after.foregroundMs===3600000,'hour.duration')
  test(after.sweeps===before.sweeps&&after.stones>=before.stones,'hour.stable-resources.'+mode)
  if(mode==='active')test(after.crimson>before.crimson,'hour.directed-material')
}
const paid=[[120,571],[120,571],[120,571],[135,633]]
if(process.argv.includes('--negative'))summary.restart.final[2]=[135,633]
assert.deepEqual(summary.restart.final,paid,'V8-25A.restart.repeated-eight-hour-payment')
assert.deepEqual(summary.restart.base,[[120,571],[120,571],[135,633],[150,695]],'V8-25A.restart.base-control')
test(economy.base===base,'economy.base')
for(const [floor,species] of [['6','crimson_ginseng'],['26','scorpion_grass']]){
  const p=economy.pools[floor]
  test(p.all.id===species&&p.all.samples===12288,'economy.pool.'+floor)
  test(p.all.base.effectiveAtSite < p.all.final.effectiveAtSite&&p.all.final.effectiveAtSite===12288,'economy.guarantee.'+floor)
  test(p.holdout.samples===2288,'economy.holdout.'+floor)
}
run('browser-verify.mjs')
run('battle-verify.mjs')
run('guidance-audit.mjs','--verify-summary')
run('lives/check-release.mjs')
console.log(JSON.stringify({base,cold:summary.cold,restart:summary.restart,hourPairs:summary.hour.length}))
