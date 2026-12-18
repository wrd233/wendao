// Synthetic late eligibility; all wear, contract, choice and craft operations go through the real Store.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {common,reset,wear,witness,strip,objectOf,life,tx,snapshot,E,sha,plan} from '../combat/fixtures.mjs'
const supplied=process.argv[3] && JSON.parse(readFileSync(process.argv[3], 'utf8'))
function makeBench() {
 if(supplied) {
   assert.equal(supplied.row.mask,511);const state=supplied.before
   const hero=state.relicLifetime.items.find(o=>o.id===state.relicLifetime.contract)
   assert.equal(hero.scars.filter(x=>x.choice==='taken').length,9)
   const {floor,form,stance,auto}=supplied.setup
   const setup=E.makeHordeSetup(state,{form,stance,auto},floor)
   assert.equal(sha(setup),sha(supplied.setup),'rebuild the sealed setup from eligibility, equipped item and rules')
   return {id:hero.id,floor,setup}
 }
const base=common()
// Replay a real unclaimed first frontier with silk. A high-level manufactured entry alone cannot grant the method.
reset({...base,bestTowerWave:0,mainTechniqueId:'tech_qingyun_sword',equippedTechniques:['tech_qingyun_sword'],
 towerInk:{...base.towerInk,conquered:[],seen:[],proofs:{},requested:null,trusted:null}})
strip();witness('silk_sword');strip();assert(E.readLifetime(snapshot()).methods.includes('silk-tether'))
reset({...snapshot(),bestTowerWave:base.bestTowerWave,towerPeakWave:base.towerPeakWave})
const id=wear('wooden_sword'), relic=objectOf('wooden_sword')
if(E.listOriginals23().contract!==id)life('bind',id)
for(const x of relic.scars)life('take',id,{rite:x.id})
tx({type:'forge',id,shape:{payload:'thunder',trigger:'outward',aim:'crowd',hold:0,branches:2,tether:true}})
const state=snapshot(),floor=61, setup=E.makeHordeSetup(state,plan('sword','B'),floor)
return {id,floor,setup}
 }
const {id,floor,setup}=makeBench()
assert(setup.living?.length)
const pct=(a,p)=>a[Math.min(a.length-1,Math.floor(a.length*p))]
const modes=['rich','eco','still'], measured=Object.fromEntries(modes.map(k=>[k,{blocks:[],obs:[]}]))
// Warm identical inputs; rotate report order to avoid attributing JIT / scheduling bias to the first mode.
// Clock only 8 fixed 120 Hz steps at a time, i.e. amortized ms/step without observer allocation inside the timer.
for(let pass=-1;pass<6;pass++)for(let i=0;i<modes.length;i++){
 const mode=modes[(i+Math.max(0,pass))%3];E.setPowerMode(mode)
 const a=E.createArena(structuredClone(setup));let peak=0,maxEffects=0,maxBodies=0
 while(a.status==='running'){
  const tick=a.tick,t0=performance.now();E.stepArena(a,8);const elapsed=performance.now()-t0
  if(pass>=0)measured[mode].blocks.push(elapsed/(a.tick-tick))
  peak=Math.max(peak,a.livePeak??0);maxEffects=Math.max(maxEffects,a.effects.length)
  maxBodies=Math.max(maxBodies,a.enemies.filter(x=>x.hp>0&&x.spawnTick<=a.tick).length)
 }
 const trace=E.relicTrail(a), view=E.traceView(trace,mode), result=E.inkResult(a)
 if(supplied) {assert.equal(sha(result),sha(supplied.result));assert.equal(sha(trace),sha(supplied.relicEvents));assert.equal(sha(a.log),sha(supplied.nativeHits))}
 const one={logicalTicks:a.tick,events:a.log.length,traceEvents:trace.length,peakFlights:peak,sampledBodies:maxBodies,sampledEffects:maxEffects,
  maxEventsPerPaint:Math.max(0,...view.frames.map(x=>x.events.length)),viewCap:view.cap,drawBuckets:view.frames.length,
  flightsCap:9,config:E.powerProfile(),logic:sha([a.log,trace,result])}
 assert(peak>0&&peak<=9);assert(view.frames.every(x=>x.events.length<=view.cap));assert(maxBodies>=2)
 if(pass>=0)measured[mode].obs.push(one)
}
const report={source:'official makeHordeSetup + createArena/stepArena; same nine receipts on one sword, constructed eligible floor and common budget; no paint time or device-power claim',originalId:id,floor,
 setupSHA:sha(setup),node:process.version,repeats:6,stepsPerClockSample:8,modes:[]}
for(const mode of modes){const {obs,blocks}=measured[mode];assert(obs.every(x=>sha(x)===sha(obs[0])))
 blocks.sort((a,b)=>a-b);report.modes.push({mode,...obs[0],timedBlocks:blocks.length,
  msPerLogicTick:{p50:pct(blocks,.50),p95:pct(blocks,.95),p99:pct(blocks,.99),max:blocks.at(-1)}})}
assert.equal(new Set(report.modes.map(x=>x.logic)).size,1)
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(report,null,2)+'\n',{flag:'wx'})
console.log(JSON.stringify(report,null,2))
