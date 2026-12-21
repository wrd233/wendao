import assert from 'node:assert/strict';
const percentile=(v,p)=>[...v].sort((a,b)=>a-b)[Math.floor((v.length-1)*p)]??null;
export function scores(rows,key,group='all') {
 const r=group==='all'?rows:rows.filter(x=>x.stratum===group);
 const z={pairs:r.length,winFlip:0,lossFlip:0,damageUp:0,damageDown:0,damageSame:0,survivalUp:0,survivalDown:0,survivalSame:0};
 const dealt=[],life=[];
 for(const x of r){
  const a=x.arms.control,b=x.arms[key];assert(a&&b);
  z.winFlip+=+(a.outcome!=='won'&&b.outcome==='won');z.lossFlip+=+(a.outcome==='won'&&b.outcome!=='won');
  const d=b.dealt-a.dealt;z[d>.0001?'damageUp':d<-.0001?'damageDown':'damageSame']++;dealt.push(d);
  // A faster victory is not "survived less." Separate elapsed time after winning from survival until defeat.
  if(b.outcome!=='won'&&a.outcome!=='won'){const t=b.ticks-a.ticks;z[t>0?'survivalUp':t<0?'survivalDown':'survivalSame']++;life.push(t);}
 }
 const q=v=>[.1,.5,.9].map(p=>percentile(v,p)).map(x=>x===null?null:+x.toFixed(4));
 return {...z,dealtP10P50P90:q(dealt),stillLostSurvivalTicksP10P50P90:q(life)};
}
export const modes=['control','manual','auto','blind','adopt','reverse'];
export function validate(rows,full=true){
 assert(rows.length>=(full?512:1),'coach.missing-matched-losses');
 const ids=new Set(),physical=new Set();
 for(const r of rows){
  assert(!ids.has(r.case),'coach.duplicate-case');ids.add(r.case);
  const signature=r.identity;assert(!physical.has(signature),'coach.duplicate-physical');physical.add(signature);
  assert(r.initial.outcome!=='won','coach.not-a-loss');assert(r.officialLoss&&r.noWrite,'coach.not-an-accepted-loss');
  for(const name of modes){const a=r.arms[name];assert(a&&['won','slain','timeout'].includes(a.outcome),'coach.missing-arm');
   assert(a.inputs<=r.inputBudget&&a.inputs>=0,'coach.input-budget');assert.equal(a.roster,r.initial.roster,'coach.enemy-mismatch');
   for(const k of ['dealt','taken','ticks','hp','enemyHp'])assert(Number.isFinite(a[k]),'coach.missing-physical-metric');}
  assert.equal(r.inputBudget,16,'coach.different-input-budget');
  if(r.sameKit)assert.equal(r.initial.trace,r.arms.control.trace,'coach.changed-control');
  if(r.offer==='silent')assert.equal(r.arms.adopt.trace,r.arms.control.trace,'coach.silence-changed-fight');
  if(r.claim==='win')assert.equal(r.arms.adopt.outcome,'won','coach.fake-win');
  if(r.claim==='improvement')assert.notEqual(r.arms.adopt.outcome,'won','coach.partial-counted-as-win');
  if(r.claim==='improvement'&&r.officialAdoption){
   const a=r.arms.control,b=r.arms.adopt;
   assert(b.dealt>=a.dealt-.001 && b.ticks>=a.ticks &&
    (a.outcome==='timeout'&&b.dealt>a.dealt+.001||b.ticks>=a.ticks+60&&b.taken<=a.taken+.001),'coach.false-improvement');
  }
  if(r.officialAdoption)assert.equal(r.officialAdoption,r.arms.adopt.trace,'coach.adoption-not-accepted');
  if(r.cue)for(const [start,when,end] of r.cue){assert(start<=when&&when<=end,'coach.future-cue');}
 }
 const counts=key=>rows.reduce((v,r)=>(v[r[key]]=(v[r[key]]??0)+1,v),{});
 return {pairs:rows.length,uniquePhysical:physical.size,initialOutcomes:counts('ending'),independentEnemyRosters:new Set(rows.map(r=>r.initial.roster)).size,
  strata:counts('stratum'),offers:counts('offer'),categories:counts('category'),claims:counts('claim'),schema:1,hz:120,cap:16,
  nativeNewAdoptions:rows.filter(r=>r.officialAdoption).length,
  sameOriginalAndRetry:rows.filter(r=>r.sameKit).length,stillLost:rows.filter(r=>r.arms.adopt.outcome!=='won').length,
  oldOpponentMatched:rows.filter(r=>r.pairedOld).length,summary:Object.fromEntries(modes.map(m=>[m,scores(rows,m)])),
  byStratum:Object.fromEntries([...new Set(rows.map(r=>r.stratum))].map(s=>[s,Object.fromEntries(modes.map(m=>[m,scores(rows,m,s)]))])),
  bySplit:Object.fromEntries([...new Set(rows.map(r=>r.split))].map(k=>[k,Object.fromEntries(modes.map(m=>[m,scores(rows.filter(r=>r.split===k),m)]))])),
  byCategory:Object.fromEntries([...new Set(rows.map(r=>r.category))].map(k=>[k,scores(rows.filter(r=>r.category===k),'adopt')]))};
}

export function pairedDrift(legacy,rows){
function drift(indices){
 const x={pairs:0,oldVictoryNewLoss:0,oldLossNewVictory:0,bothWin:0,bothLose:0,damageUp:0,damageDown:0,damageEqual:0,stillLostSurvivalUp:0,stillLostSurvivalDown:0,stillLostSurvivalEqual:0};
 for(const i of indices){
  const a=legacy[i].arms.adopt,b=rows[i].arms.adopt,aw=a.outcome==='won',bw=b.outcome==='won';x.pairs++;
  x[aw?bw?'bothWin':'oldVictoryNewLoss':bw?'oldLossNewVictory':'bothLose']++;
  x[b.dealt>a.dealt+.0001?'damageUp':b.dealt<a.dealt-.0001?'damageDown':'damageEqual']++;
  if(!aw&&!bw)x[b.ticks>a.ticks?'stillLostSurvivalUp':b.ticks<a.ticks?'stillLostSurvivalDown':'stillLostSurvivalEqual']++;
 };return x;
}
const ranges=(k,v)=>rows.flatMap((r,i)=>!k||r[k]===v?[i]:[]);
return {changeAgainstOld:drift(ranges(null,null)),
 driftByStratum:Object.fromEntries([...new Set(rows.map(r=>r.stratum))].map(k=>[k,drift(ranges('stratum',k))])),
 driftBySplit:Object.fromEntries([...new Set(rows.map(r=>r.split))].map(k=>[k,drift(ranges('split',k))]))};
}

export function validateEdges(data) {
 const xs=data.examples;assert.equal(xs.length,7,'coach.missing-edges');
 const by=new Map(xs.map(r=>[r.label,r]));
 const load=xs.filter(r=>r.offer.facts.reason==='owned-original-changes-outcome');
 assert.equal(load.length,2,'coach.missing-owned-match');
 for(const r of load){
  assert(r.offer.objectId&&r.offer.facts.species&&r.realRetry?.outcome==='won'&&r.realRetry.roster===r.observed.roster,'coach.faked-owned-retry');
  assert(!('survivedTicksDelta' in r.offer.facts),'coach.called-winning-time-survival');
 }
 for(const r of xs)assert(r.noWrite.snapshotMatch&&r.noWrite.diskMatch&&r.spentByCoach===0&&
   r.observed.outcome!=='won'&&r.offer.facts.source==='accepted-tower-loss','coach.unverified-edge');
 const a=by.get('F30-pure-assist-wallet-0'),b=by.get('F30-pure-assist-wallet-12');
 assert(a.offer.action===null&&a.offer.facts.stoneGap===12&&b.offer.action===null&&b.offer.facts.reserveShortfall>b.offer.facts.previousReserveShortfall,'coach.silent-reserve-price');
 const t=by.get('late-native-heavy-98'),dust=by.get('F25-float-dust-must-not-hide-309-genuine-ticks');
 assert(t.observed.outcome==='timeout'&&t.observed.hp>0&&t.offer.action===null&&t.offer.facts.category==='output','coach.false-timeout-cause');
 assert.equal(dust.realRetry?.ticks-dust.observed.ticks,309,'coach.float-dust');
 assert(data.unwitnessed.ok===false,'coach.unwitnessed-cannot-act');
 return {examples:xs.length,published:xs.filter(x=>x.offer.action).length,resolvedNativeRetries:xs.filter(x=>x.realRetry).length};
}

export function validatePublic(p) {
 assert.deepEqual(p.rows.map(x=>[x.floor,x.cases.finalHandoff.target,x.cases.finalHandoff.objectId]),[[10,'combat',undefined],[20,'gear','r2']],'coach.public-route');
 for(const r of p.rows){const v=r.cases;assert.deepEqual(v.inspect,{ok:true},'coach.inspect-must-not-navigate');
  assert(v.busy.reason==='busy'&&v.stale.reason==='stale-revision'&&v.newInstance.reason==='stale-revision'&&v.unchanged&&v.read.length===1&&v.reRead.length===1,'coach.public-scope');
  assert.equal(v.reRead[0].actions.length,1,'coach.multiple-primary-suggestions');
 }
}
