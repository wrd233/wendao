import {mkdirSync,readFileSync,existsSync,writeFileSync,renameSync,rmSync,mkdtempSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join,dirname,resolve} from 'node:path'
import {spawn} from 'node:child_process'
import {tmpdir} from 'node:os'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {seeds,strategies} from './campaign.mjs'
const here=dirname(fileURLToPath(import.meta.url)),[op,sourceArg,outputArg,...opts]=process.argv.slice(2)
const source=resolve(sourceArg??'.'),out=resolve(outputArg??mkdtempSync(join(tmpdir(),'journey28-life-')))
assert(!out.startsWith(source+'/')&&out!==source,'raw evidence must be outside the checkout')
const jobs=Math.max(1,Math.min(8,Number(opts[opts.indexOf('--jobs')+1])||2)),entry=join(out,'world.mjs')
const proc=(args,opt={})=>new Promise((ok,no)=>{const c=spawn(process.execPath,args,{stdio:['ignore','pipe','pipe'],...opt});let s='',e='';c.stdout.on('data',d=>s+=d);c.stderr.on('data',d=>e+=d);c.on('error',no);c.on('exit',n=>n?no(Error(args.at(-3)+' failed '+n+': '+e)):ok(s))})
mkdirSync(out,{recursive:true})
const kind=opts.includes('--short')?['short']:opts.includes('--long')?['long']:['short','long']
if(op==='--build'){
 const extra=readFileSync(join(here,'game.export'),'utf8'),path=join(out,'audit-entry.txt')
 let hooks='';if(existsSync(join(source,'src/store/hunt27/routes28.ts')))hooks=readFileSync(join(here,'hunt.export'),'utf8')
 writeFileSync(path,extra+hooks)
 await proc([join(here,'../../V8-27A/lives/engine.mjs'),source,entry],{env:{...process.env,LIFE27_EXPORTS:path}})
 console.log(readFileSync(entry+'.json','utf8'));process.exit(0)
}
assert(op==='--run'||op==='--quick')
const picked=opts.includes('--holdout')?x=>x%4===3:opts.includes('--discovery')?x=>x%4!==3:()=>true
const from=opts.includes('--from')?Number(opts[opts.indexOf('--from')+1]):0,until=opts.includes('--until')?Number(opts[opts.indexOf('--until')+1]):128
const all=kind.flatMap(k=>(op==='--quick'?seeds.slice(0,1):seeds.slice(0,k==='long'?32:128)).flatMap((seed,j)=>picked(j)&&j>=from&&j<until?strategies.map(policy=>({k,seed,policy})):[]))
let next=0,done=0,error=false
await Promise.all(Array.from({length:jobs},async()=>{while(!error&&next<all.length){
 const i=next++,{k,seed,policy}=all[i],dir=join(out,k,seed+'-'+policy)
 if(existsSync(join(dir,'row.json.gz'))){
   const row=JSON.parse(gunzipSync(readFileSync(join(dir,'row.json.gz'))));assert(row.seed===seed&&row.policy===policy&&row.length===k);if(row.fights.every(f=>f.launch)&&row.ledger.filter(e=>e.event==='return').every(e=>Object.hasOwn(e,'priorRebirth'))){done++;continue}
   renameSync(dir,dir+'.superseded-no-launch-'+Date.now())
 }
 try{
 mkdirSync(dirname(dir),{recursive:true});const staging=mkdtempSync(dir+'.running-');
 const msg=await proc([join(here,'campaign.mjs'),source,entry,staging,String(seed),policy,k])
 renameSync(staging,dir);done++;if(done%8===0||done===all.length)console.log(done+'/'+all.length,msg.trim())
 }catch(e){error=true;throw e}
}}))
