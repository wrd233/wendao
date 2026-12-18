// Re-run cases into a new external directory by default. No regeneration of any committed reference.
import {mkdtemp,mkdir} from 'node:fs/promises'
import {spawnSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join,isAbsolute,relative} from 'node:path'
import {fileURLToPath} from 'node:url'
const here=fileURLToPath(new URL('./',import.meta.url)),root=fileURLToPath(new URL('../../../../',import.meta.url))
const out=process.argv[2]??await mkdtemp(join(tmpdir(),'wendao-v824b-combat-'))
if(!isAbsolute(out)||!relative(root,out).startsWith('..'))throw Error('Use an absolute evidence directory outside the checkout')
for(const p of ['candidate','current'])await mkdir(join(out,p),{recursive:true})
const steps=[['matrix.mjs','current'],['scope.mjs','current'],['tickets.mjs','current'],
 ['../../V8-23B/combat/audit.mjs','candidate'],['../../V8-23B/combat/carriers.mjs','candidate'],
 ['../../V8-23B/combat/verify-traces.mjs','candidate'],['verify.mjs','.']]
for(const [script,dir] of steps){
 const r=spawnSync(process.execPath,[join(here,script),join(out,dir)],{stdio:'inherit',cwd:root})
 if(r.status!==0)process.exit(r.status??1)
}
console.log('evidence: '+out)
