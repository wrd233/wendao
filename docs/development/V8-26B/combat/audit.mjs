// From checkout root: node docs/development/V8-26B/combat/audit.mjs /absolute/external/combat
import assert from 'node:assert/strict'
import {createWriteStream} from 'node:fs'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,resolve,relative,isAbsolute} from 'node:path'
import {createGzip} from 'node:zlib'
import {once} from 'node:events'
import {finished} from 'node:stream/promises'
import {commonStudy26,fitted,sources,E,get,reset,now,field,wood,sha,wallet,oOf} from './fixtures.mjs'
import {score26} from './score.mjs'
const out=process.argv[2];assert(isAbsolute(out)&&relative(process.cwd(),out).startsWith('..'),'external directory required')
await mkdir(out,{recursive:true})
const path=(f)=>join(out,f),put=(n,obj)=>writeFile(path(n+'.json'),JSON.stringify(obj)+'\n')
const old=[Date.now,Math.random]
const seed=82617;Date.now=()=>now;Math.random=E.seededRandom(seed)
const gzip=createGzip({level:4}),sink=createWriteStream(path('impacts.ndjson.gz'));gzip.pipe(sink)
const saveRaw=async x=>{if(!gzip.write(JSON.stringify(x)+'\n'))await once(gzip,'drain')}
const t=(tick,type,arg={})=>({tick,input:{type,...arg}})
const grids=[['manual',false,[]],['auto',true,[]],
 ['move-stop',false,[t(1,'move',{x:.35,y:.7}),t(58,'move',{x:0,y:0}),t(111,'move',{x:-.8,y:-.3}),t(150,'move',{x:0,y:0}),t(260,'q')]],
 ['read-guard',false,[t(116,'guard'),t(680,'guard'),t(1120,'guard'),t(1499,'guard'),t(2100,'guard')]]]
const rows=[],builds={},rosters=new Map()
async function fight(id,s,floor,auto,tape,key,requested,details={}){
 reset(s);const p={form:'sword',stance:'A',auto},setup=get().beginInk(p,floor)
 assert(setup&&get().launchInk(setup),'actual launch '+id)
 const {a,result,roster,facts,used}=field(setup,tape),trail=E.relicTrail(a),owner=oOf(s)
 const rosterHash=sha(roster)
 assert(!rosters.has(floor)||rosters.get(floor)===rosterHash,'roster changed');rosters.set(floor,rosterHash)
 const before=oOf(get()).used
 assert(get().settleInk(setup,result),'actual Store settlement '+id)
 assert(!get().settleInk(setup,result),'no second settlement')
 const after=oOf(get()).used
 const trace={id,log:a.log,trail,inputs:a.inputs,rescue:a.rescue26??null,result,
    lanes:(setup.living??[]).map(({objectId,species,shape,sources,study26})=>({objectId,species,shape,sources,study26})),
    original:wood,roster,flow:{peak:a.livePeak??0,channels:(a.living??[]).map(({channel})=>({roots:channel.counter,defused:channel.defused,peak:channel.peak,overflow:channel.overflow}))}}
 const row={id,floor,auto,tape,used,requested,key,method:'accepted-native-replay',wallet:wallet(s),count:owner.installed.sources.length,
    incoming:facts.damageTaken,slain:facts.defeated,terminal:result.reason,ticks:result.ticks,hp:result.hp,remaining:result.enemyHp,
    before,after,roster:rosterHash,logic:sha(a.log),trajectory:sha(trail),...score26(trace),...details}
 rows.push(row);await saveRaw(trace);return {trace,row,s}
}
try{
 const f=commonStudy26(),states={}
 for(const key of ['off',...Object.keys(sources)]){
  const s=fitted(f.paid,key)
  states[key]=s;builds[key]=JSON.parse(E.serializeSave(s,now))
 }
 await put('builds-v21',builds)
 await put('design',{seed,now,wood,sourceIds:f.sourceIds,costOfAll:f.cost,commonStock:'late prepared reach + nine prior real rites, actual paid accepts; only roster/progress prepared',
     floorPrimary:[41,59,75],holdout:[72],inputs:grids,commands:f.commands,
     scope:'dual-endpoint/UI and independent paired screening are separate; not seven independent player populations'})
 for(const [key,s] of Object.entries(states)){
  for(const floor of [41,59,75,72])for(const [mode,auto,tape] of grids)await fight([key,floor,mode].join(':'),s,floor,auto,tape,key,mode)
 }
 // One designated guard arm; do not count the diagnosis selecting this contact as blind gameplay.
 const rescueTape=[t(1499,'guard')],p={form:'sword',stance:'A',auto:false}
 const saved=await fight('paired-rescue:mirror/guard',states['mirror-turn'],75,false,rescueTape,'mirror-turn','diagnostic-lock')
 const miss=await fight('paired-rescue:mirror/idle',states['mirror-turn'],75,false,[],'mirror-turn','no-button')
 const plain=await fight('paired-rescue:off/guard',states.off,75,false,rescueTape,'off','removed')
 assert(saved.trace.rescue,'selected contact must be otherwise lethal')
 const death=miss.trace.log.find(h=>h.tick===saved.trace.rescue.tick&&h.kind==='来'&&h.hp===0)
 assert(death,'without that input, same threat actually kills')
 const witness=saved.trace.rescue
 assert(saved.trace.log.some(e=>e.intercept26?.enemy===witness.enemy&&e.tick===witness.tick))
 assert(!plain.trace.rescue&&!miss.trace.rescue)
 await put('rescue',{floor:75,p,tape:rescueTape,arm:saved.row.id,sameFitNoButton:miss.row.id,sameInputNoStudy:plain.row.id,witness,death,
    sourceIds:f.sourceIds,before:builds['mirror-turn'],after:JSON.parse(E.serializeSave((()=>{reset(states['mirror-turn']);const k=get().beginInk(p,75);assert(k&&get().launchInk(k));assert(get().settleInk(k,E.runInkDuel(k,rescueTape)));return get()})(),now))})
 const no=commonStudy26(0),zero=fitted(no.paid,'iron-set')
 const z=await fight('zero/no-other-thunder',zero,59,false,[],'iron-set','zero-sources')
 assert(!z.trace.log.some(e=>e.actual>0&&/雷|霆/.test(e.kind)),'zero fit and no outside thunder')
 for(const mode of ['rich','eco','still']){
   E.setPowerMode(mode);const r=E.replayTower(states['gourd-cache'],{floor:72,plan:{form:'sword',stance:'A',auto:true},tape:[],profile:mode})
   const row=rows.find(x=>x.id==='gourd-cache:72:auto');assert.equal(sha(r.log),row.logic);assert.equal(sha(r.trace),row.trajectory)
   const max=Math.max(0,...r.view.frames.map(v=>v.events.length));assert(max<=r.view.cap)
   await put('profile-'+mode,{mode,logic:row.logic,trajectory:row.trajectory,maxShown:max,budget:r.view.cap,peak:r.metrics.peakFlights,ticks:r.result.ticks,case:row.id})
 }
 await put('rows',rows);console.log(JSON.stringify({fights:rows.length,manifestations:Object.keys(states),peak:Math.max(...rows.map(r=>r.peak)),rescue:witness}))
}finally{gzip.end();await finished(sink);[Date.now,Math.random]=old}
