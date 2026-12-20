// Read-only: node docs/development/V8-25B/battle/verify.mjs /path/to/battle [--negative]
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createReadStream} from 'node:fs'
import {createHash} from 'node:crypto'
import {createGunzip} from 'node:zlib'
import {createInterface} from 'node:readline'
import {join,resolve} from 'node:path'
import {score,signal} from './scores.mjs'
const p=process.argv[2];assert(p&&!p.startsWith('--'),'specify an external battle directory')
const dir=resolve(p),ex=join(dir,'experiments')
const get=(root,name)=>readFile(join(root,name),'utf8').then(JSON.parse)
const hash=x=>createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex')
const rows=await get(ex,'rows.json'),design=await get(ex,'design.json'),builds=await get(ex,'builds-v21.json'),fresh=await get(ex,'common-v21.json')
const byId=new Map(rows.map(r=>[r.id,r])),seen=new Set(),raw=parse=>createInterface({input:createReadStream(join(ex,parse)).pipe(createGunzip()),crlfDelay:Infinity})
const negative=process.argv.includes('--negative')
let rejectedProbe=false,contacts=0,pressureSeen=0,ordinaryFollowups=0,splitFan=0
for await(const line of raw('raw.ndjson.gz')){
  const {id,log,trail}=JSON.parse(line),r=byId.get(id)
  assert(r&&!seen.has(id),'duplicate-or-extra-battle');seen.add(id)
  if(negative&&!rejectedProbe){const e=trail.find(e=>e.pressure25?.poise>0);if(e){e.pressure25.poise+=.5;rejectedProbe=true}}
  const computed=score(log,trail) // checks exact native poise and actual HP, before hash
  assert.equal(hash(log),r.logic);assert.equal(hash(trail),r.trajectory)
  for(const [k,v] of Object.entries(computed))assert.deepEqual(v,r[k],id+' incorrect '+k)
  contacts+=computed.forgeContacts;pressureSeen+=computed.wedgeContacts;ordinaryFollowups+=computed.wedgeFollowups
  splitFan+=computed.splitVolleysTouchingSeveral
}
assert(!negative,'negative-did-not-trip')
assert.equal(seen.size,rows.length);assert.equal(rows.length,440);assert.equal(builds.length,34)
assert.equal(new Set(builds.map(b=>b.recipe)).size,design.recipes.length)
assert(fresh.relicLifetime.methods.includes('silk-tether'))
const forName=n=>rows.filter(r=>r.name===n),has=(...v)=>byId.get(v.join(':'))
for(const floor of new Set(rows.map(r=>r.floor)))assert.equal(new Set(rows.filter(r=>r.floor===floor).map(r=>r.roster)).size,1)
const intent={}
for(const [name,k] of Object.entries(signal)){
  const on=forName(name+'/on'),off=forName(name+'/off');assert.equal(on.length,14);assert.equal(off.length,14)
  const good=on.filter(r=>r[k]>0),fail=on.filter(r=>name==='sword-fan'?!r.splitVolleysTouchingSeveral:!r[k])
  assert(good.length&&fail.length&&off.every(r=>!r[k]),'ablation-lacked-specificity '+name)
  intent[name]={positive:good.length,conditionNotMet:fail.length,totalSignal:on.reduce((s,r)=>s+r[k],0),removedSignal:0}
}
for(const n of [0,3,9]){
  const a=builds.find(b=>b.recipe==='chosen/'+n),b=builds.find(b=>b.recipe==='housed/'+n)
  const body=x=>x.v21.relicLifetime.items.find(o=>o.id===x.read.contract),active=x=>body(x).installed.sources
  assert.equal(body(a).id,body(b).id);assert.equal(active(a).length,n);assert.deepEqual(active(a),active(b))
  assert.equal(body(a).scars.filter(x=>x.choice==='taken').length,n)
  assert.equal(body(b).scars.filter(x=>x.choice==='taken').length,9)
  assert.deepEqual(b.read.wallet,builds.find(x=>x.recipe==='housed/0').read.wallet)
  for(const r of forName('chosen/'+n)){
    const h=has('housed/'+n,r.floor,r.input)
    assert.equal(r.logic,h.logic);assert.equal(r.trajectory,h.trajectory)
    if(!n)assert.equal(r.thunderHP,0)
  }
}
assert(rows.some(r=>r.name==='chosen/9'&&r.thunderHP>0))
const fold=forName('fold-fan/3')
assert(fold.some(r=>r.returnedBranches>0));assert(rows.filter(r=>/^fold-fan\/[012]$/.test(r.name)).every(r=>r.returnedBranches===0))
const f50=has('source-pressure/3',50,0),flat=has('source-pressure/1',50,0)
assert(f50.forgedPressure>flat.forgedPressure&&f50.wedgeFollowups>0&&f50.ticks>flat.ticks)
const f75=has('pressure-guard/3',75,0),maxOther=Math.max(...[0,1,2].map(i=>has('pressure-guard/'+i,75,0).ticks))
assert(f75.result==='slain'&&f75.ticks>maxOther&&f75.sparedWindups>0&&f75.wedgeFollowups>0)
const prof=await get(dir,'profiles.json');assert.equal(new Set(prof.runs.map(x=>x.logic)).size,1);assert.equal(new Set(prof.runs.map(x=>x.trail)).size,1)
for(const v of prof.runs){assert(v.maxDisplayed<=v.budget&&v.peak<=9&&v.actualWedges>0);assert.equal(v.logic,has('pressure-guard/3',75,0).logic)}
const kill=await get(dir,'kill-receipt.json'),detail=kill.authenticated,death=detail.terminal
assert(kill.unknown.won&&kill.unknown.firstKill===null)
assert.equal(death.hpAfter,0);assert.equal(death.hpAtContact,death.dropped);assert.equal(death.event.amount,death.dropped)
assert.equal(detail.journal[3],['tower',detail.floor,death.tick,death.target].join(':'))
const old={}
for(const [file,count] of [['candidate/formal-145.json',145],['current/matrix.json',472]]){
  const base=await readFile(join(dir,'legacy-base',file)),candidate=await readFile(join(dir,'legacy-current',file))
  assert(base.equals(candidate),'legacy-recording-changed: '+file);const data=JSON.parse(base)
  if(count===472)assert.equal(data.length,472)
  old[count]=hash(base)
}
console.log(JSON.stringify({fixtures:builds.length,fights:rows.length,wins:rows.filter(r=>r.result==='won').length,losses:rows.filter(r=>r.result==='slain').length,
  timeouts:rows.filter(r=>r.result==='timeout').length,contacts,pressureSeen,ordinaryFollowups,splitFan,peak:Math.max(...rows.map(r=>r.peak)),intent,
  old,power:prof.runs.map(x=>[x.mode,x.maxDisplayed,x.budget])}))
