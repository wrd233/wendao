// Independent reader. Rebuilds timing, cross-world fingerprints, quantiles, failures and wins from real files, not filenames.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {pathToFileURL} from 'node:url'
import {seeds,strategies,H,D} from './campaign.mjs'
import {digest} from './host.mjs'
import {checkCrown} from './crown-check.mjs'
const compact=x=>JSON.stringify(x),sig=x=>digest(compact(x)),dezip=p=>gunzipSync(readFileSync(p)),read=p=>JSON.parse(dezip(p))
const invariant=(ok,why)=>{if(!ok)throw Error(why)}
// Right-censor unknown observations at +Infinity, then return null when a percentile isn't observed by the horizon.
const q=(xs,p)=>{if(!xs.length)return null;const a=xs.map(x=>x??Infinity).sort((a,b)=>a-b),v=a[Math.max(0,Math.ceil(p*a.length)-1)];return Number.isFinite(v)?v:null}
const qs=x=>({n:x.length,observed:x.filter(v=>v!=null).length,p10:q(x,.1),p50:q(x,.5),p90:q(x,.9)})
const sum=x=>x.reduce((a,b)=>a+b,0)
function worldHash(tr){
 let h=(Math.imul(1,0x9e3779b1)^27)>>>0
 for(const c of JSON.stringify(tr))h=Math.imul(h^c.charCodeAt(0),16777619)
 h=Math.imul(h^(h>>>16),0x85ebca6b);h=Math.imul(h^(h>>>13),0xc2b2ae35);return (h^(h>>>16))>>>0
}
export function checkRow(r,{k,seed,policy,dir},external=true){
 invariant(r.seed===seed&&r.policy===policy&&r.length===k,'manifest-route-identity')
 if(policy==='hunter')invariant(r.smithAuthority==='native-price-v2','obsolete-controller-inventory-as-scarcity')
 for(const e of r.events.filter(z=>z.k==='optional-actual-smith')){
   invariant(e.ok&&e.b[0]-e.a[0]===e.fee&&e.fee>0&&e.stock[0]-e.stock[1]===e.units&&e.units>0&&e.a[0]>=e.reserve&&e.duplicateNoWrite,'smith-not-paid-or-spent-reserve')
   invariant(r.awards.some(a=>a.id===e.id&&a.species===e.species&&a.source==='smith:field:'+e.serial),'smith-not-original')
 }
 const i=seeds.indexOf(seed),h=k==='long'?30*D:2*H
 invariant(r.split===i%3&&r.horizon===h&&r.views.at(-1)?.ms===h,'visit-or-horizon-mismatch')
 invariant(r.births.seedTime===1790000000000+53000*seed&&r.births.world===worldHash(r.births.terrain),'world-not-native-terrain')
 const l=r.ledger,chosen=l.filter(e=>['tower','return','realm-reached','actual-duel'].includes(e.event))
 const shape=chosen.map(x=>[x.event,x.stage,x.floor,x.requested??null,x.won??null,x.ticks??null,x.available?.herbs??null,x.delta.stones??0])
 const bare=sig([r.awards.map(a=>[a.species,a.source,a.aspect,a.innate]),shape]),normalized=sig([r.births.terrain,shape,r.awards.map(a=>[a.species,a.aspect,a.innate])])
 invariant(normalized===r.fingerprints.naturalAndEvents&&bare===r.fingerprints.actionsNoSeedsOrClock,'event-payload-fingerprint')
 const tower=l.filter(x=>x.event==='tower');invariant(r.fights.length===tower.length,'settled-fight-count')
 for(const [j,f] of r.fights.entries()){
   const e=tower[j];invariant(e.source==='verified-TowerRun.settle'&&f.fingerprint===e.fingerprint&&f.enemy===e.enemy&&f.startMs===e.startMs&&f.tickAt===e.worldMs&&f.won===e.won&&f.ticks===e.ticks,'fight-not-in-native-ledger')
   invariant(f.launch?.stones===0&&e.launch?.stones===0&&Object.values(f.launch?.pills??{}).every(n=>Number.isInteger(n)&&n>=0),'launch-fee-or-missing-evidence')
   invariant(Math.abs(f.tickAt-f.startMs-f.ticks*1000/120)<=1,'fight-time')
 }
 let t=-1
 for(const e of l){invariant(e.worldMs>=t&&e.seed===seed&&e.route===policy,'ledger-order-or-origin');t=e.worldMs
   if(e.event==='return')invariant(e.life===1+e.priorRebirth,'return-personal-action-attribution')
 }
 for(const [j,a] of r.trials.entries()){
   const g=a.better,pre=a.b,post=a.a;
   invariant(g===(!pre[0]&&post[0]||(pre[0]===post[0]&&(post[0]?post[1]<pre[1]:post[3]<pre[3]))),'trial-not-better')
   invariant(r.awards.some(z=>z.id===a.id&&z.species===a.species&&z.ms<=a.ms),'trial-not-owned')
 }
 const required=k==='long'?[1,3,7,14,30]:[]
 invariant(compact(r.snapshots.map(s=>s.day))===compact(required),'absent-checkpoints')
 if(external)for(const x of r.snapshots){
   invariant(x.file==='day-'+x.day+'.v21.json.gz'&&x.ms===D*x.day,'foreign-snapshot')
   const bytes=dezip(join(dir,x.file)),s=JSON.parse(bytes);invariant(x.sha===digest(bytes),'snapshot-sha')
   invariant(s.schemaVersion===21&&s.lastSavedAt===r.births.seedTime+x.ms&&s.realmIndex===x.room&&s.realmSubStage===x.sub&&s.bestTowerWave===x.floor&&s.spiritStones===x.wallet[0]&&s.ascensionCount===x.asc&&s.reincarnationCount===x.reb,'snapshot-native-ledger')
 }
 const first=r.awards[0],u=r.trials.find(t=>t.better),seen=new Set();let dupe=0,ord=0,maxOrd=0,rare=0,highest=0,notHighest=0,maxWithoutHigh=0,maxHuntNoOriginal=0,dryHunt=0
 for(const a of r.awards){
   invariant(a.source!=='unknown'&&Number.isInteger(a.aspect)&&a.aspect>=0&&a.aspect<=2,'unknown-award-origin')
   const id=[a.life,a.species].join(':');if(seen.has(id))dupe++;seen.add(id)
   if(a.aspect===2){highest++;notHighest=0}else{notHighest++;maxWithoutHigh=Math.max(maxWithoutHigh,notHighest)}
   if(a.aspect){rare++;ord=0}else{ord++;maxOrd=Math.max(maxOrd,ord)}
 }
 for(const a of r.attempts)if(a.first.length)dryHunt=0;else{dryHunt++;maxHuntNoOriginal=Math.max(maxHuntNoOriginal,dryHunt)}
 const early=[5,10,20,120].map(m=>{const at=m*60000,v=r.views.find(v=>v.ms===at);return [m,v?.room??null,v?.floor??null,v?.manualFloor??null,r.awards.filter(x=>x.ms<=at).length,r.trials.filter(x=>x.ms<=at&&x.better).length]})
 const retries=[],fails=r.fights.filter(z=>!z.won)
 for(const [j,f] of r.fights.entries())if(!f.won){
   const z=r.fights.slice(j+1).find((x,i)=>x.requested===f.requested&&x.enemy===f.enemy&&tower[j].life===tower[j+1+i].life);if(z)retries.push([z.startMs-f.tickAt,Math.max(0,z.activeAt-f.activeAt-(f.tickAt-f.startMs)),z.launch.stones,z.won,f.requested,z.ticks,z.launch.pills])
 }
 const settledSide=r.events.filter(e=>e.k==='accepted-hunt'||e.k==='accepted-new-hunt')
 invariant(r.attempts.length===settledSide.length,'hunt-not-in-accepted-stream')
 for(const [i,a] of r.attempts.entries()){
   const e=settledSide[i];invariant(Object.keys(a).every(k=>compact(e[k])===compact(a[k]))&&a.result[1]>0,'hunt-not-in-accepted-stream')
   if(e.k==='accepted-new-hunt')invariant(['reunion','countermarch','king-trail'].includes(a.intent)&&[0,225].includes(a.quotedCost)&&a.action==='track','unbound-hunt-offer')
   if(e.k==='accepted-new-hunt'&&a.intent==='reunion'&&a.result[0])invariant(a.first.some(([,species])=>species===a.id),'won-reunion-not-delivered')
   if(e.k==='accepted-new-hunt'&&a.intent==='reunion'&&a.id==='relic_iron_cleaver'){
     invariant(a.crown?.acknowledged&&a.crown.manual&&a.crown.tape?.some(h=>h.input.type==='guard'),'auto-cannot-claim-personal-crown')
     invariant(!a.result[0]||a.first.some(([,species])=>species===a.id),'won-manual-crown-not-delivered')
   }
 }
 const detailed=sig([bare,r.fights.map(f=>[f.enemy,f.requested,f.won,f.ticks,f.left,f.enemyHp,f.launch]),r.attempts.map(a=>[a.id,a.d,a.held,a.result,a.first]),r.events.filter(e=>e.k==='optional-actual-smith').map(e=>[e.species,e.fee,e.stock])])
 const acts=r.events.filter(e=>e.k==='accepted-new-hunt'),src={}
 for(const a of acts){const x=src[a.intent]??=[0,0,0];x[0]++;x[1]+=Number(a.result[0]);x[2]+=a.post.stock-a.pre.stock}
 const decision=r.events.find(z=>z.k==='voluntary-return')
 if(r.second!==null){
   const met=r.fights.find(z=>z.tag==='actually-met-second-life'),upper=r.fights.find(z=>z.tag==='upper-before-life2'&&z.won);
   invariant(!!decision&&!!upper&&!!met&&met.tickAt===r.second&&met.requested===1&&upper.requested>=101&&r.end.reb>=1&&!!r.marks['1:11:0'],'missing-actual-second-life')
 }
 return {seed,policy,horizon:k,split:r.split,world:r.births.world,terrain:sig(r.births.terrain),event:sig([normalized,detailed]),bare:detailed,bareR1:bare,
   combatOnly:sig([r.fights.map(f=>[f.requested,f.won,f.ticks,f.left,f.enemyHp]),r.attempts.map(a=>[a.d,a.result])]),
   actualLoot:sig(r.awards.map(a=>[a.species,a.aspect,a.innate])),
   personalCrown:[acts.filter(e=>e.crown).length,acts.filter(e=>e.crown&&e.result[0]&&e.first.some(([,species])=>species===e.id)).length,r.events.filter(e=>e.k==='declined-personal-gate').length],
   foundation:r.marks['1:2:0']??null,firstMajor:r.marks['1:1:0']??null,realm4:r.marks['1:4:0']??null,realm6:r.marks['1:6:0']??null,realm10:r.marks['1:10:0']??null,asc:r.marks['1:11:0']??null,second:r.second,active:r.active,
   firstBody:first?.ms??null,firstUseful:u?.ms??null,firstUsefulId:u?.species??null,trialCount:r.trials.length,positiveTrials:r.trials.filter(x=>x.better).length,
   fights:r.fights.length,hunts:r.attempts.length,targets:r.attempts.filter(a=>a.result[0]).length,awards:r.awards.length,tower:r.awards.filter(a=>a.source.startsWith('tower:')).length,smith:r.awards.filter(a=>a.source.startsWith('smith:')).length,
   rare,highest,maxWithoutHigh,notHighest,maxHuntNoOriginal,early,dupe,maxOrd,tail:ord,fails:fails.length,retries,src,returns:l.filter(x=>x.event==='return').length,
   rawSHA:external?digest(dezip(join(dir,'row.json.gz'))):undefined,saves:r.snapshots.map(e=>e.sha),
   cutoff:r.views.filter(v=>v.ms===8*D)[0]??null,end:r.end}
}
export function checkWindow(root,profiles){
 const first=read(join(root,'long/17-main/row.json.gz')),files=first.snapshots,expected=['10m','2h','8h','24h-cross-date','24h-eight-sixteen','24h-two-ten-twelve']
 invariant(compact(profiles.ret.map(x=>x.label))===compact(expected),'return-missing-window')
 for(const x of profiles.ret){
  invariant(x.bytes===files.find(z=>z.day===1).sha,'return-wrong-native-record')
  for(const w of x.windows){
    invariant(w.end-w.start===w.elapsed&&w.elapsed===1000*w.elapsedSec&&w.duplicateChanged===false,'return-window-or-repeat')
    invariant(w.delta.stones===w.after.stones-w.before.stones&&w.delta.stones===w.receipt.stones&&w.delta.sweeps===w.after.sweeps-w.before.sweeps,'return-wrong-income')
  }
 }
 invariant(profiles.gate.bytes===files.find(z=>z.day===7).sha&&compact(profiles.gate.old)===compact(profiles.gate.afterWaking)&&compact(profiles.gate.next)!==compact(profiles.gate.old),'automatic-player-gate')
 const dir=join(root,'proofs'),f=JSON.parse(readFileSync(join(dir,'first-defeat.capture.json'))),u=JSON.parse(readFileSync(join(dir,'first-use.capture.json')))
 const t=profiles.retry,v=profiles.firstUse,after=dezip(join(dir,'retry-after.v21.json.gz'))
 invariant(digest(f.raw)===t.failure.src&&digest(after)===t.save&&f.enemy===t.retry.enemy&&t.waitMs===0&&t.entryStone===0&&!t.duplicate,'retry-not-proved')
 invariant(digest(u.raw)===v.sourceSHA&&u.id===v.id&&v.actual[0].enemy===v.actual[1].enemy&&v.actual[0].useCredit===0&&v.actual[1].useCredit===1&&compact(u.b)===compact(v.actual[0].real)&&compact(u.a)===compact(v.actual[1].real),'equipped-original-not-proved')
 invariant(profiles.passive.fresh.autofloor===0&&profiles.passive.fresh.manualFloor===0&&!profiles.passive.fresh.ready&&profiles.passive.earned.elapsed===30*D,'zero-action-absence')
}
function group(rs){
 const as=(k)=>rs.map(r=>r[k]),s=k=>sum(as(k)),retry=rs.flatMap(r=>r.retries),n=rs.length
 const high=rs.slice().sort((a,b)=>b.maxWithoutHigh-a.maxWithoutHigh||b.notHighest-a.notHighest||a.seed-b.seed).slice(0,Math.ceil(.05*n))
 const tails=rs.slice().sort((a,b)=>b.maxOrd-a.maxOrd||b.tail-a.tail||a.seed-b.seed).slice(0,Math.ceil(.05*n))
 return {n,distinctWorld:new Set(as('world')).size,distinctEvents:new Set(as('event')).size,distinctSeedlessEvents:new Set(as('bare')).size,
   distinctCombatOnly:new Set(as('combatOnly')).size,distinctActualLoot:new Set(as('actualLoot')).size,
   manualFifth:{undertook:sum(rs.map(r=>r.personalCrown[0])),qualifiedWinSigned:sum(rs.map(r=>r.personalCrown[1])),declined:sum(rs.map(r=>r.personalCrown[2]))},
   ms:Object.fromEntries(['firstMajor','foundation','realm4','realm6','realm10','firstBody','firstUseful','asc','second','active'].map(k=>[k,qs(as(k))])),
   signed:ranges(['fights','hunts','targets','returns','awards','tower','smith','rare','highest','trialCount','positiveTrials','dupe','fails']),
   perLifeSpeciesRepeatFraction:s('awards')===0?null:s('dupe')/s('awards'),
   opportunities:{maxDrawsPerTrajectory:Math.max(0,...as('awards')),observedDraws:qs(as('awards')),issuedMarkedPerWorld:qs(as('rare')),repeatPerWorld:qs(as('dupe'))},
   dry:{definition:'all actually issued observed six-family originals, native or paid; terminal no-drop censor is separate',zeroDraws:rs.filter(r=>!r.awards).length,noAspectYet:rs.filter(r=>!r.rare).length,maxConsecutiveOrdinary:qs(as('maxOrd')),worst5pct:tails.map(r=>[r.seed,r.maxOrd,r.awards,r.rare,r.tail]),noHighestYet:rs.filter(r=>!r.highest).length,maxWithoutHighest:qs(as('maxWithoutHigh')),worst5pctNoHighest:high.map(r=>[r.seed,r.maxWithoutHigh,r.awards,r.highest,r.notHighest]),longestHuntWithoutOriginal:qs(as('maxHuntNoOriginal'))},
   reversalsOnRetriedFloor:{observed:retry.length,wins:retry.filter(z=>z[3]).length,chosenWaitMs:qs(retry.map(z=>z[0])),otherActiveMs:qs(retry.map(z=>z[1])),launchStones:qs(retry.map(z=>z[2])),consumedPills:retry.reduce((a,z)=>{for(const [k,n] of Object.entries(z[6]??{}))a[k]=(a[k]??0)+n;return a},{})},
   early:[5,10,20,120].map((m,i)=>{const z=rs.map(r=>r.early[i]);return {min:m,observed:z.filter(x=>x[1]!==null).length,atLeastOneBody:z.filter(x=>x[4]>0).length,atLeastOnePositiveTrial:z.filter(x=>x[5]>0).length,atLeastOneManualWin:z.filter(x=>x[3]>0).length,recordFloor:qs(z.map(x=>x[2]))}}),
   newSource:rs.reduce((out,r)=>{for(const [k,v] of Object.entries(r.src)){const o=out[k]??=[0,0,0];v.forEach((n,j)=>o[j]+=n)}return out},{}),
   absence:[0,1,2].map(split=>{const g=rs.filter(x=>x.split===split);return [split,g.length,g.filter(x=>x.asc!=null).length,g.filter(x=>x.second!=null).length]})}
 function ranges(ks){return Object.fromEntries(ks.map(k=>[k,s(k)]))}
}
export function audit(out,{quick=false,versions=['base','candidate'],checkAgainst=null}={}){
 const data={},result={format:2,base:'7b56af1abd1c46eb0532b5cd1229b96af355169a',versions:{},pair:{},nonindependent:[]}
 for(const ver of versions){
   const root=join(out,ver);data[ver]={};const b=JSON.parse(readFileSync(join(root,'world.mjs.json')));invariant(b.binary===digest(readFileSync(join(root,'world.mjs'))),'engine-binary-sha')
   const profiles=JSON.parse(readFileSync(join(root,'proofs/results.json')));checkWindow(root,profiles);result.versions[ver]={engine:b,profiles,strategies:{}}
   for(const k of ['short','long']){
     const ns=seeds.slice(0,quick?1:k==='short'?128:32),g0=data[ver][k]=[],sets=new Map()
     for(const seed of ns)for(const policy of strategies){
       const dir=join(root,k,seed+'-'+policy),r=checkRow(read(join(dir,'row.json.gz')),{k,seed,policy,dir})
       if(sets.has(seed))invariant(sets.get(seed)===r.terrain,'same-world-different-terrain');else sets.set(seed,r.terrain)
       g0.push(r)
     }
     invariant(new Set(sets.values()).size===ns.length,'labels-not-independent-worlds')
     const groupings=result.versions[ver].strategies[k]={}
     for(const policy of strategies){
       const rows=g0.filter(r=>r.policy===policy),mains=g0.filter(r=>r.policy==='main');
       groupings[policy]={...group(rows),holdout:group(rows.filter(r=>seeds.indexOf(r.seed)%4===3)),delayVsOwnMainMs:qs(rows.map((r,j)=>r.foundation!=null&&mains[j].foundation!=null?r.foundation-mains[j].foundation:null))}
     }
   }
 }
 if(versions.length===2){
   for(const k of ['short','long']){
     const a=data.base[k],b=data.candidate[k];invariant(a.every((v,i)=>v.terrain===b[i].terrain&&v.world===b[i].world),'unpaired-world')
     result.pair[k]={}
     for(const p of strategies){
       const x=a.filter(r=>r.policy===p),y=b.filter(r=>r.policy===p),any=[],foundation=x.map((r,i)=>y[i].foundation!=null&&r.foundation!=null?y[i].foundation-r.foundation:null)
       const bmed=q(x.map(r=>r.foundation),.5),cmed=q(y.map(r=>r.foundation),.5)
       y.forEach((r,i)=>{if(r.fights!==x[i].fights||r.event!==x[i].event||r.hunts!==x[i].hunts)any.push(r.seed)})
       result.pair[k][p]={n:x.length,changed:any.length,seedsChanged:any,deltaFoundationMs:qs(foundation),medianRelative:bmed&&cmed!=null?cmed/bmed-1:null,heldOut:x.filter(r=>seeds.indexOf(r.seed)%4===3).length}
       if(p==='main')for(const stage of k==='short'?['firstMajor','foundation']:['firstMajor','foundation','realm4','realm6','realm10','asc']){
         const m0=q(x.map(r=>r[stage]),.5),m1=q(y.map(r=>r[stage]),.5);invariant(m0&&m1&&m1<=m0*1.1,'main-median-breakthrough-regressed:'+stage)
       }
     }
   }
 }
 const manifest=Object.entries(data).flatMap(([v,o])=>Object.values(o).flatMap(rs=>rs.map(r=>({version:v,kind:r.horizon,seed:r.seed,policy:r.policy,row:r.rawSHA,saves:r.saves}))))
 if(!quick&&versions.length===2){
   const controlSource=data.base.long.find(x=>x.seed===17&&x.policy==='hunter').saves[3];
   result.crown=checkCrown(join(out,'crown'),result.versions.base.engine.binary,result.versions.candidate.engine.binary,controlSource)
   const extra=JSON.parse(readFileSync(join(out,'ignore-fields/summary.json')));invariant(extra.length===6,'optional-refusal-sample-count')
   result.decline=extra.map(e=>{
     const dir=join(out,'ignore-fields',e.kind+'-'+e.seed),row=read(join(dir,'row.json.gz')),r=checkRow(row,{k:e.kind,seed:e.seed,policy:'hunter',dir})
     invariant(r.rawSHA===e.sha&&row.fieldPreference==='decline'&&!row.events.some(x=>x.k==='accepted-new-hunt'),'did-not-decline-new-fields')
     const match=(v)=>data[v][e.kind].find(z=>z.policy==='hunter'&&z.seed===e.seed)
     const old=match('base'),fresh=match('candidate')
     return {seed:e.seed,kind:e.kind,declineSHA:r.rawSHA,originals:[old.awards,r.awards,fresh.awards],paid:[old.smith,r.smith,fresh.smith],foundation:[old.foundation,r.foundation,fresh.foundation],
      active:[old.active,r.active,fresh.active],asc:[old.asc,r.asc,fresh.asc],identicalToBaseEvents:r.bare===old.bare,identicalToBaselineV21:r.saves.length?compact(r.saves)===compact(old.saves):null}
   })
 }
 const bytes=compact(manifest),sha=digest(bytes);result.manifestSHA=sha
 if(checkAgainst){const saved=JSON.parse(readFileSync(checkAgainst));invariant(compact(result)===compact(saved),'published-summary-does-not-match-raw')}
 return {result,manifest,data}
}
// Always recompute all stored percentiles/counts from per-world reduced facts, even without the downloadable large ledgers.
export function compactCheck(data,s){
 const manifest=[]
 for(const ver of ['base','candidate']){
  for(const k of ['short','long']){
   const a=data[ver][k],claimed=s.versions[ver].strategies[k],n=k==='short'?128:32
   invariant(a.length===n*4,'compact-cohort-count')
   for(const [i,x] of a.entries()){
    invariant(x.seed===seeds[Math.floor(i/4)]&&x.policy===strategies[i%4]&&x.horizon===k,'compact-strata')
    if(i%4)invariant(a[i-i%4].world===x.world&&a[i-i%4].terrain===x.terrain,'compact-unpaired-world')
    invariant(ver==='base'||data.base[k][i].terrain===x.terrain,'compact-different-baseline')
    invariant(typeof x.rawSHA==='string'&&x.rawSHA.length===64&&x.saves.length===(k==='short'?0:5),'compact-missing-full-evidence-reference')
    manifest.push({version:ver,kind:x.horizon,seed:x.seed,policy:x.policy,row:x.rawSHA,saves:x.saves})
   }
   for(const p of strategies){
    const rows=a.filter(v=>v.policy===p),m=a.filter(v=>v.policy==='main'),holdout=rows.filter(r=>seeds.indexOf(r.seed)%4===3)
    const rebuilt={...group(rows),holdout:group(holdout),delayVsOwnMainMs:qs(rows.map((r,j)=>r.foundation!=null&&m[j].foundation!=null?r.foundation-m[j].foundation:null))}
    invariant(new Set(rows.map(x=>x.world)).size===n,'compact-labels-not-independent')
    invariant(compact(rebuilt)===compact(claimed[p]),'compact-recomputed-statistics')
    if(ver==='candidate'){
      const old=data.base[k].filter(x=>x.policy===p),changed=rows.filter((r,i)=>r.fights!==old[i].fights||r.event!==old[i].event||r.hunts!==old[i].hunts).map(r=>r.seed)
      const med=q(old.map(r=>r.foundation),.5),cmed=q(rows.map(r=>r.foundation),.5)
      const pair={n,changed:changed.length,seedsChanged:changed,deltaFoundationMs:qs(rows.map((r,i)=>r.foundation!=null&&old[i].foundation!=null?r.foundation-old[i].foundation:null)),medianRelative:med&&cmed!=null?cmed/med-1:null,heldOut:holdout.length}
      invariant(compact(pair)===compact(s.pair[k][p]),'compact-paired-results')
    }
   }
  }
 }
 invariant(digest(compact(manifest))===s.manifestSHA,'compact-all-raw-hashes')
 return manifest
}
if(process.argv[1]?.endsWith('/audit.mjs')){
 const [arg,...flags]=process.argv.slice(2),out=resolve(arg),quick=flags.includes('--quick'),versions=flags.includes('--base')?['base']:flags.includes('--candidate')?['candidate']:['base','candidate'],checkAgainst=flags.includes('--against')?flags[flags.indexOf('--against')+1]:null
 const a=audit(out,{quick,versions,checkAgainst});writeFileSync(join(out,'metrics.json'),compact(a.result)+'\n');writeFileSync(join(out,'manifest.json'),compact(a.manifest)+'\n');console.log(a.result.manifestSHA,a.manifest.length,'verified trajectories')
}
