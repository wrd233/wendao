import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {training,holdouts,reps,nearest} from './policies.mjs'
const hash=b=>createHash('sha256').update(b).digest('hex')
const read=async p=>JSON.parse(await readFile(p,'utf8'))
const walletFromSave=v=>{
 const out={}
 for(const k of ['qi','spirit','spiritStones','relicEssence','timeDew','daoEssence','travelMemoirs','immortalSeekTokens','daoFruits','starPoints','starDust'])if(Number.isFinite(v[k]))out[k]=v[k]
 for(const [prefix,group] of [['herb',v.herbs],['pill',v.pills],['chest',v.longevityChests]])for(const [k,n] of Object.entries(group??{}))if(Number.isFinite(n))out[prefix+':'+k]=n
 return out
}
export async function verify(out,negative=false){
 const manifest=await read(join(out,'manifest.json')),rows=[],lineages=[],triads=[],members=new Set()
 for(const [f,digest] of Object.entries(manifest.driverDigests??{}))assert.equal(hash(await readFile(join(out,'input',f))),digest,'lives.input.'+f)
 assert.equal(manifest.base,'2aa5b7a2642f356beebad39e4a5ac1768a948130')
 for(const job of manifest.queue){
  const id=[job.scenario,job.role,job.seed].join('-'),dir=join(out,id)
  assert(!members.has(id),'lives.duplicate');members.add(id)
  const r=await read(join(dir,'row.json')),events=await read(join(dir,'ledger.json')),bouts=await read(join(dir,'bouts.json')),end=r.end
  assert.equal(hash(JSON.stringify(events)),r.sha256Ledger,'lives.raw-ledger-hash')
  let previousTime=0,previousActive=0,previousStage=[1,0,0],unconsented=0
  for(const e of events){
    assert(e.ms>=previousTime&&e.active>=previousActive,'lives.monotone-ledger')
    if(e.kind==='away'){
      // Clock only. Do not infer a command from income, queued choices or a newly affordable gate.
      assert(previousTime<=e.ms-e.elapsed,'lives.interaction-inside-absence')
      assert.equal(e.active,previousActive,'lives.absence-counted-as-attention')
      if(e.stage[0]!==previousStage[0]||e.stage[1]!==previousStage[1]||e.stage[2]!==previousStage[2])unconsented++
    }
    previousTime=e.ms;previousActive=e.active;previousStage=e.stage
  }
  assert.equal(unconsented,0,'lives.unapproved-breakthrough-or-rebirth')
  const src=new Map(),totals={...r.initial}
  for(const e of events){for(const [k,v] of Object.entries(e.d)){totals[k]+=v;const line=src.get(e.kind)??{};const slot=line[k]??[0,0];slot[v>0?0:1]+=Math.abs(v);line[k]=slot;src.set(e.kind,line)}}
  if(negative==='currency'&&rows.length===0)end.wallet.stones++
  for(const [k,amount] of Object.entries(totals)){
    if(k==='qi'||k==='spirit')assert(Math.abs(amount-end.wallet[k])<=1e-7+1e-12*Math.abs(end.wallet[k]),'lives.wallet.'+k)
    else {assert(Number.isSafeInteger(amount),'lives.wallet.integral.'+k);assert.equal(amount,end.wallet[k],'lives.wallet.'+k)}
  }
  const terminal=await readFile(join(dir,'terminal.json'));assert.equal(hash(terminal),r.terminal,'lives.terminal-digest')
  const v=JSON.parse(terminal);assert.equal(v.realmIndex,end.stage[1]);assert.equal(v.reincarnationCount+1,end.stage[0])
  const total=x=>Object.values(x).reduce((n,k)=>n+k,0)
  const stored={qi:v.qi,spirit:v.spirit,stones:v.spiritStones,essence:v.relicEssence,grass:v.herbs.green_spirit_grass??0,herbs:total(v.herbs),pills:total(v.pills),
    sweeps:v.sweepSerial,gear:v.ownedRelics.length,history:v.historicalRelics.length,fruits:v.daoFruits,chests:total(v.longevityChests)}
  for(const [key,value] of Object.entries(stored))assert.equal(end.wallet[key],value,'lives.saved-rights.'+key)
  assert.equal(end.drops[0],bouts.filter(b=>b.fresh.length||b.herbCredit.length).length,'lives.actual-drops')
  assert.equal(end.drops[1],bouts.length)
  assert.equal(r.forcedInputsIssuedWithoutConsent,0)
  if(job.role==='reserve')assert(end.stage[1]<=4,'lives.retained-realm')
  if(job.role==='manual')assert(bouts.every(b=>!b.auto),'lives.manual-no-assist')
  if(job.scenario==='lineage'){
    if(negative===true&&job.role==='manual'&&job.seed===17)r.transitions.length=0
    if(r.stop==='ascended'){assert.deepEqual(r.transitions.map(t=>t.kind),['return','reincarnate'],'lives.lineage.missing-transition');assert.equal(end.stage[0],3)}
    const carry=[]
    for(const snap of r.v21){
      const saved=await readFile(join(dir,snap.label+'.json'));assert.equal(hash(saved),snap.sha,'lives.lineage.checkpoint')
      const save=JSON.parse(saved),book=save.relicLifetime,root=Object.values(book?.items??{}).find(i=>i.id==='old:relic_wooden_sword')
      if(root)carry.push({checkpoint:snap.label,life:save.reincarnationCount+1,ascended:save.ascensionCount,selectedFate:save.activeDestinyId??null,
        proof:save.carriedProofId??null,item:root.id,phase:root.phase,used:root.used})
    }
    if(r.stop==='ascended'){
      assert.equal(carry.length,r.v21.length,'lives.lineage.item-history')
      assert(carry.filter(s=>s.life===3).every(s=>s.proof==='cave_world'),'lives.lineage.earned-proof')
      for(let i=1;i<carry.length;i++)assert(carry[i].used>=carry[i-1].used,'lives.lineage.history-not-reset')
    }
    lineages.push({carry,role:r.role,seed:r.seed,stop:r.stop,stage:end.stage,ascensions:v.ascensionCount,firstAscensionAt:r.stages.find(x=>x.stage[0]===1&&x.stage[1]===11)?.at??null,worldMs:end.worldMs,activeMs:end.activeMs,transitions:r.transitions.map(t=>[t.kind,t.ms]),gaps:r.stopGates})
  }
  if(job.scenario==='triad'){assert.equal(end.activeMs,900000);assert.equal(end.worldMs,86400000);triads.push({role:r.role,seed:r.seed,pairedStart:r.snapshots.find(x=>x.axis==='paired-start')?.sha,pairedRng:r.snapshots.find(x=>x.axis==='paired-start')?.rng,walletByItem:walletFromSave(v),...end})}
  rows.push({role:r.role,seed:r.seed,scenario:r.scenario,held:holdouts.includes(r.seed),stop:r.stop,stage:end.stage,floor:end.floor,activeMs:end.activeMs,worldMs:end.worldMs,
    stones:end.wallet.stones,spirit:end.wallet.spirit,essence:end.wallet.essence,drops:end.drops,actions:end.nativeInputs,missedMs:r.longestWitnessGapMs,src:Object.fromEntries(src),normalized:r.snapshots.filter(x=>x.axis==='foreground'&&x.budget===60000||x.axis==='calendar'&&x.budget===86400000),gaps:r.stopGates})
 }
 if(manifest.full){for(const role of ['manual','idle','twice','daily','hunter','natal','artisan','rush','reserve'])for(const seed of [...training,...holdouts])assert(members.has('cohort-'+role+'-'+seed),'lives.cohort-coverage')
  for(const seed of reps){for(const role of ['manual','daily'])assert(members.has('lineage-'+role+'-'+seed),'lives.lineage-coverage')}}
 for(const seed of reps){const group=triads.filter(r=>r.seed===seed);if(group.length){assert.equal(group.length,3);assert.equal(new Set(group.map(x=>x.pairedStart)).size,1,'lives.triad-start');assert.equal(new Set(group.map(x=>x.pairedRng)).size,1,'lives.triad-rng');assert(Number.isSafeInteger(group[0].pairedRng));assert(group[0].pairedStart)}}
 const cohort=rows.filter(r=>r.scenario==='cohort'),profiles={}
 for(const role of new Set(cohort.map(x=>x.role))){const sub=cohort.filter(r=>r.role===role)
  profiles[role]={n:sub.length,held:sub.filter(x=>x.held).length,ascended:sub.filter(x=>x.stop==='ascended').length,
    realm:nearest(sub.map(x=>x.stage[1]),.5),floor:nearest(sub.map(x=>x.floor),.5),activeMs:nearest(sub.map(x=>x.activeMs),.5),
    gainRate:sub.reduce((n,x)=>n+x.drops[0],0)/Math.max(1,sub.reduce((n,x)=>n+x.drops[1],0)),maxObservedGap:Math.max(...sub.map(x=>x.missedMs))}}
 return {version:1,runs:rows.length,full:manifest.full,source:manifest.source.sha256,profiles,lineages,triads,cohort:cohort.map(({src,...r})=>r)}
}
