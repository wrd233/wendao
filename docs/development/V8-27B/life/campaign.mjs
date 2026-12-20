import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
export const discovery=[17,42,73,103,137,211,269,307,373,419,467,541,601,653,701,757],holdout=[815,881,947,1009,1061,1129,1201,1277],policies=['keep','try','directed','mixed']
const old='old:relic_wooden_sword',hold=o=>o?.holder==='self'&&o.owner==='self'&&o.phase==='body'
const view=o=>({id:o.id,species:o.species,source:o.source,aspect:o.aspect27??0,innate:o.innate,phase:o.phase,owner:o.owner,holder:o.holder,used:o.used})
const digest=x=>createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex')
export function actor27({g,get,seed,policy,world,now,hash,fight,trace,snapshot}){
 const drops=[],decisions=[],actions=[],fights=[],saves=[],turns=[],checkpoints=[],pending=[],active=new Set(),handled=new Set()
 let highWater=0,dayTried=-1,actualFor=null
 const book=(s=get())=>g.readLifetime(s)
 const wallet=s=>({stones:s.spiritStones,essence:s.relicEssence,herbs:{...s.herbs}}),time=()=>world()
 function raw(s,reason){const bytes=typeof s==='string'?s:snapshot(s),sha=hash(bytes);if(!active.has(sha)){active.add(sha);saves.push({sha,bytes,reason})}return sha}
 const capture=(kind,s=get())=>{const b=book(s);highWater=Math.max(highWater,b.items.length);return {kind,at:time(),life:s.reincarnationCount+1,realm:s.realmIndex,floor:s.bestTowerWave,slots:{...b.slots},size:b.items.length,body:b.items.filter(hold).length,old:view(b.items.find(x=>x.id===old)??{id:old}),world:g.worldSeed27(s),terrain:s.caveLeylines.slice(0,3).map(x=>[x.row,x.col,x.kind]),save:raw(s,kind)}}
 function newly(before,after,via,reference){if(before.relicLifetime===after.relicLifetime&&before.ownedRelics===after.ownedRelics)return;const a=book(before),b=book(after);highWater=Math.max(highWater,a.items.length,b.items.length)
  for(const o of b.items){const prev=a.items.find(x=>x.id===o.id)
   // A new named physical source and the return of the same body are separate events.
   if(!Object.hasOwn(g.stocks,o.species)||!hold(o)||prev&&hold(prev))continue
   const d={at:time(),life:after.reincarnationCount+1,realm:after.realmIndex,floor:after.bestTowerWave,via,reference,
    ...view(o),oldReference:!!prev,before:raw(before,'before:'+via),after:raw(after,'after:'+via)}
   drops.push(d);if(!prev&&(d.aspect||d.innate!=='ordinary'))pending.push(d)
  }
 }
 function bout(a,b,c,setup,result,kind){const index=fights.length
  const row={index,kind,choice:actualFor,at:time(),life:a.reincarnationCount+1,floor:setup.floor,slots:{...book(a).slots},
    opening:setup,tape:result.tape??[],digest:digest(result),won:result.won,ticks:result.ticks,reason:result.reason,hp:result.hp,enemyHp:result.enemyHp,
    frontierBefore:b.bestTowerWave,frontierAfter:c.bestTowerWave}
  fights.push(row);newly(b,c,'tower',index)
 }
 function tx(request,why,quote=null){
  const before=get(),q=quote??g.previewOriginalAction23(request)
  if(!q.ok||!q.ticket)return {ok:false,reason:q.reason??'no-write'}
  const r=g.commitOriginalAction23(q.ticket,{deliberate:true})
  if(!r.ok)return r
  const after=get(),debit=g.readOriginalDebit24(q.ticket),changes=g.settledResourceChanges24(before,after)
  assert.deepEqual(debit?.changes,changes)
  const action={at:time(),life:after.reincarnationCount+1,why,request,beforeWallet:wallet(before),afterWallet:wallet(after),changes,receipt:r.receipt??null}
  actions.push(action);assert(g.commitOriginalAction23(q.ticket,{deliberate:true}).duplicate);assert.equal(get(),after)
  if(request?.action?.kind==='smith')newly(before,after,'paid-smith',actions.length-1)
  return {ok:true,index:actions.length-1}
 }
 function consider(d){
  const s=get(),b=book(s),keeper=b.slots.weapon;const offered={at:time(),life:s.reincarnationCount+1,sourceId:d.id,species:d.species,source:d.source,incoming:d.via,aspect:d.aspect,innate:d.innate,policy,sourceSave:d.after,
   currentSave:raw(s,'compare:'+d.id),keeper:keeper??null,equipped:false,actualFight:null}
  const id=decisions.push(offered)-1;if(!keeper||keeper===d.id){offered.reason='no-distinct-worn-keeper';return}
  const pick={sourceId:d.id,keeperId:keeper},floor=Math.max(1,Math.min(100,s.bestTowerWave||1)),plan={form:'sword',stance:'A',auto:true},input={floor,plan,tape:[]}
  const native=g.readTreasureChoices27(s,pick);offered.eligible=Object.fromEntries(Object.entries(native).map(([k,v])=>[k,v.ok||v.reason]))
  const original=get(),revision=s.relicLifetime?.rev, snapshotBefore=snapshot(s)
  const result=g.tryTreasureChoice27(s,pick,'equip',input)
  assert.equal(get(),original);assert.equal(get().relicLifetime?.rev,revision);assert.equal(snapshot(get()),snapshotBefore)
  if(!result.ok){offered.reason=result.reason;return}
  const trial=result.trial, out=x=>({won:x.result.won,ticks:x.result.ticks,hp:x.result.hp,enemyHp:x.result.enemyHp,hits:x.facts.hits,damage:x.facts.damage,damageTaken:x.facts.damageTaken,defeated:x.facts.defeated,traces:digest(x.hits),digest:digest(x.result)})
  const before=out(trial.before),after=out(trial.after);const improved=(!before.won&&after.won)||((!!before.won)===(!!after.won)&&(after.won?after.ticks<before.ticks:after.defeated>before.defeated||after.enemyHp<before.enemyHp))
  Object.assign(offered,{input,before,after,changedTrace:before.traces!==after.traces,improved,openingBefore:digest(trial.opening.before),openingAfter:digest(trial.opening.after)})
  const shouldEquip=policy==='try'||(policy==='mixed'&&improved)
  if(!shouldEquip){offered.reason=policy==='mixed'?'kept-unimproved':'policy-kept';return}
  const q=g.quoteTreasureChoice27(pick,'equip');if(!q.ok||!q.ticket){offered.reason=q.reason??'already-equipped';return}
  const receipt=tx(q.choice.action,'act-on-acquired-original',q);if(!receipt.ok){offered.reason=receipt.reason;return}
  offered.equipped=true;offered.action=receipt.index;assert(Object.values(book().slots).includes(d.id))
  const n=fights.length;actualFor=id
  try{fight(floor,'verify-new-choice-same-floor')}finally{actualFor=null}
  if(fights.length===n+1){offered.actualFight=n;offered.exactRealization=fights[n].digest===after.digest&&digest(fights[n].opening)===offered.openingAfter}
 }
 function checkPending(){const queued=pending.splice(0);for(const d of queued){const k=[d.species,d.aspect,d.innate].join('/');if(handled.has(k))continue;handled.add(k);consider(d)}}
 function visit(canForge){checkPending()
  if(!canForge||!['mixed','directed'].includes(policy)||get().realmIndex<2)return
  const day=Math.floor(time()/86400000);if(day===dayTried)return;dayTried=day
  const budget=policy==='directed'?3:1
  for(let n=0;n<budget;n++){
   const s=get();if(s.spiritStones<330)break
   // Priority and targets fixed before outcome: a recurring mirror or robe, then a known affordable pattern.
   const order=['relic_water_mirror','relic_jiuxiao_armor','relic_silk_sword','relic_iron_cleaver','relic_earth_seal','relic_venom_gourd','relic_wooden_sword']
   const species=order.find(k=>(k==='relic_wooden_sword'||s.ownedRelics.includes(k)||s.historicalRelics.includes(k))&&(s.herbs[g.ore[k]]??0)>=2)
   if(!species)break
   const target=g.stocks[species][1],request={type:'growth',action:{kind:'smith',species,method:'directed',target,keep:'special'}}
   const q=g.previewOriginalAction23(request);if(!q.ok){actions.push({at:time(),life:s.reincarnationCount+1,why:'smith-withheld',request,reason:q.reason});break}
   const changed=tx(request,'daily-budget-directed',q);if(!changed.ok)break
  }
  checkPending()
 }
 return {begin(){checkpoints.push(capture('fresh'))},visit,bout,observe:newly,oldTraining(why,d){if(why==='craft')actions.push({at:time(),life:get().reincarnationCount+1,why:'traditional',request:d.request,changes:d.changes,receipt:d.receipt,beforeWallet:d.before,afterWallet:d.after})},
  transition(a,b,destiny){turns.push({at:time(),from:raw(a,'end-life'),to:raw(b,'new-life'),destiny});checkpoints.push(capture('arrival'))},
  end(){checkpoints.push(capture('end'));return {fights,drops,decisions,actions,saves,turns,checkpoints,highWater}}}
}
export async function saveBundle(dir,all){const {fights,drops,decisions,actions,saves,turns,checkpoints,trace,...rest}=all
 const write=async(name,data)=>{const bytes=Buffer.from(JSON.stringify(data)+'\n'),encoded=gzipSync(bytes,{level:3});await writeFile(dir+'/'+name,encoded,{flag:'wx'});return {file:name,bytes:encoded.length,sha:digest(encoded)}}
 const files=[];for(const [name,value] of [['native-tower27.json.gz',fights],['native-saves27.json.gz',saves],['journey-active-trace.json.gz',trace],['native-receipts27.json.gz',{drops,decisions,actions,turns,checkpoints}]])files.push(await write(name,value))
 await writeFile(dir+'/run27.json',JSON.stringify({...rest,format:'v8-27b-natural-rebuilt-2',files})+'\n',{flag:'wx'})}
