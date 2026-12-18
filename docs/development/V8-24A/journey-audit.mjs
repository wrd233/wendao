// Node 24 + npm ci. Default quick; --full runs 108 independent lives and 6 true reincarnation re-entries.
// --source can point to a separate checkout. The work tree and all expected values are read-only.
import assert from 'node:assert/strict'
import {spawn,execFileSync} from 'node:child_process'
import {openSync,closeSync} from 'node:fs'
import {access,mkdir,mkdtemp,readFile,writeFile} from 'node:fs/promises'
import {availableParallelism,tmpdir} from 'node:os'
import {resolve,join,relative,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {createHash} from 'node:crypto'
import {imports} from './journey-game.mjs'
import {sourceId} from './journey-input-id.mjs'
import {training,holdouts,hours,policies} from './journey-policies.mjs'
import {normalizeActive,verifyOutput} from './journey-normalize.mjs'
const argv=process.argv.slice(2)
const option=(name,sub)=>{const p=argv.indexOf(name);return p<0?sub:argv[p+1]}
const root=fileURLToPath(new URL('../../../',import.meta.url)), source=resolve(option('--source',root))
const workers=Number(option('--workers','2'))
assert(process.versions.node.startsWith('24.'),'journey.node24')
assert(Number.isInteger(workers)&&workers>0&&workers<=6,'journey.workers[1,6]')
const full=argv.includes('--full'), baselineOnly=argv.includes('--baseline-active-only')
const base='4ca73f8ef74a70dbdc642601342ebc9c16c48a4a'
const hash=x=>createHash('sha256').update(x).digest('hex')
const read=async f=>JSON.parse(await readFile(f,'utf8'))
const check=option('--check',null)
if(check){
  const cfg=await read(join(check,'manifest.json'));const {summary}=await verifyOutput(check,{quick:!cfg.full,baselineActiveOnly:cfg.baselineOnly})
  assert.deepEqual(await read(join(check,'summary.json')),summary,'journey.stored-summary')
  if(cfg.full&&!cfg.baselineOnly)await verifyReentries(check)
  console.log(JSON.stringify({verified:summary.n,mode:summary.mode}));process.exit(0)
}
const outParent=resolve(option('--out-parent',tmpdir())),outside=relative(resolve(root),outParent)
assert(outside==='..'||outside.startsWith('..'+sep),'journey.evidence-outside')
await mkdir(outParent,{recursive:true})
const out=await mkdtemp(join(outParent,'v824-journeys-')),runs=join(out,'runs'),runtime=join(out,'runtime.mjs')
console.log('Journey evidence: '+out)
await mkdir(runs)
const head=(()=>{try{return execFileSync('git',['-C',source,'rev-parse','HEAD'],{encoding:'utf8'}).trim()}catch{return null}})()
const entry=join(root,'docs/development/V8-23A/life/runner.mjs')
const baselineDriverHash='2ddc24bf5e731d25096d5fe62f9b9d29c86e28f9da46b4af5fa58ba515e18936'
assert.equal(hash(await readFile(entry)),baselineDriverHash,'journey.v823-fixture-changed-review-new-version')
await build({stdin:{contents:imports,resolveDir:source},outfile:runtime,bundle:true,platform:'node',format:'esm',
  define:{'import.meta.env.DEV':'false','process.env.NODE_ENV':'"production"'}})
const tiny=await build({stdin:{contents:"export {RELIC_MAP} from './src/data/relicsAndTechniques'",resolveDir:source},bundle:true,platform:'node',format:'esm',write:false})
const map=(await import('data:text/javascript;base64,'+Buffer.from(tiny.outputFiles[0].contents).toString('base64'))).RELIC_MAP
const grades=Object.fromEntries(Object.entries(map).map(([k,x])=>[k,x.rarity]))
const manifest={format:1,gameplaySources:await sourceId(source),pinnedBase:base,sourceHead:head,compiledSha256:hash(await readFile(runtime)),baselineDriverHash,full,baselineOnly,
  training,holdouts,policy:policies,hours,workers,availableCpus:availableParallelism()}
await writeFile(join(out,'manifest.json'),JSON.stringify(manifest)+'\n',{flag:'wx'})
async function run(entry,args,log,env={}){
  const fd=openSync(log,'wx')
  try{await new Promise((ok,bad)=>{
    const child=spawn(process.execPath,[entry,...args],{cwd:source,env:{...process.env,...env},stdio:['ignore',fd,fd]})
    child.once('error',bad);child.once('close',c=>c===0?ok():bad(Error(log+' exit '+c)))
  })}finally{closeSync(fd)}
}
const seeds=full?[...training,...holdouts]:[17],cadences=full?hours:[2],roles=baselineOnly?['active']:full?Object.keys(policies):['casual','idle']
const queue=cadences.flatMap(h=>seeds.flatMap(seed=>roles.map(role=>({role,seed,h}))))
const player=fileURLToPath(new URL('./journey-worker.mjs',import.meta.url))
let ix=0
await Promise.all(Array.from({length:Math.min(workers,queue.length)},async()=>{
  while(ix<queue.length){
    const {role,seed,h}=queue[ix++],dir=join(runs,role+'-'+seed+'-'+h);await mkdir(dir)
    if(role==='active'){
      await run(entry,['active','--life'],join(dir,'run.log'),{JOURNEY_SOURCE:source,JOURNEY_POLICY:'recommended',JOURNEY_SEED:String(seed),
        JOURNEY_RETURN_HOURS:String(h),JOURNEY_BLUEPRINT_ROUTE:'fixed',JOURNEY_MARKET_STREAM:'shared',JOURNEY_OUTPUT:dir,JOURNEY_WAIT_PROBE:'0'})
      await normalizeActive(dir,grades)
    }else await run(player,[runtime,dir,role,String(seed),String(h)],join(dir,'run.log'))
  }
}))
if(full&&!baselineOnly){
  await mkdir(join(out,'reentry'))
  for(const [seed,h] of [[17,2],[1949,12],[3571,2]])for(const branch of ['reincarnate','return']){
    const d=join(out,'reentry',seed+'-'+h+'-'+branch);await mkdir(d)
    await run(player,[runtime,d,'reentry',String(seed),String(h),join(runs,'active-'+seed+'-'+h,'branch-'+branch+'-save.json')],join(d,'run.log'))
  }
  await verifyReentries(out)
}
const {summary,rows}=await verifyOutput(out,{quick:!full,baselineActiveOnly:baselineOnly})
await writeFile(join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n',{flag:'wx'})
await writeFile(join(out,'rows.jsonl'),rows.map(x=>JSON.stringify(x)).join('\n')+'\n',{flag:'wx'})
console.log(JSON.stringify({runs:summary.n,mode:summary.mode,active:cadences.map(h=>summary.profiles['active-'+h]?.medianSeconds??null),compiled:manifest.compiledSha256}))
async function verifyReentries(out){
  for(const [seed,h] of [[17,2],[1949,12],[3571,2]])for(const kind of ['reincarnate','return']){
    const i=await read(join(out,'reentry',seed+'-'+h+'-'+kind,'reentry.json'))
    const row=await read(join(out,'runs','active-'+seed+'-'+h,'row.json'))
    assert.equal(i.source,row.branches[kind].to,'journey.reentry-source');assert.deepEqual(i.generation,[1,Number(kind==='return')])
    assert.equal(i.trace.action,'bout');assert.equal(i.floor,1);assert.equal(i.won,i.trace.won)
  }
}
