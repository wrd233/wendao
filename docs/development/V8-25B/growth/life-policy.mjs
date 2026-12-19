// These are declared research decisions for a synthetic player, not production defaults.
// Imported only by the V8-23A isolated host. No wallet, encounter, result, or entitlement injection.
import assert from 'node:assert/strict'
export function attachCraft25({g,get,mode,clock,spendTime}){
 const id='old:relic_wooden_sword',records=[],refusals={},income=[],checkpoints=[]
 const book=()=>g.readLifetime(get()),object=()=>book().items.find(x=>x.id===id)
 const inv=s=>({stones:s.spiritStones,essence:s.relicEssence,spirit:s.spirit,grass:s.herbs.green_spirit_grass??0,vine:s.herbs.corrosive_vine??0})
 const paid=(request)=>{
  const pre=get(),q=g.previewOriginalAction23(request)
  if(!q.ok){refusals[q.reason]=(refusals[q.reason]??0)+1;return false}
  const approved=g.commitOriginalAction23(q.ticket,{deliberate:true});if(!approved.ok){refusals[approved.reason]=(refusals[approved.reason]??0)+1;return false}
  const debit=g.readOriginalDebit24(q.ticket),delta=g.settledResourceChanges24(pre,get());assert(debit)
  assert.deepEqual(debit.changes,delta,'receipt not backed by real Store wallet')
  const receipt=approved.receipt, quote=q.preview.wallet
  for(const k of ['stones','essence','spirit'])assert.equal(quote[k],delta.find(row=>row.resource===k)?.change??0)
  const line={sec:clock(),realm:pre.realmIndex,floor:pre.bestTowerWave,request,quote,receipt,changes:delta,before:inv(pre),after:inv(get())}
  records.push(line);const after=get();assert(g.commitOriginalAction23(q.ticket,{deliberate:true}).duplicate);assert.equal(get(),after)
  return true
 }
 let last='';const key=()=>[get().realmIndex,get().bestTowerWave,Math.floor(clock()/300)].join('/')
 const grow=k=>paid({type:'growth',action:{kind:k,objectId:id}}),life=k=>paid({type:'life',action:{kind:k,id}})
 const run=()=>{
  if(mode==='control'||get().bestTowerWave<4||key()===last||!object()||object().phase!=='body')return
  last=key()
  // Leave room for the 270-stone foundation gate. No rarity/roll prerequisite, blind high-end reroll or paid clock skip.
  if(get().spiritStones>=350||get().realmIndex>=2)for(const kind of ['enhance','star','refine','quality'])
    for(let i=0;i<12;i++){if(!grow(kind))break}
  if(!book().contract&&get().realmIndex>=2)life('bind')
  if(book().contract===id){
   grow('consecrate')
   const o=object()
   if(get().realmIndex>=6&&!o.inscription&&
      paid({type:'growth',action:{kind:'inscribe',objectId:id,tier:'silver',payment:'stones'}})){
    let count=0
    while(get().refiningTrial&&count<10){
     spendTime(Math.max(0,get().refiningTrial.strikeTimeLeft-.25));const bucket=get(),before=bucket.spirit
     bucket.defendRefinement('spirit');const tr=get().refiningTrial
     assert.equal(tr.guard,'spirit','refinement guard not entered')
     records.push({sec:clock(),realm:get().realmIndex,request:{type:'ritual',action:{kind:'guard',objectId:id,strike:tr.strike}},
      before:inv(bucket),after:inv(get()),changes:[{resource:'spirit',before,after:get().spirit,change:get().spirit-before}]})
     spendTime(tr.strikeTimeLeft+.01);count++
    }
    assert(get().refiningResult?.inscription);get().dismissRefinementResult()
   }
   if(mode!=='traditional'&&!o.installed)paid({type:'forge',id,shape:{payload:'native',trigger:'ward',aim:'threat',branches:1,hold:0,tether:false}})
   // This player deliberately accepts the first evidenced opportunity when it is open. Other runs do not.
   if(mode==='deep'&&o.scars.some(x=>x.choice==='open'&&x.id)){
    const source=o.scars.find(x=>x.choice==='open')
    paid({type:'life',action:{kind:'take',id,rite:source.id}})
   }
   if(mode==='deep'){
    const taken=object().scars.filter(x=>x.choice==='taken').map(x=>x.id)
    if(taken.length&&taken.length!==(object().installed?.sources?.length??0)){
     const keys=taken
     paid({type:'forge',id,sourceIds:keys,shape:{payload:'thunder',trigger:'return',aim:'origin',branches:1,hold:0,tether:false}})
    }
   }
  }
  if(get().realmIndex>=8){if(book().carry?.relic_wooden_sword!==id)life('carry');if(book().epochOriginal!==id)life('epoch')}
 }
 const seen=new Set()
 return {run,records,refusals,income,checkpoints,
  award:(stage,prev,after,details)=>{income.push({stage,sec:clock(),before:inv(prev),after:inv(after),details})},
  stage:(label,state,bytes)=>{
   if(seen.has(label))return;seen.add(label);const b=g.readLifetime(state),o=b.items.find(x=>x.id===id)
   checkpoints.push({label,seconds:clock(),old:o??null,wallet:inv(state),realm:state.realmIndex,floor:state.bestTowerWave,branch:label==='reentry',slots:b.slots,contract:b.contract,
    bytes,mechanism:o?g.readTraditionalProgress25(state,id)?.mechanism??null:null})
  }}
}
