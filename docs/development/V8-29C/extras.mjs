import assert from 'node:assert/strict'
import fs from 'node:fs'
import {review} from '../V8-25C/forgeCheck.mjs'
import {devices} from '../V8-28C/audit.mjs'
const read=p=>JSON.parse(fs.readFileSync(p))
export function checkExtras(dir){
 const load=name=>read(dir+'/'+name+'.json')
 const shots=name=>{
   const batch=load(name+'/report')
   for(const r of batch){
     assert(r.ok,r.task);assert.deepEqual(r.errors,[])
     for(const s of r.shots){
       assert.deepEqual(s.outer,[0,0]);assert(s.dialogs<=1)
       if(s.spot)assert(s.spot.hit&&s.spot.overlap===0,s.id)
       assert(fs.statSync(dir+'/'+name+'/'+s.id+'.jpg').size>2500)
     }
   }
   return Object.fromEntries(batch.map(r=>[r.task,r]))
 }
 const a={...shots('after'),...shots('extra')}
 assert.doesNotMatch(a.breath.shots[0].text,/本世还未亲手吐纳|点一下「吐纳引气」/)
 assert.match(a.breath.shots[1].text,/本世还未亲手吐纳/)
 assert.match(a.breath.shots[1].text,/4\/5/)
 assert.match(a.breath.shots.at(-1).text,/5\/5/)
 assert.match(a.breath.shots.at(-1).focus,/button/)
 assert.match(a.contract.shots.at(-1).text,/还差 1 株青灵草/)
 assert(a.contract.shots.find(s=>s.id==='contract-terms').spot.hit)
 for(const task of ['cave','market','sect','talents'])assert(a[task].shots[1].spot.hit&&a[task].actions.includes('.guide-spotlight'))
 const {full,return:next,arms,detour}=shots('late')
 assert.match(full.shots.at(-1).text,/尚有 0 个空位/)
 assert.match(next.shots[0].text,/投影/)
 assert.deepEqual(arms.before,[4000,12,null])
 assert.deepEqual(arms.paid,[3952,8,'silk-recall'])
 assert.deepEqual(arms.unfit,[3952,8,null])
 assert.equal(detour.disposal.credit,2)
 assert.deepEqual(detour.disposal.before.filter(k=>k!==detour.disposal.id),detour.disposal.after)
 assert.match(detour.reward[0].source,/tower:5.*missed-fourth/)
 const c=load('cases')
 assert.deepEqual(c.rights.map(r=>r.taken),[0,4,9])
 assert.equal(c.full.free,0);assert.equal(c.full.canAccept,false)
 assert.equal(c.material,'crimson_ginseng');assert.equal(c.after,'projection');assert(c.aspect>0)
 for(const d of devices){
   const l=load('life/'+d)
   assert.deepEqual(l.errors,[]);assert(l.returnFocus);assert.equal(l.refused.refused,1)
   for(const k of ['before','refused','recovered','reload'])assert.deepEqual([l[k].stones,l[k].level],['before','refused'].includes(k)?[4000,0]:[3988,1])
   review(load('forge/test/'+d))
   const stale=load('forge/stale/'+d)
   assert.deepEqual(stale.errors,[]);assert(stale.log.some(r=>r.stale===true))
 }
 for(const [w,h] of [[320,680],[390,844]]){
   const r=load('insets/'+w+'/report')
   assert.deepEqual(r.errors,[])
   assert.deepEqual(r.inset,w===320?['32px','24px']:['47px','34px'])
   assert.equal(r.steps.length,7)
   for(const step of r.steps){
     assert(step.hit&&step.box.y>=parseInt(r.inset[0])&&step.box.y+step.box.height<=h-parseInt(r.inset[1]))
     assert.deepEqual(step.outer,[0,0]);assert(step.dialogs<=1)
   }
 }
 const network=load('startup')
 assert.equal(network.length,4)
 for(const i of [0,2]){
   assert.deepEqual(network[i].bundles,network[i+1].bundles)
   assert(network[i+1].bytes<=network[i].bytes)
   assert(!network[i+1].assets.some(x=>/tech_|v8-29c|atlas\.png/.test(x)))
 }
}
