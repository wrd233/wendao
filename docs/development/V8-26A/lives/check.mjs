import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {profiles,seeds,holdouts} from './policies.mjs'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {verify as verifyPrevious} from '../../V8-25A/lives/verify.mjs'
const digest=b=>createHash('sha256').update(b).digest('hex')
export function observedInvestment(a,b){
 if(a.won!==b.won)return b.won===true
 return b.enemyHp<a.enemyHp||b.hp>a.hp||a.won&&b.won&&b.ticks<a.ticks
}
const loss={won:false,hp:0,enemyHp:50,ticks:100}
assert(!observedInvestment(loss,{...loss,ticks:80}),'lives26.a-quicker-loss-is-not-a-payoff')
assert(observedInvestment(loss,{...loss,enemyHp:25}),'lives26.a-measured-damage-channel')
// Accepted final arms must share the identical physical decision/observation program.
export async function decisionFingerprint(dir){return (await j(dir,'manifest.json')).hashInputs}
const f=(p,k)=>readFile(join(p,k),'utf8'),j=async(p,k)=>JSON.parse(await f(p,k))
const sum=o=>Object.values(o).reduce((a,b)=>a+b,0)
const near=(a,b)=>Math.abs(a-b)<=1e-7+1e-12*Math.max(Math.abs(a),Math.abs(b))
export async function checkRun(dir,negative=false){
 const q=await j(dir,'summary.json'),raw=await f(dir,'route.jsonl'),rows=raw.trimEnd().split('\n').map(x=>JSON.parse(x))
 assert.equal(q.eventsSHA,digest(raw),'lives26.events-digest')
 assert.equal(q.steps,rows.length);const initial={...q.initial},expense={}
 let world=0,active=0,r=0,n=1,shadowCount=0
 const autonomous=[],recommendations=[],costless=[]
 for(const e of rows){
   assert.equal(e.route,q.route,'lives26.route-identity');assert.equal(e.seed,q.seed,'lives26.input-seed')
   assert(Number.isSafeInteger(e.worldMs)&&Number.isSafeInteger(e.activeMs)&&e.worldMs>=world&&e.activeMs>=active&&e.activeMs<=e.worldMs,'lives26.monotone')
   const prevRealm=r,prevLife=n
   if(e.event==='return'){assert.equal(e.activeMs,active,'lives26.no-active-cost-while-absent');assert.equal(e.life,n);assert.equal(e.stage[0],prevRealm,'lives26.no-silent-breakthrough')}
   n=e.life;r=e.stage[0];assert(n===prevLife||n===prevLife+1,'lives26.no-invented-life')
   world=e.worldMs;active=e.activeMs
   const debit={};for(const [k,d] of Object.entries(e.delta)){
     assert(Object.hasOwn(initial,k)&&Number.isFinite(d),'lives26.ledger-unit')
     initial[k]+=d;if(d<0){debit[k]=-d;expense[k]=(expense[k]??0)-d}
   }
   assert.deepEqual(debit,e.cost,'lives26.cost-from-wallet')
   if(e.event==='selected-goal')autonomous.push(e.aim);if(e.event==='suggestion')recommendations.push(e)
   if(e.investmentProbe){const {before:a,after:b,observed}=e.investmentProbe;assert.equal(observed,observedInvestment(a,b),'lives26.same-enemy-improvement')}
   if(e.event==='seek-old-original'){assert.equal(e.before,'projection','lives26.reunion-needs-projection');assert.equal(e.oldId,e.observedId,'lives26.reunion-object');assert.equal(e.paid,-(e.delta.stones??0),'lives26.reunion-real-cost');shadowCount++}
 }
 const readback=await f(dir,'terminal.v21.json');assert.equal(digest(readback),q.terminal.sha,'lives26.V21-bytes')
 const v=JSON.parse(readback),storage={qi:v.qi,spirit:v.spirit,stones:v.spiritStones,essence:v.relicEssence,ginseng:v.herbs.crimson_ginseng??0,grass:v.herbs.green_spirit_grass??0,vine:v.herbs.corrosive_vine??0,loot:sum(v.herbs),pills:sum(v.pills),relics:v.ownedRelics.length,meridians:v.unlockedMeridians.length,imprint:v.imprintedSweepWave,sweeps:v.sweepSerial,fruits:v.daoFruits,ascensions:v.ascensionCount}
 if(negative)storage.stones++
 for(const [k,value] of Object.entries(storage)){
   assert(near(initial[k],value),'lives26.wallet.'+k);assert.equal(value,q.final[k],'lives26.saved.'+k)
 }
 assert.equal(q.life,v.reincarnationCount+1);assert.equal(q.floor,v.bestTowerWave)
 assert.deepEqual(q.ownGoals?.map(x=>x.aim),autonomous,'lives26.own-goals')
 assert.equal(q.suggestions,recommendations.length);assert.equal(q.adopted,recommendations.filter(x=>x.accepted).length)
 if(q.arm!=='adopt')assert.equal(q.adopted,0,'lives26.no-secret-adoption')
 const executions=rows.filter(x=>x.event==='adoption');assert.equal(executions.length,q.adopted,'lives26.no-invented-adoption')
 for(const e of executions)assert(recommendations.some(a=>a.accepted&&a.goal===e.goal&&a.worldMs<=e.worldMs),'lives26.correlated-adoption')
 assert.equal(q.losses,rows.filter(x=>x.event==='tower'&&!x.won).length)
 assert.equal(q.firstBlock,rows.find(x=>x.event==='tower'&&!x.won)?.worldMs??null)
 assert.equal(q.firstEffectiveInvestment,rows.find(x=>x.investmentProbe?.observed)?.worldMs??null)
 assert.deepEqual(q.gross,expense)
 const marks=await j(dir,'checkpoints.json');assert.equal(marks.length,q.checkpointCount)
 for(const marker of marks.filter(x=>/^life-/.test(x.label))){
   const bytes=await f(dir,marker.label+'.v21.json');assert.equal(digest(bytes),marker.sha,'lives26.transition-checkpoint')
   const restored=JSON.parse(bytes),old=restored.relicLifetime?.items.find(o=>o.id==='old:relic_wooden_sword')
   assert.equal(old?.phase??null,marker.wood?.phase??null,'lives26.actual-original-status')
 }
 const recovery=[]
 let preceding=null
 for(let i=0;i<rows.length;i++){const e=rows[i];if(e.event!=='tower')continue
   if(e.won&&preceding&&!preceding.e.won&&e.life===preceding.e.life&&e.requested===preceding.e.requested&&e.enemy===preceding.e.enemy){
     const a=preceding.e,intervening=rows.slice(preceding.i+1,i).filter(x=>x.event==='realm-reached'||x.ok&&
       (x.event.startsWith('confirm:')||x.event.startsWith('accepted:')||['open-node','temper','cave-upgrade'].includes(x.event)))
     if(a.mode!==e.mode||intervening.length)recovery.push({floor:e.requested,enemy:e.enemy,life:e.life,at:e.worldMs,mode:[a.mode,e.mode],
       oldUID:a.objectId,newUID:e.objectId,kit:[a.kit,e.kit],differentActions:intervening.map(z=>({method:z.event,cost:z.cost})),
       oldEnemyHP:a.enemyHp,newEnemyHP:e.enemyHp})
   }
   preceding={e,i}
 }
 if(q.mode==='cohort'){
   const p=profiles[q.profile];assert.equal(q.activeMs,(p.returnLater?4:8)*p.minutes*60000,'lives26.attention-budget')
   assert.equal(q.wallMs,8*86400000,'lives26.wall-budget')
   assert.equal(q.stop,'paired-budget')
 } else {
   assert(rows.some(e=>e.event==='mortal-return'&&e.ok),'lives26.genuine-mortal-return')
   assert.equal(rows.filter(e=>e.event==='cross-life').length,q.transitions)
   assert.equal(q.terminal.life,q.mode==='decade'?10:2,'lives26.life-horizon')
   assert(q.terminal.stage[0]>=2,'lives26.reopened')
   assert(rows.some(e=>e.event==='begin-ascension'&&e.ok),'lives26.genuine-first-ascension')
   assert(rows.some(e=>e.event==='breath'&&e.ok)&&rows.some(e=>e.event==='open-node'&&e.ok),'lives26.real-opening-actions')
   assert(rows.some(e=>e.event==='tower'&&e.won&&e.fresh.length),'lives26.genuine-first-relic')
   assert(recovery.length>0,'lives26.real-prior-loss-same-enemy-return-and-changed-choice')
   const firstLife=rows.filter(e=>e.life===1)
   if(q.route==='free')assert(firstLife.some(e=>e.event==='confirm:forge'&&e.ok&&e.objectId==='old:relic_wooden_sword'),'lives26.real-free-shape')
   if(q.route==='adaptive')assert(firstLife.some(e=>e.event==='confirm:equip'&&e.ok&&e.selected!=='old:relic_wooden_sword'),'lives26.real-adaptive-change')
   if(q.route==='traditional')assert(!firstLife.some(e=>e.event==='confirm:take'&&e.ok),'lives26.traditional-no-taken-scars')
   if(q.route==='traditional')assert.equal(q.terminal.wood?.scarTaken,0,'lives26.traditional-no-storm')
 }
 // Close the books at each achieved native realm transition, not at the next scheduled visit.
 const milestones=[],cumulativeDebits={};let debits=0,failureCount=0,engaged=0
 for(const e of rows){
   for(const [k,v] of Object.entries(e.cost))cumulativeDebits[k]=(cumulativeDebits[k]??0)+v
   debits+=e.cost.stones??0;if(e.event==='tower'&&!e.won)failureCount++
   if(e.event==='adoption'&&e.ok)engaged++
   if(e.event==='realm-reached'&&e.life===1&&e.stage[1]===0)milestones.push({stage:e.stage[0],wall:e.worldMs,attention:e.activeMs,spentStones:debits,allDebits:{...cumulativeDebits},losses:failureCount,successfulAdoptions:engaged})
 }
 const stated=rows.findIndex(e=>e.event==='selected-goal'&&e.aim===q.secondGoal?.aim&&e.worldMs===q.secondGoal?.worldMs)
 const matches={ 'small-cycle':e=>e.event==='open-node'&&e.ok,'idle-imprint':e=>e.event==='imprint'&&e.ok||e.event==='accepted:imprintBestWave'&&e.ok,
   'train-original':e=>e.event.startsWith('confirm:')&&e.ok,'compare-loot':e=>e.event==='confirm:equip'&&e.ok,
   'revise-shape':e=>e.event==='confirm:forge'&&e.ok,'next-realm':e=>e.event==='realm-reached','pocket-and-law':e=>['learn-law','align-known-law','install','seal','second-seal','second-install'].includes(e.event)&&e.ok}
 let secondRealAction=null
 if(stated>=0){
   const predicate=matches[q.secondGoal.aim],after=rows.slice(stated+1),boundary=after.findIndex(x=>x.event==='selected-goal')
   const paid=predicate&&(boundary<0?after:after.slice(0,boundary)).find(predicate)
   if(paid)secondRealAction={aim:q.secondGoal.aim,action:paid.event,at:paid.worldMs,cost:paid.cost}
 }
 const lives=[]
 if(q.mode!=='cohort')for(let l=1;l<=q.life;l++){
   const es=rows.filter(e=>e.life===l),arrive=es[0],surrender=rows.find(e=>e.life===l+1&&['mortal-return','earned-rebirth'].includes(e.event))
   const goal=stage=>es.find(e=>e.event==='realm-reached'&&e.stage[0]===stage),at=stage=>{const m=goal(stage);return m?{wall:m.worldMs-arrive.worldMs,active:m.activeMs-arrive.activeMs}:null}
   const arrival=marks.find(e=>e.label==='life-'+l+'-arrival'),outgoing=marks.find(e=>e.label==='life-'+l+'-out')
   const wood=arrival?.wood??(l===1?q.start.wood:null)
   lives.push({life:l,arrived:arrive.worldMs,foundation:at(2),nascent:at(5),ascended:at(11),
     inheritedWood:wood?.phase??null,exitWood:outgoing?.wood?.phase??null,exitStoneDebit:surrender?.cost.stones??null,
     paidTraining:es.filter(e=>e.ok&&e.event.startsWith('confirm:')).reduce((a,e)=>a+(e.cost.stones??0),0),
     losses:es.filter(e=>e.event==='tower'&&!e.won).length})
 }
 const returns=rows.flatMap((e,i)=>e.event!=='regret'?[]:[{at:e.worldMs,chosen:e.chosen,declined:e.declined,why:e.reason,
   confirmed:rows[i+1]?.event==='confirm:equip'&&rows[i+1]?.selected===e.chosen&&rows[i+1]?.ok===true}])
 assert.equal(returns.length,q.regret,'lives26.regret-observation')
 const actualAdoption={suggested:q.suggestions,accepted:executions.length,completed:executions.filter(e=>e.ok).length,
   failedOrUnchanged:executions.filter(e=>!e.ok).length,matchedImmediateReceipt:executions.filter(e=>e.witnessed===true).length,
   contradictedImmediateReceipt:executions.filter(e=>e.witnessed===false).length,delayedOrNoReceipt:executions.filter(e=>e.witnessed==null).length}
 return {...q,milestones,secondRealAction,lives,returns,actualAdoption,confirmedRecovery:recovery[0]??null}
}
export async function checkBatch(dir,negative=false){
 const m=await j(dir,'manifest.json')
 const native=await j(dir,'native-manifest.json');assert.equal(digest(JSON.stringify(native.inputs)),native.sourceInputSHA,'lives26.native-sources')
 assert.equal(native.binarySHA,m.binarySHA,'lives26.native-binary-link');assert.equal(digest(await readFile(join(dir,'native-engine.mjs'))),m.binarySHA,'lives26.simulator-code')
 for(const [name,sha] of Object.entries(m.hashInputs))assert.equal(digest(await readFile(join(dir,'policy',name))),sha,'lives26.policy.'+name)
 const inputSeeds=[...new Set(m.rows.map(x=>x.seed))],open=spawnSync(process.execPath,[fileURLToPath(new URL('./opening.mjs',import.meta.url)),join(dir,'native-engine.mjs'),...inputSeeds.map(String)],{encoding:'utf8'})
 if(open.status!==0)throw Error('lives26.native-initializer: '+open.stderr)
 const endingsRun=spawnSync(process.execPath,[fileURLToPath(new URL('./ending.mjs',import.meta.url)),dir],{encoding:'utf8',maxBuffer:8*1024*1024})
 if(endingsRun.status!==0)throw Error('lives26.native-terminal-read: '+endingsRun.stderr)
 const endings=JSON.parse(endingsRun.stdout.trim().split('\n').at(-1))
 const openings=JSON.parse(open.stdout.trim().split('\n').at(-1)),rows=[],gone=new Set()
 for(const p of m.rows){
   const id=(p.profile??p.route)+'-'+p.seed;assert(!gone.has(id),'lives26.duplicate-world');gone.add(id)
   const q=await checkRun(join(dir,id),negative&&!rows.length)
   assert.equal(q.arm,m.arm);assert.equal(q.phase,m.phase);assert.equal(q.mode,m.mode)
   assert.equal(q.seed,p.seed,'lives26.manifest-world-seed');assert.equal(q.profile,p.profile,'lives26.manifest-role');assert.equal(q.route,p.route,'lives26.manifest-route')
   const start=openings[q.seed];assert.equal(q.start.sha,start.sha,'lives26.native-first-V21')
   for(const k of ['stones','qi','spirit'])assert.equal(q.initial[k],start[k],'lives26.native-initial-'+k)
   assert.deepEqual(q.start.stage,start.stage);assert.equal(q.start.life,start.life);assert.equal(q.start.floor,start.floor)
   q.endingGates=endings[id];assert.equal(q.endingGates.realm,q.stage[0]);rows.push(q)
 }
 return rows
}
export async function legacyPair(base,final,root){
 const j0=await j(base,'manifest.json'),j1=await j(final,'manifest.json')
 assert.deepEqual(j0.queue,j1.queue,'lives26.same-legacy-inputs');assert.deepEqual(j0.driverDigests,j1.driverDigests,'lives26.same-legacy-policies')
 assert.equal(j0.queue.length,153,'lives26.legacy-count')
 for(const [where,m] of [[base,j0],[final,j1]]){
   assert.equal(digest(await readFile(join(where,'runtime.mjs'))),m.hash,'lives26.legacy-runtime')
   const real=await verifyPrevious(where);assert.deepEqual(real,await j(where,'report.json'),'lives26.recomputed-legacy')
 }
 const pairs=[]
 for(const {scenario,role,seed} of j0.queue){
   const id=[scenario,role,seed].join('-'),one=await j(join(base,id),'row.json'),two=await j(join(final,id),'row.json')
   for(const [dir,v] of [[join(base,id),one],[join(final,id),two]]){
     assert.equal(digest(await readFile(join(dir,'terminal.json'))),v.terminal,'lives26.legacy-native-save')
     const log=await j(dir,'ledger.json');assert.equal(digest(JSON.stringify(log)),v.sha256Ledger,'lives26.legacy-ledger')
   }
   pairs.push({id,ledger:one.sha256Ledger===two.sha256Ledger,V21:one.terminal===two.terminal,
      before:{realm:one.end.stage,floor:one.end.floor},after:{realm:two.end.stage,floor:two.end.floor}})
 }
 const mismatches=pairs.filter(p=>!p.V21||!p.ledger).map(p=>p.id)
 assert.deepEqual(mismatches,[],'lives26.legacy-pair-exact: '+mismatches.join(','))
 return pairs
}
// A larger pile is not by itself a better life. Classifications are prespecified and do not
// count a gain as a net win while concealing losses in the player's central goals.
export function compare(groups){
 const paired=[],hold=[],milestoneHeld=[],tradeoffs=[],stats={}
 const armSummary=q=>({stage:q.stage,frontier:q.floor,losses:q.losses,encounters:q.encounters,owned:q.final,
   retries:q.retries,firstLoss:q.firstBlock,firstEffectiveInvestment:q.firstEffectiveInvestment,
   unspentAttention:q.unspentAttention,paidWithoutObservedImmediateChange:q.paidWithoutObservedImmediateChange,
   secondGoal:q.secondGoal,secondRealAction:q.secondRealAction,goalsChosen:q.ownGoals.length,steps:q.steps,spent:q.gross,
   ownedTarget:q.terminal.wood,voluntary:q.actualAdoption,regret:q.returns,milestones:q.milestones,stop:q.stop,endingGates:q.endingGates,saveSHA:q.terminal.sha,eventsSHA:q.eventsSHA})
 for(const role of Object.keys(profiles)){
   stats[role]={n:0,adopted:0,held:0,floorGains:0,lossesPrevented:0,
      savedStones:0,extraStonesSpent:0,realmsAhead:0,realmsBehind:0,verifiedBenefits:0,tradeoffs:0}
   for(const seed of seeds){
     const arms=Object.fromEntries(Object.entries(groups).map(([kind,rows])=>[kind,rows.find(r=>r.profile===role&&r.seed===seed)]))
     assert(Object.values(arms).every(Boolean),'lives26.three-way.'+role+'.'+seed)
     const {base:b,adopt:a,ignore:i}=arms
     assert.deepEqual(a.start,b.start,'lives26.equal-start');assert.deepEqual(a.start,i.start)
     assert(a.activeMs===i.activeMs&&i.activeMs===b.activeMs&&a.wallMs===i.wallMs&&i.wallMs===b.wallMs,'lives26.equal-opportunity')
     const index=r=>r.stage[0]*4+r.stage[1]
     const d={realmSteps:index(a)-index(i),floor:a.floor-i.floor,losses:a.losses-i.losses,
       stones:a.final.stones-i.final.stones,herbs:a.final.loot-i.final.loot,owned:a.final.relics-i.final.relics,
       unusedMs:a.unspentAttention-i.unspentAttention,repeat:a.retries-i.retries,encounters:a.encounters-i.encounters}
     // These are demonstrated native outcomes: reached a realm/floor, avoided a loss while still
     // facing at least as many opponents, or spent less attention on the same achievement. Having
     // an unused currency is not an achievement, and a signed receipt is not proof of a victory.
     const achievements=[]
     if(d.realmSteps>0)achievements.push('later-realm')
     if(d.floor>0)achievements.push('higher-frontier')
     if(d.losses<0&&d.encounters>=0)achievements.push('fewer-failures-without-fewer-fights')
     if(a.firstEffectiveInvestment!==null&&(i.firstEffectiveInvestment===null||a.firstEffectiveInvestment<i.firstEffectiveInvestment))
       achievements.push('earlier-matched-opponent-investment')
     if(a.secondRealAction&&i.secondRealAction&&a.secondRealAction.aim===i.secondRealAction.aim&&a.secondRealAction.at<i.secondRealAction.at)achievements.push('earlier-real-action-on-second-own-goal')
     const coreSafe=d.realmSteps>=0&&d.floor>=0&&d.losses<=0&&d.owned>=0
     const noResourceLoss=d.stones>=0&&d.herbs>=0
     if(coreSafe&&noResourceLoss&&d.unusedMs>=1000&&d.encounters>=0&&a.secondGoal&&i.secondGoal&&a.secondGoal.aim===i.secondGoal.aim&&a.secondGoal.worldMs<=i.secondGoal.worldMs)
       achievements.push('same-goal-with-less-deliberate-time')
     const adverse=d.realmSteps<0||d.floor<0||d.losses>0||d.stones<0||d.herbs<0||d.owned<0
     const verdict=!a.actualAdoption.completed?(a.adopted?'not-effectively-applied':'no-accepted-advice'):achievements.length&&coreSafe&&noResourceLoss?'unambiguous-benefit':
       achievements.length?'benefit-with-tradeoff':adverse?'regression-or-cost':'no-proven-gameplay-benefit'
     const economies=[]
     // Distinguish a verifiably better *milestone* from a globally dominant eight-day ending:
     // earlier same realm, not more wallet paid or more defeats, no extra foreground time,
     // and at least one actually successful voluntary response already in the causal history.
     for(const m of a.milestones){const j=i.milestones.find(v=>v.stage===m.stage)
       if(j&&m.stage>=2&&m.successfulAdoptions>0&&m.wall<j.wall&&m.attention<=j.attention&&m.spentStones<=j.spentStones&&m.losses<=j.losses)
         economies.push({stage:m.stage,allMeasuredDebitsNotHigher:Object.keys({...j.allDebits,...m.allDebits}).every(k=>(m.allDebits[k]??0)<=(j.allDebits[k]??0)||near(m.allDebits[k]??0,j.allDebits[k]??0)),adopt:m,ignore:j})
     }
     const pair={role,seed,holdout:holdouts.includes(seed),sameStart:a.start.sha,baseIgnoreSaveEqual:b.terminal.sha===i.terminal.sha,
       armAccounting:{base:armSummary(b),adopt:armSummary(a),ignore:armSummary(i)},delta:d,allEndingInventoriesNotLower:Object.keys(a.final).every(k=>a.final[k]>=i.final[k]||near(a.final[k],i.final[k])),
       verdict,achievements,milestoneBenefits:economies,adopted:a.adopted,regret:a.regret}
     paired.push(pair);const s=stats[role];s.n++;s.adopted+=a.adopted;s.held+=Number(pair.holdout);s.floorGains+=d.floor;s.lossesPrevented-=d.losses
     s.savedStones+=Math.max(0,d.stones);s.extraStonesSpent+=Math.max(0,-d.stones);s.realmsAhead+=Number(d.realmSteps>0);s.realmsBehind+=Number(d.realmSteps<0)
     if(verdict==='unambiguous-benefit'){s.verifiedBenefits++;if(pair.holdout)hold.push(pair)}
     if(economies.length&&pair.holdout)milestoneHeld.push(pair)
     if(adverse){tradeoffs.push(pair);s.tradeoffs++}
   }
 }
 assert.equal(paired.length,120);assert.equal(paired.filter(x=>x.holdout).length,30)
 return {paired:paired.length,holdout:paired.filter(x=>x.holdout).length,edges:paired,stats,heldBenefits:hold,milestoneHeld,tradeoffs}
}
