// Additional preregistered inputs on ALL 12 encounter/phase cells; never select a cell's lost seeds.
// --check PATH verifies raw observed pair counts without rerunning games; default creates a fresh external folder.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,relative,isAbsolute} from 'node:path'
import {here,json,jsonl,write} from './io.mjs'
import {arms} from './cases.mjs'
import {groupBy,unit,won} from './stats.mjs'
import {exposed} from './criteria.mjs'
const p=process.argv.slice(2),check=p[0]==='--check',out=check?p[1]:p[0]
assert(isAbsolute(out)&&relative(process.cwd(),out).startsWith('..'))
const schedule=(await json(join(here,'schedule.json'))).schedule
// Named before reading the 26B held-out results. More control variants, not more boss species.
const labels=['fan','heavy','return','net','guard','bamboo','wedge','traditional'],original=arms.filter(x=>labels.includes(x.id))
let rows=[]
if(check)rows=await jsonl(join(out,'edge.jsonl'))
else{
 await mkdir(out);const {stock,opening}=await import('./stock.mjs'),{runOpened}=await import('./sim.mjs')
 const states=stock('final',original)
 for(const t of schedule)for(const block of ['validation','heldout'])for(const b of original){
   const a=states.get(b.id),f=opening(a,t[block],t.realm)
   for(let rep=30;rep<60;rep++)rows.push({...runOpened(f.setup,f.meta,b,block,rep).row,context:t.context})
 }
 await writeFile(join(out,'edge.jsonl'),rows.map(r=>JSON.stringify(r)).join('\n')+'\n')
}
assert.equal(rows.length,30*12*8)
const result=[]
for(const t of schedule)for(const block of ['validation','heldout']){
 const a=rows.filter(r=>r.context===t.context&&r.block===block),units=[...groupBy(a,unit).values()]
 assert.equal(units.length,30);assert.equal(new Set(units.map(v=>v[0].play.path)).size,30)
 for(const u of units){assert.equal(u.length,8);assert.deepEqual(new Set(u.map(r=>r.build)),new Set(labels));assert.equal(new Set(u.map(r=>r.play.tape)).size,1);assert.equal(new Set(u.map(r=>r.enemy)).size,1);assert(u.every(v=>v.realm===t.realm&&v.floor===t[block]&&v.rep>=30&&v.rep<60))}
 result.push({context:t.context,block,actualPairs:30,differentAcceptedControls:new Set(units.map(u=>u[0].play.applied)).size,
  mixedOutcomePairs:units.filter(u=>u.some(won)&&u.some(x=>!won(x))).length,pressureExposurePairs:units.filter(u=>u.some(x=>exposed(t.context,x))).length})
}
if(!check)await write(join(out,'edge-report.json'),result);console.log(JSON.stringify({n:rows.length,result}))
