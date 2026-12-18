// Compare independent runs produced by journey-audit.mjs on the same machine and fixed inputs.
// Prints a NEW output path; never updates a frozen expectation.
import assert from 'node:assert/strict'
import {mkdir,mkdtemp,readFile,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {verifyOutput} from './journey-normalize.mjs'
const [before,after,baseDir=tmpdir()]=process.argv.slice(2)
assert(before&&after,'node journey-compare.mjs BASE_EVIDENCE FINAL_EVIDENCE [external-output-parent]')
const bl=await verifyOutput(resolve(before)),end=await verifyOutput(resolve(after))
const x=bl.rows,y=end.rows
assert.equal(x.length,108);assert.deepEqual(bl.summary.sortedSeedKeys,end.summary.sortedSeedKeys)
await mkdir(baseDir,{recursive:true})
const out=await mkdtemp(join(resolve(baseDir),'v824-life-comparison-'))
// Deliberately contradict an authentic final receipt in a NEW temporary copy. Never touch either run.
const probeRow=y[0],probeKey=[probeRow.role,probeRow.seed,probeRow.hours].join('-')
const tamperRoot=join(out,'negative-wallet'),bad=join(tamperRoot,'runs',probeKey)
await mkdir(bad,{recursive:true})
for(const file of ['terminal.json','raw.json'])await writeFile(join(bad,file),await readFile(join(resolve(after),'runs',probeKey,file)),{flag:'wx'})
const falseRow=structuredClone(probeRow);falseRow.end.wallet.stones++
await writeFile(join(bad,'row.json'),JSON.stringify(falseRow)+'\n',{flag:'wx'})
let reason=null
try{await verifyOutput(tamperRoot)}catch(e){reason=e.code==='ERR_ASSERTION'&&e.message.includes('journey.wallet.stones')?'journey.wallet.stones':null}
assert.equal(reason,'journey.wallet.stones','journey.negative-control.must-hit-exact-wallet')
assert.deepEqual(JSON.parse(await readFile(join(resolve(after),'runs',probeKey,'row.json'),'utf8')),probeRow,'journey.negative-control.original-changed')
await writeFile(join(out,'negative-wallet.json'),JSON.stringify({key:probeKey,field:'row.end.wallet.stones',
  actual:probeRow.end.wallet.stones,altered:falseRow.end.wallet.stones,rejected:reason,originalUntouched:true})+'\n',{flag:'wx'})
const bySeed=[], gaps=[], changed=[], forced=[], switches=[], lateProofs=[], firstReceipts=[], pressure=new Map()
const sig=r=>[r.end.realm,r.end.sub,r.end.floor,r.stop,r.commands,r.outcomes.won,r.outcomes.lost,r.firstRare?.id,r.firstEpic?.id]
for(let i=0;i<y.length;i++){
  const [a,b]=[x[i],y[i]]
  bySeed.push([b.role,b.hours,b.seed,b.stop,a.end.realm,b.end.realm,a.end.sub,b.end.sub,a.end.floor,b.end.floor,
    Math.round(a.end.ms/1000),Math.round(b.end.ms/1000),a.commands,b.commands,a.outcomes.won,b.outcomes.won,a.outcomes.lost,b.outcomes.lost,
    b.firstRare?.id??'',b.firstRare?Math.round(b.firstRare.ms/1000):'',b.firstEpic?.id??'',
    b.consecutiveReturnsWithoutRealmStageOrFloor,Math.round(b.currencyNet.stones),Math.round(b.currencyNet.essence),b.trace,b.terminalSave])
  if(JSON.stringify(sig(a))!==JSON.stringify(sig(b)))changed.push({role:b.role,hours:b.hours,seed:b.seed,before:sig(a),after:sig(b)})
  for(const [k,v] of Object.entries(b.noNewDecision))gaps.push([b.role,b.hours,b.seed,k,v.sampleStartMs,v.sampleEndMs,
    v.distinctDecisions,v.longestObservedSeconds,a.noNewDecision[k]?.longestObservedSeconds??''])
  if(b.role!=='active'){
    const first=async(root,r)=>{
      if(!r.firstRare)return null
      const raw=JSON.parse(await readFile(join(resolve(root),'runs',r.role+'-'+r.seed+'-'+r.hours,'raw.json'),'utf8'))
      return {atMs:r.firstRare.ms,items:raw.acquisitions.filter(x=>x.ms===r.firstRare.ms).map(x=>({id:x.id,grade:x.grade,via:x.via}))}
    }
    firstReceipts.push({role:b.role,hours:b.hours,seed:b.seed,before:await first(before,a),after:await first(after,b)})
  }
  if (b.role==='expert'){
    const raw=JSON.parse(await readFile(join(resolve(after),'runs',b.role+'-'+b.seed+'-'+b.hours,'raw.json'),'utf8'))
    for (const [n,e] of raw.events.entries()) {
      if(e.action!=='free-recovery-equip')continue
      const prev=raw.events.slice(0,n).findLast(q=>q.action==='bout')
      const next=raw.events.slice(n+1).find(q=>q.action==='bout')
      assert(prev && !prev.won && next && next.floorFought===prev.floorFought,'journey.retry-was-real')
      const paid={stones:e.change.stones??0,essence:e.change.essence??0}
      assert.equal(paid.stones,0);assert.equal(paid.essence,0)
      switches.push({seed:b.seed,hours:b.hours,floor:next.floorFought,from:prev.enemy,to:next.enemy,sameEnemy:prev.enemy===next.enemy,
        equipped:e.id,paid,firstWon:prev.won,retryWon:next.won,firstTicks:prev.ticks,retryTicks:next.ticks})
    }
  }
  for(const g of b.end.gaps){
    const field=Array.isArray(g)?{id:g[0],current:g[1],required:g[2]}:g
    const id=[b.role,b.hours,field.id].join(':')
    const row=pressure.get(id)??{role:b.role,hours:b.hours,id:field.id,n:0,lo:Infinity,hi:-Infinity}
    row.n++;row.lo=Math.min(row.lo,field.required-field.current);row.hi=Math.max(row.hi,field.required-field.current)
    pressure.set(id,row)
  }
  if(b.role==='active'){
    const dir=join(resolve(after),'runs','active-'+b.seed+'-'+b.hours)
    const trace=JSON.parse(await readFile(join(dir,'journey-active-trace.json'),'utf8'))
    const paid=trace.filter(x=>x.action==='browse-market'), farm=trace.filter(x=>x.action==='bout')
    const fixed=trace.filter(x=>x.action==='check-blueprint-earned')
    lateProofs.push({seed:b.seed,hours:b.hours,gates:b.cutoffBeforeAscension,marketRerolls:paid.length,
      fixedBlueprintDuels:fixed.map(x=>[x.master,x.result,x.before,x.after]),directBouts:farm.length,recentFloorReplays:farm.filter(x=>x.kind==='same-enemy-after-choice').length,
      paidBuildings:trace.filter(x=>['place-wonder','plant-bed','seal-first','seal-second'].includes(x.action)).map(e=>({action:e.action,stonesDelta:e.stonesDelta??null}))})
  }
  forced.push({role:b.role,hours:b.hours,seed:b.seed,scheduledAwaySeconds:b.awaySeconds,
    noLegalActionSeconds:null,reason:'host-selected return interval; no exhaustive continuous opportunity scan',
    sampleStalled:b.consecutiveReturnsWithoutRealmStageOrFloor>=4,gates:b.end.gaps,
    observedPaidRefreshes:b.repeatableCosts.paidRerolls,provenCeiling:b.stop})
}
const outputCsv=async(name,header,rows)=>{
  const enc=v=>'"'+String(v).replaceAll('"','""')+'"'
  await writeFile(join(out,name),[header,...rows].map(row=>row.map(enc).join(',')).join('\n')+'\n',{flag:'wx'})
}
await outputCsv('paired-lives.csv',['role','returnHours','seed','stop','baseRealm','finalRealm','baseSubstage','finalSubstage',
  'baseFloor','finalFloor','baseSeconds','finalSeconds','baseCommands','finalCommands','baseWins','finalWins','baseLosses','finalLosses',
  'firstRareOrHigher','firstRareObservedSeconds','firstEpicOrHigher','consecutiveUnchangedReturns','netStones','netEssence','traceSha256','terminalSha256'],bySeed)
await outputCsv('decision-gaps.csv',['role','returnHours','seed','realm','firstObservedMs','lastObservedMs','distinctChoices','maxSampleGapSeconds','baseMaxSampleGapSeconds'],gaps)
await writeFile(join(out,'stop-and-grind.json'),JSON.stringify(forced)+'\n',{flag:'wx'})
await outputCsv('gate-pressure.csv',['role','returnHours','gateId','livesBlockedByThisGateAtCutoff','minMissing','maxMissing'],
  [...pressure.values()].map(x=>[x.role,x.hours,x.id,x.n,x.lo,x.hi]))
await writeFile(join(out,'first-receipt-items.json'),JSON.stringify(firstReceipts)+'\n',{flag:'wx'})
await writeFile(join(out,'observed-ascension-gates.json'),JSON.stringify(lateProofs)+'\n',{flag:'wx'})
await writeFile(join(out,'tactical-switches.json'),JSON.stringify(switches)+'\n',{flag:'wx'})
await writeFile(join(out,'differences.json'),JSON.stringify({base:bl.summary,final:end.summary,changed},null,2)+'\n',{flag:'wx'})
console.log(JSON.stringify({out,paired:y.length,changed:changed.length}))
