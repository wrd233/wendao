// Read-only unless the caller explicitly asks for new external tables with --tables DIR.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join,isAbsolute,resolve,relative} from 'node:path'
import {fileURLToPath} from 'node:url'
import {sha,round,tapeFor,seedFor,ids,group,tiers,levels,families,holdFloors,scanFloors,specs,rankCandidates,rng} from './protocol.mjs'
const [dest,...args]=process.argv.slice(2)
if(!dest)throw Error('usage: node docs/development/V8-25B/matrix/verify.mjs EXTERNAL_MATRIX_DIRECTORY [--tables EXTERNAL_DIR] [--negative]')
const read=async(path)=>JSON.parse(await readFile(join(dest,path),'utf8'))
const rowsAt=async d=>(await readFile(join(dest,d,'battles.ndjson'),'utf8')).trim().split('\n').map(s=>JSON.parse(s))
const win=r=>Number(r.outcome==='won'),median=xs=>{if(!xs.length)return null;const s=[...xs].sort((a,b)=>a-b),n=s.length;return round((s[(n-1)>>1]+s[n>>1])/2)}
const pct=(n,d)=>d?round(100*n/d):null
const sum=(xs,k)=>round(xs.reduce((n,x)=>n+x[k],0)),mean=(xs,k)=>xs.length?round(sum(xs,k)/xs.length):null
function wilson(k,n){
 const z=1.95996398454,p=k/n,z2=z*z,d=1+z2/n,c=(p+z2/(2*n))/d,h=z*Math.sqrt(p*(1-p)/n+z2/(4*n*n))/d
 return [round(Math.max(0,c-h)*100),round(Math.min(1,c+h)*100)]
}
const toKey=(...x)=>x.join(':')
const cellKey=r=>toKey(r.tier,r.block,r.floor,r.level,r.build)
const pairKey=r=>toKey(r.tier,r.block,r.floor,r.level,r.seed)
const obsKey=r=>toKey(pairKey(r),r.build)
const index=(map,k,x)=>{if(!map.has(k))map.set(k,[]);map.get(k).push(x)}
function summarize(rows){
 const n=rows.length,w=rows.filter(win),l=rows.filter(r=>!win(r)),{tier,block,floor,category,level,build}=rows[0]
 return {tier,block,floor,category,level,build,n,wins:w.length,slain:l.filter(r=>r.outcome==='slain').length,timeouts:l.filter(r=>r.outcome==='timeout').length,
  distinctInputPrefixes:new Set(rows.map(r=>r.prefix)).size,distinctPhysicalStarts:new Set(rows.map(r=>r.movement??sha(r.at12))).size,distinctNativeLogs:new Set(rows.map(r=>r.logic)).size,distinctOutcomes:new Set(rows.map(r=>sha([r.outcome,r.ticks,r.hp,r.enemyHP]))).size,
  winPct:pct(w.length,n),wilson95: wilson(w.length,n),winTicksMedian:median(w.map(r=>r.ticks)),lossTicksMedian:median(l.map(r=>r.ticks)),
  slainTicksMedian:median(l.filter(r=>r.outcome==='slain').map(r=>r.ticks)),timeoutTicksMedian:median(l.filter(r=>r.outcome==='timeout').map(r=>r.ticks)),
  damageMean:mean(rows,'damage'),damageTakenMean:mean(rows,'taken'),hpMean:mean(rows,'hp'),remainingEnemyMean:mean(rows,'enemyHP'),
  kills:sum(rows,'kills'),openings:sum(rows,'broken'),triggerRoots:sum(rows,'roots'),landedRoots:sum(rows,'landedRoots'),contacts:sum(rows,'contacts'),
  netForgeHP:sum(rows,'forgeHP'),intercepts:sum(rows,'interceptions'),parries:sum(rows,'parries'),misses:sum(rows,'forgeMisses'),
  allocatedPoise:sum(rows,'wedgePoise'),wedgeBreaks:sum(rows,'wedgeBreaks'),foldedContacts:sum(rows,'foldHits'),warningRoots:sum(rows,'warningRoots')}
}
const sorted=x=>[...x].sort()
function checkRows(rows,p,enemies){
 const cells=new Map(),subjects=new Map(),N=p.nPerCell,legal=new Set(p.jobs.map(cellKey)),indexById=new Map(),neg=args.includes('--negative')&&p.stage==='run'&&p.mode==='post'
 let wrong=false
 for(const r of rows){
  const k=cellKey(r);assert(legal.has(k));index(cells,k,r);assert(!indexById.has(obsKey(r)));indexById.set(obsKey(r),r)
  const enemy=enemies[r.tier+':'+r.floor]
  assert.equal(group(enemy.roster),r.category);assert.equal(r.environment,sha([enemy.enemy,enemy.pills,enemy.roster]))
  assert.equal(r.roster,sha(enemy.roster));assert.equal(r.kills+r.alive+r.reserves,enemy.roster.length)
  assert((r.block==='held'||r.block==='edgeHeld')===holdFloors.includes(r.floor))
  const seed=seedFor(r.block,r.floor,r.level,r.rep),tape=tapeFor(seed,r.level)
  assert.equal(seed,r.seed);assert.equal(sha(tape),r.tape);assert.equal(sha(tape.slice(0,r.used)),r.prefix)
  assert(r.peak<=9&&r.damage>=0&&r.hp>=0&&r.ticks<=14400&&r.hits>=r.contacts);if(r.wedgeBreaks!==undefined)assert(r.wedgeBreaks<=r.broken&&r.wedgePoise<=r.poise+.005);assert(r.ticks>0&&r.taken>=0)
  if(r.outcome==='won')assert.equal(r.enemyHP,0);if(r.outcome==='timeout')assert.equal(r.ticks,14400)
  assert(Math.abs(r.enemyTotal-r.enemyHP-r.damage)<.01,'net damage != roster HP minus actual remaining HP')
  assert.equal(r.hits,Object.values(r.byMove).reduce((n,v)=>n+v.hits,0))
  assert(Math.abs(Object.values(r.byMove).reduce((n,v)=>n+v.damage,0)-r.damage)<=.005)
  const subject=toKey(r.environment,r.tape),pk=pairKey(r)
  if(subjects.has(pk))assert.equal(subject,subjects.get(pk));else subjects.set(pk,subject)
  if(neg&&!wrong&&r.rep===1){r.at12=cells.get(k)[0].at12;r.movement=cells.get(k)[0].movement;wrong=true}
 }
 assert.equal(cells.size,legal.size);assert.equal(rows.length,cells.size*N)
 for(const [,rs]of cells){
  assert.equal(rs.length,N);assert.equal(new Set(rs.map(r=>r.seed)).size,N);assert.equal(new Set(rs.map(r=>r.prefix)).size,N)
  assert.equal(new Set(rs.map(r=>r.movement??sha(r.at12))).size,N,'duplicated-physical-control-trajectory')
 }
 return {cells,subjects,indexById}
}
const discovery=await rowsAt('discovery'),design=await read('discovery/design.json'),DP=await read('discovery/plan.json')
const ds=checkRows(discovery,DP,await read('discovery/enemies.json'))
assert.equal(design.scheduleSHA,sha(design.schedule))
for(const d of [...design.discover,...design.frontiers]){
 const known=d.discovery??d.all
 const floors=known.map(([f])=>f);const scores=new Map()
 for(const [f,s]of known){
  const ys=discovery.filter(r=>r.tier===d.tier&&f===r.floor&&d.category===r.category&&(!d.build||d.build===r.build))
  const v={wins:ys.reduce((n,r)=>n+win(r),0),total:ys.length};assert(v.total)
  assert.deepEqual(s,v);scores.set(f,v)
 }
 const f=rankCandidates(scores,floors)[0]
 assert.equal(d.publicFloor??d.floor,f)
}
const dossiers={}
let checked=0;const observedThreats=[]
for(const mode of ['pre','post']){
 const rows=await rowsAt(mode),P=await read(mode+'/plan.json'),enemies=await read(mode+'/enemies.json')
 const C=checkRows(rows,P,enemies);C.rows=rows;C.plan=P;dossiers[mode]=C
 for(const t of tiers){
  const store=await read(mode+'/stock-'+t+'.json')
  const common=store.filter(x=>ids.includes(x.id));assert.equal(common.length,8)
  assert.equal(new Set(common.map(x=>sha([x.original,x.grade,x.innate,x.realm,x.spent,x.remaining,x.ledger]))).size,1)
  for(const e of common){assert.equal(e.grade,'rare');assert.equal(e.innate,'ordinary');assert.deepEqual(e.spent,[18,9,1,0])}
  const load=store.filter(x=>x.id.startsWith('installed-')),choice=store.filter(x=>x.id.startsWith('choice-'))
  assert.equal(load.length,4);assert.equal(new Set(load.map(x=>sha(x.spent))).size,1);assert.equal(choice.length,4)
  assert.equal(new Set(choice.map(x=>sha(x.start))).size,1);assert(choice.every(x=>x.remaining.every(n=>n>=0)))
  assert.equal(choice.find(x=>x.id==='choice-0').taken,0);assert.equal(choice.find(x=>x.id==='choice-9').taken,9)
 }
 for(const name of await read(mode+'/examples.json')){
  const x=await read(mode+'/examples/'+name+'.json'),{r,hits,trail,result}=x
  assert(r.settled);assert.deepEqual(r,C.indexById.get(obsKey(r)));assert.equal(sha(hits),r.logic);assert.equal(sha(trail),r.effects)
  const relevant=hits.filter(h=>h.target>0&&h.actual>0),incoming=hits.filter(h=>h.source>0&&h.kind==='来')
  assert.equal(relevant.length,r.hits);assert.equal(round(relevant.reduce((a,h)=>a+h.actual,0)),r.damage)
  assert.equal(round(incoming.reduce((a,h)=>a+h.actual,0)),r.taken)
  assert.equal(result.ticks,r.ticks);assert.equal(sha(result.tape),r.prefix)
  if(mode==='post'){
   const enemy=enemies[r.tier+':'+r.floor],roles=new Map(enemy.roster.map(e=>[e.id,e.role])),received={}
   for(const h of incoming){const role=roles.get(h.source);assert(role);const q=received[role]??={contacts:0,lostHp:0};q.contacts++;q.lostHp=round(q.lostHp+h.actual)}
   observedThreats.push({block:r.block,floor:r.floor,category:r.category,build:r.build,level:r.level,initialRoles:enemy.roster.reduce((n,e)=>(n[e.role]=(n[e.role]??0)+1,n),{}),received})
  }
  const physical=new Map()
  for(const h of relevant){const id=sha([h.tick,h.target,h.kind,h.actual]);physical.set(id,(physical.get(id)??0)+1)}
  for(const h of trail.filter(h=>h.phase==='hit'&&h.amount>0)){
   const id=sha([h.tick,h.target,h.mechanism,h.amount]);assert(physical.get(id)>0,'unmatched simulated hit');physical.set(id,physical.get(id)-1)
   if(h.pressure25)assert(relevant.some(e=>e.tick===h.tick&&e.target===h.target&&e.kind===h.mechanism&&e.actual===h.amount&&e.poise===h.pressure25.poise&&e.broken===h.pressure25.broken),'wedge pressure differs from native contact')
  }
  checked++
 }
}
for(const mode of ['pre','post']){
 const path='edge-'+mode,rows=await rowsAt(path),P=await read(path+'/plan.json'),Q=checkRows(rows,P,await read(path+'/enemies.json'))
 const C=dossiers[mode];C.rows.push(...rows);C.plan.jobs.push(...P.jobs)
 for(const [k,v]of Q.cells){assert(!C.cells.has(k));C.cells.set(k,v)}
 for(const [k,v]of Q.subjects){assert(!C.subjects.has(k));C.subjects.set(k,v)}
 for(const [k,v]of Q.indexById){assert(!C.indexById.has(k));C.indexById.set(k,v)}
 for(const name of await read(path+'/examples.json')){
  const x=await read(path+'/examples/'+name+'.json'),r=x.r;assert(r.settled);assert.equal(sha(x.hits),r.logic);assert.equal(sha(x.trail),r.effects)
  assert.deepEqual(r,C.indexById.get(obsKey(r)));assert.equal(round(x.hits.filter(e=>e.target>0).reduce((n,e)=>n+e.actual,0)),r.damage);checked++
 }
}
const A=dossiers.pre,B=dossiers.post
assert.deepEqual(sorted(A.indexById.keys()),sorted(B.indexById.keys()))
const releaseMap=new Map()
for(const [k,r] of A.indexById){
 const after=B.indexById.get(k);assert.equal(r.tape,after.tape);assert.equal(r.roster,after.roster)
 const key=toKey(r.tier,r.block,r.build),stat=releaseMap.get(key)??{tier:r.tier,block:r.block,build:r.build,n:0,tickOrHitChanged:0,traceChanged:0,ofWhichNewWin:0,ofWhichNewLoss:0}
 stat.n++;stat.tickOrHitChanged+=Number(r.logic!==after.logic||r.ticks!==after.ticks)
 stat.traceChanged+=Number(r.effects!==after.effects);stat.ofWhichNewWin+=Number(!win(r)&&win(after));stat.ofWhichNewLoss+=Number(win(r)&&!win(after))
 releaseMap.set(key,stat)
}
function paired(lhs,rhs){
 assert.equal(lhs.length,rhs.length);const other=new Map(rhs.map(r=>[pairKey(r),r])),n=lhs.length,D=[]
 let aOnly=0,bOnly=0,both=0,neither=0,quickerA=0,quickerB=0,tradeA=0,tradeB=0
 const dt=[],difHP=[],difTaken=[],difForge=[]
 for(const a of lhs){const b=other.get(pairKey(a));assert(b);assert.equal(a.tape,b.tape);assert.equal(a.environment,b.environment)
  const x=win(a),y=win(b);D.push(x-y);aOnly+=Number(x&&!y);bOnly+=Number(y&&!x);both+=x*y;neither+=Number(!x&&!y)
  if(x&&y){dt.push(a.ticks-b.ticks);quickerA+=Number(a.ticks<b.ticks);quickerB+=Number(b.ticks<a.ticks)}
  const ap=x>y||x===y&&(x?(a.ticks<b.ticks||a.hp>b.hp):(a.enemyHP<b.enemyHP||a.ticks>b.ticks))
  const bp=x<y||x===y&&(x?(a.ticks>b.ticks||a.hp<b.hp):(a.enemyHP>b.enemyHP||a.ticks<b.ticks))
  tradeA+=Number(ap);tradeB+=Number(bp)
  difHP.push(a.hp-b.hp);difTaken.push(a.taken-b.taken);difForge.push(a.forgeHP-b.forgeHP)
 }
 // Independent input draws within one (floor,tier,policy); paired bootstrap, not a CI on real user skill.
 const m=a=>round(a.reduce((s,x)=>s+x,0)/a.length),sampling=rng(0x639842ad),dist=[]
 for(let i=0;i<2000;i++){let v=0;for(let j=0;j<n;j++)v+=D[Math.floor(sampling()*n)];dist.push(v/n*100)}
 dist.sort((a,b)=>a-b)
 return {n,aOnly,bOnly,both,neither,deltaPP:round(m(D)*100),paired95:[round(dist[49]),round(dist[1949])],medianDeltaTicksBothWon:median(dt),quickerA,quickerB,tradeA,tradeB,meanDeltaHP:m(difHP),meanDeltaTaken:m(difTaken),meanDeltaForgeHP:m(difForge)}
}
const cells=[],contrasts=[],personal=[],wedge=[]
const domains=new Set()
for(const job of B.plan.jobs){
 const k=cellKey(job),rs=B.cells.get(k),f=summarize(rs),purpose=job.purposes
 cells.push({...f,purpose})
 if(purpose.includes('own-transition'))personal.push({...f,discovery:design.frontiers.find(x=>x.tier===job.tier&&x.category===f.category&&x.build===job.build).cell})
 if(!purpose.some(x=>x.endsWith('-band')||x==='saturated-mixed-check'))continue
 const {tier,block,floor,level}=job;domains.add(toKey(tier,block,floor,level))
 if(job.build==='wedge'){
  const plain=B.cells.get(toKey(tier,block,floor,level,'unwedged'))
  const changes=rs.filter((r,i)=>r.logic!==plain[i].logic);const before=A.cells.get(k),baseControl=A.cells.get(toKey(tier,block,floor,level,'unwedged'))
  assert(before.every((r,i)=>r.logic===baseControl[i].logic&&r.effects===baseControl[i].effects),'old executable has a false wedge')
  assert(plain.every(r=>r.wedgePoise===0&&r.wedgeBreaks===0))
  wedge.push({tier,block,floor,category:f.category,level,changed:changes.length,allocatedPoise:f.allocatedPoise,breaks:f.wedgeBreaks,
   versusPlain:paired(rs,plain),releaseChange:paired(rs,before)})
 }
}
const frontIds=ids.concat(['installed-0','installed-3','installed-9','installed-traditional','choice-0','choice-3','choice-9','choice-traditional'])
for(const d of domains){
 const [t,block,f,level]=d.split(':'),tier=+t,floor=+f
 for(let i=0;i<frontIds.length;i++)for(let j=i+1;j<frontIds.length;j++){
  const a=frontIds[i],b=frontIds[j];if(ids.includes(a)!==ids.includes(b)||a.split('-')[0]!==b.split('-')[0]&&!ids.includes(a))continue
  const left=B.cells.get(toKey(tier,block,floor,level,a)),right=B.cells.get(toKey(tier,block,floor,level,b));if(!left||!right)continue
  contrasts.push({tier,block,floor,category:left[0].category,level,a,b,...paired(left,right)})
 }
}
const dominance=[]
for(const a of ids)for(const b of ids)if(a!==b){
 const pairs=contrasts.filter(x=>x.a===a&&x.b===b||x.a===b&&x.b===a)
 const delta=x=>(x.a===a?1:-1)*x.deltaPP,plus=pairs.filter(x=>delta(x)>0),minus=pairs.filter(x=>delta(x)<0)
 const benefitA=pairs.reduce((n,x)=>n+(x.a===a?x.tradeA:x.tradeB),0),benefitB=pairs.reduce((n,x)=>n+(x.a===a?x.tradeB:x.tradeA),0)
 const losingSeed=pairs.reduce((n,x)=>n+(x.a===a?x.bOnly:x.aOnly),0),winningSeed=pairs.reduce((n,x)=>n+(x.a===a?x.aOnly:x.bOnly),0)
 dominance.push({a,b,commonCells:pairs.length,positive:plus.length,negative:minus.length,tie:pairs.length-plus.length-minus.length,
  observedWinRateDominates:!minus.length&&plus.length>0,pairedParetoDominates:benefitA>0&&benefitB===0,
  casesBetterAtLeastOneMetric:benefitA,casesOppositionBetterAtLeastOneMetric:benefitB,pairWins:winningSeed,pairLosses:losingSeed,
  anyRankReversal:!!(plus.length&&minus.length),positiveExample:plus[0]&&[plus[0].tier,plus[0].floor,plus[0].level],negativeExample:minus[0]&&[minus[0].tier,minus[0].floor,minus[0].level]})
}
assert(wedge.some(x=>x.block==='public'&&x.allocatedPoise>0&&x.changed>0)&&wedge.some(x=>x.block==='held'&&x.allocatedPoise>0&&x.changed>0),'missing-live-wedge-effect')
const sign={fan:r=>(r.byMove['分剑']?.hits??0)>0,heavy:r=>(r.byMove['劈']?.hits??0)>0,
 net:r=>r.heldBranches>0&&!!r.byMove['竹折留雷'],return:r=>r.foldHits>0,guard:r=>r.warningRoots>0&&r.contacts>0,
 bamboo:r=>r.interceptions>0,wedge:r=>r.wedgePoise>0,guide:r=>r.warningRoots>0&&!!r.byMove['竹折留雷']}
const signatures=Object.fromEntries(ids.map(b=>[b,B.rows.filter(r=>r.build===b&&sign[b](r)).length]))
for(const [b,n]of Object.entries(signatures))assert(n>0,'direction had no measured physical signature: '+b)
const zero=B.rows.filter(x=>x.build==='choice-0'||x.build==='installed-0')
assert(zero.every(r=>!Object.keys(r.byMove).some(k=>/雷|霆/.test(k))),'foreign thunder in zero-source test')
const historical={}
for(const dir of ['legacy-base','legacy-candidate']){
 const old=await read(dir+'/current/matrix.json'),t=await read(dir+'/candidate/formal-145.json')
 assert.equal(old.length,472);assert.equal(t.length,145)
 const h=sha(old),seal=sha(t.map(v=>[v.floor,v.label,v.mask,v.ticks,v.logic,v.hits,v.hp,v.enemy,v.outcome]))
 assert.equal(h,'8a460237313fd81e143317a9f48b00786790b3c097a1577c9ff4a84d6eb1fe03')
 assert.equal(seal,'c47c29ac669e95a7ba13b77d197d6106aaad9963ae783965dc935b588ad6179c')
 historical[dir]={n:old.length,oldWins:old.filter(r=>r.status==='win').length,legacyMatrix:h,regression:seal}
}
const frontierMap=[]
for(const tier of tiers)for(const category of families)for(const level of levels)for(const build of ids){
 const matching=cells.filter(r=>r.tier===tier&&r.category===category&&r.level===level&&r.build===build)
 const evidence=r=>({floor:r.floor,block:r.block,win:r.wins,n:r.n,ci:r.wilson95})
 const pos=matching.filter(r=>r.wins===r.n),neg=matching.filter(r=>r.wins===0),mix=matching.filter(r=>r.wins>0&&r.wins<r.n)
 const bracket=[]
 for(const a of pos)for(const b of neg)bracket.push({allWin:evidence(a),allLoss:evidence(b),gap:Math.abs(a.floor-b.floor)})
 bracket.sort((a,b)=>a.gap-b.gap)
 frontierMap.push({tier,category,level,build,mixed:mix.map(evidence),allWin:pos.map(evidence),allLoss:neg.map(evidence),
  nearestOpposite:bracket[0]??null,limit:mix.length?'mixed-observed':pos.length&&neg.length?'opposed-observations-not-monotone':pos.length?'no-loss-found-in-this-band':'no-win-found-in-this-band'})
}
const summary={discovery:discovery.length,discoveryFixtures:ds.subjects.size,runs:{pre:A.rows.length,post:B.rows.length},pairs:B.subjects.size,verifiedCompleteNativeSamples:checked,
 publicBands:design.discover.map(({tier,category,publicFloor,heldFloor,cell})=>({tier,category,publicFloor,heldFloor,cell})),
 main:B.rows.filter(r=>ids.includes(r.build)).length,mixedPublicAndHeldCells:cells.filter(x=>ids.includes(x.build)&&x.purpose.some(p=>p.endsWith('-band')||p==='saturated-mixed-check')&&x.wins&&x.wins<x.n).length,
 wedged: {cells:wedge.length,changed:wedge.reduce((n,x)=>n+x.changed,0),poise:sum(wedge,'allocatedPoise'),breaks:sum(wedge,'breaks')},
 historical,signatures}
if(args.includes('--tables')){
 const path=resolve(args[args.indexOf('--tables')+1]),root=fileURLToPath(new URL('../../../../',import.meta.url))
 assert(isAbsolute(path)&&relative(root,path).startsWith('..'),'analysis outputs must stay outside checkout');await mkdir(path,{recursive:true})
 const tables={summary,cells,'release-diff':[...releaseMap.values()],paired:contrasts,'own-transitions':personal,'frontier-map':frontierMap,'observed-threats':observedThreats,'wedge-ablation':wedge,dominance}
 for(const [name,obj]of Object.entries(tables))await writeFile(join(path,name+'.json'),JSON.stringify(obj,null,2)+'\n')
 const keys=['tier','block','floor','category','level','build','n','wins','slain','timeouts','distinctInputPrefixes','distinctPhysicalStarts','distinctNativeLogs','distinctOutcomes','winPct','wilson95','winTicksMedian','lossTicksMedian','damageMean','damageTakenMean','hpMean','triggerRoots','contacts','netForgeHP','intercepts','wedgeBreaks','purpose']
 await writeFile(join(path,'all-cells.csv'),keys.join(',')+'\n'+cells.map(c=>keys.map(k=>JSON.stringify(String(Array.isArray(c[k])?c[k].join(';'):c[k]??''))).join(',')).join('\n')+'\n')
}
console.log(JSON.stringify(summary))
