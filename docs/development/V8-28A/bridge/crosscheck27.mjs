// Cross-read the supplied V21 manifest and the old B consumer's real execution log.
// This is not a substitute or a stand-in for the independently developed 28B consumer.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {isAbsolute,join} from 'node:path'
const [dir,log,...other]=process.argv.slice(2)
assert(isAbsolute(dir??'')&&isAbsolute(log??'')&&!other.length,'crosscheck27.mjs ABS_MANIFEST_DIRECTORY ABS_27B_LOG')
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const manifest=readFileSync(join(dir,'manifest.json')),bytes=readFileSync(log)
const cases=JSON.parse(manifest).cases,byId=new Map(cases.map(x=>[x.id,x])),rows=bytes.toString().trim().split(/\r?\n/).map(x=>JSON.parse(x))
assert.equal(cases.length,byId.size);assert.equal(rows.length,cases.length);assert(cases.length>0)
const done=new Set(),withheld={},byArm={},categories={},mismatches=[],bouts={won:0,lost:0}
for (const r of rows){
 const expected=byId.get(r.id);assert(expected&&!done.has(r.id)&&!r.rejected,'unknown, duplicate, or rejected case: '+r.id);done.add(r.id)
 assert.deepEqual([r.exact,r.species,r.origin],[expected.objectId,expected.species,expected.source],r.id+' exact original in its own save')
 categories[r.kind]=(categories[r.kind]??0)+1
 if(expected.kind!==r.kind)mismatches.push({id:r.id,actionInA:expected.kind,oldSourceClassIn27B:r.kind})
 if(expected.kind==='legacy-unknown'){assert.equal(r.arms.length,0);continue}
 assert.deepEqual(r.arms.map(a=>a.arm).sort(),['borrow','equip','keep'])
 for(const a of r.arms){
  const count=(byArm[a.arm]??={accepted:0,withheld:0});assert(!!a.actual!==!!a.withheld,r.id+' paid or closed')
  if(!a.actual){count.withheld++;withheld[a.withheld]=(withheld[a.withheld]??0)+1;continue}
  const t=a.actual;assert(t.floor>=1&&t.ticks>0&&t.bouts.length===2&&t.bouts[1]===t.bouts[0]+1,r.id+' actual native settlement')
  assert.equal(typeof t.won,'boolean');assert.equal(t.won,t.reason==='won');count.accepted++;bouts[t.won?'won':'lost']++
 }
}
console.log(JSON.stringify({role:'28A-states-consumed-by-frozen-27B',joint28BVerified:false,cases:done.size,
 manifestSha256:hash(manifest),consumerLogSha256:hash(bytes),byArm,withheld,bouts,oldBClasses:categories,actionVsHistoricalOrigin:mismatches},null,2))
