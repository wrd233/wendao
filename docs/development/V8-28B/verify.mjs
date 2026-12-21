import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {existsSync,mkdirSync,realpathSync} from 'node:fs'
import {isAbsolute,join,relative,sep} from 'node:path'
import {fileURLToPath} from 'node:url'

const dir=fileURLToPath(new URL('.',import.meta.url))
const root=realpathSync(join(dir,'../../..'))
const [mode,given]=process.argv.slice(2)
assert.equal(process.versions.node.split('.')[0],'24','Node 24 required')
assert(['--quick','--full','--check','--negative','--cold-gate'].includes(mode)&&isAbsolute(given??''))
if(['--quick','--full'].includes(mode)&&!existsSync(given))mkdirSync(given,{recursive:true})
const out=realpathSync(given)
assert(relative(root,out).startsWith('..'+sep),'external evidence directory required')
function run(bin,args){
 const r=spawnSync(bin,args,{cwd:root,stdio:'inherit'})
 assert.equal(r.status,0,args.join(' ')+': '+(r.error??r.signal??r.status))
}
const node=(script,...args)=>run(process.execPath,[join(dir,script),...args])
const at=(name)=>join(out,name)
run('python3',[join(dir,'scope.py')])
if(mode==='--cold-gate'){
 node('browser/extras.mjs',mode,at('browser'))
}else if(mode==='--quick'||mode==='--full'){
 const full=mode==='--full'
 node('vault/replay.mjs','--emit',at('vault'))
 node('bridge.mjs','--emit',at('bridge'))
 node('combat/verify.mjs',mode,...(full?[at('combat')]:[]))
 node('life/verify.mjs',mode,at('life'))
 if(full){
  run(process.execPath,[join(dir,'../V8-27B/proof/rites.mjs'),'--full',at('rites')])
  node('rites/replay.mjs','--emit',at('rites'))
 }
}else{
 node('vault/replay.mjs',mode,at('vault'))
 node('bridge.mjs',mode,at('bridge'))
 node('combat/verify.mjs',mode,at('combat'))
 node('life/verify.mjs',mode,at('life'))
 node('rites/replay.mjs',mode,at('rites'))
 node('browser/check.mjs',mode,at('browser'),'r2')
 node('browser/extras.mjs',mode,at('browser'))
}
