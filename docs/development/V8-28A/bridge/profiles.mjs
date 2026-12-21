// Full Store / settlement / V21 invariance only. Browser frames and power cost are a separate measurement.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
const modes=['rich','eco','still'],args=process.argv.slice(2),sha=bytes=>createHash('sha256').update(bytes).digest('hex')
if(args.length){
 assert(args[0]==='--one'&&modes.includes(args[1])&&args.length===2)
 const {E}=await import('./model.mjs'), {produce}=await import('./campaign.mjs')
 const prefs=new Map();globalThis.localStorage={getItem:k=>prefs.get(k)??null,setItem:(k,v)=>prefs.set(k,v),removeItem:k=>prefs.delete(k)}
 assert(E.setPowerMode(args[1]));assert.equal(prefs.get('wendao:ink-power'),args[1]);const profile=E.powerProfile()
 const {files,manifest}=await produce(fileURLToPath(new URL('../../../../',import.meta.url)))
 assert.deepEqual(E.powerProfile(),profile);assert.equal(manifest.cases.length,20)
 const digests=Object.fromEntries([...files].sort(([a],[b])=>a.localeCompare(b,'en')).map(([name,bytes])=>[name,sha(bytes)]))
 const report={mode:args[1],profile,files:files.size,digest:sha(JSON.stringify(digests)),manifest:digests['manifest.json'],digests}
 console.log(JSON.stringify(report))
}else{
 const results=modes.map(mode=>JSON.parse(execFileSync(process.execPath,[fileURLToPath(import.meta.url),'--one',mode],{encoding:'utf8',maxBuffer:2e6})))
 for(const item of results){assert.deepEqual(item.digests,results[0].digests);assert.equal(item.files,41)}
 assert.equal(new Set(results.map(x=>JSON.stringify(x.profile))).size,3,'three actual rendering profiles')
 console.log(JSON.stringify({comparableFiles:results[0].files,scope:'entire emitted A bridge; independent processes; no frame-rate measurement',results:results.map(({digests,...row})=>row)},null,2))
}
