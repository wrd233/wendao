// Each condition appears ONCE per pressure even if more than one comparison observes it.
// Strict counts require opposing outcomes under the *same* enemy/input and BOTH sides having physically experienced that pressure.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {jsonl,write} from './io.mjs'
import {groups} from './cases.mjs'
import {won} from './stats.mjs'
import {exposed} from './criteria.mjs'
const p=process.argv.slice(2),[main,edges,reserved,fresh]=p
const combined=new Map
const add=(rows,source)=>{for(const r of rows){
 if(!['occasional','practised'].includes(r.policy))continue
 assert(Number.isFinite(r.abilities.shortPaidHits),'missing window evidence')
 const id=[r.context,r.block,r.floor,r.realm,r.enemy,r.seed,r.play.tape].join('/')
 let x=combined.get(id)
 if(!x){x={id,context:r.context,held:r.block==='heldout',sources:new Set,won:false,lost:false,ew:false,el:false,sha:r.enemy};combined.set(id,x)}
 assert.equal(r.enemy,x.sha);x.sources.add(source)
 const win=won(r),truePressure=exposed(r.context,r);x.won||=win;x.lost||=!win;x.ew||=truePressure&&win;x.el||=truePressure&&!win
}}
for(let i=0;i<3;i++)add(await jsonl(join(main,'shard-'+i,'battles.jsonl')),'primary')
add(await jsonl(join(edges,'edge.jsonl')),'incremental');add(await jsonl(join(reserved,'raw.jsonl')),'secondary')
for(let i=0;i<3;i++)add(await jsonl(join(fresh,'shard-'+i,'raw.jsonl')),'fresh')
const ints=(v,fn)=>v.reduce((a,x)=>a+Number(fn(x)),0),all=groups.map(context=>{
 const q=[...combined.values()].filter(x=>x.context===context),by=xs=>({distinct:xs.length,exposed:ints(xs,x=>x.ew||x.el),differentOutcome:ints(xs,x=>x.won&&x.lost),strictBothExposedAndDifferentOutcome:ints(xs,x=>x.ew&&x.el)})
 const initial=q.filter(x=>x.sources.has('primary')),hold=q.filter(x=>x.held)
 return {context,primary:by(initial),all:by(q),initialHeldOnly:by(initial.filter(x=>x.held)),allPreviouslyReservedConditions:by(hold),
  nDifferentAllOpponents:new Set(q.map(x=>x.sha)).size,nDifferentReservedOpponents:new Set(hold.map(x=>x.sha)).size}
})
const out={scope:'Deduplicate exact enemy+realm+seed+accepted script. Distinguish the original 30-script holdout from additional already-disclosed enemy configurations tested with unopened inputs.',all}
const i=p.indexOf('--out');if(i>=0)await write(p[i+1],out)
console.log(JSON.stringify(out));assert(all.every(z=>z.all.strictBothExposedAndDifferentOutcome>=30),'fewer than 30 actual split controls when BOTH sides entered the pressure')
