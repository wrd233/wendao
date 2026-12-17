// Default read-only. --negative tampers a real debit; rejection exits nonzero.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createReadStream} from 'node:fs'
import {createHash} from 'node:crypto'
import {createGunzip} from 'node:zlib'
import {createInterface} from 'node:readline'
import {join,resolve} from 'node:path'
import {score26} from './score.mjs'
const dir=resolve(process.argv[2]),neg=process.argv.includes('--negative')
const read=n=>readFile(join(dir,n+'.json'),'utf8').then(JSON.parse),sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const [rows,design,builds,rescue]=await Promise.all(['rows','design','builds-v21','rescue'].map(read))
const byID=new Map(rows.map(x=>[x.id,x])),streams=new Set()
const summary=new Map();let rejects=false,collapsed=0,criticalChanged=0
const hits=new Map()
for await(const line of createInterface({input:createReadStream(join(dir,'impacts.ndjson.gz')).pipe(createGunzip()),crlfDelay:Infinity})){
 const x=JSON.parse(line),r=byID.get(x.id)
 assert(r&&!streams.has(x.id));streams.add(x.id)
 if(neg&&!rejects){const h=x.trail.find(e=>e.study26&&e.phase==='hit');if(h){h.amount+=1;rejects=true}}
 const actual=score26(x)
 for(const [k,v] of Object.entries(actual))assert.deepEqual(r[k],v,'score: '+x.id+' '+k)
 assert.equal(sha(x.log),r.logic);assert.equal(sha(x.trail),r.trajectory);assert.equal(sha(x.roster),r.roster)
 assert.equal(r.method,'accepted-native-replay');assert.equal(r.after,r.before+Number(!!x.result.lastHit));assert.equal(x.result.ticks,r.ticks)
 const lanes=x.lanes.filter(l=>!!l.study26)
 if(r.key==='off')assert.equal(lanes.length,0)
 else{
  assert.equal(lanes.length,1);assert.equal(lanes[0].objectId,design.wood)
  assert.equal(lanes[0].study26.originId,design.sourceIds[r.key]);assert.equal(lanes[0].study26.key,r.key)
 }
 if(r.id.startsWith('paired-rescue'))hits.set(r.id,x)
 if(r.id.includes('/'))continue
 const shape=x.lanes.find(l=>l.objectId===design.wood&&l.sources.length)
 assert(shape);assert.equal(shape.sources.length,3)
 const state=builds[r.key],owner=state.relicLifetime.items.find(o=>o.id===design.wood)
 assert.equal(owner.scars.filter(s=>s.choice==='taken').length,3)
 assert.deepEqual(shape.sources,owner.installed.sources)
 const counts=summary.get(r.key)??{runs:0,hit:0,wins:0,damage:0,empty:0,silkmove:0,pressure:0,guard:0,seal:0,gourd:0,robe:0}
 counts.runs++;counts.hit+=r.newTyped;counts.damage+=r.hpDebit;counts.wins+=Number(r.terminal==='won')
 counts.silkmove+=r.movedTurn;counts.pressure+=r.pressure;counts.guard+=r.intercepts;counts.seal+=r.pinned
 counts.gourd+=r.banked;counts.robe+=r.shieldPaid;counts.empty+=Number(!r.newTyped)
 summary.set(r.key,counts)
 if(r.key!=='off'){
  const ref=byID.get(['off',r.floor,r.requested].join(':'))
  assert.equal(r.roster,ref.roster);assert.deepEqual(r.wallet,ref.wallet)
  if(r.logic!==ref.logic)collapsed++;if(r.terminal!==ref.terminal)criticalChanged++
 }
}
assert(!neg,'negative-sample-did-not-trip');assert.equal(streams.size,rows.length)
assert(summary.get('silk-recall').silkmove>0,'moving-hand')
assert(summary.get('iron-set').pressure>0,'planted-pulse')
assert(summary.get('seal-pin').seal>0,'caster-interrupted')
assert(summary.get('mirror-turn').guard>0,'otherwise taken contact')
assert(summary.get('gourd-cache').gourd>0,'finite reservoir')
assert(summary.get('robe-answer').robe>0,'shield consumption')
assert.equal(summary.size,7);assert.equal(collapsed>0,true)
const on=hits.get(rescue.arm),off=hits.get(rescue.sameInputNoStudy),blank=hits.get(rescue.sameFitNoButton),tick=rescue.witness.tick
assert(on&&off&&blank)
assert.deepEqual(on.rescue,rescue.witness)
assert.equal(blank.rescue,null);assert.equal(off.rescue,null)
assert(blank.log.some(h=>h.tick===tick&&h.kind==='来'&&h.hp===0&&h.source===on.rescue.enemy))
for(const mode of ['rich','eco','still']){
 const p=await read('profile-'+mode),same=byID.get(p.case)
 assert.equal(p.logic,same.logic);assert.equal(p.trajectory,same.trajectory);assert(p.maxShown<=p.budget&&p.peak<=9)
}
console.log(JSON.stringify({nativeSettlements:rows.length,pairedChangedTraces:collapsed,pairedChangedOutcome:criticalChanged,
   distinctEqualBudgetLoadouts:summary.size,byStudy:Object.fromEntries(summary),rescue:rescue.witness,profiles:3}))
