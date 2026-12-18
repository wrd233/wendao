// Reports are derived from real settled state/receipts, not a prescribed realm sequence.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {realmGaps,policies,hours,training,holdouts,reference,quantile} from './journey-policies.mjs'
const hash=x=>createHash('sha256').update(x).digest('hex')
const read=async(path)=>JSON.parse(await readFile(path,'utf8'))
export async function normalizeActive(dir,grades){
  const [r,trace,goals,terminal,endings,fork,upper]=await Promise.all(['journey-active.json','journey-active-trace.json','journey-active-goals.json','journey-active-save.json','endings.json','journey-active-fork.json','journey-active-upper.json'].map(f=>read(join(dir,f))))
  assert.equal(hash(JSON.stringify(trace)),r.traceHash);assert.equal(hash(JSON.stringify(goals)),r.goalHash)
  assert.equal(hash(fork.bytes),fork.sha);assert.equal(hash(upper.bytes),upper.sha)
  assert.equal(r.end.realm,11,'journey.active.never-ascended');assert.equal(terminal.ascensionCount,1)
  const before=JSON.parse(fork.bytes)
  assert(before.caveGrid.flat().some(c=>c.buildingId==='pocket_core'&&before.pocketCores.some(p=>p.id===c.pocketCoreId&&p.generation>=2)),'journey.active.core-in-slot')
  const activeLaws=before.equippedLaws.filter(l=>before.learnedLaws.includes(l)&&before.daoEvidence.verifiedLaws?.includes(l))
  assert(new Set(activeLaws).size>=2,'journey.active.witnessed-equipped-laws')
  assert.equal(endings.reincarnate.from,fork.sha);assert.equal(endings.return.from,upper.sha)
  for(const k of ['reincarnate','return']){
    const branch=await read(join(dir,'branch-'+k+'-save.json'))
    assert.equal(hash(JSON.stringify(branch)),endings[k].to)
    assert.equal(branch.reincarnationCount,1);assert.equal(branch.ascensionCount,Number(k==='return'))
  }
  const t=upper.now-1790000000000,start=r.frames.find(x=>x.label==='new'),end=r.frames.find(x=>x.label==='ascension')
  assert(start&&end&&Number.isSafeInteger(t));const changes=r.progressIntervals
  const realmAt=ms=>Number(changes.findLast(p=>p.t*1000<=ms)?.status.split('/')[0]??0)
  // Earliest proven item observation. A bout fields the exact new ids at the instant of settlement.
  // Items first seen between checkpoints get a time bracket; never backdate them to an exact tick.
  const observations=[]
  for(const e of trace)for(const id of e.newIds??[])observations.push({ms:e.atMs,id,grade:grades[id],via:e.action})
  const milestones=[]
  for(const f of (await readdir(dir)).filter(x=>x.startsWith('checkpoint-')&&x.endsWith('.json'))){
    const cp=await read(join(dir,f)),s=JSON.parse(cp.bytes)
    milestones.push({ms:cp.atMs,realm:s.realmIndex,owned:s.ownedRelics,open:s.unlockedSystems})
  }
  milestones.sort((a,b)=>a.ms-b.ms)
  for(const [i,c] of milestones.entries()){
    for(const id of c.owned)if(!start.gear.includes(id)&&!observations.some(v=>v.id===id&&v.ms<=c.ms)){
      observations.push({ms:c.ms,lowerMs:milestones.slice(0,i).findLast(x=>!x.owned.includes(id))?.ms??0,id,grade:grades[id],via:'save-observation'})
    }
  }
  const group=[...observations].sort((a,b)=>a.ms-b.ms),initial={stones:start.stones,spirit:start.spirit,essence:0,qi:start.qi}
  const wallet={stones:terminal.spiritStones,spirit:terminal.spirit,essence:terminal.relicEssence,qi:terminal.qi}
  const points=[
    ...goals.map(e=>({ms:e.atMs,realm:realmAt(e.atMs),keys:[...(e.next?['hint:'+e.next.target.kind+':'+e.next.target.id+':'+e.next.status]:[]),...(e.lesson?['lesson:'+e.lesson]:[]),...(e.chapterChoices??[]).map(([id,stage])=>'chapter:'+id+':'+stage),...(e.pending?['fixed:'+e.pending]:[])]})),
    ...milestones.map(e=>({ms:e.ms,realm:e.realm,keys:[...e.owned.map(x=>'gear:'+x),...e.open.map(x=>'open:'+x)]})),
    ...changes.map(e=>({ms:e.t*1000,realm:realmAt(e.t*1000),keys:[]})),
  ]
  const row={version:1,role:'active',seed:r.seed,hours:r.visitHours,policy:policies.active,end:{ms:t,realm:terminal.realmIndex,sub:terminal.realmSubStage,floor:terminal.bestTowerWave,wallet,owned:terminal.ownedRelics.length,activeLaws,gaps:r.end.gaps},
    stop:'ascended',consecutiveReturnsWithoutRealmStageOrFloor:0,visits:r.counters['away-return']??0,returns:r.counters['away-return']??0,
    commands:end.hostActions,initial,terminalSave:hash(JSON.stringify(terminal)),currencyNet:Object.fromEntries(Object.entries(wallet).map(([k,v])=>[k,v-initial[k]])),
    firstRare:group.find(x=>['rare','epic','mythic'].includes(x.grade))??null,firstEpic:group.find(x=>['epic','mythic'].includes(x.grade))??null,
    noNewDecision:realmGaps(points,{ms:t,realm:11}),sampledDecisionBasis:'baseline first-observed offer/open/item at state checkpoints and accepted actions; not every tick',
    repeatableCosts:{paidRerolls:r.counters['browse-market']??0,paidSpirit:r.shopSpirit},awaySeconds:r.waitSeconds,combatSeconds:r.combatSeconds,
    outcomes:{won:trace.filter(e=>e.action==='bout'&&e.win).length,lost:trace.filter(e=>e.action==='bout'&&!e.win).length},controls:[],refused:r.declinedCalls,
    payoffs:{acquiredRelics:group.length?new Set(group.map(x=>x.id)).size:0,claimed:trace.filter(x=>x.action==='claim').map(x=>x.id),levelsReached:[terminal.realmIndex,terminal.realmSubStage],owned:terminal.ownedRelics.length},
    cutoffBeforeAscension:{gates:before.realmIndex,laws:activeLaws,coreGenerations:before.pocketCores.map(c=>c.generation),floors:before.bestTowerWave},trace:r.traceHash,branches:endings}
  // Raw baseline timer uses rounded observation seconds; exact endpoint is the serialized upper clock.
  await writeFile(join(dir,'row.json'),JSON.stringify(row)+'\n',{flag:'wx'})
  return row
}
export async function verifyOutput(out,{quick=false,baselineActiveOnly=false}={}){
  const seeds=quick?[17]:[...training,...holdouts],cadences=quick?[2]:hours
  const roles=baselineActiveOnly?['active']:quick?['casual','idle']:Object.keys(policies)
  const rows=[]
  for(const role of roles)for(const h of cadences)for(const seed of seeds){
    const d=join(out,'runs',role+'-'+seed+'-'+h),a=await read(join(d,'row.json'))
    assert.deepEqual([a.role,a.seed,a.hours],[role,seed,h],'journey.key')
    const save=await read(join(d,role==='active'?'journey-active-save.json':'terminal.json'))
    assert.equal(hash(JSON.stringify(save)),a.terminalSave,'journey.terminal.sha')
    assert.equal(save.realmIndex,a.end.realm,'journey.terminal.realm')
    assert.equal(save.schemaVersion,21);assert.equal(save.bestTowerWave,a.end.floor)
    const raw=role==='active'?null:await read(join(d,'raw.json'))
    const trace=raw?.events??await read(join(d,'journey-active-trace.json'))
    assert.equal(hash(JSON.stringify(trace)),a.trace,'journey.trace.sha')
    for(const [field,key] of Object.entries({spiritStones:'stones',relicEssence:'essence',spirit:'spirit',qi:'qi'})){
      assert.equal(a.end.wallet[key],save[field],'journey.wallet.'+key)
      assert.equal(a.currencyNet[key],save[field]-a.initial[key],'journey.wallet.net.'+key)
    }
    if(raw){
      assert.deepEqual(a.noNewDecision,realmGaps(raw.points,a.end),'journey.realm-gap')
      assert.deepEqual(a.firstRare,raw.acquisitions.find(x=>['rare','epic','mythic'].includes(x.grade))??null,'journey.first-owned-item')
      assert.deepEqual(a.firstEpic,raw.acquisitions.find(x=>['epic','mythic'].includes(x.grade))??null,'journey.first-epic-item')
      assert.equal(a.returns,raw.waits.length);assert.equal(a.awaySeconds,raw.waits.reduce((n,w)=>n+(w.endMs-w.startMs)/1000,0))
    }
    const combats=trace.filter(e=>e.action==='bout')
    assert.equal(a.outcomes.won,combats.filter(e=>e.won??e.win).length,'journey.fights.credited-wins')
    assert.equal(a.outcomes.lost,combats.filter(e=>!(e.won??e.win)).length,'journey.fights.actual-losses')
    for(const g of Object.values(a.noNewDecision))assert(g.longestObservedSeconds>=0&&g.longestObservedSeconds<=(g.sampleEndMs-g.sampleStartMs)/1000,'journey.gap.outside-window')
    assert(a.commands>=0&&Number.isFinite(a.end.ms)&&a.end.ms>0&&Object.entries(a.noNewDecision).length>0)
    assert.equal(a.repeatableCosts.paidRerolls,0,'journey.reroll-unplanned')
    if(role==='active'){assert.equal(a.stop,'ascended');assert.equal(a.end.realm,11);assert.equal(a.end.floor,100);assert(a.firstRare&&a.firstEpic)}
    if(role==='idle'){assert.equal(a.end.realm,0);assert(a.end.floor>=1&&a.currencyNet.qi>0,'journey.passive-progress');assert.equal(a.stop,'no-additional-active-consent')}
    rows.push(a)
  }
  const summary={mode:baselineActiveOnly?'baseline-active':quick?'quick':'full',profiles:{},n:rows.length,
    sortedSeedKeys:rows.map(r=>[r.role,r.hours,r.seed]),sampledStalls:{threshold:'4 unchanged return boundaries by realm, substage and tower frontier; no proof all actions unavailable'}}
  for(const role of roles)for(const h of cadences){
    const xs=rows.filter(x=>x.role===role&&x.hours===h),ac=xs.filter(x=>x.stop==='ascended'),outcomes=xs.flatMap(x=>x.controls), pct=(p,q)=>q?Math.round(p*10000/q)/100:null
    const byRealm={}
    for(const x of xs)for(const [realm,g] of Object.entries(x.noNewDecision))byRealm[realm]=Math.max(byRealm[realm]??0,g.longestObservedSeconds)
    summary.profiles[role+'-'+h]={n:xs.length,ascended:ac.length,medianSeconds:quantile(ac.map(x=>Math.round(x.end.ms/1000)),.5),
      minRealm:Math.min(...xs.map(x=>x.end.realm)),maxRealm:Math.max(...xs.map(x=>x.end.realm)),towerRange:[Math.min(...xs.map(x=>x.end.floor)),Math.max(...xs.map(x=>x.end.floor))],
      stops:[...new Set(xs.map(x=>x.stop))],sampledStalled:xs.filter(x=>x.consecutiveReturnsWithoutRealmStageOrFloor>=4).length,
      medianCommands:quantile(xs.map(x=>x.commands),.5),medianNetStones:Math.round(quantile(xs.map(x=>x.currencyNet.stones),.5)),
      medianOwned:quantile(xs.map(x=>x.payoffs.owned),.5),rareObservations:xs.filter(x=>x.firstRare).length,epicObservations:xs.filter(x=>x.firstEpic).length,
      medianFirstRareSeconds:quantile(xs.filter(x=>x.firstRare).map(x=>Math.round(x.firstRare.ms/1000)),.5),
      medianFirstEpicSeconds:quantile(xs.filter(x=>x.firstEpic).map(x=>Math.round(x.firstEpic.ms/1000)),.5),
      paidRefreshes:xs.reduce((n,r)=>n+r.repeatableCosts.paidRerolls,0),longestByRealm:byRealm,
      conflicts:{n:outcomes.length,assistedVictory:outcomes.filter(x=>x.assisted.win).length,noInputVictory:outcomes.filter(x=>x.noInput.win).length,
        assistedWinPct:pct(outcomes.filter(x=>x.assisted.win).length,outcomes.length),noInputWinPct:pct(outcomes.filter(x=>x.noInput.win).length,outcomes.length)}}
    if(role==='active'){
      const v=summary.profiles[role+'-'+h];v.referenceSeconds=reference[h];v.deltaPercent=(v.medianSeconds-v.referenceSeconds)/v.referenceSeconds*100
      // Trigger human review rather than silently overwrite a slower expectation.
      assert(v.medianSeconds<=reference[h]*1.1,'journey.active.median.over-ten-percent.'+h)
    }
  }
  return {summary,rows}
}
