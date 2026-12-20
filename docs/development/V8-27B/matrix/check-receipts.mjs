// Independently read every completion receipt. This does not replace actually re-simulating with verify.mjs --all --power.
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {E,closureId,json,dump} from './runtime.mjs'
import {jobs,key,holdout,seedList,families,stages,policies,hash} from './protocol.mjs'
import {records} from './verify.mjs'
const out=resolve(process.argv.at(-1)),raw=records(out),known=json(join(out,'matrix-lock.json')),seen=new Set,checks=[]
let triples=0
for(let i=0;i<4;i++){
 const path=join(out,'replay','part-'+i+'.jsonl'),expected=jobs().filter((_,index)=>index%4===i),xs=readFileSync(path,'utf8').trimEnd().split('\n').map(JSON.parse)
 const verdict=json(join(out,'replay','verdict-'+i+'.log'));assert.equal(verdict.currentEngine,closureId);assert.equal(verdict.priorEngine,known.engine);assert.equal(verdict.checkedGroups,expected.length)
 assert.equal(xs.length,expected.length);const computed=[]
 for(const [n,v] of xs.entries()){
  const [f,s,floor,p,r]=expected[n],k=key(...expected[n]),g=raw.get(k),idx=families.indexOf(f)+3*stages.indexOf(s)+7*policies.indexOf(p)
  assert(!seen.has(k));seen.add(k);assert.equal(v.k,k);assert.equal(v.stamp,hash([closureId,known.protocol,true,true,i,4]));assert.equal(v.seal,g.seal)
  assert.equal(v.triples,floor===holdout[idx%holdout.length]&&r===seedList[idx%2]?7:0)
  const rows=g.rows.map(o=>{const {trace,physics,...rest}=o;return[trace,physics,hash(rest)]});assert.deepEqual(v.rows,rows)
  triples+=v.triples;computed.push(...v.rows)
 }
 assert.equal(hash(computed),verdict.rowsDigest);checks.push(verdict)
}
assert.equal(seen.size,4620);assert.equal(triples,735)
const summary={fullRawRows:seen.size*7,fullyResimulated:checks.reduce((n,e)=>n+e.checkedBattles,0),modeTriples:triples,extraModeReplays:triples*3,
 originalClosure:known.engine,reviewedClosure:closureId,changedSources:checks[0].diffFiles,rawMeasurementSeal:json(join(out,'summary.json')).canonicalRows,verdicts:checks}
assert.equal(summary.fullyResimulated,32340);if(process.argv.includes('--write-summary'))dump(join(out,'replay','summary.json'),summary)
console.log(JSON.stringify(summary))
