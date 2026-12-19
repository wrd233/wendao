import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFile,readdir,mkdir,writeFile,stat,copyFile} from 'node:fs/promises'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve,join,relative,dirname,sep,isAbsolute} from 'node:path'
import {openSync,closeSync} from 'node:fs'
import {prepareGame} from './prepare-game.mjs'
import {base,profiles,seeds,holdouts} from './policies.mjs'
const arg=process.argv.slice(2), val=(k,d)=>arg.includes(k)?arg[arg.indexOf(k)+1]:d
const hash=b=>createHash('sha256').update(b).digest('hex')
const source=resolve(val('--source',process.cwd())),path=val('--out'),mode=val('--mode','cohort'),arm=val('--arm','adopt'),phase=val('--phase','tuned')
assert(path&&isAbsolute(path)&&['cohort','route','decade'].includes(mode));const out=resolve(path)
assert(relative(source,out).startsWith('..'+sep),'new external directory required')
await mkdir(out);const bin=join(out,'native-engine.mjs'),binarySHA=await prepareGame(source,bin)
const afterReturnRoute=val('--after-return-route');assert(!afterReturnRoute||['traditional','free','adaptive'].includes(afterReturnRoute))
const available=val('--sets','full'),ids=arg.includes('--seed')?[Number(val('--seed'))]:
  available==='train'?seeds.filter(x=>!holdouts.includes(x)):available==='held'?holdouts:mode==='cohort'?seeds:[17,42,73,...holdouts]
const rows=[]
if(mode==='cohort')for(const profile of (arg.includes('--profile')?[val('--profile')]:Object.keys(profiles)))for(const seed of ids)rows.push({profile,seed,route:profiles[profile].route})
else for(const route of arg.includes('--route')?[val('--route')]:['traditional','free','adaptive'])for(const seed of ids)rows.push({profile:null,route,seed})
const inputs=join(out,'policy');await mkdir(inputs);const hashInputs={};for(const f of ['world.mjs','run.mjs','journey-policy.mjs','worker.mjs','policies.mjs','prepare-game.mjs']){const src=new URL(f,import.meta.url);hashInputs[f]=hash(await readFile(src));await copyFile(src,join(inputs,f))}
const late=join(source,'docs/development/V8-25A/lives/late.mjs');await copyFile(late,join(inputs,'native-late.mjs'));hashInputs['native-late.mjs']=hash(await readFile(late))
await writeFile(join(out,'manifest.json'),JSON.stringify({version:1,mode,arm,phase,holdouts,rows,binarySHA,hashInputs,sourceBase:base})+'\n',{flag:'wx'})
let slot=0;const workers=Number(val('--workers','2'));assert(workers>=1&&workers<=6)
// Optional operating-system admission gate for extra workers; it never enters a game
// clock, RNG, decision, lifecycle, manifest, ledger or held-out seed.
const ramp=val('--ramp-after')
await Promise.all(Array.from({length:workers},async(_,worker)=>{
  if(ramp&&worker>0){
    assert(isAbsolute(ramp),'external worker-admission marker')
    while(true){try{await stat(ramp);break}catch(e){if(e.code!=='ENOENT')throw e}
      await new Promise(done=>setTimeout(done,1000))}
  }
  while(slot<rows.length){
    const j=rows[slot++],id=[j.profile??j.route,j.seed].join('-'),dir=join(out,id);await mkdir(dir)
    const fd=openSync(join(dir,'stderr.log'),'wx'),opts={source,afterReturnRoute,binary:bin,nativeLate:join(inputs,'native-late.mjs'),out:dir,...j,arm,phase,mode}
    try{await new Promise((ok,no)=>{const p=spawn(process.execPath,[join(inputs,'worker.mjs'),JSON.stringify(opts)],{stdio:['ignore',fd,fd]});p.on('error',no);p.on('exit',c=>c===0?ok():no(Error('failed '+id+'; read its stderr.log')))})}finally{closeSync(fd)}
  }
}));console.log(JSON.stringify({states:rows.length,mode,arm,phase}))
