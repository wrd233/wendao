// Native B consumer. No migration, ownership mutation, or fabricated award is authorized by the archive.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {existsSync,readFileSync,realpathSync,writeFileSync} from 'node:fs'
import {basename,dirname,isAbsolute,join,relative,resolve,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {engine} from '../V8-22B/combat/api.mjs'

const root=realpathSync(fileURLToPath(new URL('../../../',import.meta.url)))
const [mode,input,...flags]=process.argv.slice(2)
assert.equal(process.versions.node.split('.')[0],'24','Node 24 required')
assert(['--emit','--consume','--check','--negative'].includes(mode)&&isAbsolute(input??''))
assert(flags.every(x=>x==='--require-coverage'))
const path=existsSync(input)?realpathSync(input):join(realpathSync(dirname(input)),basename(input))
assert(relative(root,path).startsWith('..'+sep),'outside absolute archive required')
const fields=['id','kind','species','floor','objectId','source','save','sha256'].sort()
const kinds=['frontier','recovery','repeat','legacy-held','legacy-unknown']
function native(args){
 const q=spawnSync(process.execPath,[join(root,'docs/development/V8-27B/bridge.mjs'),...args],
  {cwd:root,maxBuffer:32*1024*1024,encoding:'utf8'})
 assert.equal(q.status,0,q.stderr||q.stdout?.slice(-2000)||'older live adapter failed')
 return q.stdout.trim().split('\n').filter(l=>l.startsWith('{')).map(l=>JSON.parse(l))
}
if(mode==='--emit'){
 native(['--self',path])
 const file=join(path,'manifest.json'),old=JSON.parse(readFileSync(file,'utf8'))
 old.cases=old.cases.map(row=>({...row,kind:row.source==='unknown'?'legacy-unknown':row.source.includes(':recover27-')?'recovery':'frontier'}))
 writeFileSync(file,JSON.stringify(old,null,2)+'\n')
}
const E=await engine(`
 export {create28} from './src/store/natalCraft/forge28';
 export {useWorldStore as store} from './src/store/worldStore';
 export {saveSession} from './src/store/saveSession';
 export {SAVE_KEY} from './src/engine/saveEngine';
 export {readLifetime} from './src/engine/natalCraft/lifetime/core';
 export {admitted27,mark27} from './src/engine/treasures27/aspect';
`)
const sha=b=>createHash('sha256').update(b).digest('hex')
let epoch=0
function inspect(row){
 assert.deepEqual(Object.keys(row).sort(),fields,'case-fields')
 assert(kinds.includes(row.kind),'case-kind')
 assert(row.id&&typeof row.id==='string'&&typeof row.source==='string'&&typeof row.objectId==='string','case-identities')
 assert(Number.isSafeInteger(row.floor)&&row.floor>=0&&typeof row.save==='string'&&!isAbsolute(row.save)&&
   !row.save.split(/[\\/]/).includes('..'),'unsafe-case-file')
 const file=realpathSync(resolve(path,row.save))
 assert(relative(path,file)&&!relative(path,file).startsWith('..'),'external-case-file')
 const bytes=readFileSync(file);assert(bytes.length<=4_194_304&&sha(bytes)===row.sha256,'raw-digest')
 const raw=JSON.parse(bytes),state=E.parseSave(bytes.toString(),raw.lastSavedAt)
 assert(raw.schemaVersion===21&&state,'invalid-v21')
 const book=E.readLifetime(state),object=book.items.find(x=>x.id===row.objectId)
 assert(object?.species===row.species,'original-mismatch')
 assert.equal(object.source,row.source,'source-mismatch')
 if(row.kind==='legacy-unknown'){
  assert(row.floor===0&&object.source==='unknown'&&!object.journal?.some(x=>x[0]==='acquire'),'invented-legacy')
 }else{
  const m=/^tower:([1-9]\d*):(\d+):(\d+):tower:\1:([^:]+):\d+$/.exec(object.source)
  assert(m&&+m[1]===row.floor,'source-floor')
  assert(object.journal?.some(x=>x[0]==='acquire'&&x[1]===+m[3]+1&&x[2]===+m[2]&&x[3]===object.source),'unwitnessed-source')
  if(row.kind!=='legacy-held'&&E.admitted27(state,row.species,String(row.floor),object.source.slice(object.source.indexOf(':')+1,object.source.lastIndexOf(':'))))
    assert.equal(object.aspect27??0,E.mark27(state,book,row.species),'natural-aspect-does-not-replay')
 }
 const reloaded=E.parseSave(E.serializeSave(state,raw.lastSavedAt),raw.lastSavedAt)
 assert.deepEqual(E.readLifetime(reloaded).items.find(x=>x.id===object.id),object,'roundtrip-uid')
 return {object,state,raw:bytes.toString()}
}
const manifest=JSON.parse(readFileSync(join(path,'manifest.json'),'utf8'))
assert.deepEqual(Object.keys(manifest),['cases'],'manifest-fields')
const cases=manifest.cases
assert(Array.isArray(cases)&&cases.length>0&&cases.length<1001&&new Set(cases.map(x=>x.id)).size===cases.length,'duplicate-case')
if(mode==='--negative'){
 const case0=cases.find(x=>x.kind==='frontier')
 assert(case0,'frontier-needed')
 assert.throws(()=>inspect({...case0,sha256:'0'.repeat(64)}),/raw-digest/)
 assert.throws(()=>inspect({...case0,source:'unknown'}),/source-mismatch/)
 assert.throws(()=>inspect({...case0,objectId:'wrong-original'}),/original-mismatch/)
 assert.throws(()=>inspect({...case0,save:'../'+case0.save}),/unsafe-case-file/)
 assert.throws(()=>inspect({...case0,floor:case0.floor+1}),/source-floor/)
 assert.throws(()=>inspect({...case0,kind:'legacy-unknown'}),/invented-legacy/)
 console.log(JSON.stringify({ok:true,controlledRefusals:6}))
}else{
 for(const row of cases){
  const r=inspect(row),disk=new Map([[E.SAVE_KEY,r.raw]])
  const storage={getItem:key=>disk.get(key)??null,setItem:(key,val)=>disk.set(key,val)}
  globalThis.localStorage=storage;globalThis.window={localStorage:storage}
  const live=E.saveSession.load()
  assert.equal(live.saveStatus,'ready')
  E.store.setState({...live.state,saveStatus:'ready',saveEpoch:++epoch,soundEnabled:false})
  const bridge=E.create28(E.store)
  const before=disk.get(E.SAVE_KEY)
  for(const view of ['item','vault','legacy','thunder']){
    const page=bridge.read({view,objectId:r.object.id})
    assert.equal(typeof page.revision,'string')
    assert(page.rows.some(x=>x.objectId===r.object.id),'missing-adapter-row:'+view)
  }
  assert.equal(disk.get(E.SAVE_KEY),before,'read-mutated-save')
 }
 const rows=native(['--consume',path,...(flags.includes('--require-coverage')?['--require-coverage']:[])])
 assert.equal(rows.length,cases.length,'missing-cases')
 assert(rows.every(x=>x.exact&&!x.rejected))
 console.log(JSON.stringify({ok:true,objects:cases.length,realBouts:rows.flatMap(x=>x.arms).filter(x=>x.actual).length,
  armRefusals:rows.flatMap(x=>x.arms).filter(x=>!x.actual).length,sourceManifest:sha(readFileSync(join(path,'manifest.json')))}))
}
