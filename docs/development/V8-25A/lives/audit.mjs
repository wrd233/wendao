import assert from 'node:assert/strict'
import {mkdtemp,mkdir,readFile,writeFile,copyFile} from 'node:fs/promises'
import {openSync,closeSync} from 'node:fs'
import {spawn,execFileSync} from 'node:child_process'
import {join,resolve,relative,isAbsolute,sep} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {build} from 'esbuild'
import {code} from './native-entry.mjs'
import {sourceId} from '../../V8-24A/journey-input-id.mjs'
import {policies,training,holdouts,reps} from './policies.mjs'
import {verify} from './verify.mjs'
const root=fileURLToPath(new URL('../../../../',import.meta.url)),entry=fileURLToPath(new URL('./run-world.mjs',import.meta.url))
const args=process.argv.slice(2),opt=(s,d)=>args.includes(s)?args[args.indexOf(s)+1]:d
if(args.includes('--check')){console.log(JSON.stringify(await verify(resolve(opt('--check')),args.includes('--negative-currency')?'currency':args.includes('--negative'))));process.exit(0)}
const source=resolve(opt('--source',root)),outParent=resolve(opt('--out-parent',tmpdir())),rel=relative(root,outParent)
assert(rel==='..'||rel.startsWith('..'+sep)||isAbsolute(rel),'evidence must stay outside checkout')
const full=args.includes('--full'), jobs=Number(opt('--workers',2))
assert(process.versions.node.startsWith('24.')&&jobs>=1&&jobs<=6,'use Node 24 and one to six workers')
await mkdir(outParent,{recursive:true});const out=await mkdtemp(join(outParent,'v825-lives-')),runtime=join(out,'runtime.mjs')
console.log('OUTPUT='+out)
const tapes=join(out,'input');await mkdir(tapes);const scripts=['run-world.mjs','policies.mjs','late.mjs'];for(const f of scripts)await copyFile(new URL(f,import.meta.url),join(tapes,f))
await build({stdin:{contents:code,resolveDir:source},outfile:runtime,bundle:true,platform:'node',format:'esm',define:{'import.meta.env.DEV':'false','process.env.NODE_ENV':'"production"'}})
const hash=b=>createHash('sha256').update(b).digest('hex')
const seeds=full?[...training,...holdouts]:[17],queue=[]
const plan=(role,seed,scenario)=>queue.push({role,seed,scenario})
for(const role of ['manual','daily'])for(const seed of full?reps:[17])plan(role,seed,'lineage')
for(const role of Object.keys(policies))for(const seed of seeds)plan(role,seed,'cohort')
for(const seed of full?reps:[17]){
  plan('alternating',seed,'cohort')
  for(const role of ['manual','idle','alternating'])plan(role,seed,'triad')
}
const driverDigests=Object.fromEntries(await Promise.all(scripts.map(async f=>[f,hash(await readFile(join(tapes,f)))])))
const manifest={version:1,driverDigests,full,hash:hash(await readFile(runtime)),source:await sourceId(source),head:execFileSync('git',['-C',source,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),base:'2aa5b7a2642f356beebad39e4a5ac1768a948130',seeds,holdouts,queue}
await writeFile(join(out,'manifest.json'),JSON.stringify(manifest)+'\n',{flag:'wx'})
let i=0;await Promise.all(Array.from({length:jobs},async()=>{
 while(i<queue.length){const {role,seed,scenario}=queue[i++],id=[scenario,role,seed].join('-'),dir=join(out,id)
  await mkdir(dir);const fd=openSync(join(dir,'run.log'),'wx')
  try{await new Promise((yes,no)=>{const p=spawn(process.execPath,[join(tapes,'run-world.mjs'),runtime,dir,role,String(seed),scenario],{stdio:['ignore',fd,fd]});p.on('error',no);p.on('close',c=>c===0?yes():no(Error('failed: '+dir+'/run.log')))})}finally{closeSync(fd)}
 }
}))
const report=await verify(out);await writeFile(join(out,'report.json'),JSON.stringify(report)+'\n',{flag:'wx'});console.log('OK',report.runs)
