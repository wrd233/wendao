// Machine contract for A → B. Complete native V21s, recomputed from the campaign,
// not a claim that current independent branches have been integrated.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync,mkdtempSync,rmSync,existsSync,readdirSync,realpathSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {isAbsolute,resolve,dirname,basename,join} from 'node:path'
import {tmpdir} from 'node:os'
import {produce} from './bridge/campaign.mjs'
import {E,hash,pretty} from './bridge/model.mjs'
import {inside,safeFile,validate} from './bridge/contract.mjs'
const root=fileURLToPath(new URL('../../../',import.meta.url))
const [mode,arg,...extra]=process.argv.slice(2)
assert(['--emit','--check','--negative'].includes(mode)&&isAbsolute(arg??'')&&!extra.length,'usage: bridge.mjs --emit|--check|--negative ABS_DIR')
const dir=resolve(arg),log=x=>console.log(JSON.stringify(x))
if(mode==='--emit'){
 const base=existsSync(dir)?realpathSync(dir):resolve(realpathSync(dirname(dir)),basename(dir))
 assert(!inside(realpathSync(root),base),'choose a private output directory outside of the source checkout')
 if(existsSync(dir))assert.equal(readdirSync(dir).length,0,'destination must not already contain files')
}
const expected=await produce(root)
if(mode==='--emit'){
 mkdirSync(dir,{recursive:true})
 for(const [file,bytes] of expected.files){const place=join(dir,file);mkdirSync(dirname(place),{recursive:true});writeFileSync(place,bytes,{flag:'wx'})}
}
const verified=validate(dir,expected)
if(mode==='--negative'){
 const mutate=[
  ['missing-recovery','missing-coverage:recovery',d=>d.cases.splice(d.cases.findIndex(r=>r.id==='recovery-23'),1)],
  ['duplicate-row','duplicate-case-id',d=>d.cases.push(d.cases[0])],
  ['extra-case-field','case-fields',d=>d.cases[0].won=true],
  ['summary-as-manifest','manifest-shape',d=>d.totals=1],
  ['changed-bytes','save-byte-digest',(d,at)=>writeFileSync(join(at,d.cases[0].save),' ',{flag:'a'})],
  ['source-on-label-only','source-owner-mismatch',d=>d.cases[0].source='tower:4:0:0:tower:4:other:0'],
  ['exchanged-physical-namesake','source-owner-mismatch',(d,at)=>{
   const twin=JSON.parse(readFileSync(join(at,'controls/paid-namesake.json')))
   Object.assign(d.cases.find(r=>r.id==='legacy-held'),{save:twin.file,objectId:twin.forgedUid,sha256:twin.sha256})
  }],
  ['missing-body','not-held-exact-original',d=>d.cases[0].objectId='not-issued'],
  ['floor-swapped','source-floor-disagrees',d=>d.cases[0].floor=23],
  ['fake-legacy','legacy-unknown-has-identity-book',(d,at)=>{
   const row=d.cases.find(r=>r.kind==='legacy-unknown'),path=join(at,row.save)
   const s=JSON.parse(readFileSync(path));s.relicLifetime=E.readLifetime(E.parseSave(JSON.stringify(s),s.lastSavedAt))
   const bytes=JSON.stringify(s);writeFileSync(path,bytes);row.sha256=hash(bytes)
  }],
  ['forged-source-and-bytes','missing-acquisition-witness',(d,at)=>{
   const row=d.cases.find(c=>c.id==='frontier-4'),p=join(at,row.save),s=JSON.parse(readFileSync(p))
   row.source=row.source.replace(/:0$/,':9');s.relicLifetime.items.find(o=>o.id===row.objectId).source=row.source
   const bytes=JSON.stringify(s);writeFileSync(p,bytes);row.sha256=hash(bytes)
  }],
  ['cross-life-claim','award-from-another-life',(d,at)=>{
   const r=d.cases[0],p=join(at,r.save),s=JSON.parse(readFileSync(p));s.reincarnationCount+=1
   const bytes=JSON.stringify(s);writeFileSync(p,bytes);r.sha256=hash(bytes)
  }],
  ['missing-source-evidence','missing-artifact:journeys/transactions.json',(_d,at)=>rmSync(join(at,'journeys/transactions.json'))],
  ['claimed-combined','artifact-mismatch:audit.json',(_d,at)=>{
   const p=join(at,'audit.json'),s=JSON.parse(readFileSync(p));s.combinedCurrentB=true;writeFileSync(p,pretty(s))
  }],
  ['path-outside','unsafe-save-path',d=>d.cases[0].save='../unexpected.v21.json']
 ]
 const tmp=mkdtempSync(join(tmpdir(),'wendao-28a-negative-'))
 try{
  const rows=[]
  for(const [id,code,fn] of mutate){
   const at=join(tmp,id);for(const file of expected.files.keys()){const place=join(at,file);mkdirSync(dirname(place),{recursive:true});writeFileSync(place,safeFile(dir,file),{flag:'wx'})}
   const f=join(at,'manifest.json'),doc=JSON.parse(readFileSync(f))
   fn(doc,at);writeFileSync(f,pretty(doc))
   assert.throws(()=>validate(at,expected),e=>e.message===code,id+' expected '+code)
   rows.push({case:id,refusal:code})
  }
  log({negative:rows.length,rows,verifiedCleanOriginal:validate(dir,expected).length})
 } finally {rmSync(tmp,{recursive:true,force:true})}
}else log({mode,cases:verified.length,kinds:expected.audit.totals,artifacts:expected.files.size,
  witnessDigest:hash(pretty(expected.manifest)),joint28BVerified:false})
