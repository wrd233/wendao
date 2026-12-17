// Independent follow-on on six pre-registered, previously unplayed V26B-matrix encounters.
// Poor earlier holdouts are reported intact, never replaced. The --check path reads raw observations.
import assert from 'node:assert/strict'
import {join,relative,isAbsolute} from 'node:path'
import {mkdir,writeFile} from 'node:fs/promises'
import {here,json,jsonl,write} from './io.mjs'
import {arms,heldFloors,hash} from './cases.mjs'
import {groupBy,won} from './stats.mjs'
import {eligible,exposed} from './criteria.mjs'
const a=process.argv.slice(2),check=a[0]==='--check',out=check?a[1]:a[0];assert(isAbsolute(out)&&relative(process.cwd(),out).startsWith('..'))
const registry=await json(join(here,'reserved-pressure.json')),original=(await json(join(here,'schedule.json'))).schedule
const selected=arms.filter(r=>registry.keys.includes(r.id)),summ=[],enemies={}
let rows=[]
if(check){rows=await jsonl(join(out,'raw.jsonl'));Object.assign(enemies,await json(join(out,'rosters.json')))}
else{
 await mkdir(out);const {stock,opening}=await import('./stock.mjs'),{runOpened}=await import('./sim.mjs'),{stamp}=await import('./stamp.mjs')
 const before=await stamp();await write(join(out,'source-before.json'),before)
 const world=stock('final',selected)
 for(const t of registry.enemies){assert(heldFloors.has(t.floor)&&original.every(x=>x.validation!==t.floor&&x.heldout!==t.floor))
  for(const b of selected){
   const f=opening(world.get(b.id),t.floor,t.realm);assert(eligible(t.context,f.meta));enemies[t.floor]=f.meta
   for(let rep=60;rep<90;rep++){const z=runOpened(f.setup,f.meta,b,'heldout',rep);rows.push({...z.row,context:t.context,followOn:true})}
  }
 }
 await writeFile(join(out,'raw.jsonl'),rows.map(r=>JSON.stringify(r)).join('\n')+'\n');await write(join(out,'rosters.json'),enemies)
 const after=await stamp();assert.equal(before.modelHash,after.modelHash);assert.equal(before.experimentHash,after.experimentHash);await write(join(out,'source-after.json'),after)
}
assert.equal(rows.length,1440)
for(const t of registry.enemies){const z=rows.filter(r=>r.floor===t.floor&&r.realm===t.realm),u=[...groupBy(z,r=>r.rep).values()]
 assert(u.length===30&&u.every(s=>s.length===8&&new Set(s.map(r=>r.play.tape)).size===1&&new Set(s.map(r=>r.build)).size===8&&new Set(s.map(r=>r.enemy)).size===1))
 assert.equal(new Set(u.map(s=>s[0].play.applied)).size,30);assert(eligible(t.context,enemies[t.floor]))
 summ.push({...t,n:z.length,w:z.filter(won).length,killed:z.filter(r=>r.reason==='slain').length,timedOut:z.filter(r=>r.reason==='timeout').length,
  genuinelyExposedInputs:u.filter(s=>s.some(r=>exposed(t.context,r))).length,inputsWithCrossing:u.filter(s=>s.some(won)&&s.some(r=>!won(r))).length})
}
if(!check)await write(join(out,'results.json'),{registry:hash(registry),rows:rows.length,all:summ})
console.log(JSON.stringify(summ))
