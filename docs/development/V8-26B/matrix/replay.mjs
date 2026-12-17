// --check /absolute/raw --case dense:heldout:net:occasional:8 [--against net-bare] [--out /absolute/new-file]
// --sweep checks rep 17 in EVERY common cell and rep 7 in each visible/adaptive cell; --all checks EVERY native fight.
import assert from 'node:assert/strict'
import {resolve,join,isAbsolute,relative} from 'node:path'
import {fileURLToPath} from 'node:url'
import {arms,hash} from './cases.mjs'
import {load,rowKey,write} from './io.mjs'
import {opening,stock,get} from './stock.mjs'
import {runOpened,firstDiff} from './sim.mjs'
const argv=process.argv.slice(2),arg=k=>argv.includes(k)?argv[argv.indexOf(k)+1]:null
export function assertActual(a,r){
 assert.equal(r.enemy,a.enemy,'wrong opponent');assert.equal(a.seed,r.seed,'wrong seed');assert.equal(a.play.tape,r.play.tape,'wrong control input')
 assert.equal(a.play.applied,r.play.applied,'wrong actual input prefix');assert.equal(a.play.path,r.play.path,'wrong hero motion')
 assert.equal(a.physical,r.physical,'wrong learned/forge trajectory');assert.equal(a.native,r.native,'wrong native hit stream')
 for(const k of Object.keys(a))assert.deepEqual(a[k],r[k],'mismatched '+k)
}
export async function replay(out,{single,against,sweep,all,skip,save,bad=false,shard=[0,1]}={}){
 const data=await load(out),{rows}=data,armsNow=stock(),curated=single?[rows.find(r=>rowKey(r)===single)]:rows.filter(r=>
  all||['occasional','practised'].includes(r.policy)&&r.rep===17||['adaptive','fixed-adaptive'].includes(r.policy)&&r.rep===7||['none','idle'].includes(r.policy)&&r.build==='traditional')
 assert(curated.length&&curated.every(Boolean),'no such policy/rep case')
 const source=curated.filter((r,i)=>i%shard[1]===shard[0]),memo=new Map()
 let shown=null,n=0,issued=0
 for(const r of source){
  const a=armsNow.get(r.build)
  // A unique official request per exhibit; input sweeps may share a frozen identical opening but never settlement credit.
  const formal=single||r.credited||r.rep===17&&['practised','occasional'].includes(r.policy)
  const unit=[r.floor,r.realm,r.build].join('/');let f=!formal?memo.get(unit):null
  if(!f){f=opening(a,r.floor,r.realm);memo.set(unit,f)}
  const x=runOpened(f.setup,f.meta,a.record.b,r.block,r.rep,r.policy,!!single),actual=x.row
  if(bad){r.native='forged-native-log';let hit;try{assertActual(actual,r)}catch(e){hit=e}assert(hit?.message.includes('wrong native hit stream'));console.log(JSON.stringify({negative:hit.message.split('\n')[0],case:rowKey(r)}));return}
  assertActual(actual,r);n++
  if(formal){assert(get().settleInk(f.setup,x.z),'unaccepted replay');assert(!get().settleInk(f.setup,x.z),'credited twice');issued++}
  if(single){
   shown={id:rowKey(r),row:r,result:x.extra.result,opening:f.meta,actualInputs:x.extra.inputs,plannedControls:x.extra.controls}
   if(against){
    const other=armsNow.get(against);assert(other);const y=opening(other,r.floor,r.realm),actual2=runOpened(y.setup,y.meta,other.record.b,r.block,r.rep,r.policy,true)
    const target=rows.find(k=>rowKey(k)===rowKey({...r,build:against}));assert(target,'no matched comparison record');assertActual(actual2.row,target)
    assert.equal(actual2.row.enemy,r.enemy);assert.equal(actual2.row.play.tape,r.play.tape)
    assert(get().settleInk(y.setup,actual2.z));assert(!get().settleInk(y.setup,actual2.z));issued++
    shown.against=against;shown.divergence=firstDiff(x.extra,actual2.extra)
    const physicalView=z=>({...z,trail:z.trail.map(({study26,mechanism,why,objectId,source,...motion})=>motion),
     log:z.log.map(({description,intercept26,...contact})=>contact)})
    shown.firstPhysicalDivergence=firstDiff(physicalView(x.extra),physicalView(actual2.extra))
    const physicalHits=t=>t.filter(z=>z.phase==='hit'&&z.amount>0)
    shown.firstDamage=firstDiff({log:x.extra.log.filter(z=>z.actual>0),trail:physicalHits(x.extra.trail),decisions:[],inputs:[]},
      {log:actual2.extra.log.filter(z=>z.actual>0),trail:physicalHits(actual2.extra.trail),decisions:[],inputs:[]})
   }
   if(save){assert(isAbsolute(save)&&relative(process.cwd(),save).startsWith('..'));await write(save,shown)}
  }
 }
 const result={verified:n,officiallySettled:issued,mode:single?'single':all?'all':'representatives',shard,...(shown?{id:shown.id,firstDivergence:shown.divergence??null}:null)}
 console.log(JSON.stringify(result));return result
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 assert(arg('--check'));await replay(resolve(arg('--check')),{single:arg('--case'),against:arg('--against'),sweep:argv.includes('--sweep'),all:argv.includes('--all'),save:arg('--out'),bad:argv.includes('--negative'),shard:(arg('--shard')??'0/1').split('/').map(Number)})
}
