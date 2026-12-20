// Strengthened comparator on the entire original schedule, not a re-selected favorable subset.
// Reuse a measured direct arm only after checking the exact real alternative Store opening and tape.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {E,closureId,json,dump} from './runtime.mjs'
import {tape,fight,setup} from './fight.mjs'
import {records} from './verify.mjs'
import {stages,floors,arms,policies,seedList,key,hash,holdout} from './protocol.mjs'
const out=resolve(process.argv.at(-1)),forms=['venom_gourd','earth_seal','jiuxiao_armor','water_mirror'],dir=join(out,'occupied-grid')
const matrix=records(out),same=(a,b)=>assert.deepEqual(a,b,'matched held part drift'),files=[]
for(const f of forms)for(const s of stages){
 const file=join(dir,f+'-'+s+'.json');files.push(file)
 if(!process.argv.includes('--full')||existsSync(file))continue
 const x=json(join(out,'stock',f+'-'+s+'.json')),ref=json(join(out,'occupied-seat',f+'-'+s+'.json')),prior=new Map(ref.rawRows.map(r=>[r.k,r]))
 const y={...x,parts:{...x.parts}};for(const arm of ['borrow','facet1','facet2'])y.parts[arm]={...x.parts[arm],save:ref.stock[arm]}
 const results=[],proof=[];let counted=0,reused=0
 for(const floor of floors){
  for(const p of ['read','stand','entrusted'])for(const a of ['facet1','facet2']){
   // cache=false is essential here: observed alternatives have the exact same UID/slot/metadata key.
   const l=setup(x,a,floor,p,false),r=setup(y,a,floor,p,false);same(l,r);proof.push([floor,p,a,hash(r)])
  }
  for(const p of policies)for(const rep of seedList){
   const k=key(f,s,floor,p,rep),m=matrix.get(k),known=prior.get(k),ct=tape(x,floor,p,rep);assert.equal(hash(ct),m.input)
   let r;if(known){same(known.res.facet1,m.rows[1]);same(known.res.facet2,m.rows[2]);r=known.res.borrow;reused++}else{r=fight(y,'borrow',floor,p,rep,ct);counted++}
   assert.equal(r.roster,m.rows[0].roster);results.push({k,input:m.input,originalSeal:m.seal,borrow:r,direct:[m.rows[1],m.rows[2]]})
  }
 }
 dump(file,{f,s,engine:closureId,counted,reused,proof,results})
}
const facts={},blank=()=>({n:0,up:0,down:0,same:0,differentStream:0,wonQuicker:0,wonSlower:0})
let n=0,reuse=0,eq=0,seen=new Set
for(const file of files){const d=json(file);assert.equal(d.engine,closureId);assert.equal(d.results.length,220);assert.equal(d.proof.length,132)
 n+=d.counted;reuse+=d.reused;eq+=d.proof.length;const F=facts[d.f]??={}
 for(const t of d.results){assert(!seen.has(t.k));seen.add(t.k);const m=matrix.get(t.k);assert.equal(m.seal,t.originalSeal);assert.equal(m.input,t.input);const H=holdout.includes(+t.k.split('/')[2]);const b=t.borrow
  for(const [index,a] of t.direct.entries()){same(a,m.rows[index+1]);for(const sub of ['all',H?'hold':'public']){const v=F[sub+':facet'+(index+1)]??=blank();v.n++;if(a.reason==='won'&&b.reason!=='won')v.up++;else if(a.reason!=='won'&&b.reason==='won')v.down++;else v.same++
   v.differentStream+=+(a.trace!==b.trace);if(a.reason==='won'&&b.reason==='won'){v.wonQuicker+=+(a.ticks<b.ticks);v.wonSlower+=+(a.ticks>b.ticks)}}}
 }
}
assert.equal(n,2352);assert.equal(reuse,288);assert.equal(eq,1584);const report={additionalMeasuredBorrow:n,reusedHeldBorrow:reuse,directSetupIdentities:eq,pairComparisons:seen.size*2,facts}
if(process.argv.includes('--write-summary'))dump(join(dir,'summary.json'),report);console.log(JSON.stringify(report))
