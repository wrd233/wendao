// Research lane's F1–31 controlled-start, legitimately acquired drops; no injected source UID, no balancing budget changes.
// node docs/development/V8-26B/matrix/real-sources.mjs /absolute/F31-v21.json /absolute/new-out.json
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {resolve,isAbsolute,relative} from 'node:path'
import {E,P,reset,F,get} from './stock.mjs'
import {donors,hash,seedFor} from './cases.mjs'
const [file,out]=process.argv.slice(2)
assert(isAbsolute(file)&&isAbsolute(out)&&relative(process.cwd(),out).startsWith('..'))
const raw=await readFile(file,'utf8'),s=E.parseSave(raw,F.now);assert(s)
const wood='old:relic_wooden_sword',rows=[]
for(const [key,species] of Object.entries(donors)){
 reset(s);const found=E.listOriginals23().items.find(o=>o.species==='relic_'+species&&o.owner==='self'&&o.holder==='self'&&o.phase==='body');assert(found?.source.startsWith('tower:'))
 const quote=E.previewOriginalAction23({type:'study',action:{kind:'learn',objectId:wood,sourceId:found.id,fit:true}})
 assert(quote.ok,quote.reason)
 const money=()=>[get().spiritStones,get().relicEssence],before=money()
 const ctx={floor:31,plan:F.plan(),tape:P.tapeFor(seedFor('validation',31,907,'natural-provenance-demo'),'practised').filter(x=>x.tick<=90),recordEvents25:true}
 const preview=E.beginOriginalTrial23(ctx,quote.ticket);assert(preview.ok,preview.reason);assert.deepEqual(money(),before)
 assert(!E.prepareOriginalRematch24(preview.trial,'after').ok,'paid-looking forecast before receipt')
 assert(E.commitOriginalAction23(quote.ticket,{deliberate:true}).ok);assert.deepEqual(before.map((v,i)=>v-money()[i]),[48,4]);assert(E.commitOriginalAction23(quote.ticket,{deliberate:true}).duplicate)
 const rematch=E.prepareOriginalRematch24(preview.trial,'after');assert(rematch.ok&&rematch.launch())
 const post=rematch.setup.living.find(l=>l.study26);assert.equal(post.study26.originId,found.id);assert.equal(post.objectId,wood)
 const observed=E.runInkDuel(rematch.setup,ctx.tape)
 const corrupt=structuredClone(observed);corrupt.hp+=0.5
 const bad=rematch.settle(corrupt);assert(!bad.ok&&bad.reason==='store-rejected','tampered native HP not rejected')
 const accepted=rematch.settle(observed);assert(accepted.ok,JSON.stringify(accepted));assert.equal(accepted.comparison,'matched')
 const view=accepted.readAcceptedTurn25();assert(view);assert.deepEqual(view.actual,observed);assert.deepEqual(view.view.impacts,preview.after.hits)
 assert(!rematch.settle(observed).ok);const restored=E.parseSave(E.serializeSave(get(),F.now),F.now);assert(restored)
 const origin=restored.relicLifetime.items.find(o=>o.id===found.id),recipient=restored.relicLifetime.items.find(o=>o.id===wood)
 assert.equal(origin.source,found.source);assert.equal(recipient.study26.fitted,key)
 rows.push({key,sourceId:found.id,source:found.source,recipient:wood,originRemains:origin.phase,actualPaid:[48,4],hand:post.study26,
  before:{result:preview.before.result,log:hash(preview.before.hits),trail:hash(preview.before.relicEvents)},after:{result:observed,log:hash(view.view.impacts),trail:hash(preview.after.relicEvents)},
  declinedFake:bad.reason,attestation:accepted.attestation25,readback:{recipientUse:recipient.used,donorUse:origin.used}})
}
await writeFile(out,JSON.stringify({input:hash(JSON.parse(raw)),note:'Controlled budget/realm at start; all six donors from real F1 to F31 accepted tower rewards. One fresh fork per hand. This shows authority/provenance and exact trial match, not population balance.',rows})+'\n');console.log(JSON.stringify(rows.map(x=>[x.key,x.source,x.after.result.reason,x.after.result.ticks,x.declinedFake])))
