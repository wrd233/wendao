// Run only in a separate evidence directory; no production saves. run.mjs --out /outside/matrix [--shard 0/3] [--design /outside/pilot/schedule.json]
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile,stat,appendFile} from 'node:fs/promises'
import {join,resolve,relative,isAbsolute} from 'node:path'
import {fileURLToPath} from 'node:url'
import {arms,groups,hash,rng,seedFor} from './cases.mjs'
import {opening,stock,get} from './stock.mjs'
import {runOpened} from './sim.mjs'
const here=fileURLToPath(new URL('./',import.meta.url)),argv=process.argv.slice(2)
export const option=k=>argv.includes(k)?argv[argv.indexOf(k)+1]:null
export const readJSON=p=>readFile(p,'utf8').then(JSON.parse)
export const modesFor=(b,rep)=>(b.tag==='studied'||b.tag==='hybrid'||b.tag==='traditional')&&rep<10
const safe=p=>assert(p&&isAbsolute(p)&&relative(process.cwd(),p).startsWith('..'),'require an outside absolute evidence directory')
async function generate(){
 const out=option('--out');safe(out)
 const design=await readJSON(option('--design')??join(here,'schedule.json')),marks=(option('--shard')??'0/1').split('/').map(Number)
 let [shard,count]=marks;assert(Number.isInteger(count)&&Number.isInteger(shard)&&shard>=0&&shard<count)
 assert.equal(hash(design.schedule),design.id)
 const dir=join(out,'shard-'+shard);await mkdir(dir,{recursive:true})
 try{await stat(join(dir,'complete.json'));throw Error('sealed run, specify a new location')}catch(e){if(e.code!=='ENOENT')throw e}
 const put=(name,obj)=>writeFile(join(dir,name+'.json'),JSON.stringify(obj)+'\n')
 const runs=stock(),sub=arms.filter((_,i)=>i%count===shard),raw=join(dir,'battles.jsonl')
 await put('opening',sub.map(b=>runs.get(b.id).record))
 await writeFile(raw,'');let total=0,batch=[],sealed=0
 const exhibits=join(dir,'examples');await mkdir(exhibits,{recursive:true})
 const flush=async()=>{if(batch.length){await appendFile(raw,batch.map(x=>JSON.stringify(x)).join('\n')+'\n');batch=[]}}
 const callbacks=design.schedule.flatMap(b=>['validation','heldout'].map(block=>({block,floor:b[block],realm:b.realm,context:b.context})))
 const enemies={}
 for(const b of sub){
  for(const c of callbacks){
   const field=opening(runs.get(b.id),c.floor,c.realm),{meta,setup}=field
   enemies[c.floor]??=meta;assert.equal(enemies[c.floor].enemyDigest,meta.enemyDigest)
   const fingerprints=new Set(),starts=new Set()
   const run=async (rep,policy,example=false)=>{
     const {row,z,extra}=runOpened(setup,meta,b,c.block,rep,policy,example);Object.assign(row,{context:c.context,credited:example})
     if(example){assert(get().settleInk(setup,z),'authorized settlement refused');assert(!get().settleInk(setup,z),'duplicate accepted');sealed++
      await writeFile(join(exhibits,[c.context,c.block,b.id,policy??'common',rep].join('--')+'.json'),JSON.stringify({row,...extra})+'\n')}
     if(!policy){fingerprints.add(row.play.applied);starts.add(row.play.path)}
     total++;batch.push(row);if(batch.length>=64)await flush()
   }
   // A no-input autopilot is one physical observation per build/opponent, not thirty independent random seeds.
   await run(0,'none');await run(0,'idle')
   for(let rep=0;rep<30;rep++){
    const example=(rep===29)&&['heavy','wedge','return','net','guard+bamboo'].includes(b.id)
    await run(rep,null,example)
    if(modesFor(b,rep)){await run(rep,'fixed-adaptive');await run(rep,'adaptive')}
   }
   assert.equal(fingerprints.size,30,'folded accepted controls into copies');assert.equal(starts.size,30,'actual opening paths not distinct')
  }
  console.log('finished',b.id,total)
 }
 await flush();await put('enemies',enemies);await put('complete',{shard,count,builds:sub.map(b=>b.id),schedule:design.id,total,sealed})
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await generate()
