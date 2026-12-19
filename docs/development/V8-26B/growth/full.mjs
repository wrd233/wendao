// Generate in an EMPTY external path; no archive, checkout, reset, sync or push is performed.
import assert from 'node:assert/strict'
import {mkdir,readdir} from 'node:fs/promises'
import {resolve,join,relative,isAbsolute,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawn} from 'node:child_process'
const argv=process.argv.slice(2),arg=(k)=>argv.includes(k)?argv[argv.indexOf(k)+1]:undefined
const source=fileURLToPath(new URL('../../../../',import.meta.url)),baseline=arg('--base')??process.env.BASE_SOURCE,out=arg('--out')
assert(baseline&&isAbsolute(baseline)&&isAbsolute(out)&&relative(source,out).startsWith('..'+sep),'--base <installed pinned base checkout> --out <empty external path>')
const dir=fileURLToPath(new URL('../',import.meta.url))
const run=(cmd,args,where)=>new Promise((res,rej)=>{const p=spawn(cmd,args,{cwd:where,stdio:'inherit'});p.on('error',rej);p.on('exit',n=>n?rej(Error('child exit '+n+': '+args.join(' '))):res())})
await mkdir(out,{recursive:true});assert.equal((await readdir(out)).length,0,'refuse nonempty evidence path')
const control=join(out,'unspent-control17')
await run(process.execPath,[join(baseline,'docs/development/V8-25B/growth/pilot.mjs'),'control','2',control,'17'],baseline)
for(const [tree,phase,seeds] of [[baseline,'baseline',[17]],[source,'extension',[17,42,73,103,137,211]]]){
 await run('bash',[join(dir,'growth/run-selected.sh'),tree,dir,out,phase,...seeds.map(String)],tree)
 await run(process.execPath,[join(dir,'growth/training-audit.mjs'),'--phase',phase,'--source',tree,'--out',join(out,'audit-'+phase),'--control',join(control,'actual-growth.json')],tree)
}
await run(process.execPath,[join(dir,'growth/verify.mjs'),'--check',out,'--base',baseline],source)
