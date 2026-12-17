// Post-primary engineering counterexamples, not score tuning or new game coefficients.
// Distinguish a false hybrid from an actual original stance with a second, measurable contribution.
import assert from 'node:assert/strict'
import {join,relative,isAbsolute} from 'node:path'
import {mkdir,writeFile} from 'node:fs/promises'
import {here,json,jsonl,write} from './io.mjs'
import {arms} from './cases.mjs'
import {won} from './stats.mjs'
const argv=process.argv.slice(2),check=argv[0]==='--check',out=check?argv[1]:argv[0];assert(isAbsolute(out)&&relative(process.cwd(),out).startsWith('..'))
const src=name=>arms.find(b=>b.id===name),alt=(b,id,changes={})=>({...b,id,...changes})
const [bw,wg]=['bamboo+wedge','wedge+guide'].map(src),b=alt(bw,'bamboo+wedge-robe',{key:'robe-answer'}),g=alt(wg,'wedge+guide-open',{shape:{...wg.shape,timing:'steady'}})
const arms2=[bw,b,alt(b,'bamboo+wedge-robe-no-edge',{shape:{...b.shape,edge:undefined}}),alt(b,'bamboo+wedge-robe-no-study',{key:null}),
 wg,g,alt(g,'wedge+guide-open-no-edge',{shape:{...g.shape,edge:undefined}}),alt(g,'wedge+guide-open-no-thunder',{shape:{...g.shape,payload:'native'},count:0}),alt(g,'wedge+guide-open-no-study',{key:null})]
const sc=(await json(join(here,'schedule.json'))).schedule.filter(t=>['armored-solo','dense','projectiles'].includes(t.context))
let rows=[]
if(check){rows=await jsonl(join(out,'raw.jsonl'));const q=await json(join(out,'openings.json'));assert.equal(q.length,9);assert.equal(new Set(q.map(s=>s.learner)).size,1);assert.equal(new Set(q.map(s=>JSON.stringify(s.remaining))).size,1);assert(q.every(s=>s.paidFrom.stones-s.remaining.stones===294&&s.paidFrom.essence-s.remaining.essence===27&&s.paidFrom.herbs-s.remaining.herbs===1&&s.prior.length===6&&(s.body?.study26?.key??null)===s.b.key))}
else{
 await mkdir(out);const {stock,opening}=await import('./stock.mjs'),{runOpened}=await import('./sim.mjs'),{stamp}=await import('./stamp.mjs')
 const before=await stamp();await write(join(out,'source-before.json'),before)
 const setups=stock('final',arms2),wallets=Object.fromEntries([...setups].map(([id,s])=>[id,s.record.remaining]));assert.equal(new Set(Object.values(wallets).map(x=>JSON.stringify(x))).size,1,'unmatched actual spend')
 const records=[...setups.values()].map(s=>s.record);assert(records.every(s=>s.remaining.stones>=0&&s.prior.length===6&&s.paidFrom.stones-s.remaining.stones===294))
 await write(join(out,'openings.json'),records)
 for(const t of sc)for(const block of ['validation','heldout'])for(const arm of arms2){
  const f=opening(setups.get(arm.id),t[block],t.realm)
  for(let rep=150;rep<180;rep++){const {row}=runOpened(f.setup,f.meta,arm,block,rep);rows.push({...row,context:t.context})}}
 await writeFile(join(out,'raw.jsonl'),rows.map(x=>JSON.stringify(x)).join('\n')+'\n')
 const after=await stamp();assert.equal(before.modelHash,after.modelHash);assert.equal(before.experimentHash,after.experimentHash);await write(join(out,'source-after.json'),after)
}
assert.equal(rows.length,1620)
const pairs=[[b.id,bw.id],[b.id,'bamboo+wedge-robe-no-edge'],[b.id,'bamboo+wedge-robe-no-study'],[g.id,wg.id],[g.id,'wedge+guide-open-no-edge'],[g.id,'wedge+guide-open-no-thunder'],[g.id,'wedge+guide-open-no-study']]
const summary=[]
for(const [a,v] of pairs){
 const strata=[]
 for(const t of sc)for(const block of ['validation','heldout']){
  const select=id=>rows.filter(r=>r.context===t.context&&r.block===block&&r.build===id).sort((x,y)=>x.rep-y.rep)
  const A=select(a),B=select(v);assert(A.length===30&&B.length===30&&new Set(A.map(x=>x.play.applied)).size===30)
  let plus=0,minus=0,native=0,motion=0,hits=0,otherHits=0,intercepts=0
  for(let i=0;i<A.length;i++){const x=A[i],y=B[i];assert(x.rep===y.rep&&x.enemy===y.enemy&&x.play.tape===y.play.tape&&x.realm===y.realm)
   plus+=Number(won(x)&&!won(y));minus+=Number(!won(x)&&won(y));native+=Number(x.contactShape!==y.contactShape);motion+=Number(x.trajectoryShape!==y.trajectoryShape);hits+=x.studied.hits;otherHits+=y.studied.hits;intercepts+=x.studied.intercepted}
  strata.push({context:t.context,block,n:A.length,plus,minus,native,motion,hits,otherHits,intercepts})
 } summary.push({a,v,strata})
}
const result={n:rows.length,scope:'Post-primary alternatives, all three environments and fixed complete 30 unopened scripts per cell. Losing/identical/zero outcomes retained.',summary}
if(!check||argv.includes('--write'))await write(join(out,'result.json'),result)
console.log(JSON.stringify(result))
