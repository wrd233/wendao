// One fixed rep 17 in every studied comparison, all public/withheld. Ignore IDs of strands, ink, donor strings,
// workshop annotations, pressure readout fields and descriptive reasons. Measure actual route/time/hit only.
import assert from 'node:assert/strict'
import {join,isAbsolute,relative} from 'node:path'
import {arms,hash} from './cases.mjs'
import {stock,opening} from './stock.mjs'
import {runOpened} from './sim.mjs'
import {here,json,write} from './io.mjs'
const out=process.argv[2];assert(isAbsolute(out)&&relative(process.cwd(),out).startsWith('..'))
const world=stock(),schedule=(await json(join(here,'schedule.json'))).schedule
const point=p=>p?[p.x,p.y]:null
export const geometry=e=>[e.tick,e.phase,e.target,point(e.from),point(e.via),point(e.to),point(e.at),point(e.enemyAt),e.amount]
const native=e=>[e.tick,e.source,e.target,e.x,e.y,e.hp,e.enemyHp,e.shield,e.actual,e.poise,e.broken]
const cut=(a,b)=>{let i=0;while(i<a.length&&i<b.length&&JSON.stringify(a[i])===JSON.stringify(b[i]))i++;return i===a.length&&i===b.length?null:{index:i,left:a[i]??null,right:b[i]??null}}
const rows=[]
for(const t of schedule)for(const block of ['validation','heldout'])for(const main of arms.filter(b=>b.tag==='studied'||b.tag==='hybrid')){
 const pair=[main,arms.find(b=>b.id===main.id+'-bare')].map(b=>{const o=opening(world.get(b.id),t[block],t.realm);return runOpened(o.setup,o.meta,b,block,17,undefined,true)})
 assert.equal(pair[0].row.enemy,pair[1].row.enemy);assert.equal(pair[0].row.play.tape,pair[1].row.play.tape)
 const routes=pair.map(x=>x.extra.trail.map(geometry)),contacts=pair.map(x=>x.extra.log.map(native))
 rows.push({context:t.context,block,floor:t[block],realm:t.realm,seed:pair[0].row.seed,build:main.id,key:main.key,rep:17,geometryHash:routes.map(hash),nativeDebitHash:contacts.map(hash),
   earliestRealRoute:cut(...routes),earliestRealContact:cut(...contacts)})
}
const keys=Object.fromEntries([...new Set(rows.map(r=>r.key))].map(k=>{const s=rows.filter(r=>r.key===k);return [k,{n:s.length,routes:s.filter(r=>r.earliestRealRoute).length,hits:s.filter(r=>r.earliestRealContact).length}]}))
assert(Object.values(keys).filter(x=>x.routes>0&&x.hits>0).length>=4)
await write(out,{paired:rows.length,nativeFights:2*rows.length,keys,rows});console.log(JSON.stringify(keys))
