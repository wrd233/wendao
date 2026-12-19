// Generate outside the repo. Optional third argument is an independent EXACT base checkout with the same Node24 dependencies.
// Without it, this script materializes the committed base + a private copy of the installed dependencies in temporary storage.
import assert from 'node:assert/strict'
import {mkdtempSync,cpSync,mkdirSync,rmSync,existsSync} from 'node:fs'
import {join,resolve,relative} from 'node:path'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
const at=process.cwd(),out=resolve(process.argv[2]);assert(relative(at,out).startsWith('..'))
const BASE='5fadb47ad9464a3531b5d9e5db7e52b7a120a13c'
const run=(script,args=[],cwd=at)=>execFileSync(process.execPath,[script,...args],{cwd,stdio:'inherit'})
const dir='docs/development/V8-26B/combat/',old=process.argv[3]?resolve(process.argv[3]):null
mkdirSync(out,{recursive:true})
for(const n of ['audit','rescue-disk','factual-api','zero-source','scope','acquisition-branches','verify'])run(dir+n+'.mjs',[out])
const temp=old?null:mkdtempSync(join(tmpdir(),'v826-base-')),base=old??join(temp,'tree')
try{
 if(old){
  assert.equal(execFileSync('git',['rev-parse','HEAD'],{cwd:old,encoding:'utf8'}).trim(),BASE)
  assert(!execFileSync('git',['status','--porcelain','--untracked-files=no'],{cwd:old,encoding:'utf8'}).trim(),'dirty base')
 }else{
  assert(existsSync('node_modules/esbuild'));mkdirSync(base)
  const tar=join(temp,'base.tar')
  execFileSync('git',['archive','--format=tar','-o',tar,BASE,'src','docs','package.json','tsconfig.app.json'])
  execFileSync('tar',['-xf',tar,'-C',base]);cpSync(join(at,'node_modules'),join(base,'node_modules'),{recursive:true,verbatimSymlinks:true})
 }
 for(const [name,repo] of [['base',base],['final',at]])for(const [n,script] of [
   ['145','V8-23B/combat/audit.mjs'],['472','V8-24B/combat/matrix.mjs'],['440','V8-25B/battle/audit.mjs']]){
   const target=join(out,'legacy',name,n);mkdirSync(target,{recursive:true});run('docs/development/'+script,[target],repo)
 }
 run(dir+'extended.mjs',[out])
}finally{if(temp)rmSync(temp,{force:true,recursive:true})}
