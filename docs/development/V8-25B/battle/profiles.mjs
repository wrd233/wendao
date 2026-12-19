// Candidate power test: same formal fitted original and 120-Hz admissions, different drawing schedules.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {resolve,relative,join} from 'node:path'
import {E,now,sha} from '../../V8-24B/combat/fixtures.mjs'
const out=resolve(process.argv[2]??'.');assert(relative(process.cwd(),out).startsWith('..'),'external destination required')
const at=n=>readFile(join(out,'experiments',n+'.json'),'utf8').then(JSON.parse)
const [b,rows,d]=await Promise.all([at('builds-v21'),at('rows'),at('design')])
const item=b.find(x=>x.recipe==='pressure-guard/3'),state=E.parseSave(JSON.stringify(item.v21),now);assert(state)
const row=rows.find(r=>r.name===item.recipe&&r.floor===75&&r.input===0),runs=[]
for(const mode of ['rich','eco','still']){
  const pre=sha(state);E.setPowerMode(mode)
  const r=E.replayTower(state,{floor:row.floor,plan:item.plan,tape:d.inputs[row.input],profile:mode})
  assert.equal(sha(state),pre)
  const logic=sha(r.log),trail=sha(r.trace);assert.equal(logic,row.logic);assert.equal(trail,row.trajectory)
  const maxDisplayed=Math.max(0,...r.view.frames.map(f=>f.events.length))
  assert(maxDisplayed<=r.view.cap&&r.metrics.peakFlights<=9)
  runs.push({mode,logic,trail,ticks:r.result.ticks,actualWedges:r.trace.filter(e=>e.pressure25?.poise>0).length,
    maxDisplayed,visibleEvents:r.view.frames.reduce((n,f)=>n+f.events.length,0),budget:r.view.cap,peak:r.metrics.peakFlights})
}
await writeFile(join(out,'profiles.json'),JSON.stringify({case:row.id,sampling:'logical cursor; display feed bounded per sampled bucket, not a physical-device FPS measurement',runs})+'\n')
console.log(JSON.stringify(runs))
