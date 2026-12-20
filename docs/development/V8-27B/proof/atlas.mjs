// Positive/zero-contact atlas. Direct fact witnesses are combat-engine HP receipts, not statistics from a second formula.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {join,relative,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {E,get,mount,clock,plan} from '../../V8-26B/research/fixture.mjs'
import {engine} from '../../V8-22B/combat/api.mjs'
const X=await engine("export {readAspectCombat27,readAspectRule27} from './src/engine/treasures27/fieldFacts'")
const [mode,dir0,stockDir]=process.argv.slice(2),dir=resolve(dir0??'.')
assert(['--full','--check','--negative'].includes(mode)&&dir0?.startsWith('/')&&relative(process.cwd(),dir).startsWith('..'))
if(mode==='--full'){assert(!existsSync(join(dir,'summary.json')),'existing evidence');mkdirSync(dir,{recursive:true})}
const sha=v=>createHash('sha256').update(typeof v==='string'?v:JSON.stringify(v)).digest('hex')
const file=(name,x)=>{const f=join(dir,name),v=typeof x==='string'?x:JSON.stringify(x)+'\n';if(mode==='--full')writeFileSync(f,v);else assert.equal(readFileSync(f,'utf8'),v,name)}
const floors=[12,18,23,29,31,35,40,45,50,53,55,59,62,65,67,70,72,75,79,85],policies=['native','plant-guard','near-dash','shift-guard']
const families=['wooden_sword','silk_sword','iron_cleaver','venom_gourd','earth_seal','jiuxiao_armor','water_mirror']
const clamp=(n,l,h)=>Math.max(l,Math.min(h,n)),p=(x,y)=>({type:'point',x:clamp(x,-5.5,5.5),y:clamp(y,-3.3,3.3)})
function drive(start,policy,uid){
 const a=E.createArena(start);while(a.status==='running'){
  const t=a.tick+1,g=a.player,e=a.enemies.filter(x=>x.hp>0&&x.spawnTick<=a.tick).sort((x,y)=>Math.hypot(x.x-g.x,x.y-g.y)-Math.hypot(y.x-g.x,y.y-g.y)||x.id-y.id)[0]
  const warning=a.hazards.some(h=>h.end>=a.tick&&h.end-a.tick<50)
  if(policy==='plant-guard'){if(t===1)E.queueInput(a,p(0,0));if(warning&&g.ready.guard<=a.tick)E.queueInput(a,{type:'guard'})}
  if(policy==='near-dash'&&e){
   if(t%30===1)E.queueInput(a,p(e.x,e.y))
   if(t%69===3)E.queueInput(a,{type:'dash'})
   if(t%103===5)E.queueInput(a,{type:'guard'})
  }
  if(policy==='shift-guard'&&e){
   if(t%110===1){const sg=(Math.floor(t/110)%2)*2-1;E.queueInput(a,p(e.x+sg*2,e.y+sg))}
   if(warning&&g.ready.guard<=a.tick)E.queueInput(a,{type:'guard'})
   if(t%78===4)E.queueInput(a,{type:'q'})
  }
  E.stepArena(a)
 }
 const r=E.inkResult(a),facts=X.readAspectCombat27(a,uid),bad=X.readAspectCombat27(a,'not-a-participant')
 assert.equal(bad.ok,false)
 const slim=facts.ok?{release:facts.releaseCount,hit:facts.contacts.filter(e=>e.amount>0).length,actual:facts.actualHealthDebited,spent:facts.abilityChargeSpent,blocked:facts.misses.length,interrupt:facts.interrupts,requests:facts.displacementRequests,displaced:facts.displacements,why:facts.observation}:null
 return {r,facts,slim,events:a.log}
}
if(mode==='--negative'){const z=JSON.parse(readFileSync(join(dir,'summary.json'))),mut={...z.profiles[0],directContacts:-2};assert(mut.directContacts>0,'no-positive-owned-contact');process.exit(0)}
Date.now=()=>clock;Math.random=E.seededRandom(17);const profiles=[],all=[]
for(const family of families)for(const facet of [1,2]){
 const name=family+'-'+facet,filename='stock-'+name+'.json',stock=mode==='--full'?JSON.parse(readFileSync(join(stockDir,family+'-first.json'))).parts['facet'+facet]:JSON.parse(readFileSync(join(dir,filename)))
 file(filename,stock)
 const s=E.parseSave(stock.save,clock);assert(s);const own=s.relicLifetime.items.find(o=>o.id===stock.uid)
 assert(own&&own.aspect27===facet&&own.source===stock.src&&own.species==='relic_'+family&&own.phase==='body')
 const rows=[];let best=null,maximum=-1
 for(const floor of floors)for(const policy of policies){
  const setup=E.makeHordeSetup(s,plan,floor),z=drive(setup,policy,own.id);assert(z.slim)
  const entry={family,facet,uid:own.id,floor,policy,ticks:z.r.ticks,result:z.r.reason,hp:z.r.hp,enemyHp:z.r.enemyHp,source:own.source,...z.slim}
  rows.push(entry);if(z.slim.actual>maximum){best=entry;maximum=z.slim.actual}
 }
 // Re-run highest witnessed contact on the actual Store and same input law; if W/L differs expose it, do not rewrite.
 const disk=mount(stock.save),pre=get().towerInk.bouts,start=get().beginInk(plan,best.floor,'chosen');assert(start&&get().launchInk(start))
 const z=drive(start,best.policy,own.id);assert(z.facts.ok);assert(get().settleInk(start,z.r));assert.equal(get().towerInk.bouts,pre+1)
 const without={...s,relicLifetime:structuredClone(s.relicLifetime)};delete without.relicLifetime.items.find(o=>o.id===own.id).aspect27
 const off=drive(E.makeHordeSetup(without,plan,best.floor),best.policy,own.id);assert.equal(off.facts.ok,false)
 const direct={family,facet,id:own.id,source:own.source,floor:best.floor,policy:best.policy,simulationHP:best.actual,storeHP:z.slim.actual,directContacts:z.slim.hit,found:rows.filter(x=>x.actual>0).length,zero:rows.filter(x=>x.actual===0).length,with:z.r.reason,without:off.r.reason,storeTicks:z.r.ticks,realUsed:E.parseSave(disk.raw(),clock).relicLifetime.items.find(o=>o.id===own.id).used}
 profiles.push(direct);all.push(...rows)
 file('witness-'+name+'.json',{direct,facts:z.facts,tape:z.r.tape,events:z.events,beforeHash:sha(stock.save),storeAfter:sha(disk.raw()),without:{result:off.r,why:off.facts.reason}})
 console.error(family,facet,z.slim.hit,z.slim.actual,rows.filter(x=>x.actual>0).length)
}
file('all.jsonl',all.map(x=>JSON.stringify(x)).join('\n')+'\n')
const summary={completed:all.length,sealedStoreFights:profiles.length,positive:profiles.filter(p=>p.storeHP>0).length,failures:profiles.filter(p=>!p.directContacts).map(p=>[p.family,p.facet]),profiles,rowsHash:sha(all)};file('summary.json',summary);console.log(JSON.stringify(summary));if(summary.failures.length)process.exitCode=2
