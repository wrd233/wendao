// Re-create the first-round ineffective recipe on the RELEASE engine, including episodes that look visually active.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {join,isAbsolute,relative} from 'node:path'
import {here,json,write} from './io.mjs'
import {arms} from './cases.mjs'
import {stock,opening,reset,E} from './stock.mjs'
import {paired,sum} from './stats.mjs'
import {runOpened} from './sim.mjs'
const out=process.argv[2];assert(isAbsolute(out)&&relative(process.cwd(),out).startsWith('..'))
const live=arms.find(b=>b.id==='heavy'),old={...live,id:'heavy-outward-negative',shape:{...live.shape,trigger:'outward'}}
const world=stock('final',[live,old]),rows=[]
const rejected=()=>{const a=world.get(live.id);reset(a.g);const q=E.previewOriginalAction23({type:'forge',id:a.record.learner,shape:{...live.shape,trigger:'impact'}});assert(!q.ok&&q.reason==='wrong-beat');return q.reason}
const invalidTrigger=rejected();const schedule=(await json(join(here,'schedule.json'))).schedule
for(const b of [old,live])for(const g of schedule){
 const f=opening(world.get(b.id),g.validation,g.realm)
 for(let rep=0;rep<30;rep++)rows.push({...runOpened(f.setup,f.meta,b,'validation',rep).row,context:g.context})
}
const v=b=>rows.filter(r=>r.build===b.id),dead=v(old),real=v(live)
assert.equal(sum(dead,r=>r.studied.emissions),0);assert.equal(sum(dead,r=>r.studied.hits),0)
assert(sum(real,r=>r.studied.hits)>0&&sum(real,r=>r.studied.emissions)>0)
const distinct=rs=>[...new Map(rs.map(r=>[[r.floor,r.realm,r.seed].join(':'),{...r,context:'same-foe-'+r.floor+'-'+r.realm}])).values()]
const ud=distinct(dead),ur=distinct(real)
await write(out,{invalidTrigger,n:rows.length,independentPairs:ur.length,independentDeadHits:sum(ud,r=>r.studied.hits),independentRevisedHits:sum(ur,r=>r.studied.hits),independentEffect:paired(ur,ud),dead:{attempts:dead.length,launch:sum(dead,r=>r.studied.emissions),hits:sum(dead,r=>r.studied.hits)},revised:{attempts:real.length,launch:sum(real,r=>r.studied.emissions),hits:sum(real,r=>r.studied.hits),damage:sum(real,r=>r.studied.damage)},paired:paired(real,dead),rows})
console.log(JSON.stringify({invalidTrigger,n:rows.length,deadHits:sum(dead,r=>r.studied.hits),realHits:sum(real,r=>r.studied.hits)}))
