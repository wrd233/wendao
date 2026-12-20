// Compare identical fixtures, never extrapolate the three correlated starting seeds to a win rate.
import assert from 'node:assert/strict';
import {readFile,mkdtemp,writeFile} from 'node:fs/promises';
import {join} from 'node:path';import {tmpdir} from 'node:os';
const [B,N]=process.argv.slice(2);
assert(B&&N,'node battle-compare.mjs BASE-EVIDENCE NEW-EVIDENCE');
const load=(d,n)=>readFile(join(d,n+'.json'),'utf8').then(JSON.parse);
const [baseline,current,oldCases,checked]=await Promise.all([load(B,'ecology'),load(N,'ecology'),load(B,'recovery'),load(N,'recovery')]);
assert.deepEqual(checked.hold,oldCases.hold);const reports=checked.reports;
function group(rows){
 const changes=rows.flatMap(r=>r.rows.slice(1).map(v=>({v,control:r.rows[0].result})));
 const times=rows.map(r=>r.computeMs).sort((a,b)=>a-b),pct=q=>times[Math.ceil(q*times.length)-1];
 return {losses:rows.length,advised:rows.filter(r=>r.advice).length,returnedWithoutAdvice:rows.filter(r=>!r.advice).length,
  adviceVerifiedWins:rows.filter(r=>r.advice&&r.actual?.won).length,wrongOrWorseAdvice:rows.filter(r=>r.advice&&!r.actual?.won).length,
  trialsBeyondControl:changes.length,failedWithMoreEnemyHp:changes.filter(({v,control})=>!v.result.won&&v.result.enemyHp>control.enemyHp).length,
  actualEnhanceTrials:changes.filter(({v})=>v.action.kind==='enhance').length,insufficientMaterials:rows.filter(r=>r.trainingBlocks.some(x=>x.reason==='materials')).length,
  computeMs:{p50:pct(.5),p95:pct(.95),max:pct(1)},maxAlternatives:Math.max(...rows.map(r=>r.rows.length))};
}
const sourceChanges=[];
for(let i=0;i<current.rows.length;i++){
 const b=baseline.rows[i],n=current.rows[i];assert.equal(n.seed,b.seed);assert.equal(n.control,b.control);assert.equal(n.through,b.through);
 for(let j=0;j<n.sourceRows.length;j++){const a=b.sourceRows[j],z=n.sourceRows[j];assert.equal(a.floor,z.floor);
  const first=a.amounts.herbs,last=z.amounts.herbs,count=x=>Object.values(x).reduce((t,v)=>t+v,0);
  assert.equal(count(first),count(last));assert.equal(a.amounts.stones,z.amounts.stones);assert.equal(a.amounts.essence,z.amounts.essence);assert.deepEqual(a.new,z.new);
  if(Object.keys({...first,...last}).some(k=>(first[k]??0)!==(last[k]??0)))sourceChanges.push({seed:n.seed,profile:n.control,floor:a.floor,before:first,after:last});
 }
}
assert.deepEqual(sourceChanges.filter(s=>s.seed===17&&s.profile==='frontier-lab').map(s=>s.floor),[5,23,40],'measured-source-differentiation');
const points=current.totals.filter(r=>r.seed===17).map(c=>{const b=baseline.totals.find(x=>x.control===c.control&&x.seed===c.seed&&x.through===c.through);
 return {profile:c.control,through:c.through,newOriginals:c.received,strictlyUseful:c.effective,idleImmediately:c.immediatelyUnused,sameSpecies:c.sameSpecies,
  firstUseful:c.firstUseful?.floor??null,materialsBase:b.cumulativeMaterials,materials:c.cumulativeMaterials};});
const summary={units:'120Hz / original physical bodies / gross units of herbs and essence from wins only',formation:'separate control and unchanged input unless guard/assist explicitly marked',cells:checked.cells,calibration:group(reports.filter(r=>!r.holdout)),holdout:group(reports.filter(r=>r.holdout)),overall:group(reports),holdSeeds:checked.hold,
 policyCounts:Object.fromEntries([...new Set(reports.map(r=>r.advice?.action.kind??'none'))].map(k=>[k,reports.filter(r=>(r.advice?.action.kind??'none')===k).length])),
 sourceChanges,points,oldFirstGate:oldCases.reports.reduce((o,r)=>(o[r.legacy]=(o[r.legacy]??0)+1,o),{})};
const dir=await mkdtemp(join(tmpdir(),'wendao-battle-comparison-'));
await writeFile(join(dir,'comparison.json'),JSON.stringify(summary,null,2)+'\n',{flag:'wx'});console.log(dir);
