// Run from the specified repository root. V826_MATRIX_WORKERS controls a bounded number of independent child processes.
// This creates ONLY a fresh outside evidence directory; never overwrite a sealed experiment.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {join,resolve,dirname,relative,isAbsolute} from 'node:path'
import {stamp} from './stamp.mjs'
import {here,write} from './io.mjs'
const p=process.argv[2],workers=Number(process.env.V826_MATRIX_WORKERS??1)
assert(p&&isAbsolute(p)&&relative(process.cwd(),p).startsWith('..'));assert(workers>=1&&workers<=8&&Number.isInteger(workers))
await mkdir(dirname(p),{recursive:true});await mkdir(p);const before=await stamp();await write(join(p,'source-before.json'),before)
const run=(name,args)=>new Promise((ok,fail)=>{const child=spawn(process.execPath,[join(here,name),...args],{cwd:process.cwd(),env:process.env,stdio:'inherit'});child.on('error',fail);child.on('close',c=>c===0?ok():fail(Error(name+' exit '+c)))})
await Promise.all(Array.from({length:workers},(_,i)=>run('run.mjs',['--out',p,'--shard',i+'/'+workers])))
const after=await stamp();await write(join(p,'source-after.json'),after)
assert.equal(after.modelHash,before.modelHash,'source changed during sweep: quarantine and rerun')
assert.equal(after.experimentHash,before.experimentHash,'experiment changed during sweep: quarantine and rerun')
await run('verify.mjs',['--check',p,'--write']);await run('verify.mjs',['--check',p,'--negative'])
await Promise.all(Array.from({length:workers},(_,i)=>run('replay.mjs',['--check',p,'--sweep','--shard',i+'/'+workers])))
await run('replay.mjs',['--check',p,'--case','dense:validation:net:occasional:8','--against','net-bare','--out',join(p,'one-fight.json')])
await run('replay.mjs',['--check',p,'--case','dense:validation:net:occasional:8','--negative'])

const aux=join(p,'supplemental');await mkdir(aux)
await run('edges.mjs',[join(aux,'additional')])
await run('edges.mjs',['--check',join(aux,'additional')])
await run('storm-check.mjs',[join(aux,'voluntary')])
await run('reserved-pressure.mjs',[join(aux,'secondary-heldout')])
await run('reserved-pressure.mjs',['--check',join(aux,'secondary-heldout')])
await run('geometry-probe.mjs',[join(aux,'strict-geometry.json')])
await run('dead-recipe.mjs',[join(aux,'dead-recipe.json')])
await run('tables.mjs',[p])
if(process.env.V826_F31_V21)await run('real-sources.mjs',[process.env.V826_F31_V21,join(aux,'earned-sources.json')])
