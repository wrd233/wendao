import assert from 'node:assert/strict'
import {join,resolve} from 'node:path'
import {mkdirSync} from 'node:fs'
import {json,dump} from './runtime.mjs'
import {arms,stages,families,policies,holdout,hash,jobs,key} from './protocol.mjs'
import {records} from './verify.mjs'
import {tape,fight} from './fight.mjs'
const args=process.argv.slice(2),out=resolve(args[0]),partial=args.includes('--partial'),map=records(out,partial)
const outcome=(a,b)=>a.reason==='won'&&b.reason!=='won'?1:a.reason!=='won'&&b.reason==='won'?-1:0
function blank(){return {n:0,up:0,down:0,unchanged:0,streamChanged:0,winFaster:0,winSlower:0,surviveLonger:0,surviveLess:0}}
function pair(v,a,b){const d=outcome(a,b);v.n++;if(d>0)v.up++;else if(d<0)v.down++;else v.unchanged++
 v.streamChanged+=a.trace!==b.trace?1:0
 if(a.reason===b.reason&&a.ticks!==b.ticks){if(a.reason==='won'){if(a.ticks<b.ticks)v.winFaster++;else v.winSlower++}else{if(a.ticks>b.ticks)v.surviveLonger++;else v.surviveLess++}}}
const pairs=['facet1:facet2','facet1:without1','facet2:without2','facet1:old','facet2:old','facet1:borrow','facet2:borrow','facet1:plain','facet2:plain','borrow:old']
const counts={won:0,slain:0,timeout:0},byFamily={},byStage={},byPolicy={},classes={},exc={},con=[],prices={},duplicateControls=new Map,uniqueDesign=new Set
const bracket=n=>({n:0,wins:0,deaths:0,timeouts:0,releases:0,spend:0,hitBattles:0,hits:0,damage:0})
let maxTick=0,maxNative=0,maxTrail=0,maxFlight=0,distinctRosters=new Set,shas=[]
for(const args of jobs()){
 const k=key(...args),x=map.get(k);if(!x)continue;const [f,s,floor,p,rep]=args,split=holdout.includes(floor)?'hold':'public',a=Object.fromEntries(x.rows.map(o=>[o.arm,o]))
 const fam=byFamily[f]??={pairs:{},performance:{},operating:{}}
 const st=byStage[s]??=bracket(),pl=byPolicy[p]??=bracket()
 const obs=(v,o)=>{v.n++;v.wins+=+(o.reason==='won');v.deaths+=+(o.reason==='slain');v.timeouts+=+(o.reason==='timeout');if(o.fact){v.releases+=o.fact.releases;v.spend+=o.fact.charge;v.hitBattles+=+(o.fact.hit>0);v.hits+=o.fact.hit;v.damage+=o.fact.damage}}
 shas.push(x.seal)
 for(const o of x.rows){counts[o.reason]++;obs(st,o);obs(pl,o);obs(fam.performance[o.arm]??=bracket(),o);obs(fam.operating[p+':'+o.arm]??=bracket(),o)
  maxTick=Math.max(maxTick,o.ticks);maxNative=Math.max(maxNative,o.hits);maxTrail=Math.max(maxTrail,o.trail);maxFlight=Math.max(maxFlight,o.peak);distinctRosters.add(o.roster)
  uniqueDesign.add([f,s,floor,p,o.arm,x.input].join(':'))
 }
 for(const id of pairs){
   const [l,r]=id.split(':'),a1=a[l],a2=a[r],v=(fam.pairs[split+':'+id]??=blank());pair(v,a1,a2)
   const d=outcome(a1,a2);if(d!==0){const e=f+':'+split+':'+id+':'+(d>0?'up':'down');exc[e]??={key:k,l,r,one:[a1.reason,a1.ticks,a1.hp,a1.enemyHp],two:[a2.reason,a2.ticks,a2.hp,a2.enemyHp]}}
 }
}
const total=Object.values(counts).reduce((a,b)=>a+b,0),summary={total,canonicalRows:hash(shas),counts,distinctInputDesignCells:uniqueDesign.size,rosters:distinctRosters.size,maxTick,maxNative,maxTrail,maxFlight,byStage,byPolicy,byFamily,exemplars:exc}
if(!partial){
 dump(join(out,'summary.json'),summary);const examples=[]
 // Publish success, failure, all-white and adverse comparisons, never just winning clips.
 for(const f of families){const pool=Object.entries(exc).filter(([k])=>k.startsWith(f+':'))
  const sel=[pool.find(([n])=>n.includes(':hold:')&&n.endsWith(':up')),pool.find(([n])=>n.includes(':hold:')&&n.endsWith(':down')),pool.find(([n])=>n.includes('without')&&n.endsWith(':up')),pool.find(([n])=>n.includes('without')&&n.endsWith(':down'))].filter(Boolean)
  for(const [n,e] of sel){const [f,s,fs,p,rs]=e.key.split('/'),floor=+fs,rep=+rs,x=json(join(out,'stock',f+'-'+s+'.json')),t=tape(x,floor,p,rep)
   const re=x.parts[e.l],a=fight(x,e.l,floor,p,rep,t,true),b=fight(x,e.r,floor,p,rep,t,true),file=n.replaceAll(':','_')+'.json'
   assert.deepEqual(a.info,map.get(e.key).rows.find(r=>r.arm===e.l));assert.deepEqual(b.info,map.get(e.key).rows.find(r=>r.arm===e.r));dump(join(out,'witness',file),{selectedAfterAll:true,k:e.key,labels:[e.l,e.r],a,b})
   examples.push({file,key:e.key,n,left:a.info,right:b.info})
  }
 }
 dump(join(out,'witness-index.json'),examples)
}
console.log(JSON.stringify({total,counts,canonicalRows:hash(shas),uniqueCells:uniqueDesign.size,maxTick,maxNative,maxTrail,maxFlight,byFamily:Object.fromEntries(Object.entries(byFamily).map(([f,v])=>[f,{all:v.performance,holdRare:[v.pairs['hold:facet1:facet2'],v.pairs['hold:facet1:old'],v.pairs['hold:facet2:old']]}]))}))
