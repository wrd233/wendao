// Default is read-only; evidence options require absolute paths outside the repository.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
const here=dirname(fileURLToPath(import.meta.url)),root=resolve(here,'../../..')
const [mode='--readonly',loc]=process.argv.slice(2),base='4bf127b3cf09f86664a554ac1fdfc987b624c88b'
assert(['--readonly','--full','--check','--negative'].includes(mode))
const outside=p=>{assert(isAbsolute(p??'')&&relative(root,resolve(p)).startsWith('..'+sep));return resolve(p)}
const proofs=[]
let failed=false
function run(name,module,args=[],want=0,marker){
 const r=spawnSync(process.execPath,[resolve(here,module),...args],{cwd:root,encoding:'utf8',maxBuffer:128*1024*1024,
  env:{...process.env,GOMAXPROCS:process.env.GOMAXPROCS??'2'}})
 const log=((r.stderr??'')+(r.stdout??'')).replace(/data:text\/javascript;base64,[\w+/=]+/g,'<bundle>')
 const pass=r.status===want&&(!marker||log.includes(marker))
 proofs.push({name,pass,exit:r.status,...(!pass&&{detail:log.slice(-4500)})})
 failed||=!pass
 return pass
}
function reject(name,message){proofs.push({name,pass:false,detail:message});failed=true}
if(mode==='--negative'){
 const pass=run('forged mirror identity','first/verify.mjs',['--negative'],1,'mirror-identity-mismatch')
 console.log(JSON.stringify({verifiedRefusal:pass,proofs}))
 process.exitCode=pass?1:2
}else{
 run('durable write refusal','../V8-26B/firstfix/disk.mjs',['--strict'])
 run('A historical bridge','../V8-26A/bridge.mjs',['--check','docs/development/V8-26A/bridge-fix.jsonl'])
 if(mode==='--readonly'){
  run('independent 15-fight mirror and authentic acquisition','first/verify.mjs')
  run('old missing-terrain V21 cannot reroll with the clock','proof/clock.mjs')
  console.log(JSON.stringify({mode,base,ok:!failed,releaseVerified:false,proofs},null,2))
  if(failed)process.exitCode=1
 }else{
  const dir=outside(loc)
  if(mode==='--full')mkdirSync(dir)
  const runManifest=await import('./verify-lanes.mjs')
  await runManifest.default({run,reject,dir,mode,here,root})
  const browser=process.env.V827_BROWSER_RAW
  if(browser&&existsSync(outside(browser)))run('actual two-endpoint Chromium evidence','browser/verify.mjs',['--check',outside(browser),'--phase','base,r1,final','--json'])
  else reject('Chromium evidence','V827_BROWSER_RAW missing')
  const bd=process.env.BASE_DIST
  if(bd&&existsSync(outside(bd)))run('raw synchronous startup never grows','../V8-22B/qa/audit-cold.mjs',[outside(bd),resolve(process.env.V827_CANDIDATE_DIST??join(root,'dist'))])
  else reject('synchronous startup','BASE_DIST missing')
  console.log(JSON.stringify({mode,base,ok:!failed,releaseVerified:!failed,proofs},null,2))
  if(failed)process.exitCode=1
 }
}
