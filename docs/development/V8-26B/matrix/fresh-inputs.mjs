// Uniform fresh scripts on every previously declared reserved enemy/realm; no cherry-picking or repurposing discovery as a blind test.
import assert from 'node:assert/strict'
import {join,relative,isAbsolute} from 'node:path'
import {mkdir,writeFile} from 'node:fs/promises'
import {here,json,jsonl,write} from './io.mjs'
import {hash,arms} from './cases.mjs'
import {won,groupBy} from './stats.mjs'
import {eligible,exposed} from './criteria.mjs'
const p=process.argv.slice(2),checking=p[0]==='--check',out=checking?p[1]:p[0],index=Number(p[1]??0)
assert(isAbsolute(out)&&relative(process.cwd(),out).startsWith('..'))
const spec=await json(join(here,'fresh-inputs.json')),protocol=await json(join(here,'reserved-pressure.json'))
const primary=(await json(join(here,'schedule.json'))).schedule.map(t=>({context:t.context,floor:t.heldout,realm:t.realm}))
const tasks=[...primary,...protocol.enemies],selected=arms.filter(b=>spec.keys.includes(b.id))
assert.equal(new Set(tasks.map(t=>[t.context,t.floor,t.realm].join('/'))).size,12);assert.equal(selected.length,8)
const group=t=>[t.context,t.floor,t.realm].join('/')
if(!checking){
 assert(Number.isInteger(index)&&index>=0&&index<3)
 const dir=join(out,'shard-'+index);await mkdir(dir,{recursive:false})
 const {stock,opening}=await import('./stock.mjs'),{runOpened}=await import('./sim.mjs'),{stamp}=await import('./stamp.mjs')
 const before=await stamp();await write(join(dir,'source-before.json'),before)
 const states=stock('final',selected),rows=[],enemies={}
 for(let n=index;n<tasks.length;n+=3){const t=tasks[n]
  for(const b of selected){const f=opening(states.get(b.id),t.floor,t.realm);assert(eligible(t.context,f.meta));enemies[group(t)]=f.meta
   for(let rep=spec.seeds[0];rep<=spec.seeds[1];rep++)rows.push({...runOpened(f.setup,f.meta,b,'heldout',rep).row,context:t.context})}}
 await writeFile(join(dir,'raw.jsonl'),rows.map(x=>JSON.stringify(x)).join('\n')+'\n');await write(join(dir,'rosters.json'),enemies)
 const after=await stamp();assert.equal(after.modelHash,before.modelHash);assert.equal(after.experimentHash,before.experimentHash);await write(join(dir,'source-after.json'),after)
 console.log(JSON.stringify({rows:rows.length,index,registry:hash(spec),model:after.modelHash}))
}else{
 const rows=[],all=[]
 for(let n=0;n<3;n++)rows.push(...await jsonl(join(out,'shard-'+n,'raw.jsonl')))
 assert.equal(rows.length,spec.n)
 for(const t of tasks){
  const z=rows.filter(x=>group(x)===group(t)),sets=[...groupBy(z,x=>x.rep).values()]
  assert.equal(z.length,480);assert.equal(sets.length,60)
  assert.equal(new Set(sets.map(xs=>xs[0].play.applied)).size,60);assert.equal(new Set(sets.map(xs=>xs[0].play.path)).size,60)
  for(const xs of sets){assert.equal(new Set(xs.map(x=>x.enemy)).size,1);assert.equal(new Set(xs.map(x=>x.play.tape)).size,1);assert.deepEqual(new Set(xs.map(x=>x.build)),new Set(spec.keys));assert(xs.every(x=>x.rep>=90&&x.rep<=149))}
  const physical=sets.filter(s=>s.some(x=>exposed(t.context,x)))
  all.push({...t,w:z.filter(won).length,raw:z.length,unique:sets.length,exposed:physical.length,exposedCrossed:physical.filter(s=>s.some(won)&&s.some(x=>!won(x))).length})
 }
 const result={scope:'Outcome-blind new inputs after encounter assessment, not independent new opponents.',rows:rows.length,registry:hash(spec),all}
 if(p.includes('--write'))await write(join(out,'results.json'),result);console.log(JSON.stringify(result))
}
