// A second, stronger meaning of blind: ordinary enabled assist and the same fixed sword after
// every defeat, not "no input". Both sides have identical budgets, free initial kit and seed.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdir,mkdtemp,readFile,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {training,holdouts,hours} from './journey-policies.mjs'
const [full,base=tmpdir(),mode]=process.argv.slice(2);assert(full,'supply completed full run')
const root=resolve(full),game=join(root,'runtime.mjs'),manifest=JSON.parse(await readFile(join(root,'manifest.json'),'utf8'))
assert.equal(createHash('sha256').update(await readFile(game)).digest('hex'),manifest.compiledSha256)
const out=await mkdtemp(join(resolve(base),'v824-expert-controls-')),dir=fileURLToPath(new URL('.',import.meta.url))
const rows=[]
for(const interval of hours)for(const seed of (mode==='--quick'?[17]:[...training,...holdouts])){
  const key='expert-'+seed+'-'+interval,d=join(out,key)
  await mkdir(d)
  const run=spawnSync(process.execPath,[join(dir,'journey-worker.mjs'),game,d,'expert',String(seed),String(interval),'--same-kit-every-loss'],{encoding:'utf8'})
  assert.equal(run.status,0,run.stderr||'journey.expert.control')
  const read=async(p)=>JSON.parse(await readFile(p,'utf8'))
  const before=await read(join(d,'row.json')),after=await read(join(root,'runs',key,'row.json'))
  const traceA=(await read(join(d,'raw.json'))).events,traceB=(await read(join(root,'runs',key,'raw.json'))).events
  const a=traceA.find(e=>e.action==='bout'&&!e.won),b=traceB.find(e=>e.action==='bout'&&!e.won)
  assert(a&&b,'journey.expert.needs-actual-loss')
  assert.deepEqual([a.ms,a.floorFought,a.enemy,a.ticks],[b.ms,b.floorFought,b.enemy,b.ticks],'journey.expert.paired-before-divergence')
  assert.equal(before.recoveryTries,0)
  const manualGates=(trace)=>Object.fromEntries([20,30,60,100].map(floor=>{
    const bouts=trace.filter(x=>x.action==='bout'&&x.floorFought===floor)
    return [floor,{directAttempts:bouts.length,wins:bouts.filter(x=>x.won).length,losses:bouts.filter(x=>!x.won).length}]
  }))
  rows.push({seed,hours:interval,firstLoss:{ms:a.ms,floor:a.floorFought,enemy:a.enemy,ticks:a.ticks},
    fixedKit:{wins:before.outcomes.won,losses:before.outcomes.lost,floor:before.end.floor,stop:before.stop,manualGates:manualGates(traceA)},
    reviewed:{wins:after.outcomes.won,losses:after.outcomes.lost,floor:after.end.floor,stop:after.stop,manualGates:manualGates(traceB),freeRetries:after.recoveryTries}})
}
await writeFile(join(out,'fixed-vs-reviewed.json'),JSON.stringify(rows,null,2)+'\n',{flag:'wx'})
console.log(JSON.stringify({out,paired:rows.length,fixedLosses:rows.reduce((n,r)=>n+r.fixedKit.losses,0),
  reviewedLosses:rows.reduce((n,r)=>n+r.reviewed.losses,0)}))
