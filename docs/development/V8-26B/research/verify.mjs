/** No flags: full paid integration probe, no files written. --full ABS: emit raw
 * first-clear inputs, six original-disk / sealed-trial / accepted-turn witnesses,
 * old writer bytes and failure controls. --check ABS: independently replay each
 * raw state/tape and repeat the paid transactions. --negative: deliberately
 * present the wrong source UID to the checker; EXPECT exit 1, never accept it. */
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {isAbsolute,join,relative,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {clock,wood,plan,E,get,norm,checked,learn,fit,remove,tx,mount,specimen26} from './fixture.mjs'
import {base,frozen26} from './old-writer.mjs'
const [mode,dir]=process.argv.slice(2);if(mode){assert(['--full','--check','--negative'].includes(mode));if(mode!=='--negative')assert(isAbsolute(dir))}
if(mode==='--full')assert(relative(fileURLToPath(new URL('../../../../',import.meta.url)),dir).startsWith('..'+sep),'write only outside the source checkout')
const sha=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex')
const file=async(k,v)=>{if(mode==='--full')await writeFile(join(dir,k),typeof v==='string'?v:JSON.stringify(v)+'\n')}
const read=async k=>readFile(join(dir,k),'utf8'), json=async k=>JSON.parse(await read(k))
const old=await frozen26();Date.now=()=>clock;Math.random=E.seededRandom(17)
const f=specimen26()
const exercise=(run)=>norm({result:run.result,hits:run.hits,traces:run.relicEvents,facts:run.facts})
// Identical declared controls for all sources. A defensive hand can legitimately
// remain silent under this tape; that is not evidence of a rescue or a hit.
const probe={floor:30,plan,recordEvents25:true,tape:[
 {tick:1,input:{type:'aim',x:1,y:0}},
 {tick:68,input:{type:'guard'}},{tick:180,input:{type:'guard'}},{tick:343,input:{type:'guard'}}]}
// Diagnostic adaptation, NOT a natural-route selector: the archived bad tape actually
// receives a hit at tick 545. This second run keeps every input and the same opponent,
// adding one deliberate guard at 539. Six early ticks make a real mechanical test.
const mirrorAdapted={...probe,tape:[...probe.tape,{tick:539,input:{type:'guard'}}]}
function oldRoundtrip(bytes,rawFit){
 const a=old.parseSave(bytes,clock);assert(a,'the immutable old reader refused a paid current V21')
 assert.equal(a.schemaVersion,21)
 assert(!old.readLiveRelics(a)?.some(x=>x.study26),'old build should not have future combat')
 const rewrite=old.serializeSave(a,clock),b=old.parseSave(rewrite,clock);assert(b)
 const twice=old.serializeSave(b,clock), restored=E.parseSave(twice,clock);assert(restored)
 assert.deepEqual(E.readStudy26(restored,wood),rawFit,'old writer silently lost paid practice')
 assert.deepEqual([restored.spiritStones,restored.relicEssence],[a.spiritStones,a.relicEssence])
 // An old writer doing real work, not merely re-serializing opaque bytes:
 // its paid +1 enhancement recalculates/projectLifetime on the old physical row.
 const operation=checked(old.applyGrowth(a,{kind:'enhance',objectId:wood}))
 const upgraded=old.serializeSave({...a,...operation.patch},clock),newer=E.parseSave(upgraded,clock)
 assert(newer);assert.deepEqual(E.readStudy26(newer,wood),rawFit)
 assert.equal(newer.spiritStones,a.spiritStones-operation.receipt.cost.stones)
 assert.equal(newer.relicEssence,a.relicEssence);assert.equal(E.readLifetime(newer).items.find(o=>o.id===wood).enhance,1)
 return {twice,afterOldPaidUpgrade:upgraded,legacyUpgradeCost:operation.receipt.cost}
}
function one(seedRaw,sourceId,ctx){
 const d=mount(seedRaw),before=d.raw(),actualBefore=E.parseSave(before,clock);assert(actualBefore)
 const q=checked(E.previewOriginalAction23(learn(sourceId))), twin=checked(E.previewOriginalAction23(learn(sourceId)))
 const source=E.readStudy26(get(),wood,sourceId).source
 assert(source.canLearn);const fresh=E.readLifetime(get()).items.find(o=>o.id===sourceId)
 const t=checked(E.beginOriginalTrial23(ctx,q.ticket));assert.equal(d.raw(),before)
 assert.equal(E.readOriginalDebit24(q.ticket),null);assert.equal(E.prepareOriginalRematch24(t.trial,'after').reason,'not-confirmed')
 checked(E.commitOriginalAction23(q.ticket,{deliberate:true}));const paid=d.raw(), funds=E.readOriginalDebit24(q.ticket)
 const held=E.readStudy26(get(),wood);assert.equal(held.learned.length,1)
 assert.deepEqual([held.fitted,held.active.originId,held.active.recipientId],[source.key,sourceId,wood])
 assert.deepEqual(funds.changes.map(x=>[x.resource,x.change]),[['stones',-48],['essence',-4]])
 assert.deepEqual(E.readLifetime(get()).items.find(o=>o.id===sourceId),fresh,'donor body altered')
 assert.equal(E.commitOriginalAction23(twin.ticket,{deliberate:true}).reason,'already-learned')
 assert.equal(E.readOriginalDebit24(twin.ticket),null);assert(E.commitOriginalAction23(q.ticket,{deliberate:true}).duplicate)
 assert.equal(d.raw(),paid)
 const oldBytes=oldRoundtrip(paid,held)
 const handle=checked(E.prepareOriginalRematch24(t.trial,'after'));assert(handle.launch())
 const real=E.runInkDuel(handle.setup,ctx.tape),signed=checked(handle.settle(real))
 assert(signed.attestation25?.sameTapeAndResult);const authentic=signed.readAcceptedTurn25();assert(authentic)
 assert.deepEqual(authentic.actual,real);assert.deepEqual(authentic.view.traces,t.after.relicEvents)
 const fight=d.raw(), afterUse=E.readOriginalJourney24(get(),wood).uses
 assert.equal(afterUse,E.readOriginalJourney24(actualBefore,wood).uses+1)
 const takeOff=tx(remove()),off=d.raw();assert.deepEqual(takeOff.changes,[]);assert.equal(E.readFittedStudy26(get(),wood),null)
 const back=tx(fit(source.key));assert.deepEqual(back.changes,[]);assert.deepEqual(E.readStudy26(get(),wood).active,held.active)
 return norm({source,recipient:wood,ctx,discovery:held,donor:fresh,debit:funds,before,paid,oldRewrite:oldBytes,
   beforeTrial:exercise(t.before),afterTrial:exercise(t.after),actual:real,accept:signed.attestation25,
   afterFight:fight,released:off,restored:d.raw(),afterUse})
}
function verifyCase(r) {
 const s=E.parseSave(r.before,clock),paid=E.parseSave(r.paid,clock),accepted=E.parseSave(r.afterFight,clock),off=E.parseSave(r.released,clock),restored=E.parseSave(r.restored,clock)
 assert(s&&paid&&accepted&&off&&restored,'native decoder refused witness V21')
 const input=E.readStudy26(s,r.recipient,r.source.id),learned=E.readStudy26(paid,r.recipient)
 assert.equal(input?.source?.canLearn,true);assert.equal(input.source.key,r.source.key,'research-source-identity-mismatch')
 assert.deepEqual(learned.active,{key:r.source.key,originId:r.source.id,originSpecies:r.source.species,recipientId:r.recipient},
   'research-source-identity-mismatch')
 assert.deepEqual(learned.learned[0],{key:r.source.key,originId:r.source.id,originSpecies:r.source.species,
   originSource:r.source.originSource,recipientId:r.recipient,life:s.reincarnationCount+1,epoch:s.ascensionCount})
 assert.equal(paid.spiritStones-s.spiritStones,-48);assert.equal(paid.relicEssence-s.relicEssence,-4)
 assert.deepEqual(r.oldRewrite,oldRoundtrip(r.paid,learned));assert.equal(E.readFittedStudy26(off,r.recipient),null)
 assert.deepEqual(E.readStudy26(restored,r.recipient).learned,learned.learned)
 const t=checked(E.compareOriginalTrial23(s,paid,r.ctx));assert.deepEqual(exercise(t.before),r.beforeTrial)
 assert.deepEqual(exercise(t.after),r.afterTrial);assert.deepEqual(r.actual,r.afterTrial.result)
 assert.equal(E.readOriginalJourney24(accepted,r.recipient).uses,r.afterUse)
 assert.deepEqual(norm(r.debit.changes.map(x=>x.change)),[-48,-4])
 return {source:r.source.id,key:r.source.key,floor:r.ctx.floor,beforeTicks:t.before.result.ticks,afterTicks:t.after.result.ticks,
   beforeResult:t.before.result.reason,afterResult:t.after.result.reason,paid:r.debit.changes.map(x=>x.change),
   traces:t.after.relicEvents.length,namedHits:t.after.relicEvents.filter(x=>x.phase==='hit'&&x.objectId===r.recipient).length,
   realTraceChanged:sha(r.beforeTrial.traces)!==sha(r.afterTrial.traces),confirmed:r.accept.sameTapeAndResult,
   bytes:Buffer.byteLength(r.paid),oldPreserved:!!r.oldRewrite,participation:r.afterUse}
}
function controls(initial) {
 const d=mount(initial),q=checked(E.previewOriginalAction23(learn('r1'))),before=d.raw()
 d.breakDisk();const denied=E.commitOriginalAction23(q.ticket,{deliberate:true})
 assert.equal(denied.reason,'write-not-committed');assert.equal(d.raw(),before);assert.equal(E.readOriginalDebit24(q.ticket),null)
 const recovered=mount(before);assert.equal(E.commitOriginalAction23(q.ticket,{deliberate:true}).reason,'save-changed')
 const reissued=tx(learn('r1')),saved=recovered.raw();const shadow=JSON.parse(saved)
 shadow.relicLifetime.items.find(o=>o.id===wood).study26.lessons[0].originId='r2'
 assert.equal(E.parseSave(JSON.stringify(shadow),clock),null)
 const poor=mount(E.serializeSave({...E.parseSave(before,clock),spiritStones:0,relicEssence:0},clock)),unpaid=poor.raw()
 const forecast=E.forecastOriginalStudyTrial26(wood,'r1',probe);assert.equal(forecast.mode,'unpaid-forecast')
 assert.equal(forecast.withheld,'materials');assert(forecast.result.ok);assert(!('trial' in forecast.result))
 assert.equal(E.previewOriginalAction23(learn('r1')).reason,'materials');assert.equal(poor.raw(),unpaid)
 const coarse=mount(E.serializeSave({...E.parseSave(before,clock),spiritStones:2**60},clock)),large=coarse.raw()
 const refused=E.previewOriginalAction23(learn('r1'));assert.equal(refused.reason,'unrepresentable-payment')
 assert.equal(coarse.raw(),large);assert.equal(2**60-(2**60-48),0)
 const gifted=mount(initial);assert(get().chronicleAction(live=>E.actLives(live,{type:'admit',id:'1:qingxuan'})))
 const waiting=checked(E.previewOriginalAction23(learn('r1')))
 tx({type:'life',action:{kind:'lend',id:'r1',to:'1:qingxuan'}})
 const stale=E.commitOriginalAction23(waiting.ticket,{deliberate:true});assert.equal(stale.reason,'source-not-held')
 tx({type:'life',action:{kind:'return',id:'r1'}});tx(learn('r1'))
 tx({type:'life',action:{kind:'gift',id:'r1',to:'1:qingxuan'}})
 const g=E.readStudy26(get(),wood,'r1');assert.equal(g.source.reason,'source-not-held');assert.equal(g.active.originId,'r1')
 return {writeFault:denied.reason,noPrimaryChange:before===d.raw(),closedOldTicket:'save-changed',reissued,
   forgedSiblingRefused:true,hugeWallet:{balance:2**60,naiveDebit:2**60-(2**60-48),refusal:refused.reason,samePrimary:coarse.raw()===large},unpaidForecast:{withheld:forecast.withheld,noPrimaryChange:unpaid===poor.raw()},
   loanReject:stale.reason,giftedSource:{original:g.source.id,owner:E.readLifetime(get()).items.find(x=>x.id==='r1').owner,
   active:g.active,raw:gifted.raw()}}
}
if(mode==='--full')await mkdir(dir,{recursive:true})
if(mode==='--check'){
 const summary=await json('summary.json');assert.equal(summary.base,base)
 assert.equal(await read('01-real-F5.json'),f.five);assert.equal(await read('02-real-F31.json'),f.all)
 assert.deepEqual(await json('turns.json'),f.turns)
 const details=[]
 for(const observed of f.six){
  const r=await json('case-'+observed.key+'.json');assert.equal(r.source.id,observed.id)
  details.push(verifyCase(r));assert.deepEqual(one(f.all,observed.id,probe),r,'forecast/payment/accepted raw bundle differs')
 }
 const mirror=f.six.find(x=>x.key==='mirror-turn')
 const adapted=await json('case-mirror-timed.json');assert.deepEqual(adapted,one(f.all,mirror.id,mirrorAdapted))
 const hit=adapted.afterTrial.hits.find(h=>h.intercept26);assert.equal(hit?.tick,545)
 assert.equal(hit.intercept26.originId,mirror.id);assert(hit.intercept26.wouldDebit>0)
 const timed=verifyCase(adapted);assert.deepEqual(timed,summary.timedMirror)
 assert.deepEqual(details,summary.cases);assert.deepEqual(controls(f.all),await json('negative-controls.json'))
 console.log(JSON.stringify({mode,checkedNativeBouts:details.length,frozenV21:base,details}))
}else {
 if(mode!=='--negative'){await file('01-real-F5.json',f.five);await file('02-real-F31.json',f.all);await file('turns.json',f.turns)}
 const details=[]
 for(const observed of f.six){
  const r=one(f.all,observed.id,probe)
  if(mode==='--negative'){r.source.id='r2';verifyCase(r);throw Error('negative control failed to reject')}
  details.push(verifyCase(r));await file('case-'+observed.key+'.json',r)
 }
 const mirror=f.six.find(x=>x.key==='mirror-turn')
 const adapted=one(f.all,mirror.id,mirrorAdapted),intercept=adapted.afterTrial.hits.find(h=>h.intercept26)
 assert.equal(intercept?.tick,545);assert.equal(intercept.intercept26.originId,mirror.id);assert(intercept.intercept26.wouldDebit>0)
 const timedMirror=verifyCase(adapted);assert(timedMirror.realTraceChanged)
 await file('case-mirror-timed.json',adapted)
 const neg=controls(f.all);await file('negative-controls.json',neg)
 const summary={base,cases:details,timedMirror,intercept:intercept.intercept26,opening:'seed17, synthetic realm/access and 2000 stones/100 essence; real frontier F1–31; no gear/rights/floor injection',
   controls:Object.keys(neg),lateDefensiveHands:'a silent named lane on this tape earns no hit or rescue; see combat audit for other input windows'}
 await file('summary.json',summary);console.log(JSON.stringify(summary))
}
