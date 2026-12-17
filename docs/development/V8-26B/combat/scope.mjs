// These are deliberately NOT tower fights. Protect established manual/inscription/natal/charge rules
// without claiming the six new tower carriers exist across unsupported renderers/combat loops.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {join,resolve,relative} from 'node:path'
import {engine as equipment} from '../../V8-22B/equipment/runtime.mjs'
import {arenaPair} from '../../V8-22B/equipment/duel-observer.mjs'
import {engine} from '../../V8-22B/combat/api.mjs'
import {E,now,sha,wood} from './fixtures.mjs'
const out=resolve(process.argv[2]);assert(relative(process.cwd(),out).startsWith('..'))
const builds=JSON.parse(await readFile(join(out,'builds-v21.json'),'utf8')),H=await equipment()
const classic=await engine("export {makeInkSetup} from './src/engine/towerFusion'")
Date.now=()=>now;Math.random=E.seededRandom(82617)
const L=E.createNineStormRun().ledger
const rows=[]
for(const [key,raw] of Object.entries(builds)){
 const s=E.parseSave(JSON.stringify(raw),now);assert(s)
 const opt={master:'lu_qingsong',seed:17,assist:true,input:[]},duel=arenaPair(H,s,opt)
 assert(duel.observerParity&&duel.entry==='real-store-createMasterDuel')
 const setup=classic.makeInkSetup(s,{form:'sword',stance:'A',auto:true},59)
 assert.equal(setup.living,undefined)
 const older=classic.runInkDuel(setup,[]),rites={}
 for(const kind of ['breakthrough','refinery','ascension']){
   const course=E.performRite(E.prepareWorld(s,kind,kind==='breakthrough'?1:6),L,wood,'relic_wooden_sword','scope:'+kind,{kind,guard:'manual',withReload:true})
   rites[kind]={actual:course.rows.length,attempt:course.startPath,charged:course.paid,receipt:sha(course.rows),first:course.rows[0],last:course.rows.at(-1)}
 }
 rows.push({key,arena:duel.summary,settlement:duel.settlement,arenaEntry:duel.entry,arenaReadOnlyObserverParity:duel.observerParity,
   classic:{setup:sha(setup),result:sha(older),ticks:older.ticks},rites})
}
for(const r of rows)for(const k of ['arena','classic','rites'])assert.deepEqual(r[k],rows[0][k],k+': a tower-only study leaked')
await writeFile(join(out,'supported-domains.json'),JSON.stringify(rows)+'\n')
console.log(JSON.stringify({inputs:rows.length,master:rows[0].arena.traceSha256,classic:rows[0].classic.result,rites:rows[0].rites}))
