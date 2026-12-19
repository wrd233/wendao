// Recompute from immutable evidence. Caller supplies a fresh outside directory; never overwrite expectations.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve,relative,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {verify} from './verify.mjs'
import {expandWorld} from './native-ledgers.mjs'
import {holdouts,nearest,reps} from './policies.mjs'
const [basePath,finalPath,output]=process.argv.slice(2)
assert(basePath&&finalPath&&output,'usage: node compare.mjs BASE_RUN FINAL_RUN NEW_OUT')
const out=resolve(output),repo=fileURLToPath(new URL('../../../../',import.meta.url)),rel=relative(repo,out)
assert(rel==='..'||rel.startsWith('..'+sep),'do not write in repository')
await mkdir(out)
const read=async p=>JSON.parse(await readFile(p,'utf8')),pick=(xs,k)=>nearest(xs.map(x=>x[k]),.5)
const bm=await read(join(basePath,'manifest.json')),fm=await read(join(finalPath,'manifest.json'))
assert.equal(bm.head,bm.base,'lives.actual-pinned-commit')
assert.equal(bm.source.sha256,'0988233bf75f7fe45a31e716ef41e4fee9dd7037b8e75468f6d5a33d9f325bcb','lives.pinned-source')
assert.notEqual(fm.source.sha256,bm.source.sha256,'lives.paired-independent-builds')
const base=await verify(basePath),final=await verify(finalPath)
assert.deepEqual(bm.driverDigests,fm.driverDigests,'lives.paired-tapes')
assert.deepEqual(bm.queue,fm.queue,'lives.paired-inputs');assert(base.full&&final.full)
for(const r of final.lineages){assert.equal(r.stop,'ascended','lives.lineage.final-third-gate');assert.equal(r.stage[0],3);assert.equal(r.ascensions,2)}
const stageBooks={byStage:[],decisions:[],holdings:[]}
const raw={},metrics={},perStage=[],flows=[],stock=[],normalized=[],pairChanges=[]
function csv(rows){return rows.map(r=>r.map(x=>x==null?'':JSON.stringify(x).includes(',')?'"'+String(x).replaceAll('"','""')+'"':String(x)).join(',')).join('\n')+'\n'}
for(const [which,dir,report] of [['base',basePath,base],['final',finalPath,final]]){
 const src={}
 for(const job of bm.queue){
  const id=[job.scenario,job.role,job.seed].join('-'),rr=await read(join(dir,id,'row.json')),events=await read(join(dir,id,'ledger.json')),bySource={},prefix=[which,job.scenario,job.role,job.seed,holdouts.includes(job.seed)?'holdout':'calibration']
  expandWorld(rr,events,prefix,stageBooks)
  for(const e of events)for(const [currency,delta] of Object.entries(e.d)){
   const k=e.kind+':'+currency,b=bySource[k]??[0,0];b[delta>=0?0:1]+=Math.abs(delta);bySource[k]=b
  }
  for(const [k,v] of Object.entries(bySource)){const q=k.lastIndexOf(':');flows.push([...prefix,k.slice(0,q),k.slice(q+1),...v])}
  for(const [currency,terminal] of Object.entries(rr.end.wallet))if(currency!=='feather')stock.push([...prefix,currency,rr.initial[currency],terminal])
  const phase=rr.stages
  for(let i=0;i<phase.length;i++){const curr=phase[i],next=phase[i+1],to=next?.at??rr.end.worldMs,activeTo=next?.active??rr.end.activeMs
   perStage.push([...prefix,...curr.stage,curr.at/1000,curr.active/60000,to/1000,activeTo/60000,(to-curr.at)/1000,(activeTo-curr.active)/60000,(rr.gapsMs[curr.stage.join('/')]??0)/1000])
  }
  for(const m of rr.snapshots)if(m.axis!=='paired-start')normalized.push([...prefix,m.axis,m.budget,m.observed??'unknown',...m.stage,m.floor,m.wallet.qi,m.wallet.stones,m.wallet.essence,m.wallet.grass,m.wallet.pills,m.wallet.chests,m.worldMs,m.activeMs,m.nativeInputs])
  src[id]={end:rr.end,terminalSha:rr.terminal,ledgerSha:rr.sha256Ledger,stages:phase.length,seed:job.seed,role:job.role,stop:rr.stop,active:rr.end.activeMs,calendar:rr.end.worldMs,top:rr.end.floor,gaps:rr.stopGates}
 }
 raw[which]=src
 const cohort=report.cohort.filter(r=>r.role!=='alternating')
 metrics[which]={profiles:report.profiles,cohortRuns:cohort.length,totalRuns:report.runs,lineages:report.lineages,triads:report.triads,
  normalized: Object.fromEntries(['foreground','calendar'].map(axis=>[axis,Object.fromEntries(Object.keys(report.profiles).map(role=>{
   const sample=report.cohort.filter(r=>r.role===role).map(r=>r.normalized.find(x=>x.axis===axis)).filter(Boolean)
   return [role,{n:sample.length,realm:nearest(sample.map(x=>x.stage[1]),.5),floor:pick(sample,'floor'),
     worldMs:pick(sample,'worldMs'),activeMs:pick(sample,'activeMs'),stones:nearest(sample.map(x=>x.wallet.stones),.5)}]
  }))]))}
}
for(const [id,from] of Object.entries(raw.base)){const to=raw.final[id];pairChanges.push({id,held:holdouts.includes(from.seed),base:from.end,final:to.end,
 ledgerSHA256:[from.ledgerSha,to.ledgerSha],terminalSHA256:[from.terminalSha,to.terminalSha],deltaFloor:to.top-from.top,deltaActiveMs:to.active-from.active,deltaWallMs:to.calendar-from.calendar})}
const sensitivities=[]
for(const seed of reps){
 const roles=Object.fromEntries(final.triads.filter(r=>r.seed===seed).map(r=>[r.role,r]))
 const major=Array.from(new Set(Object.values(roles).flatMap(r=>Object.keys(r.walletByItem)))).sort()
 sensitivities.push({seed,strictlyHigher:Object.fromEntries(['manual','idle'].map(role=>[role,major.filter(k=>(roles[role].walletByItem[k]??0)>(roles[role==='manual'?'idle':'manual'].walletByItem[k]??0))])),
   mixed:roles.alternating.drops,manual:roles.manual.drops,idle:roles.idle.drops})
}
for(const x of sensitivities){assert(x.strictlyHigher.manual.length>0&&x.strictlyHigher.idle.length>0,'lives.pareto.materials.'+x.seed)}
const identical={}
for(const tag of ['all','cohort','lineage','triad','holdout']){
 const set=pairChanges.filter(x=>tag==='all'||(tag==='holdout'?x.held:x.id.startsWith(tag+'-')))
 identical[tag]={n:set.length,sameLedger:set.filter(x=>x.ledgerSHA256[0]===x.ledgerSHA256[1]).length,sameV21:set.filter(x=>x.terminalSHA256[0]===x.terminalSHA256[1]).length}
}
const report={version:1,identical,pinnedBase:bm.base,baseSource:bm.source,finalSource:fm.source,driverDigests:fm.driverDigests,metrics,sensitivities}
for(const [name,value] of Object.entries({'comparison.json':JSON.stringify(report)+'\n','paired.json':JSON.stringify(pairChanges)+'\n',
  'realm.csv':csv([['source','scenario','role','seed','cohort','life','realm','sub','start_sec','start_attended_min','end_sec','end_attended_min','elapsed_sec','attended_min','max_observed_stall_sec'],...perStage]),
  'balances.csv':csv([['source','scenario','role','seed','cohort','line','opening','unused_at_stop'],...stock]),
  'transactions.csv':csv([['source','scenario','role','seed','cohort','action','unit','credited','debited'],...flows]),
  'stage-sources.csv':csv([['source','scenario','role','seed','cohort','life','realm','sub','action','unit','credited','debited'],...stageBooks.byStage]),
  'stage-holdings.csv':csv([['source','scenario','role','seed','cohort','life','realm','sub','unit','last_observed_stock'],...stageBooks.holdings]),
  'stage-confirmations.csv':csv([['source','scenario','role','seed','cohort','life','realm','sub','attempt_breakthrough','ritual_guard','begin_ascension','agreed_return','agreed_reincarnation','chosen_destiny','returns','tower_bouts','effective_tower_receipts','effective_rate'],...stageBooks.decisions]),
  'normalized.csv':csv([['source','scenario','role','seed','cohort','axis','budget_ms','observation','life','realm','sub','floor','qi','stones','essence','grass','pills','chests','world_ms','attended_ms','issued_intents'],...normalized])
})){await writeFile(join(out,name),value,{flag:'wx'})}
console.log(JSON.stringify({runs:[base.runs,final.runs],paired:pairChanges.length,lineages:final.lineages.length,
  signatures: Object.keys(fm.driverDigests),generated:out,comparisonSha256:createHash('sha256').update(await readFile(join(out,'comparison.json'))).digest('hex')}))
