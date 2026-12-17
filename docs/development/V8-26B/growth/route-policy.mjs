import assert from 'node:assert/strict'
const bamboo='old:relic_wooden_sword'
const silk='relic_silk_sword'
export function campaign26({g,get,route,clock,spend,record,snapshot}){
 let subject=bamboo,key='',boundStudy=false,shaped=false,namedReturn=false,retried=false,receiptCounter=0
 const book=()=>g.readLifetime(get()),find=x=>book().items.find(a=>a.id===x)
 const wallet=s=>({stones:s.spiritStones,essence:s.relicEssence,spirit:s.spirit})
 const accepted=(request,why)=>{
  const before=get(),q=g.previewOriginalAction23(request)
  if(!q.ok)return {ok:false,reason:q.reason}
  const r=g.commitOriginalAction23(q.ticket,{deliberate:true})
  if(!r.ok){record('craft-refused',{request,reason:r.reason});return r}
  const debit=g.readOriginalDebit24(q.ticket),changes=g.settledResourceChanges24(before,get());assert.deepEqual(debit?.changes,changes)
  for(const name of ['stones','essence','spirit']) assert.equal(q.preview.wallet[name],changes.find(x=>x.resource===name)?.change??0)
  const now=get();assert(g.commitOriginalAction23(q.ticket,{deliberate:true}).duplicate);assert.equal(get(),now)
  record('craft',{number:++receiptCounter,objectId:r.receipt?.target??request.id??request.action?.objectId??request.action?.id??subject,request,why,quote:q.preview.wallet,receipt:r.receipt,changes,before:wallet(before),after:wallet(now)})
  if(request.action?.kind==='enhance'&&r.receipt?.after===3)snapshot('first-personal-temper')
  if(request.action?.kind==='consecrate'&&r.receipt?.after===1)snapshot('first-natal-tier')
  if(request.action?.kind==='learn')boundStudy=true
  return r
 }
 const train=k=>accepted({type:'growth',action:{kind:k,objectId:subject}},'visible-earned-funds-and-independent-body')
 const life=k=>accepted({type:'life',action:{kind:k,id:subject}},'keep-this-used-original')
 function equipSubject(id,why){
  const before=subject,q=accepted({type:'life',action:{kind:'equip',id}},why)
  if(q.ok){subject=id;record('choose-body',{objectId:id,was:before,why});key=''}
  return q.ok
 }
 const chooseDrop=()=>{
  if(route!=='adaptive')return
  const b=book(),w=b.items.find(x=>x.species===silk&&x.phase==='body'&&x.holder==='self'&&x.owner==='self')
  if(subject===bamboo&&w&&!namedReturn&&get().bestTowerWave>=4) equipSubject(w.id,'first-earned-contrasting-weapon-no-lookahead')
 }
 function shapeAfterExperience(why){
  if(route!=='free'||shaped||book().contract!==subject)return
  const o=find(subject),rights=o?.scars.filter(x=>x.choice==='taken').map(x=>x.id).slice(0,3)??[]
  if(rights.length!==3)return
  const proposal={type:'forge',id:subject,sourceIds:rights,shape:{payload:'thunder',trigger:'return',aim:'origin',branches:1,hold:0,tether:false}}
  const q=accepted(proposal,why)
  if(q.ok){shaped=true;record('personal-shape',{objectId:subject,why,rights:find(subject).installed?.sources,
    shape:find(subject).installed?.shape,studyStillFitted:g.hasStudy26?g.readFittedStudy26(get(),subject):null});snapshot('three-thunder-personal-shape')}
 }
 const run=()=>{
  chooseDrop()
  const s=get(),tag=[s.realmIndex,s.bestTowerWave,Math.trunc(clock()/300),subject].join('/')
  const o=find(subject)
  if(s.bestTowerWave<4||key===tag||!o||o.phase!=='body'||!Object.values(book().slots).includes(subject))return
  key=tag
  if(s.spiritStones>=350||s.realmIndex>=2) for(const kind of ['enhance','star','refine','quality']){
   for(let i=0;i<12;i++)if(!train(kind).ok)break
  }
  if(!book().contract&&s.realmIndex>=2)life('bind')
  if(book().contract===subject){train('consecrate')
   if(route==='free'&&!boundStudy){
    const real=book().items.find(i=>i.species===silk&&i.owner==='self'&&i.holder==='self'&&i.phase==='body')
    if(real){const req={type:'study',action:{kind:'learn',objectId:subject,sourceId:real.id,fit:true}}
     if(g.hasStudy26){const quote=g.previewOriginalAction23(req)
      if(quote.ok){const floor=Math.max(1,Math.min(get().bestTowerWave,55)),v=g.beginOriginalTrial23({floor,plan:{form:'sword',auto:true,stance:'A'},tape:[]},quote.ticket)
       const sampled=v.ok?{floor,before:{won:v.before.result.won,ticks:v.before.result.ticks},after:{won:v.after.result.won,ticks:v.after.result.ticks}}:{floor,reason:v.reason}
       g.cancelOriginalAction23(quote.ticket)
       const actual=accepted(req,'paid-study-after-explicit-same-opponent-trial')
       if(actual.ok){record('study-fitted',{sourceId:real.id,objectId:subject,trial:sampled,actual:g.readFittedStudy26(get(),subject)});snapshot('first-study')}
      }}
    }
   }
   if(route==='free'){
    const actual=find(subject),taken=actual.scars.filter(x=>x.choice==='taken')
    if(taken.length<3){const pending=actual.scars.find(x=>x.choice==='open')
      if(pending)accepted({type:'life',action:{kind:'take',id:subject,rite:pending.id}},'take-at-most-three-not-a-class')
    }
    // If no study source has ever arrived, build a real temporary native technique, never substitute a gifted technique.
    if(retried||s.realmIndex>=6)shapeAfterExperience(retried?'shape-after-observed-loss':'midgame-returning-route')
    if(!boundStudy&&!actual.installed&&!shaped)accepted({type:'forge',id:subject,shape:{payload:'native',trigger:'ward',aim:'threat',branches:1,hold:0,tether:false}},'personal-preference-no-source-required')
   }
   if(get().realmIndex>=6&&!find(subject).inscription){
    const q=accepted({type:'growth',action:{kind:'inscribe',objectId:subject,tier:'silver',payment:'stones'}},'pay-from-earned-wallet-not-reroll')
    if(q.ok){for(let i=0;get().refiningTrial&&i<10;i++){
     spend(Math.max(0,get().refiningTrial.strikeTimeLeft-.25));const a=get();a.defendRefinement('spirit')
     const tr=get().refiningTrial;assert.equal(tr.guard,'spirit');record('guard-inscription',{objectId:subject,cost:{spirit:a.spirit-get().spirit},strike:tr.strike})
     spend(tr.strikeTimeLeft+.01)
    }assert(get().refiningResult?.inscription);get().dismissRefinementResult()}
   }
  }
  if(get().realmIndex>=8){if(book().carry?.[find(subject).species]!==subject)life('carry');if(book().epochOriginal!==subject)life('epoch')}
 }
 function afterLoss(floor,wasAuto){
  if(retried)return
  retried=true
  shapeAfterExperience('shape-after-observed-loss')
  record('adjust-after-loss',{floor,subject,prior:wasAuto?'auto':'manual',decision:wasAuto?'try-manual-guard-and-point-same-floor':'retry-with-auto-positioning-same-floor',alternate:'return-to-cultivation'})
 }
 return {run,afterLoss,chooseDrop,subject:()=>subject,learned:()=>boundStudy,receiptCount:()=>receiptCounter}
}
