// Usage: node docs/development/V8-25B/battle/audit.mjs /absolute/outside/repo
import assert from 'node:assert/strict'
import {createWriteStream} from 'node:fs'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve,isAbsolute,relative,join} from 'node:path'
import {createGzip} from 'node:zlib'
import {once} from 'node:events'
import {finished} from 'node:stream/promises'
import {E,get,now,sha,field,reset,tapes} from '../../V8-24B/combat/fixtures.mjs'
import {world,recipes,make} from './recipes.mjs'
import {score} from './scores.mjs'
const dir=process.argv[2];assert(isAbsolute(dir)&&relative(process.cwd(),dir).startsWith('..'),'external absolute output required')
await mkdir(dir,{recursive:true})
const put=(name,value)=>writeFile(join(dir,name+'.json'),JSON.stringify(value)+'\n')
const seed=825173,old=[Date.now,Math.random];Date.now=()=>now;Math.random=E.seededRandom(seed)
const gzip=createGzip({level:5}),out=createWriteStream(join(dir,'raw.ndjson.gz'));gzip.pipe(out)
const detail=async obj=>{if(!gzip.write(JSON.stringify(obj)+'\n'))await once(gzip,'drain')}
try{
 const base=world(),RS=recipes(),rows=[],inputs=[tapes[0],tapes[1]],byFloor=new Map()
 await put('design',{seed,ticksPerSecond:120,primaryFloors:[1,41,50,59,75],holdout:[58,72],
   factorialFloors:[41,50,59,75],factorialHoldout:[58,72],inputs,recipes:RS,
   status:'preselected configuration/trace experiment; two tapes are controls, not independent random players'})
 await put('common-v21',JSON.parse(E.serializeSave(base,now)))
 const setups=[]
 for(const r of RS){
   const {s,p,read,operations}=make(base,r),factorial=!r.name.endsWith('/on')&&!r.name.endsWith('/off')
   setups.push({recipe:r.name,plan:p,read,operations,v21:JSON.parse(E.serializeSave(s,now)),digest:sha(s)})
   const floors=factorial?[41,50,59,75,58,72]:[1,41,50,59,75,58,72]
   for(const floor of floors)for(const [input,tape] of inputs.entries()){
     reset(s);const setup=get().beginInk(p,floor);assert(setup&&get().launchInk(setup),'formal start: '+r.name)
     const {a,result,roster,facts}=field(setup,tape),trail=E.relicTrail(a)
     const id=[r.name,floor,input].join(':'),rosterSHA=sha(roster)
     assert(!byFloor.has(floor)||byFloor.get(floor)===rosterSHA,'unequal enemies');byFloor.set(floor,rosterSHA)
     assert(get().settleInk(setup,result),'refused by formal result settlement')
     const row={id,name:r.name,floor,input,result:result.reason,ticks:result.ticks,hp:result.hp,enemyHp:result.enemyHp,
       killed:facts.defeated,waiting:facts.reserveIds.length,standing:facts.standingIds.length,peak:a.livePeak??0,
       roster:rosterSHA,logic:sha(a.log),trajectory:sha(trail),att:setup.player.attack,...score(a.log,trail)}
     assert(row.peak<=9)
     await detail({id,log:a.log,trail});rows.push(row)
   }
 }
 await put('builds-v21',setups);await put('rows',rows)
 console.log(JSON.stringify({fights:rows.length,builds:setups.length,wins:rows.filter(r=>r.result==='won').length,peak:Math.max(...rows.map(r=>r.peak))}))
}finally{gzip.end();await finished(out);[Date.now,Math.random]=old}
