// Only after a terminated audit (never alongside a writer): preserve incomplete attempts and
// finish the original frozen game binary, strategy tapes and job list without rerunning completed worlds.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {openSync,closeSync} from 'node:fs'
import {access,open,readFile,writeFile,rename,mkdir,unlink} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {resolve,join} from 'node:path'
import {verify} from './verify.mjs'
const [raw,n='2']=process.argv.slice(2),root=resolve(raw),N=Number(n)
assert(Number.isInteger(N)&&N>=1&&N<=6)
const manifest=JSON.parse(await readFile(join(root,'manifest.json'),'utf8')),hash=b=>createHash('sha256').update(b).digest('hex')
assert.equal(hash(await readFile(join(root,'runtime.mjs'))),manifest.hash,'lives.resume.game')
for(const [k,h] of Object.entries(manifest.driverDigests)){assert.equal(hash(await readFile(join(root,'input',k))),h,'lives.resume.tape')}
const lock=join(root,'RESUMING');await (await open(lock,'wx')).close()
let i=0;const exists=async p=>{try{await access(p);return true}catch{return false}}
try{
 assert(!await exists(join(root,'report.json')),'already complete; run --check')
 await Promise.all(Array.from({length:N},async()=>{
  while(i<manifest.queue.length){
   while(await exists(join(root,'PAUSE')))await new Promise(ok=>setTimeout(ok,1000))
   if(i>=manifest.queue.length)return
   const {role,seed,scenario}=manifest.queue[i++],id=[scenario,role,seed].join('-'),dir=join(root,id)
   if(await exists(join(dir,'row.json'))&&await exists(join(dir,'ledger.json'))&&await exists(join(dir,'bouts.json')))continue
   if(await exists(dir))await rename(dir,join(root,'interrupted-'+id+'-'+Date.now()))
   await mkdir(dir);const fd=openSync(join(dir,'run.log'),'wx')
   try{await new Promise((yes,no)=>{const p=spawn(process.execPath,[join(root,'input/run-world.mjs'),join(root,'runtime.mjs'),dir,role,String(seed),scenario],{stdio:['ignore',fd,fd]});p.on('error',no);p.on('close',c=>c===0?yes():no(Error(dir+'/run.log')))})}finally{closeSync(fd)}
  }
 }))
 const result=await verify(root);await writeFile(join(root,'report.json'),JSON.stringify(result)+'\n',{flag:'wx'});console.log('OK',result.runs)
}finally{await unlink(lock)}
