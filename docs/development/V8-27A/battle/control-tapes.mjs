/** The result matrix is compact. This independently reconstructs and verifies every applied
 * native input and preserves exact issue ticks + ordering, not just seed/digest examples. */
import assert from 'node:assert/strict';
import {createWriteStream,readFileSync,mkdirSync,existsSync,writeFileSync} from 'node:fs';
import {resolve,join,relative} from 'node:path';
import {createGzip} from 'node:zlib';
import {once} from 'node:events';
import {pipeline} from 'node:stream/promises';
import {arms,hash} from '../../V8-26B/matrix/cases.mjs';
import {stock,opening,P} from '../../V8-26B/matrix/stock.mjs';
import {runOpened} from '../../V8-26B/matrix/sim.mjs';
const source=resolve(process.argv[2]??''),out=resolve(process.argv[3]??'');
assert(relative(process.cwd(),out).startsWith('..')&&!existsSync(out),'supply new outside evidence directory');
const rows=readFileSync(join(source,'pairs.jsonl'),'utf8').trimEnd().split('\n').map(JSON.parse);
assert.equal(rows.length,1920);mkdirSync(out,{recursive:true});
const units=arms.filter(a=>a.tag==='studied'||a.tag==='hybrid'),stocked=stock('final',units);
const gz=createGzip({level:6}),file=pipeline(gz,createWriteStream(join(out,'applied-controls.jsonl.gz'),{flags:'wx'}));
const append=async(row)=>{if(!gz.write(JSON.stringify(row)+'\n'))await once(gz,'drain');};
let last='',field,arm;
const catalog=new Map(),summary={comparisonRows:0,distinctInputPairs:0,referenceRows:0,distinctExtraInputs:0,fixedIssued:0,responsiveIssued:0};
for(const r of rows){
 const alias=[r.id,r.floor,r.realm,r.seed].join(':');
 if(catalog.has(alias)){
   const c=catalog.get(alias);assert.deepEqual([r.fixed.usedTape,r.responsive.usedTape],c);
   await append({row:summary.comparisonRows++,alias,ref:true,split:r.split,context:r.context,rep:r.rep});summary.referenceRows++;continue;
 }
 const id=[r.id,r.realm,r.floor].join(':');
 if(id!==last){last=id;arm=units.find(a=>a.id===r.id);field=opening(stocked.get(arm.id),r.floor,r.realm);}
 // Input tape for the fixed 26B practised policy is generated even beyond death; only applied
 // inputs belong in the record. Compare it with the sealed hash from the actual fixed fight.
 const fixed=P.tapeFor(r.seed,'practised').filter(x=>x.tick<=r.fixed.ticks);
 assert.equal(hash(fixed),r.fixed.usedTape,'fixed native tape');
 const v=runOpened(field.setup,field.meta,arm,r.split,r.rep,'adaptive');
 assert.equal(v.row.native,r.responsive.native,'native combat trace');assert.equal(v.row.physical,r.responsive.pureTrace,'native item trace');
 assert.equal(hash(v.z.tape),r.responsive.usedTape,'responsive native tape');
 assert.equal(v.z.tape.length,r.responsive.issued);assert.equal(fixed.length,r.fixed.issued);
 catalog.set(alias,[r.fixed.usedTape,r.responsive.usedTape]);
 await append({row:summary.comparisonRows++,alias,split:r.split,context:r.context,rep:r.rep,fixed,responsive:v.z.tape,
   extraIssued:v.row.play.adapted,enemy:r.enemy,applied:[r.fixed.usedTape,r.responsive.usedTape]});
 summary.distinctInputPairs++;summary.distinctExtraInputs+=v.row.play.adapted;summary.fixedIssued+=fixed.length;summary.responsiveIssued+=v.z.tape.length;
 if(summary.distinctInputPairs%250===0)console.log('retained',summary.distinctInputPairs);
}
gz.end();await file;
assert.equal(summary.comparisonRows,summary.distinctInputPairs+summary.referenceRows);
writeFileSync(join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');console.log(summary);
