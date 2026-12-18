// Usage: node docs/development/V8-22B/items/audit.mjs [--save /path/to/deidentified-v21.json] [--rows] [--item kind id]
// This CLI never opens browser storage. Accepts one explicit file, not a directory/glob.
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
const root=fileURLToPath(new URL('../../../../',import.meta.url));
const entry="export * from './src/engine/itemProvenance/index.ts'; export {listItemCatalog} from './src/engine/itemCatalog'; export {createInitialState,parseSave} from './src/engine/saveEngine';";
const {outputFiles}=await build({stdin:{contents:entry,resolveDir:root},bundle:true,platform:'node',format:'esm',write:false});
const m=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
const args=process.argv.slice(2), si=args.indexOf('--save'), ri=args.indexOf('--item'), at=1780000000000;
const raw=si<0?null:await readFile(args[si+1],'utf8');
if(raw!==null && JSON.parse(raw)?.schemaVersion!==21)throw Error('Expected an original V21 snapshot; this audit does not migrate older saves');
const s=raw===null?m.createInitialState(at,()=>0.45):m.parseSave(raw,at);
if(!s)throw Error('Not a supported deidentified JSON save');
const getCtx={now:s.lastSavedAt,scope:{session:'cli-file',epoch:0,revision:0}};
const original=JSON.stringify(s);
let result;
if(ri>=0){result=m.readItemUse(s,{kind:args[ri+1],id:args[ri+2]},getCtx);if(!result)throw Error('Unknown kind:id');}
else{
  const audit=m.auditItemRoutes(),snapshot=m.readAllItemUses(s,getCtx);
  const expected={relic:49,technique:18,herb:19,seed:16,pill:108,codex:188,blueprint:14,curio:30,'star-core':14,'spirit-fire':5,offer:80,scroll:4,resource:24};
  assert.deepEqual(audit.counts,expected); assert.equal(audit.total,569);assert.equal(audit.canonicalDuplicates,0);
  const rows=snapshot.map(({report:r})=>{if(!r)throw Error('missing');return {key:m.keyOf(r.item),class:r.classification,
    q:r.quantity,source:r.rules,uses:r.declaredUses,asOf:r.legalUses.map(x=>x.action),acquire:r.legalAcquisition.map(x=>x.action),
    scene:r.access.sceneOpen,slot:r.identity.slot,archetype:r.identity.archetype,onlyRecord:r.item.kind==='codex',
    hasRealPassive:r.codex?!!r.codex.passive:null,gates:r.gates,shortestLegalUse:r.shortestUse,
    currentAcquisition:r.nextObtain,prerequisites:r.prerequisites,blocked:r.blockers,notes:r.notes,related:r.related,latest:r.recentSource};});
  const summary={knownAcquisition:rows.filter(r=>r.source.length>0).length,unknownAcquisition:rows.filter(r=>!r.source.length).map(r=>r.key),
    noImmediateUseOrObtain:rows.filter(r=>!r.asOf.length&&!r.acquire.length).length,
    noNamedMaterialUse:rows.filter(r=>r.notes.includes('no-named-recipe-input-in-snapshot')).map(r=>r.key),
    passiveCounters:rows.filter(r=>r.class==='counter').map(r=>r.key), allHistoricalOriginUnknown:rows.every(r=>r.latest===null),
    noKnownStackedSeed:rows.filter(r=>r.notes.includes('pay-at-plot-no-known-stored-seed-source')).map(r=>r.key),
    noStandaloneSpend:rows.filter(r=>r.notes.some(x=>['derived-or-permanent-no-spend','consumed-by-real-boss-bout-not-freestanding-spend'].includes(x))).map(r=>r.key),
    perState:Object.fromEntries([...new Set(rows.map(r=>r.class))].map(k=>[k,rows.filter(r=>r.class===k).length])),
    digest:createHash('sha256').update(JSON.stringify(rows)).digest('hex')};
  result={schema:1,scope:'V21 read-only file; facts are conditional, not proof of historical acquisition',audit,summary,...(args.includes('--rows')?{rows}:{})};
}
assert.equal(JSON.stringify(s),original,'mutation during read');
console.log(JSON.stringify(result,null,2));
