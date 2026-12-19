// Explicit generation only; write under an external directory. Inputs and selection are separate from verification.
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile,appendFile,access} from 'node:fs/promises'
import {join,relative,isAbsolute} from 'node:path'
import {fileURLToPath} from 'node:url'
import {specimens,E,get,reset} from './specimens.mjs'
import {ids,specs,round,sha,seedFor,tapeFor,group,holdFloors,scanFloors,rankCandidates,families,levels,tiers,edgeSchedule} from './protocol.mjs'
const root=fileURLToPath(new URL('../../../../',import.meta.url)),[stage,mode,destination]=process.argv.slice(2)
assert(['discover','run','edge'].includes(stage)&&['pre','post'].includes(mode)&&isAbsolute(destination)&&relative(root,destination).startsWith('..'),
 'run.mjs discover pre | run pre/post ABSOLUTE_EXTERNAL_DIRECTORY')
const only=process.env.MATRIX_TIER===undefined?null:Number(process.env.MATRIX_TIER)
assert(only===null||stage==='run'&&tiers.includes(only),'optional tier shard is only for the confirmatory run')
const selected=only===null?tiers:[only],out=join(destination,(stage==='discover'?'discovery':stage==='edge'?'edge-'+mode:mode)+(only===null?'':'-part-'+only))
await mkdir(out,{recursive:true})
const flag=join(out,'complete.json')
await access(flag).then(()=>{throw Error('completed evidence cannot be overwritten')},()=>{})
const put=(k,v)=>writeFile(join(out,k+'.json'),JSON.stringify(v)+'\n')
const read=k=>readFile(join(destination,k),'utf8').then(JSON.parse)
const perTier=new Map(),stats=new Map(),metadata={},sampleFiles=[]
let total=0,batch=[],duplicated=0
const raw=join(out,'battles.ndjson')
await writeFile(raw,'')
const flush=async()=>{if(batch.length){await appendFile(raw,batch.join('\n')+'\n');batch=[]}}
for(const tier of selected){const q=specimens(tier,mode);perTier.set(tier,q.local);await put('stock-'+tier,q.records)}
const jobs=new Map(),subjects=new Map(),runTallies={}
const key=(tier,block,floor,level,build)=>[tier,block,floor,level,build].join(':')
const add=(tier,block,floor,build,origin)=>{for(const level of levels){
 const k=key(tier,block,floor,level,build)
 if(jobs.has(k)){jobs.get(k).purposes.push(origin);duplicated++;continue}
 jobs.set(k,{tier,block,floor,level,build,purposes:[origin]})
}}
let design
if(stage==='discover'){
 for(const tier of tiers)for(const floor of scanFloors)for(const build of ids)add(tier,'scan',floor,build,'pilot')
}else{
 design=await read('discovery/design.json')
 assert.equal(sha(design.schedule),design.scheduleSHA)
 for(const s of (stage==='edge'?edgeSchedule:design.schedule).filter(s=>selected.includes(s.tier)))for(const id of s.builds)add(s.tier,s.block,s.floor,id,s.purpose)
}
await put('plan',{schema:1,mode,stage,protocol:sha({specs,holdFloors,scanFloors,tiers,levels}),
 jobs:[...jobs.values()],nPerCell:stage==='discover'?2:20})
const trRoot=join(out,'examples');if(stage!=='discover')await mkdir(trRoot,{recursive:true})
function open(tier,bid,floor){
 const {g,p}=perTier.get(tier).get(bid);reset(g)
 const setup=get().beginInk(p,floor);assert(setup,'unissued floor: '+floor);assert(get().launchInk(setup),'rejected launch')
 const a=E.createArena(setup),field=a.enemies.map(({id,role,name,x,y,maxHp,spawnTick,wave})=>({id,role,name,x,y,maxHp,spawnTick,wave:wave??1}))
 const roster=sha(field),environment=sha([setup.enemy,setup.pills,field]),category=group(field)
 metadata[tier+':'+floor]??={floor,tier,category,environment,enemy:setup.enemy,pills:setup.pills,roster:field}
 assert.equal(metadata[tier+':'+floor].environment,environment)
 return {setup,roster,environment,category,HP:field.reduce((n,e)=>n+e.maxHp,0),count:field.length}
}
function combat(setup,tape){
 const a=E.createArena(setup);let c=0,at12;const path=[]
 while(a.status==='running'){
  const next=a.tick+1;while(tape[c]?.tick===next)E.queueInput(a,tape[c++].input)
  E.stepArena(a)
  if(a.tick===12)at12=[a.player.x,a.player.y]
  if(a.tick===1||a.tick===12||a.tick===24||a.tick===48||a.tick===96||a.tick===144)path.push([a.player.x,a.player.y])
 }
 return {a,prefix:sha(tape.slice(0,c)),used:c,at12,movement:sha(path)}
}
for(const job of jobs.values()){
 const {tier,floor,block,build,level}=job,{setup,roster,environment,category,HP,count}=open(tier,build,floor)
 if(stage==='edge')assert.equal(category,edgeSchedule.find(s=>s.floor===floor&&s.tier===tier).category); const firsts=new Set(),seeds=new Set(),beats=new Set(),sealedOpening=sha(setup)
 const N=stage==='discover'?2:20
 for(let rep=0;rep<N;rep++){
  const seed=seedFor(block,floor,level,rep),tape=tapeFor(seed,level),{a,prefix,used,at12,movement}=combat(setup,tape)
  const result=E.inkResult(a),f=E.trialBattleFacts24(a),trace=E.relicTrail(a),hits=trace.filter(x=>x.phase==='hit'&&x.amount>0)
  assert(Math.abs(f.damage+result.enemyHp-HP)<.01);assert.equal(f.standingIds.length+f.reserveIds.length+f.defeated,count)
  assert(a.tick>=12&&used>0);firsts.add(stage==='run'?movement:sha(at12.map(round)));seeds.add(seed);beats.add(prefix)
  const pair=[block,tier,floor,level,seed].join(':'),tapeHash=sha(tape),subject=[environment,tapeHash]
  if(subjects.has(pair))assert.deepEqual(subjects.get(pair),subject);else subjects.set(pair,subject)
  const sample=stage!=='discover'&&rep===0&&tier===0&&job.purposes.some(p=>p==='public-band'||p==='held-band'||p==='saturated-mixed-check')&&
   ['wedge','unwedged','installed-0','installed-9'].includes(build)&&level==='practised'
  let settled=false
  if(sample){assert(get().settleInk(setup,result),'official replay rejected');settled=true
   assert(!get().settleInk(setup,result),'duplicate settlement')}
  const r={tier,floor,block,category,build,level,seed,rep,tape:tapeHash,prefix,used,at12,movement,roster,environment,openingHP:setup.player.hp,
   enemyTotal:round(HP),openingAttack:round(setup.player.attack),outcome:result.reason,ticks:a.tick,hp:result.hp,enemyHP:result.enemyHp,
   damage:f.damage,taken:f.damageTaken,kills:f.defeated,reserves:f.reserveIds.length,alive:f.standingIds.length,byMove:f.byMove,hits:f.hits,
   broken:a.log.filter(x=>x.broken).length,poise:round(a.log.reduce((n,e)=>n+(e.target>0?e.poise:0),0)),
   roots:trace.filter(x=>x.phase==='launch'&&!x.strand).length,contacts:hits.length,forgeHP:round(hits.reduce((n,e)=>n+e.amount,0)),
   wedgePoise:round(hits.reduce((n,e)=>n+(e.pressure25?.poise??0),0)),wedgeBreaks:hits.filter(e=>e.pressure25?.broken).length,
   forgeMisses:trace.filter(e=>e.phase==='miss').length,landedRoots:new Set(hits.map(e=>[e.lane,e.root].join(':'))).size,
   warningRoots:trace.filter(e=>e.phase==='launch'&&!e.strand&&e.why==='stored-beat-met-threat').length,
   heldBranches:hits.filter(e=>e.strand>0).length,foldHits:hits.filter(e=>e.why==='folded-sweep').length,
   interceptions:f.intercepted,parries:f.parried,peak:a.livePeak??0,logic:sha(a.log),effects:sha(trace),settled}
  // Discovery and supplemental runs were originally sealed with a stricter rounded single-position gate.
  // Keep their raw byte schema reproducible; the main comparison uses an exact six-position prefix.
  if(stage!=='run'){delete r.movement;r.at12=r.at12.map(round)}
  if(stage==='discover')for(const k of ['wedgePoise','wedgeBreaks','forgeMisses','landedRoots','warningRoots','heldBranches','foldHits'])delete r[k]
  assert(r.peak<=9)
  if(sample){const name=[tier,block,floor,level,build,rep].join('-')
    sampleFiles.push(name);await writeFile(join(trRoot,name+'.json'),JSON.stringify({r,inputs:tape,applied:a.inputs,
      hits:a.log,trail:trace,result,setup})+'\n')}
  const k=[tier,category,floor].join(':'),bk=[k,build].join(':')
  for(const kk of [k,bk]){const v=stats.get(kk)??{wins:0,total:0};v.total++;v.wins+=Number(result.won);stats.set(kk,v)}
  const ok=[block,category,level].join(':');const v=runTallies[ok]??={n:0,win:0};v.n++;v.win+=Number(result.won)
  batch.push(JSON.stringify(r));total++;if(batch.length>=80)await flush()
 }
 assert.equal(sha(setup),sealedOpening,'battle mutated its sealed setup for the next pair');assert.equal(seeds.size,N);assert.equal(beats.size,N,'identical effective input tape')
 assert.equal(firsts.size,N,'distinct seeds produced duplicate physical start; do not count them as independent')
 if(total%320===0)console.log(stage,mode,total,'physical fights')
}
await flush()
if(stage==='discover'){
 // Held-out enemy appraised only for visible role counts/eligibility, NEVER a played battle during discovery.
 for(const tier of tiers)for(const floor of holdFloors)open(tier,'fan',floor)
 const schedule=[],discovery=[],frontiers=[]
 for(const tier of tiers)for(const category of families){
  const floors=scanFloors.filter(f=>metadata[tier+':'+f].category===category),held=holdFloors.filter(f=>metadata[tier+':'+f].category===category)
  assert(floors.length&&held.length)
  const forBuild=b=>new Map(floors.map(f=>[f,stats.get([tier,category,f,...(b?[b]:[])].join(':'))]))
  const all=forBuild(),f=rankCandidates(all,floors)[0]
  const h=[...held].sort((a,b)=>Math.abs(a-f)-Math.abs(b-f)||a-b)[0]
  discovery.push({tier,category,publicFloor:f,heldFloor:h,cell:all.get(f),all:[...all]})
  for(const [block,at,purpose] of [['public',f,'public-band'],['held',h,'held-band']])
   schedule.push({tier,block,category,floor:at,builds:specs.map(s=>s.id),purpose})
  for(const b of ids){
   const vals=forBuild(b),front=rankCandidates(vals,floors)[0]
   frontiers.push({tier,category,build:b,floor:front,cell:vals.get(front),discovery:[...vals]})
   schedule.push({tier,block:'public',category,floor:front,builds:[b],purpose:'own-transition'})
  }
 }
 await put('design',{schema:1,discover:discovery,frontiers,schedule,scheduleSHA:sha(schedule)})
}
await put('enemies',metadata);await put('examples',sampleFiles)
await put('complete',{mode,stage,total,distinctPairs:subjects.size,reusedCells:duplicated,tallies:runTallies})
console.log(JSON.stringify({mode,stage,total,distinctPairs:subjects.size,reusedCells:duplicated}))
