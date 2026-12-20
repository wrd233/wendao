/**
 * Missing optional legacy terrain gets an engine-generated map, not a free reroll.
 * Compare parsing the exact same bytes under two clocks. All saves below are synthetic.
 */
import assert from 'node:assert/strict'
import {engine} from '../../V8-22B/combat/api.mjs'
const E=await engine("export * from './src/engine/treasures27/aspect';export * from './src/engine/battleRewards/origin23'")
const fresh=E.createInitialState(800,E.seededRandom(8)),raw=JSON.parse(E.serializeSave(fresh,800)),clock=[1000,999999]
function assess(entry){
 const bytes=JSON.stringify(entry)
 return clock.map(t=>{
  const s=E.parseSave(bytes,t);assert(s)
  const a={...s,...E.collectWithOrigin(s,['relic_water_mirror'],E.awardOrigin23(s,'tower','31','frontier'))}
  const mirror=a.relicLifetime.items.find(o=>o.species==='relic_water_mirror')
  return {key:E.worldSeed27(s),terrain:s.caveLeylines,aspect:E.aspect27(mirror),reloaded:E.worldSeed27(E.parseSave(E.serializeSave(a,t),t+1000))}
 })
}
const absent=structuredClone(raw);delete absent.caveLeylines
const noClock=structuredClone(absent);delete noClock.idleClock
const rows={present:assess(raw),missing:assess(absent),missingNoClock:assess(noClock),missingSeedZero:assess({...absent,idleClock:{...raw.idleClock,seed:0,farms:0,furnace:0,sweepRuns:0,drops:0,bountySec:0,dropSec:0}})}
rows.missingSeedEight=assess({...absent,idleClock:{seed:8,farms:0,furnace:0,sweepRuns:0,drops:0,bountySec:0,dropSec:0}})
const first=E.parseSave(JSON.stringify(raw),1000)
const fixed={...first,...E.collectWithOrigin(first,['relic_water_mirror'],E.awardOrigin23(first,'tower','31','frontier'))}
const fixedRaw=JSON.parse(E.serializeSave(fixed,1000));delete fixedRaw.caveLeylines
rows.alreadySealed=assess(fixedRaw)
assert.deepEqual(rows.present[0],rows.present[1]);assert.equal(rows.present[0].key,E.worldSeed27(fresh));assert.equal(rows.alreadySealed[0].key,rows.alreadySealed[1].key)
for(const g of Object.values(rows))for(const r of g)assert.equal(r.key,r.reloaded)
console.log(JSON.stringify({schema:raw.schemaVersion,originalSeed:raw.idleClock?.seed??null,clocks:clock,rows}))
if(process.argv.includes('--baseline')){assert.notEqual(rows.missing[0].key,rows.missing[1].key);assert.notEqual(rows.missingNoClock[0].key,rows.missingNoClock[1].key)}
else { for(const g of Object.values(rows))assert.deepEqual(g[0],g[1],'legacy wall-clock changes the same exact save');assert.equal(rows.missingSeedEight[0].key,rows.present[0].key);assert.notEqual(rows.missingSeedZero[0].key,rows.missingSeedEight[0].key) }
