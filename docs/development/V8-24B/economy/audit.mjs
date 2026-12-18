// Explicitly deterministic Node 24 isolation; no user profile, real browser storage, reward source edits, or writes inside the repository.
import assert from 'node:assert/strict'
import {reopen,e,T,s,mount,save,clone,inventory,book,get,tx,grow,life,now,write,sha,wood,old} from './runtime.mjs'
import {natural} from './natural.mjs'
import {controls} from './controls.mjs'
import {receipts} from './lines.mjs'
import {alternatives,ascension,distribution} from './routes.mjs'
const out=process.argv[2]==='--out'?process.argv[3]:undefined
function auditDebit(d){for(const row of d){if(row.after-row.before!==row.change||!Number.isFinite(row.change))throw Error('debit-arithmetic')}}
if(process.argv.includes('--negative')){
 // Tamper one actual, just-paid receipt (external in memory only). The arithmetic verifier must reject, not bless a new golden trace.
 mount(e.createInitialState(T,e.seededRandom(17)));const a=grow('enhance');assert(a.ok)
 auditDebit(a.debit);const forged=structuredClone(a.debit);forged[0].after-=12;auditDebit(forged)
 throw Error('tamper-not-detected')
}
const first=[],choices=[],realRoots={}
for(const seed of [17,42,73]){
 const r=await natural(seed,out);first.push(r.summary);realRoots[seed]=r.snapshots
 choices.push(...await alternatives(seed,r.snapshots,out))
}
const three=[],snapshots=realRoots[17];let last=snapshots[100]
for(let lifeNo=2;lifeNo<=3;lifeNo++){
 now(T+(lifeNo-1)*100*3600e3);mount(reopen(last,T));const oldStage=get()
 // No inflated realm, reserve, or constructed purchase when counting this line as natural.
 assert(e.canReincarnate(s()),'natural life not ready for confirmed rebirth')
 const carry=life('carry');assert(carry.ok||carry.reason==='unchanged','named carry: '+JSON.stringify(carry))
 const preroll=save();Math.random=e.seededRandom(817241+lifeNo);assert(s().performReincarnation(),'official rebirth rejected')
 assert.equal(s().reincarnationCount+1,lifeNo);const o=get();assert.equal(o.id,oldStage.id)
 const after=clone(s()),reborn=save(after)
 const r=await natural(1700+lifeNo,out,after,(lifeNo-1)*100);last=r.snapshots[100]
 three.push({life:lifeNo,carry,pre:{sha:sha(preroll),subject:oldStage},post:{sha:sha(reborn),subject:o,purse:inventory(after)},
  at30:r.summary.milestones[30],at100:r.summary.milestones[100],published:r.summary,afterHash:sha(last)})
 await write(out,'three-lives-transition-'+lifeNo+'.json',{pre:JSON.parse(preroll),post:JSON.parse(reborn),hash:sha(reborn)})
}
const counterexamples=await controls(snapshots[100],out),late=await ascension(snapshots[100],out),actual=await receipts(out),oldWorlds=await distribution(out)
const result={schema:1,source:'4ca73f8ef74a70dbdc642601342ebc9c16c48a4a',fresh:first,threeLives:three,traditionalAscension:late,counterexamples,prices:actual,distribution:oldWorlds,comparisons:choices}
await write(out,'verified-economy.json',result)
console.log(JSON.stringify({sources:first.map(x=>[x.seed,x.milestones[30].realm,x.milestones[100].realm,x.milestones[30].bodies,x.milestones[100].bodies]),
 afterRebirth:three.map(x=>[x.life,x.at100.realm,x.at100.bodies]),comparisons:choices.length,matchups:choices.reduce((n,x)=>n+x.results.length,0),ascension:late,
 receipts:actual.debitSamples,counterexamples,distribution:oldWorlds},null,2))
