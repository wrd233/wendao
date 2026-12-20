import {readFileSync,realpathSync,lstatSync,existsSync} from 'node:fs'
import {isAbsolute,resolve,relative,sep} from 'node:path'
import {E,table,hash} from './model.mjs'
const keys=['floor','id','kind','objectId','save','sha256','source','species']
const fail=(message)=>{throw Error(message)}
const demand=(ok,reason)=>{if(!ok)fail(reason)}
const own=(x,k)=>Object.hasOwn(x,k)
export const inside=(a,b)=>{const rel=relative(a,b);return rel===''||(!isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+sep))}
export function safeFile(root,rel){
 demand(typeof rel==='string'&&rel.length&&rel.length<=240&&!isAbsolute(rel)&&!rel.includes('\\')&&rel.split('/').every(s=>s&&s!=='.'&&s!=='..'),'unsafe-save-path')
 const path=resolve(root,rel);demand(existsSync(path),'missing-artifact:'+rel)
 const real=realpathSync(path)
 demand(inside(realpathSync(root),real)&&real!==realpathSync(root)&&lstatSync(path).isFile(),'unsafe-save-path')
 demand(lstatSync(path).size<=4*1024*1024,'oversized-artifact')
 return readFileSync(real)
}
export function inspectRow(dir,r) {
 demand(r&&typeof r==='object'&&!Array.isArray(r)&&Object.keys(r).sort().join(',')===keys.join(','),'case-fields')
 demand(['frontier','recovery','repeat','legacy-held','legacy-unknown'].includes(r.kind)&&typeof r.id==='string'&&r.id.length&&
   [r.species,r.source,r.objectId].every(s=>typeof s==='string'&&s.length>0&&s.length<=180)&&Number.isSafeInteger(r.floor)&&r.floor>=0&&
   typeof r.sha256==='string'&&/^[0-9a-f]{64}$/.test(r.sha256),'case-shape')
 const raw=safeFile(dir,r.save);demand(hash(raw)===r.sha256,'save-byte-digest')
 const z=JSON.parse(raw);demand(z.schemaVersion===21,'not-v21')
 if(r.kind==='legacy-unknown')demand(!own(z,'relicLifetime'),'legacy-unknown-has-identity-book')
 const state=E.parseSave(raw.toString(),z.lastSavedAt);demand(!!state,'invalid-v21')
 const book=E.readLifetime(state),o=book.items.find(x=>x.id===r.objectId)
 demand(o&&o.phase==='body'&&o.owner==='self'&&o.holder==='self'&&state.ownedRelics.includes(o.species)&&
   !state.phantomRelicIds.includes(o.species)&&!state.starterReplicaIds.includes(o.species),'not-held-exact-original')
 demand(o.species===r.species&&o.form===r.species,'wrong-original-species')
 demand(o.source===r.source,'source-owner-mismatch')
 if(r.kind==='legacy-unknown'){
  demand(r.floor===0&&o.source==='unknown'&&!o.journal?.some(x=>x[0]==='acquire'),'invented-legacy-origin')
 }else{
  const m=/^tower:([1-9]\d*):(\d+):(\d+):tower:\1:([^:]+):(\d+)$/.exec(o.source)
  demand(m&&Number(m[1])===r.floor,'source-floor-disagrees')
  const epoch=Number(m[2]),life=Number(m[3])+1
  demand(o.journal?.some(([ev,w,a,source])=>ev==='acquire'&&w===life&&a===epoch&&source===o.source),'missing-acquisition-witness')
  if(r.kind!=='legacy-held')demand(epoch===state.ascensionCount&&life===state.reincarnationCount+1,'award-from-another-life')
  const birth=m[4]; const nominal=table.find(row=>row[1]===r.species)?.[0]
  demand(nominal!==undefined,'species-not-covered')
  const ordinaryFloor=nominal===r.floor
  const fourthAtFifth=r.species==='relic_silk_sword'&&r.floor===5&&birth==='missed-fourth'
  demand(ordinaryFloor||fourthAtFifth,'species-floor-not-authorized')
  const eventOK=r.kind==='frontier'?birth==='frontier'||r.floor===5&&birth==='king':
    r.kind==='recovery'||r.kind==='repeat'?(birth==='recover27-'+r.species&&r.floor>=6)||fourthAtFifth||(r.species==='relic_iron_cleaver'&&r.floor===5&&birth==='king'):
    r.kind==='legacy-held'&&(birth==='frontier'||birth==='king')
  demand(eventOK,'case-event-mismatch')
 }
 const next=E.parseSave(E.serializeSave(state,z.lastSavedAt),z.lastSavedAt)
 const again=next&&E.readLifetime(next).items.find(x=>x.id===o.id)
 demand(again&&again.phase==='body'&&again.holder==='self'&&again.source===o.source&&
  again.species===o.species&&again.innate===o.innate&&(again.aspect27??0)===(o.aspect27??0),'V21-roundtrip-lost-original')
 return {id:r.id,objectId:o.id,kind:r.kind,source:o.source}
}
export function validate(dir,expected){
 const doc=JSON.parse(safeFile(dir,'manifest.json'))
 demand(doc&&Object.keys(doc).join(',')==='cases'&&Array.isArray(doc.cases),'manifest-shape')
 demand(doc.cases.length<=64,'case-count')
 const ids=doc.cases.map(x=>x?.id);demand(ids.every(x=>typeof x==='string')&&new Set(ids).size===ids.length,'duplicate-case-id')
 const out=doc.cases.map(row=>inspectRow(dir,row))
 for(const kind of ['frontier','recovery','repeat']){
  const list=doc.cases.filter(r=>r.kind===kind).map(r=>r.species)
  demand(table.every(([,sp])=>list.includes(sp))&&list.length===table.length,'missing-coverage:'+kind)
 }
 for(const kind of ['legacy-held','legacy-unknown'])demand(doc.cases.filter(r=>r.kind===kind).length===1,'missing-coverage:'+kind)
 const canonical=new Map(expected.manifest.cases.map(r=>[r.id,r]))
 for (const row of doc.cases){
  const r=canonical.get(row.id)
  demand(r&&keys.every(k=>r[k]===row[k]),'canonical-case-mismatch:'+row.id)
 }
 for(const [name,bytes] of expected.files)if(name!=='manifest.json'){
  const actual=safeFile(dir,name)
  demand(actual.equals(Buffer.from(bytes)),'artifact-mismatch:'+name)
 }
 return out
}
