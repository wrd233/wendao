import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {resolve,join,relative} from 'node:path'
import {engine} from '../../V8-22B/combat/api.mjs'
const d=resolve(process.argv[2]);assert(relative(process.cwd(),d).startsWith('..'))
const X=await engine(`
 export * from './src/engine/equipmentJourney/lifetime/fightFeed25'
 export * from './src/engine/equipmentJourney/lifetime/trial'
 export * from './src/store/natalCraft'
 export {useWorldStore as store} from './src/store/worldStore'
`)
const f=JSON.parse(await readFile(join(d,'rescue.json'),'utf8')),s=f.before
const uid=f.witness.objectId,now=s.lastSavedAt
Date.now=()=>now;Math.random=X.seededRandom(82617)
const get=X.store.getState
const run=({key,tape})=>{
 X.store.setState({...X.parseSave(JSON.stringify(s),now),saveEpoch:get().saveEpoch+1,saveStatus:'ready',saveNow:()=>{}})
 const q=X.previewOriginalAction23({type:'study',action:{kind:'unfit',objectId:uid}});assert(q.ok)
 const tr=X.beginOriginalTrial23({floor:f.floor,plan:f.p,tape,recordEvents25:true},q.ticket)
 assert(tr.ok)
 const handle=X.prepareOriginalRematch24(tr.trial,'before');assert(handle.ok)
 assert(handle.launch());const setup=handle.setup
 const r=X.runInkDuel(setup,tape)
 const settled=handle.settle(r);assert(settled.ok)
 const book=settled.readAcceptedTurn25?.()?.view
 assert(book,'actual accepted turn reader')
 const fact=X.readStudyContacts26(book,uid)
 assert(fact&&fact.study.originId===f.witness.originId&&fact.study.recipientId===uid)
 assert.equal(X.readStudyContacts26(book,f.witness.originId),null)
 return {scope:key,fact}
}
const on=run({key:'true-contact',tape:f.tape}),off=run({key:'no-guard',tape:[]})
assert(on.fact.guards.some(g=>g.tick===f.witness.tick&&g.wouldDebit===f.witness.wouldDebit));assert.equal(off.fact.guards.length,0)
await writeFile(join(d,'public-study-api.json'),JSON.stringify({on,off})+'\n')
console.log(JSON.stringify([on.fact.contacts.length,on.fact.guards.length,off.fact.guards.length]))
