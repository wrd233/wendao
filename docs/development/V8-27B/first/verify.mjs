/** No flags: read only. --full /abs/out: emits the raw chain. --check /abs/out:
 * reconstruct all independent actions and match bytes, not just summary counters. */
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {isAbsolute,join,relative,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {E,R,clock,wood,get,mount,tx,digest,wallet,item,armKeys,action,pick,mirrorStart27,mirrorRings27} from './fixture.mjs'
const [mode='--readonly',dir]=process.argv.slice(2)
assert(['--readonly','--full','--check','--negative'].includes(mode))
if(mode==='--full'||mode==='--check')assert(isAbsolute(dir))
if(mode==='--full'){
 assert(relative(fileURLToPath(new URL('../../../../',import.meta.url)),dir).startsWith('..'+sep),'only write isolated external evidence')
 await mkdir(dir,{recursive:true})
}
const json=async p=>JSON.parse(await readFile(new URL(p,import.meta.url),'utf8'))
const cases=await json('mirror-cases.json'),archive=await json('archive-r1.json')
const archivedBefore=JSON.stringify(archive.beforePayment),archivedCommon=JSON.stringify(archive.common)
assert.equal(digest(archivedBefore),'b2e68494190a2f4db141cb64abba7da0dd5f7311e3d3d560e001a46bcab5e6c8')
assert.equal(digest(archivedCommon),'44b91b94fd473c712558aa536cbf92b17985ea44d9c385c0ce86d71edbfc4c9d')
const pinned=JSON.stringify({ids:archive.ids,beforePayment:archivedBefore,common:archivedCommon,witness:cases})+'\n'
assert.equal(digest(pinned),'9c4ab89413eac3ce872e5d1ece7691844eb391e8d0489cac2e9748fee3747953','historical-mirror-input-bytes')
const names=[]
async function emit(path,value,raw=false){
 const body=raw?value:JSON.stringify(value)+'\n'; names.push([path,digest(body),Buffer.byteLength(body)])
 if(mode==='--full')await writeFile(join(dir,path),body)
 if(mode==='--check')assert.equal(digest(await readFile(join(dir,path),'utf8')),digest(body),'raw-replay-mismatch:'+path)
}
const diskProof=(a,b)=>{const actual=JSON.parse(a),expected=JSON.parse(b),differentTopLevel=Object.keys(actual).filter(k=>JSON.stringify(actual[k])!==JSON.stringify(expected[k]))
 return {generated:digest(a),archived:digest(b),byteEqual:a===b,differentTopLevel}}
const view=s=>({bouts:s.towerInk.bouts,slots:s.relicLifetime.slots,wallet:wallet(s),contract:s.relicLifetime.contract,
 used:Object.fromEntries([wood,...Object.values(archive.ids)].map(id=>[id,item(s,id)?.used??null])),
 study:s.relicLifetime.items.find(o=>o.id===wood)?.study26??null})
// This side observes the actual Store-issued setup step by step. A second invocation
// via the pure read-only rehearsal must reproduce result, every contact and each lane event.
function run(setup,ctx){
 const arena=E.createArena(setup), tape=ctx.tape;let cursor=0
 while(arena.status==='running'){
  while(tape[cursor]?.tick===arena.tick+1)E.queueInput(arena,tape[cursor++].input)
  E.stepArena(arena)
 }
 assert.equal(cursor,tape.length,'unused input after terminal tick')
 return {result:E.inkResult(arena),hits:arena.log,events:R.relicTrail(arena),cursor}
}
Date.now=()=>clock
if(mode==='--negative'){
 const d=mount(archivedCommon),source=R.readTreasureChoices27(get(),pick(archive.ids,'natural')).equip;assert(source.ok&&source.action)
 tx(source.action);const raw=d.raw();mount(raw)
 assert.equal(get().relicLifetime.slots.armor,archive.ids.natural)
 assert.equal(get().relicLifetime.slots.armor,archive.ids.forged,'mirror-identity-mismatch:natural-as-forged')
 throw Error('negative control did not reject')
}
await emit('mirror-input.json',pinned,true)
const frontiers=new Map()
for(const [seed,aspect] of [[1,0],[2,1],[8,2]]){
 const f=mirrorStart27(seed);frontiers.set(seed,f);assert.equal(f.facet,aspect)
 const d=mount(f.all),actual=R.readTreasureChoices27(get(),{sourceId:f.id,keeperId:wood})
 assert(!actual.equip.ok&&actual.equip.reason==='slot-or-trial'&&actual.borrow.ok)
 assert(!get().relicLifetime.slots.armor)
 await emit('frontier-seed-'+seed+'.json',{seed,aspect,world:f.world,opening:f.opening,rows:f.rows,id:f.id,final:d.raw(),firstRealmEquip:actual.equip})
}
const controlledFrontier=mirrorStart27(2,4)
await emit('controlled-entrance-seed2.json',controlledFrontier)
const w=mirrorRings27(controlledFrontier,archivedBefore),ids=w.idByRoute
const stageEvidence={frontier31:diskProof(w.frontier31,archivedBefore),common:diskProof(w.common,archivedCommon)}
// The input fixture and authentic F31 acquisition are cross-checked above. Later
// versions may also put marks on non-mirrors, which is not a change of mirror identity.
// Always qualify the replay as an exact historical disk, not the fit of an invented item.
const stripAnonymousLogIDs=raw=>{const s=JSON.parse(raw);s.logs=s.logs.map(({id,...entry})=>entry);return s}
assert.deepEqual(stripAnonymousLogIDs(w.common),stripAnonymousLogIDs(archivedCommon),'historical-gameplay-import-mismatch')
const idsAndWallet=(bytes)=>{const s=E.parseSave(bytes,clock);assert(s);return {budget:wallet(s),seen:s.towerInk.conquered,bouts:s.towerInk.bouts,slots:s.relicLifetime.slots,
 proof:Object.entries(ids).map(([k,id])=>[k,id,item(s,id).species,item(s,id).source,item(s,id).innate,R.aspect27(item(s,id)),item(s,id).used]),
 source:E.readStudy26(s,wood,ids.natural).learned}}
assert.deepEqual(idsAndWallet(w.common),idsAndWallet(archivedCommon))
await emit('frontier-and-forge.json',{idByRoute:ids,frontier31:w.frontier31,paidOnce:w.paidOnce,paid:w.paid,unfit:w.unfit,receipts:w.receipts,battles:w.battles,recovery:stageEvidence})
await emit('paid-common.v21.json',archivedCommon,true)
await emit('regenerated-common.v21.json',w.common,true)
const rows=[], wanted={natural:944,forged:1632,borrow:4050}
for(const [wantedArm,ctx] of Object.entries(cases)){
 let sameOpponent
 for(const k of armKeys){
  const d=mount(archivedCommon),prior=view(get()),p=pick(ids,k),a=action(k),arm=R.readTreasureChoices27(get(),p)[a]
  assert(arm.ok);assert.deepEqual(arm.price,{stones:0,essence:0})
  const trial=R.tryTreasureChoice27(get(),p,a,ctx)
  assert(trial.ok&&trial.confirmable&&trial.trial.matchesSubmittedTape);assert.equal(trial.actualDebit,null);assert.equal(d.raw(),archivedCommon)
  if(!sameOpponent)sameOpponent=trial.trial.encounter
  assert.deepEqual(trial.trial.encounter,sameOpponent)
  const debit=arm.action?tx(arm.action):null
  assert.deepEqual(debit?.changes??[],[])
  const confirmed=d.raw(),real=mount(confirmed),before=view(get()), expectedSlot=k==='plain'||k==='natural'||k==='forged'?ids[k]:undefined
  assert.equal(get().relicLifetime.slots.armor,expectedSlot);assert.equal(get().relicLifetime.slots.weapon,wood)
  assert.deepEqual(before.wallet,prior.wallet)
  const study=E.readStudy26(get(),wood)
  if(k==='borrow')assert.deepEqual([study.active?.key,study.active?.originId,study.active?.recipientId],['mirror-turn',ids.natural,wood])
  else assert.equal(study.active,null)
  const issued=get().beginInk(ctx.plan,ctx.floor,'chosen');assert(issued&&get().launchInk(issued))
  const z=run(issued,ctx),ast=trial.trial.after;assert.deepEqual(z.result,ast.result);assert.deepEqual(z.hits,ast.hits);assert.deepEqual(z.events,ast.relicEvents)
  assert(get().settleInk(issued,z.result));const settled=real.raw(),after=view(get());assert(!get().settleInk(issued,z.result));assert.equal(real.raw(),settled)
  assert.equal(after.bouts,before.bouts+1);assert.equal(after.used[wood],before.used[wood]+1)
  for(const id of Object.values(ids))assert.equal(after.used[id]-before.used[id],Number(expectedSlot===id),'wrong body received battle experience')
  const chosenExpected=k===wantedArm;assert.equal(z.result.won,chosenExpected,'unexpected winner:'+wantedArm+':'+k)
  if(chosenExpected)assert.equal(z.result.ticks,wanted[wantedArm])
  const close=z.events.filter(e=>e.why==='close-counter27'),held=z.events.filter(e=>e.why==='intercepted-locked-threat'),hand=z.hits.filter(h=>h.intercept26)
  assert(close.every(e=>e.objectId===ids.natural));assert(held.every(e=>e.objectId===ids.forged))
  assert(hand.every(h=>h.intercept26.originId===ids.natural&&h.intercept26.objectId===wood&&h.intercept26.wouldDebit>0&&h.actual===0))
  if(k==='borrow')assert(z.events.filter(e=>e.study26).every(e=>e.objectId===wood&&e.study26.originId===ids.natural))
  if(k==='keep'||k==='plain')assert.equal(close.length+held.length+hand.length,0)
  if(chosenExpected&&k==='natural')assert.equal(close.length,3)
  if(chosenExpected&&k==='forged')assert.equal(held.length,2)
  if(chosenExpected&&k==='borrow')assert(hand.length>0)
  const row={scenario:wantedArm,arm:k,floor:ctx.floor,wallet:before.wallet,issuedId:expectedSlot??null,learnedSource:k==='borrow'?ids.natural:null,won:z.result.won,reason:z.result.reason,ticks:z.result.ticks,
   playerHp:z.result.hp,enemyHp:z.result.enemyHp,closeCounters:close.length,defusedWarnings:held.length,actualGuardReceipts:hand.length,intercepted:hand.map(h=>[h.tick,h.intercept26.wouldDebit]),actualHitRows:z.hits.length,relicEventRows:z.events.length,tapeUsed:z.cursor,digest:digest([z.result,z.hits,z.events])}
  const name=wantedArm+'-'+k
  await emit('bout-'+name+'.json',{ctx,p,arm,wholeReceipt:debit,confirmedV21:confirmed,formalSetup:issued,prior,before,after,settledV21:settled,real:z,predictedOutcome:trial.outcomeClaim,replayIdentical:true,duplicateRefused:true,summary:row})
  rows.push(row)
 }
}
const d=mount(archivedCommon)
const wear=R.readTreasureChoices27(get(),pick(ids,'natural')).equip;assert(wear.ok);tx(wear.action)
const learnAgain=R.readTreasureChoices27(get(),pick(ids,'natural')).borrow;assert(learnAgain.ok);tx(learnAgain.action)
const both=d.raw(),setup=get().beginInk(cases.borrow.plan,cases.borrow.floor,'chosen');assert(setup&&get().launchInk(setup))
const z=run(setup,cases.borrow),guards=z.hits.filter(h=>h.intercept26)
assert(guards.length>0);const unique=[]
for(const h of guards){
 assert.equal(h.actual,0);const sameTick=z.hits.filter(p=>p.tick===h.tick&&p!==h&&
 ((p.kind==='来'&&p.actual>0)||p.kind==='闪避'||(p.actual>0&&['极闪','化解'].includes(p.kind))))
 const counter=z.events.filter(e=>e.tick===h.tick&&e.why==='close-counter27')
 if(!sameTick.length)assert.equal(counter.length,0,'borrowed zero-debit contact counted as direct counter')
 unique.push({tick:h.tick,saved:h.intercept26.wouldDebit,independentContactCount:sameTick.length,sameTickDirectCounters:counter.length})
}
assert(get().settleInk(setup,z.result));assert(!get().settleInk(setup,z.result))
await emit('same-contact-boundary.json',{ctx:cases.borrow,beforeV21:both,result:z.result,hits:z.hits,events:z.events,unique})
const summary={situation:'controlled realm/wallet, three actual F1–31 first acquisitions; the fifteen comparisons start at the archived paid disk; no real player save',
 sources:[...frontiers].map(([seed,f])=>({seed,world:f.world,aspect:f.facet,uid:f.id,source:item(E.parseSave(f.all,clock),f.id).source})),archiveRecovery:stageEvidence,rolls:w.receipts.map(x=>[x.id,x.innate,x.aspect]),studyCost:w.paid.changes,
 cases:rows,qualifiedTerminalInputs:rows.every(x=>x.tapeUsed===cases[x.scenario].tape.length),uniqueGuardBoundary:unique,
 digest:digest(rows),checks:{frontierBouts:93,controlledFrontierBouts:31,replayedF32Through60:29,actualComparisonBouts:15,wins:rows.filter(r=>r.won).length,losses:rows.filter(r=>!r.won).length,bothWearBorrowBouts:1}}
await emit('summary.json',summary);await emit('manifest.json',{files:[...names]})
console.log(JSON.stringify({mode,archiveRecovery:stageEvidence,...summary.checks,winners:rows.filter(r=>r.won).map(x=>[x.arm,x.ticks]),digest:summary.digest,verifiedFiles:names.length}))
