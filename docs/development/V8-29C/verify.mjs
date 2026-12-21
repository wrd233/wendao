import assert from 'node:assert/strict'
import fs from 'node:fs'
import {tmpdir} from 'node:os'
import {resolve,join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {execFileSync} from 'node:child_process'
import {build} from 'esbuild'
import {auditWalk,devices,hash,shotNames,previous} from '../V8-28C/audit.mjs'
import {verifyFinal} from '../V8-28C/checks.mjs'
import {checkExtras} from './extras.mjs'
import {regress} from '../V8-28C/runs.mjs'
const [mode='quick',dist='dist',base=process.env.BASE_DIST]=process.argv.slice(2)
const D='docs/development/V8-29C',C='docs/development/V8-28C',E=D+'/evidence'
const read=p=>fs.readFileSync(p),json=p=>JSON.parse(read(p))
const run=(file,...args)=>execFileSync(process.execPath,[file,...args],{stdio:'inherit'})
function audit(data,device){
 const at=k=>data.log.find(s=>s.name===k)
 for(const k of ['node','tower','five','compare','decision']){
  assert(at(k)?.metrics.spot?.name,'empty guide')
  assert(at(k).metrics.spot.hit&&at(k).metrics.spot.overlap===0,'occluded')
 }
 assert(at('five').text.includes('流莹丝剑')&&at('five').sources.length>=5,'fifth')
 assert(at('result').report.outcome==='win','rematch')
 assert(at('manualOutcome').report.outcome==='loss','loss missing')
 const r=auditWalk(data,device,17)
 assert.deepEqual(r.issues,[])
 return r
}
function walk(dir,device){
 for(const n of shotNames){
  const p=dir+'/'+device+'-'+n+'.jpg'
  assert(fs.existsSync(p),'missing photo '+p)
  const bytes=read(p)
  assert(bytes.length>4096&&bytes.readUInt16BE()===65496&&bytes.readUInt16BE(bytes.length-2)===65497)
 }
 const file=dir+'/'+device+'.json'
 return audit(JSON.parse(fs.existsSync(file)?read(file):gunzipSync(read(file+'.gz'))),device)
}
function checkCancellation(row){
 assert(Array.isArray(row.before)&&row.before.length===7)
 assert.deepEqual(row.before,row.cancelled,'cancel charged')
}
function report(){
 checkExtras(E)
 const walks=['base','one-replay','two','release','final'].flatMap(round=>devices.map(device=>({round,...walk(E+'/'+round,device),seed:null})))
 const seeds=verifyFinal(E+'/seeds')
 const times=walks.map(x=>x.ms).sort((a,b)=>a-b)
 const receipts=json(E+'/receipts.json')
 const custody=json(E+'/custody.json')
 assert.equal(custody.length,9)
 assert.equal(custody[1].floor,5)
 assert.equal(custody[1].held,511)
 assert.equal(custody[5].prior,'r1')
 assert.equal(custody[8].essence,custody[7].essence)
 const cold=json(E+'/cold.json')
 assert(cold.candidate.bytes<=cold.baseline.bytes&&cold.candidate.maxJS.bytes<=500000)
 for(const suite of ['native','course']){
  const samples=String(read(E+'/suites/'+suite+'.jsonl')).trim().split('\n').map(s=>JSON.parse(s))
  assert.equal(samples.length,2)
  for(const s of samples){assert.deepEqual(s.hidden,[true,s.start]);assert(s.resumed>s.start)}
 }
 const power=json(E+'/suites/modes.json')
 const events=power.flatMap(r=>r.steps.filter(s=>s.ticks>0).map(s=>[s.ticks,s.result,s.hp,s.foe,s.floor]))
 assert.equal(events.length,6)
 for(const r of events)assert.deepEqual(r,events[0])
 for(const width of [320,390,1280]){
  const d=json(E+'/drill/'+width+'.json')
  assert.deepEqual(d.errors,[])
  assert(d.events.length>10&&d.shots.length===7)
  for(const s of d.shots)assert(fs.existsSync(E+'/drill/'+width+'-'+s.name+'.jpg'))
 }
 const gaps=json(E+'/stress/gaps.json').sort((a,b)=>a-b)
 assert(gaps.length>5)
 assert.deepEqual(json(E+'/stress/390.json').errors,[])
 assert.equal(json(D+'/art/atlas.json').length,32)
 assert(fs.statSync(D+'/art/atlas.png').size>10000)
 assert.equal(json(E+'/samples.json').cases.length,20)
 assert.equal(new Set(receipts.map(r=>r.label)).size,33)
 for(const suite of ['after','late','workshop','lesson']){
   const cases=json(E+'/'+suite+'/report.json')
   assert(cases.length===({after:7,late:7,workshop:10,lesson:6})[suite]&&cases.every(c=>c.ok&&!c.errors.length))
 }
 const writer=json(E+'/writer/report.json')
 assert.equal(writer.length,4)
 for(const row of writer){
   assert(row.ok&&!row.errors.length)
   assert.deepEqual(row.after,row.reloaded)
   if(row.test==='burst'){
     assert.equal(row.releases.length,3)
     assert.equal(row.before[0]-row.after[0],12)
     assert.deepEqual(row.after[3],['r1',1])
   }else{
     assert(row.failures>0)
     assert.deepEqual(row.before,row.after)
     assert.doesNotMatch(row.status,/已办妥/)
   }
 }
 for(const row of json(E+'/workshop/report.json')){
   checkCancellation(row)
   if(row.task==='hunt')assert.deepEqual(row.before,row.after)
   else if(row.task==='equip'){
     assert.deepEqual(row.trialBefore,row.trialAfter)
     assert.equal(row.paid[6],'r1')
     assert.equal(row.before[6],'old:relic_wooden_sword')
     assert.deepEqual(row.after,row.before)
   }
   else {assert.deepEqual(row.paid,row.after);assert.notDeepEqual(row.paid,row.before)}
 }
 return {stress:[gaps.length,gaps[Math.ceil(gaps.length*.5)-1],gaps[Math.ceil(gaps.length*.95)-1],gaps.at(-1)],walks,p50:times[4],p95:times.at(-1),unique:new Set(walks.map(w=>w.events)).size,seeds,
   receipts:receipts.length,changed:receipts.filter(r=>r.changed).length,refused:receipts.filter(r=>r.refused).length}
}
function manifest(){
 const files=fs.readdirSync(E,{recursive:true}).filter(k=>fs.statSync(join(E,k)).isFile()).map(k=>'evidence/'+k)
 return Object.fromEntries([...files,'art/atlas.json','art/atlas.png'].sort().map(k=>[k,hash(read(join(D,k)))]))
}
async function negative(){
 const data=JSON.parse(gunzipSync(read(E+'/two/phone.json.gz')))
 const at=(d,n)=>d.log.find(s=>s.name===n)
 const corrupt=(fn,rx)=>{const d=structuredClone(data);fn(d);assert.throws(()=>audit(d,'phone'),rx)}
 corrupt(d=>at(d,'node').metrics.spot=null,/empty guide/)
 corrupt(d=>at(d,'compare').metrics.spot.overlap=5,/occluded/)
 function patch(d,key,fn){
   const save=at(d,key).save,s=JSON.parse(save.wendao_changsheng_save_v1)
   fn(s);save.wendao_changsheng_save_v1=JSON.stringify(s)
 }
 corrupt(d=>patch(d,'reloaded',s=>s.towerInk.gearPractice=false),/lost practice/)
 corrupt(d=>patch(d,'result',s=>{
   const b=s.relicLifetime
   b.items.push({...b.items.find(x=>x.id==='r1'),id:'r999'})
   b.slots.weapon='r999'
 }),/wrong original/)
 const cancelled=json(E+'/workshop/report.json').find(r=>r.task==='borrow'&&r.phone)
 checkCancellation(cancelled)
 cancelled.cancelled[0]-=48
 assert.throws(()=>checkCancellation(cancelled),/cancel charged/)
 const mod=await build({stdin:{contents:`export {actionTitle} from './bridgeTerms28';export {open28} from './bridge28'`,resolveDir:resolve('src/components')},write:false,format:'esm',platform:'node',bundle:true,define:{'import.meta.glob':'absent','import.meta.env.DEV':'false','import.meta.env.PROD':'true'},banner:{js:'const absent=()=>({})'}})
 const api=await import('data:text/javascript;base64,'+Buffer.from(mod.outputFiles[0].contents).toString('base64'))
 for(const lane of ['A','B'])assert.equal(await api.open28(lane),null)
 const row={kind:'item',facts:{kind:'care',design:'care'}},a={kind:'keep',operation:'confirm'}
 assert.equal(api.actionTitle(row,a),'温养')
 assert.equal(api.actionTitle(row,{...a,operation:'release'}),undefined)
 assert.equal(api.actionTitle({...row,facts:{kind:'seek',design:'care'}},a),undefined)
}
if(mode==='--check'){
 previous(E+'/seeds')
 assert.deepEqual(manifest(),json(D+'/hashes.json'))
 assert.deepEqual(report(),json(D+'/metrics.json'))
}else if(mode==='--index'){
 fs.writeFileSync(D+'/metrics.json',JSON.stringify(report(),null,2)+'\n')
 fs.writeFileSync(D+'/hashes.json',JSON.stringify(manifest(),null,2)+'\n')
}else if(mode==='--negative')await negative()
else{
 assert(['quick','--full'].includes(mode))
 const out=fs.mkdtempSync(join(tmpdir(),'wendao29-'))
 console.log('Evidence',out)
 run(C+'/verify.mjs','--combined',resolve(dist))
 run(C+'/cases.mjs',out+'/cases')
 run(D+'/custody.mjs',out+'/custody.json')
 assert.deepEqual(json(out+'/custody.json'),json(E+'/custody.json'))
 run(D+'/receipts.mjs',out+'/cases',out+'/receipts.json')
 assert.deepEqual(json(out+'/receipts.json'),json(E+'/receipts.json'))
 if(mode==='--full'){
   assert(base,'supply BASE_DIST')
   run('docs/development/V8-22B/qa/audit-cold.mjs',base,dist)
   const samples=out+'/samples'
   run('docs/development/V8-28A/bridge.mjs','--emit',samples)
   run('docs/development/V8-28A/bridge.mjs','--check',samples)
   run('docs/development/V8-28B/bridge.mjs','--consume',samples,'--require-coverage')
   run(D+'/art.mjs',out+'/art')
   run(D+'/startup.mjs',base,dist,out+'/startup.json')
   for(const width of ['320','390'])run(D+'/insets.mjs',dist,out+'/insets/'+width,width)
   for(const [name,build] of [['base',base],['one',dist],['two',dist]]){
    run(D+'/walk.mjs',build,out+'/'+name)
    for(const d of devices)walk(out+'/'+name,d)
   }
   run(D+'/drill.mjs',dist,out+'/drill')
   run(D+'/drill.mjs',dist,out+'/stress','stress')
   run(D+'/writer.mjs',dist,out+'/writer')
   run(D+'/workshop.mjs',dist,out+'/cases',out+'/workshop')
   run(C+'/practice.mjs',dist,resolve(C+'/fixtures'),out+'/lesson','contract','forge','arena')
   run(D+'/explore.mjs',dist,out+'/extra','market','talents','sect','cave','long')
   run('docs/development/V8-25C/lifecycle.mjs',dist,resolve(C+'/fixtures'),out+'/life')
   run(D+'/explore.mjs',dist,out+'/after','breath','brief','arena','old','contract','keyboard','rotation')
   run(C+'/special.mjs',dist,out+'/late',out+'/cases','thunder0','thunder4','thunder9','full','return','arms','detour')
   regress(resolve(dist),out+'/forge',['forge'])
   fs.copyFileSync(out+'/cases/cases.json',out+'/cases.json')
   checkExtras(out)
   regress(resolve(dist),out,['play','power','background'])
   previous(out+'/round2')
   verifyFinal(out+'/round2')
   await negative()
 }
}
console.log('PASS',mode)
