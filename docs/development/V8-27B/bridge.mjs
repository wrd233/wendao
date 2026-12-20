// V8-27B bridge. Never infers eligibility to mint another reward. The A-side
// exporter supplies it; the four recovered specimens in --self are B-contract fixtures only.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync,realpathSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve,relative,join,isAbsolute} from 'node:path'
import {E,get,tx,mount,clock,wood,plan,specimen26} from '../V8-26B/research/fixture.mjs'
import {engine} from '../V8-22B/combat/api.mjs'
const X=await engine("export * from './src/engine/treasures27/choice'; export * from './src/engine/battleRewards/origin23'")
const [mode,dir0]=process.argv.slice(2),dir=resolve(dir0??'.')
assert(dir0&&isAbsolute(dir0)&&relative(process.cwd(),dir).startsWith('..'),'outside absolute input required')
const write=(p,x)=>writeFileSync(p,JSON.stringify(x,null,2)+'\n'),sha=x=>createHash('sha256').update(x).digest('hex')
const six=['relic_silk_sword','relic_iron_cleaver','relic_venom_gourd','relic_earth_seal','relic_jiuxiao_armor','relic_water_mirror'],levels=[4,5,23,26,29,31]
const corrupt=(why)=>{throw Error(why)}
const optional=['id','species','objectId','source','floor','save','sha256']
function fight(floor){
 const g=get(),s=g.beginInk(plan,floor,'chosen');assert(s&&get().launchInk(s),'native-floor-not-accessible:'+floor)
 let seen
 const r=E.runInkDuel(s,[],a=>{seen=a.log.filter(e=>e.actual>0).map(e=>[e.tick,e.target,e.kind,e.actual])})
 assert(get().settleInk(s,r),'unsettled');return {floor,ticks:r.ticks,won:r.won,reason:r.reason,hp:r.hp,enemyHp:r.enemyHp,lastHit:r.lastHit,tape:r.tape,positive:seen,bouts:[g.towerInk.bouts,get().towerInk.bouts]}
}
function inspect(row){
 if(!row||typeof row.id!=='string'||!row.id||!optional.every(k=>Object.hasOwn(row,k)))corrupt('incomplete-case')
 if(['summary','passed','claimedOutcome','result','accepted','wins'].some(k=>Object.hasOwn(row,k)))corrupt('untrusted-case-summary')
 if(!Number.isSafeInteger(row.floor)||row.floor<0||typeof row.save!=='string'||!row.save||isAbsolute(row.save)||row.save.split(/[\\/]/).includes('..'))corrupt('unsafe-case-file')
 const name=realpathSync(join(dir,row.save)),rel=relative(realpathSync(dir),name)
 if(!rel||isAbsolute(rel)||rel.startsWith('..'))corrupt('save-outside-manifest')
 const raw=readFileSync(name);if(raw.length>4194304||sha(raw)!==row.sha256)corrupt('save-byte-digest')
 const s=E.parseSave(raw.toString(),clock);if(!s||JSON.parse(raw).schemaVersion!==21)corrupt('invalid-v21')
 const b=E.readLifetime(s),o=b.items.find(x=>x.id===row.objectId);if(!o)corrupt('unknown-exact-original')
 if(o.species!==row.species)corrupt('same-name-or-wrong-original-species')
 if(o.source!==row.source)corrupt('origin-source-mismatch')
 const m=/^tower:([1-9]\d*):(\d+):(\d+):tower:\1:([^:]+):(\d+)$/.exec(o.source)
 if(o.source==='unknown'){if(row.floor!==0||o.journal?.some(([t])=>t==='acquire'))corrupt('legacy-must-stay-unknown');return {o,raw,s,kind:'legacy'}}
 if(!m||+m[1]!==row.floor)corrupt('source-floor-disagrees')
 if(!o.journal?.some(([t,l,a,h])=>t==='acquire'&&h===o.source&&l===+m[3]+1&&a===+m[2]))corrupt('unwitnessed-acquisition')
 if(!['frontier','king','entrusted','missed-fourth','legacy-echo','legacy-due','recover27-'+row.species].includes(m[4]))corrupt('inadmissible-event-identity')
 const record=E.parseSave(E.serializeSave(s,clock),clock+10021)
 if(!record||JSON.stringify(E.readLifetime(record).items.find(x=>x.id===o.id))!==JSON.stringify(o))corrupt('v21-roundtrip-original')
 return {o,raw,s,kind:m[4].startsWith('recover27-')||m[4]==='missed-fourth'?'recovery':'frontier'}
}
function test(row){
 const {o,raw,s,kind}=inspect(row)
 const arms=[]
 if(kind!=='legacy')for(const arm of ['keep','equip','borrow']){
  const d=mount(raw.toString()),pick={sourceId:o.id,keeperId:wood},prior=[get().spiritStones,get().relicEssence]
  const before=d.raw(),q=X.readTreasureChoices27(get(),pick)[arm];assert.equal(d.raw(),before,'preview-mutated-primary-save')
  if(!q.ok){arms.push({arm,withheld:q.reason});continue}
  const debit=q.action?tx(q.action):null
  assert.deepEqual([prior[0]-get().spiritStones,prior[1]-get().relicEssence],[q.price.stones,q.price.essence])
  const restored=E.parseSave(d.raw(),clock);assert(restored)
  const donor=E.readLifetime(restored).items.find(a=>a.id===o.id);assert.equal(donor?.source,o.source)
  const actual=fight(Math.max(1,Math.min(row.floor,get().bestTowerWave||1)))
  assert.equal(actual.bouts[1],actual.bouts[0]+1)
  arms.push({arm,price:q.price,sourceWorn:q.sourceWorn,lessonOrigin:q.lessonOrigin,storeDebit:debit??null,actual})
 }
 return {id:row.id,species:o.species,exact:o.id,origin:o.source,aspect:o.aspect27??0,kind,arms}
}
function self(){
 assert(!existsSync(join(dir,'manifest.json')),'refuse overwrite');mkdirSync(dir,{recursive:true})
 const cases=[],turns=[],push=(id,floor,species,raw)=>{
   const s=E.parseSave(raw,clock);assert(s);const o=E.readLifetime(s).items.find(x=>x.species===species&&x.phase==='body');assert(o)
   const save=id+'.json';writeFileSync(join(dir,save),raw);cases.push({id,species,floor,objectId:o.id,source:o.source,save,sha256:sha(raw)})
 }
 const f=specimen26();const twinDisk=mount(f.all)
 // Two genuine silk originals make a meaningful same-species identity negative.
 const sibling=tx({type:'growth',action:{kind:'smith',species:six[0],method:'plain',keep:'all'}})
 assert(sibling?.objectId&&sibling.objectId!==f.six[0].id)
 for(let i=0;i<6;i++)push('frontier-'+i,levels[i],six[i],i===0?twinDisk.raw():f.all)
 write(join(dir,'whole-frontier-trace.json'),f.turns)
 const fresh=E.createInitialState(clock,E.seededRandom(8))
 // Reveal a legal known floor and capital in this controlled fixture; not a new A rule.
 const staged={...fresh,realmIndex:4,bestTowerWave:31,towerPeakWave:31,spiritStones:4000,relicEssence:128,unlockedSystems:[...new Set([...fresh.unlockedSystems,'combat'])]}
 for(let i=0;i<4;i++){
   const d=mount(E.serializeSave(staged,clock)),opening=fight(1);assert(opening.won)
   tx({type:'life',action:{kind:'bind',id:wood}})
   const species=six[i+2],floor=levels[i+2],result=fight(floor);assert(result.won)
   assert(get().ownedRelics.includes(species),'missing real A recovery')
   const origin=X.awardOrigin23(get(),'tower',String(floor),'recover27-'+species)
   assert(E.readLifetime(get()).items.some(o=>o.species===species&&o.source.includes(origin.eventKey)),'missing recovery receipt')
   const pre=E.readLifetime(get());assert.equal(pre.items.filter(o=>o.species===species).length,1)
   assert.deepEqual(X.collectWithOrigin(get(),[species],origin).relicLifetime??pre,pre,'repeated B admission changed identity')
   get().saveNow();push('b-contract-'+i,floor,species,d.raw());turns.push({species,opening,result,origin})
 }
 const legacy={...fresh,ownedRelics:[...new Set([...fresh.ownedRelics,six[0]])]};push('legacy',0,six[0],E.serializeSave(legacy,clock))
 write(join(dir,'B-only-recovery-trace.json'),turns);write(join(dir,'manifest.json'),{cases});return cases
}
if(mode==='--self'){const c=self();console.log(JSON.stringify({self:c.length,kinds:'six real frontier; four integrated recoveries after a real rematch; one legacy unknown'}));process.exit(0)}
if(!['--negative','--consume'].includes(mode))throw Error('--self | --consume | --negative ABS_DIR')
const manifest=JSON.parse(readFileSync(join(dir,'manifest.json'))),rows=manifest.cases
assert(Array.isArray(rows)&&rows.length&&rows.length<=1000&&new Set(rows.map(x=>x.id)).size===rows.length,'manifest-cases')
if(Object.keys(manifest).some(k=>['wins','summary','accepted','passed'].includes(k)))corrupt('untrusted-manifest-summary')
if(mode==='--negative'){
 const r=rows.find(x=>x.source?.startsWith('tower:'));assert(r)
 const neg=[['origin-source-mismatch',{...r,source:'unknown'}],['unknown-exact-original',{...r,objectId:'unknown-same-name'}],['source-floor-disagrees',{...r,floor:r.floor+1}],['save-byte-digest',{...r,sha256:'0'.repeat(64)}],['untrusted-case-summary',{...r,summary:{accepted:true}}],['unsafe-case-file',{...r,save:'../'+r.save}]]
 const pair=rows.map(row=>[row,inspect(row)]).find(([row,v])=>v.s.relicLifetime?.items.some(x=>x.id!==row.objectId&&x.species===row.species&&x.phase==='body'))
 if(pair){const [row,v]=pair,tw=v.s.relicLifetime.items.find(x=>x.id!==row.objectId&&x.species===row.species&&x.phase==='body')
  assert.throws(()=>inspect({...row,objectId:tw.id}),e=>e.message==='origin-source-mismatch');console.log(JSON.stringify({rejected:'same-species-physical-identity-substitution',claimed:tw.id,original:row.objectId,species:row.species}))
 }
 for(const [expected,mut] of neg){assert.throws(()=>inspect(mut),e=>e.message===expected,expected);console.log(JSON.stringify({rejected:expected}))}
}else{
 let failures=0,accepted=[]
 for(const row of rows){try{const r=test(row);accepted.push(r);console.log(JSON.stringify(r))}catch(e){console.log(JSON.stringify({id:row.id,rejected:e.message}));failures++}}
 if(process.argv.includes('--require-coverage')){assert.equal(new Set(accepted.filter(x=>x.kind==='frontier').map(x=>x.species)).size,6);assert(accepted.filter(x=>x.kind==='recovery').length>=4);assert(accepted.some(x=>x.kind==='legacy'))}
 if(failures)process.exitCode=1
}
