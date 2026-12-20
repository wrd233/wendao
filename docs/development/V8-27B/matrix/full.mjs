import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {existsSync,mkdirSync} from 'node:fs'
import {join,resolve,dirname,isAbsolute,relative,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
const here=dirname(fileURLToPath(import.meta.url)),args=process.argv.slice(2),which=(k,def)=>args.includes(k)?args[args.indexOf(k)+1]:def
const target=which('--out',args.find(x=>!x.startsWith('-')));assert(target&&isAbsolute(target),'absolute external evidence directory required')
const out=resolve(target);assert(relative(process.cwd(),out).startsWith('..'+sep),'must be outside checkout');mkdirSync(out,{recursive:true})
const n=+which('--workers','4');assert(Number.isInteger(n)&&n>=1&&n<=4)
const run=(file,...args)=>new Promise((ok,no)=>{const p=spawn(process.execPath,[join(here,file),...args],{stdio:'inherit'});p.on('error',no);p.on('exit',c=>c===0?ok():no(new Error(file+': '+c)))})
if(!existsSync(join(out,'stock','water_mirror-reunion.json')))await run('prepare.mjs',out)
await Promise.all(Array.from({length:n},(_,i)=>run('run.mjs',out,''+i,''+n)))
await run('summarize.mjs',out);await run('occupied.mjs','--full',out);await run('occupied.mjs','--check','--write-summary',out);await run('cue-handoff.mjs','--full','--write-summary',out);await run('occupied-grid.mjs','--full','--write-summary',out);await run('extra-report.mjs','--write-summary',out);await run('carry.mjs','--full',out);await run('verify.mjs','--check',out,'--power')
