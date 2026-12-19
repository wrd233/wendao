// Re-issue EVERY physical row on the current complete source while the previous matrix is arriving.
// New independent output (including fresh real settlements and fully re-rendered logs); never patch a superseded trace.
import assert from 'node:assert/strict'
import {open,mkdir,readFile,writeFile,appendFile,stat} from 'node:fs/promises'
import {join,relative,isAbsolute} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {arms} from './cases.mjs'
import {here,json,write} from './io.mjs'
import {stock,opening,get} from './stock.mjs'
import {runOpened} from './sim.mjs'
import {assertActual} from './replay.mjs'
import {stamp} from './stamp.mjs'
import {equivalent} from './equivalence.mjs'
const [input,out,which]=process.argv.slice(2),[shard,count]=which.split('/').map(Number)
assert(isAbsolute(input)&&isAbsolute(out)&&input!==out&&relative(process.cwd(),out).startsWith('..')&&shard>=0&&shard<count)
const path=join(out,'shard-'+shard),ref=join(input,'shard-'+shard)
await mkdir(out,{recursive:true});await mkdir(path);await mkdir(join(path,'examples'))
const before=await stamp();await write(join(path,'source-before.json'),before)
const design=await json(join(here,'schedule.json')),results=stock(),sub=arms.filter((b,i)=>i%count===shard)
await writeFile(join(path,'opening.json'),JSON.stringify(sub.map(b=>results.get(b.id).record))+'\n')
const raw=join(path,'battles.jsonl'),deltaFile=join(path,'differences.jsonl');await writeFile(raw,'');await writeFile(deltaFile,'')
const read=await open(join(ref,'battles.jsonl'),'r'),enemies={};let pos=0,tail='',batch=[],n=0,sealed=0,deltas=0,cached=null,cacheKey='',warn=0,stable=0
const flush=async()=>{if(batch.length){await appendFile(raw,batch.join('\n')+'\n');batch=[]}}
try{for(;;){
 const len=(await read.stat()).size
 if(len>pos){const size=Math.min(len-pos,1024*1024),buf=Buffer.alloc(size),{bytesRead}=await read.read(buf,0,size,pos);pos+=bytesRead
   // Battle rows are plain ASCII plus localized terrain/phase strings. Read a UTF-8 boundary safely by decoding complete newline-terminated byte records.
   let buffer=Buffer.concat([Buffer.isBuffer(tail)?tail:Buffer.alloc(0),buf.subarray(0,bytesRead)])
   let offset=0,next;while((next=buffer.indexOf(10,offset))!==-1){const line=buffer.toString('utf8',offset,next);offset=next+1;if(!line)continue
    const r=JSON.parse(line),a=results.get(r.build);assert(a&&sub.includes(a.record.b));const k=[r.build,r.floor,r.realm,r.block,r.context].join('/')
    if(!cached||cacheKey!==k||r.credited){cached=opening(a,r.floor,r.realm);cacheKey=k}
    const {setup,meta}=cached;enemies[r.floor]??=meta
    const y=runOpened(setup,meta,a.record.b,r.block,r.rep,r.policy,r.credited),actual={...y.row,context:r.context,credited:r.credited}
    try{assertActual(y.row,r)}catch(e){deltas++;await appendFile(deltaFile,JSON.stringify({case:[r.context,r.block,r.build,r.policy,r.rep],changed:Object.keys(y.row).filter(f=>JSON.stringify(y.row[f])!==JSON.stringify(r[f])),before:[r.reason,r.ticks,r.native,r.physical],actual:[actual.reason,actual.ticks,actual.native,actual.physical]})+'\n')}
    if(r.credited){assert(get().settleInk(setup,y.z));assert(!get().settleInk(setup,y.z));sealed++
      const name=[r.context,r.block,r.build,['occasional','practised'].includes(r.policy)?'common':r.policy,r.rep].join('--')+'.json'
      await writeFile(join(path,'examples',name),JSON.stringify({row:actual,...y.extra})+'\n')}
    batch.push(JSON.stringify(actual));n++;if(batch.length>=64)await flush()
   }
   tail=buffer.subarray(offset);continue
 }
 let done=false;try{const c=await json(join(ref,'complete.json'));assert.equal(c.total,n);assert.equal(c.schedule,design.id);done=true}catch(e){if(e.code!=='ENOENT')throw e}
 if(done)break;if(++stable>18000)throw Error('input producer did not complete');await wait(750)
}}finally{await read.close()}
assert(!tail.length);await flush()
const after=await stamp();await write(join(path,'source-after.json'),after)
const equiv=await equivalent(before,after);await write(join(path,'compiled-equivalence.json'),equiv)
await writeFile(join(path,'enemies.json'),JSON.stringify(enemies)+'\n')
await write(join(path,'complete.json'),{shard,count,builds:sub.map(b=>b.id),schedule:design.id,total:n,sealed,allFinalSource:true,exactMatches:n-deltas,changedSincePrior:deltas,modelHash:after.modelHash,experimentHash:after.experimentHash})
console.log(JSON.stringify({shard,n,sealed,exactMatches:n-deltas,deltas,source:after.modelHash}))
