// A common *actually acquired* F31 wardrobe. Compare costs/availability honestly: retaining/swapping is free;
// the learner spends their own 48+4, not an invented credit to both arms or the donor's individual progress.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve,join,relative} from 'node:path'
import {execFileSync} from 'node:child_process'
import {E,get,reset,field,sha,cmd,sources,wood} from './fixtures.mjs'
import {life,tx} from '../../V8-24B/combat/fixtures.mjs'
const out=resolve(process.argv[2]),check=process.argv.includes('--check'),input=check?join(out,'F31-input.v21.json'):process.argv[3]
assert(relative(process.cwd(),out).startsWith('..'));if(!check)await mkdir(out,{recursive:true})
const raw=input?await readFile(resolve(input),'utf8'):execFileSync(process.execPath,['--input-type=module','-e',
 `import {specimen26} from './docs/development/V8-26B/research/fixture.mjs';process.stdout.write(specimen26().all)`],{encoding:'utf8'})
const now=JSON.parse(raw).lastSavedAt
if(!check)await writeFile(join(out,'F31-input.v21.json'),raw)
Date.now=()=>now;Math.random=E.seededRandom(17)
const base=E.parseSave(raw,now),keys=['silk-recall','iron-set','gourd-cache','seal-pin','robe-answer','mirror-turn']
assert.equal(base.bestTowerWave,31);assert.equal(base.relicLifetime.contract,wood)
const wallet=s=>[s.spiritStones,s.relicEssence],slot=s=>s.relicLifetime.slots
const armData={},rows=[],traces=new Map(),floors=[5,10,12,17,19,22,25,27,28,29,30,31,32],holdout=[19,29,31]
const t=(tick,type,x={})=>({tick,input:{type,...x}})
const inputs=[['idle',false,[]],['auto',true,[]],['step',false,[t(1,'point',{x:2.1,y:-1.6}),t(79,'dash'),t(170,'point',{x:-1.6,y:1.3}),t(214,'guard'),t(410,'q')]]]
function prepare(key,how){
 reset(base);const donor=E.listOriginals23().items.find(x=>x.species===sources[key]&&x.holder==='self'&&x.phase==='body');assert(donor)
 if(how==='learn')tx(cmd('learn',{sourceId:donor.id,fit:true}))
 if(how==='direct'){
  const q=E.previewOriginalAction23({type:'life',action:{kind:'equip',id:donor.id}})
  if(!q.ok)return {s:null,info:{key,how,donor:donor.id,species:donor.species,receipt:donor.source,
    unavailable:q.reason,alreadyOwned:true,costs:[0,0]}}
  life('equip',donor.id)
 }
 const s=E.parseSave(E.serializeSave(get(),now),now);assert(s)
 const costs=wallet(base).map((n,i)=>n-wallet(s)[i])
 assert.deepEqual(costs,how==='learn'?[48,4]:[0,0])
 const members=Object.values(slot(s));assert(members.includes(how==='direct'?donor.id:wood))
 return {s,info:{key,how,donor:donor.id,species:donor.species,receipt:donor.source,slots:slot(s),wallet:wallet(s),costs,
  oldRetained:s.relicLifetime.items.some(o=>o.id===wood),donorRetained:s.relicLifetime.items.some(o=>o.id===donor.id),
  bothActuallyWorn:members.includes(wood)&&members.includes(donor.id)}}
}
for(const key of keys)for(const how of ['keep','direct','learn']){
 // Identical keep entries are shared, not recounted as separate fights/players.
 if(how==='keep'&&key!==keys[0])continue
 const {s,info}=prepare(key,how),build=how==='keep'?'shared-keep':key+'/'+how
 armData[build]=info;if(!s)continue
 for(const floor of floors)for(const [control,auto,tape] of inputs){
  reset(s);Math.random=E.seededRandom(17)
  const p={form:'sword',stance:'A',auto},setup=get().beginInk(p,floor)
  assert(setup&&get().launchInk(setup));const {a,result,roster,facts,used}=field(setup,tape)
  assert(get().settleInk(setup,result));assert(!get().settleInk(setup,result))
  const id=[build,floor,control].join(':')
  const trail=E.relicTrail(a),row={id,build,floor,control,roster:sha(roster),stats:setup.player,used,
    result:result.reason,ticks:result.ticks,remaining:result.enemyHp,hp:result.hp,defeated:facts.defeated,
    hpLost:facts.damageTaken,guards:a.tally.guards,damage:facts.damage,move:facts.byMove,
    studyContacts:trail.filter(e=>e.study26&&e.phase==='hit').length,
    studyDebits:trail.filter(e=>e.study26&&e.phase==='hit').reduce((n,e)=>n+e.amount,0),
    sig:sha(a.log),traj:sha(trail)}
  rows.push(row)
  if(how==='learn'&&row.studyContacts&&!traces.has(build))traces.set(build,{id,inputs:a.inputs,log:a.log,trail})
 }
}
const data={seed:17,scope:'real Store F1–31 loot from identical controlled Foundation start; one player prefix; 13 unaltered floors, three control policies (not 39 independent people). No fabricated future drop, no victory inference from a paid method. Simulated inputs, not human preference.',
   floors,holdout,inputs,armData,baseChecksum:sha(base),rows}
for(const [name,content] of [['acquisition-three-way',data],['acquisition-example-traces',Object.fromEntries(traces)]]){
 const bytes=JSON.stringify(content)+'\n',location=join(out,name+'.json')
 if(check)assert.equal(sha(bytes),sha(await readFile(location,'utf8')),'replayed dataset differs: '+name)
 else await writeFile(location,bytes)
}
console.log(JSON.stringify({distinctFights:rows.length,builds:Object.keys(armData).length,inputs:inputs.length,holdout}))
