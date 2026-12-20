// Deliberately adverse inputs to the ordinary simulator. No enemy HP, attack, clock or RNG altered.
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve,isAbsolute} from 'node:path'
import {createHash} from 'node:crypto'
import {E,get,mount,plan,clock} from '../../V8-26B/research/fixture.mjs'
const fixture=process.argv[2],out=process.argv[3],scan=process.argv.includes('--search')
assert(isAbsolute(fixture)&&isAbsolute(out)&&!out.startsWith(resolve('.')+'/'));await mkdir(out,{recursive:false})
const hash=a=>createHash('sha256').update(a).digest('hex'),species='relic_venom_gourd'
const owned=()=>E.readLifetime(get()).items.filter(o=>o.species===species&&o.phase==='body'&&o.holder==='self').length
let now=clock;Date.now=()=>now;Math.random=E.seededRandom(17)
function adverse(setup,action){
 const arena=E.createArena(setup)
 while(arena.status==='running'){
   const p=arena.player, foe=arena.enemies.filter(e=>e.hp>0).sort((a,b)=>(a.x-p.x)**2+(a.y-p.y)**2-((b.x-p.x)**2+(b.y-p.y)**2))[0]
   if(foe&&action!=='idle'){
     const dx=p.x-foe.x,dy=p.y-foe.y,n=Math.hypot(dx,dy)||1,limit=x=>Math.max(-19,Math.min(19,x))
     E.queueInput(arena,{type:'aim',x:limit(p.x+10*dx/n),y:limit(p.y+10*dy/n)})
     if(action==='circle'){
       const a=arena.tick/240+Math.PI/2
       E.queueInput(arena,{type:'move',x:Math.cos(a),y:Math.sin(a)})
     }
   }
   E.stepArena(arena,Math.min(12,E.ARENA_LIMIT-arena.tick))
 }
 return E.inkResult(arena)
}
const cases=scan?['5min','15min','realm-3','realm-6','realm-10'].flatMap(label=>['idle','away','circle'].map(action=>({label,action}))):['idle','away','circle'].map(action=>({label:'5min',action}))
const observed=new Set(),logs=[]
for(const {label,action} of cases){
 const raw=JSON.parse(await readFile(join(fixture,'checkpoint-'+label+'.json'),'utf8')).bytes
 now=process.argv.includes('--previous-clock')?clock:JSON.parse(raw).lastSavedAt;
 const disk=mount(raw),before=owned(),setup=get().beginInk({...plan,auto:false},23);assert(setup&&get().launchInk(setup))
 const result=adverse(setup,action);assert(get().settleInk(setup,result),'Store rejected replay')
 if(!scan){const expected={idle:['won',615],away:['slain',3574],circle:['timeout',14400]};assert.deepEqual([result.reason,result.ticks],expected[action])}
 await writeFile(join(out,label+'-'+action+'-replay.json'),JSON.stringify({setup,tape:result.tape??[],result,after:hash(disk.raw())}),{flag:'wx'})
 if(!result.won){assert.equal(owned(),before);assert.equal(E.parseSave(disk.raw()).ownedRelics.includes(species),false);observed.add(result.reason)}
 logs.push({label,action,reason:result.reason,ticks:result.ticks,evidence:hash(JSON.stringify(result)),input:hash(raw)})
 console.log(JSON.stringify(logs.at(-1)))
 if(observed.size===2)break
}
await writeFile(join(out,'controls.json'),JSON.stringify(logs,null,2)+'\n',{flag:'wx'})
assert(observed.has('slain')&&observed.has('timeout'),'real denied terminal kinds required')
